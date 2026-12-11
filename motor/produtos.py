"""Rastreamento de produtos e irregularidades no caixa e no autoatendimento.

Junta três sinais:
  1. passagens pelo leitor vistas pela câmera (detector de produtos na área de
     leitura; nos vídeos de simulação já estão no dados.json),
  2. trilhas de produto (YOLO-World + ByteTrack) e de mão (pose), que dão a caixa
     que acompanha cada produto pela cena,
  3. eventos do PDV (pdv.py: bip, cancelamento, desconto, gaveta, pagamento, peso).

Cada produto ganha ID e cor por estado: neutro (em trânsito), verde (registrado)
e vermelho (irregularidade, com o rótulo do problema, acompanhando o produto
enquanto ele está em cena). Nenhuma decisão sai de um quadro só: passagem pede
tempo mínimo na área de leitura, oclusão curta não quebra o produto e o bip tem
janela de tolerância (regras.json).
"""

from __future__ import annotations

import json
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np

import demarcar as D
from pdv import EventoPDV, fonte_para

AQUI = Path(__file__).resolve().parent

# código -> texto do rótulo (vermelho) e zona realçada
IRREG = {
    "NAO_REGISTRADO": ("NÃO REGISTRADO", "leitor"),
    "QTD_DIVERGENTE": ("QTD DIVERGENTE", "leitor"),
    "ITEM_DIFERENTE": ("ITEM DIFERENTE", "leitor"),
    "PESO_DIVERGENTE": ("PESO DIVERGENTE", "leitor"),
    "ITEM_ESCONDIDO": ("ITEM ESCONDIDO", "sacola"),
    "ITEM_NO_CARRINHO": ("ITEM NO CARRINHO", "cesto"),
    "CANCELADO_E_LEVADO": ("CANCELADO E LEVADO", "sacola"),
    "CANCELAMENTO_SUSPEITO": ("CANCELAMENTO SUSPEITO", None),
    "DESCONTO_SUSPEITO": ("DESCONTO SUSPEITO", None),
    "GAVETA_SEM_VENDA": ("GAVETA SEM VENDA", None),
    "PASSAGEM_POR_FORA": ("PASSAGEM POR FORA", "leitor"),
    "VENDA_FINALIZADA_COM_ITENS": ("VENDA FINALIZADA COM ITENS", "esteira"),
    "LEITURA_BURLADA": ("LEITURA BURLADA", "fora_do_fluxo"),
    "SAIDA_SEM_PAGAMENTO": ("SAÍDA SEM PAGAMENTO", None),
}

# divergência do painel -> irregularidade (para ligar o alerta ao produto rastreado)
DE_DIVERGENCIA = {
    "ITEM_SEM_BIP": ("NAO_REGISTRADO", "PASSAGEM_POR_FORA", "LEITURA_BURLADA"),
    "ITENS_JUNTOS": ("QTD_DIVERGENTE",),
    "PRODUTO_DIFERENTE": ("ITEM_DIFERENTE",),
    "ITEM_FORA_DO_FLUXO": ("LEITURA_BURLADA",),
    "ITEM_NO_CESTO": ("ITEM_NO_CARRINHO", "VENDA_FINALIZADA_COM_ITENS"),
}


def regras(chave: str) -> dict:
    cfg = json.loads((AQUI / "regras.json").read_text())
    return {**cfg["padrao"], **cfg.get("cameras", {}).get(chave, {})}


def catalogo() -> dict:
    return json.loads((AQUI / "catalogo.json").read_text())["produtos"]


def curto(nome: str, n=20) -> str:
    return nome if len(nome) <= n else nome[: n - 1].rstrip() + "…"


# --------------------------------------------------------------- geometria


class Cena:
    """Zonas (que acompanham a câmera) e mãos por instante."""

    def __init__(self, A):
        self.A = A
        self.W, self.H = A["W"], A["H"]
        self.zonas = {z["id"]: z["poli"] for z in A["zonas"]}
        self.maos = defaultdict(list)  # t -> [(pid, caixa)]
        self.pessoas = {}  # pid -> [(t, caixa)]
        for pid, obs in D.pessoas_validas(A["pessoas"], A["dur"]):
            self.pessoas[pid] = [(t, [b[0] / self.W, b[1] / self.H, b[2] / self.W, b[3] / self.H]) for t, b, _ in obs]
            for t, b, kp in obs:
                pt = D.partes(b, kp, self.W, self.H)
                for m in pt["maos"]:
                    if m:
                        self.maos[t].append((pid, m))
        self.ts_maos = np.array(sorted(self.maos))

    def poli(self, zid, t):
        p = self.zonas.get(zid)
        if p is None:
            return None
        M = D.zona_no_instante(self.A, t)
        return D.mover(p, M) if M else p

    def zona(self, t, x, y, ignorar=("operador",)):
        for zid in self.zonas:
            if zid in ignorar:
                continue
            p = self.poli(zid, t)
            if D.dentro(p, x, y):
                return zid
        return None

    def perto(self, zid, t, x, y, folga=0.04):
        p = self.poli(zid, t)
        if p is None:
            return False
        if D.dentro(p, x, y):
            return True
        return any(D.dentro(p, x + dx, y + dy) for dx in (-folga, 0, folga) for dy in (-folga, 0, folga))

    def maos_em(self, t, tol=0.2):
        if not len(self.ts_maos):
            return []
        i = int(np.argmin(np.abs(self.ts_maos - t)))
        return self.maos[float(self.ts_maos[i])] if abs(self.ts_maos[i] - t) <= tol else []

    def perto_de_mao(self, t, b):
        cx, cy = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2
        for _, m in self.maos_em(t):
            mx, my = (m[0] + m[2]) / 2, (m[1] + m[3]) / 2
            if D.iou(b, m) > 0.02 or (abs(mx - cx) < (b[2] - b[0]) * 0.8 + 0.03 and abs(my - cy) < (b[3] - b[1]) * 0.8 + 0.03):
                return True
        return False

    def pessoa_mais_perto(self, t, b):
        cx, cy = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2
        melhor, dist = None, 9.0
        for pid, m in self.maos_em(t, 0.4):
            d = abs((m[0] + m[2]) / 2 - cx) + abs((m[1] + m[3]) / 2 - cy)
            if d < dist:
                melhor, dist = pid, d
        return melhor if dist < 0.35 else None


# --------------------------------------------------------------- produtos


class Produto:
    def __init__(self, n):
        self.n = n
        self.amostras = []  # (t, caixa 0-1, zona, perto_mao, classe)
        self.status = []    # (t_desde, 'neutro'|'ok'|'irreg', texto)
        self.passagens = []
        self.sintetico = False

    @property
    def ini(self):
        return self.amostras[0][0]

    @property
    def fim(self):
        return self.amostras[-1][0]

    def caixa_em(self, t, tol=0.5):
        if not self.amostras:
            return None
        a = min(self.amostras, key=lambda s: abs(s[0] - t))
        return a[1] if abs(a[0] - t) <= tol else None

    def tempo_em(self, zid, t0=-1e9, t1=1e9):
        """Tempo (s) com a zona decidida por maioria numa janela curta (sem quadro isolado)."""
        zs = [(t, z) for t, _, z, _, _ in self.amostras if t0 <= t <= t1]
        if len(zs) < 2:
            return 0.0
        tot = 0.0
        for i in range(1, len(zs)):
            jan = [z for t, z in zs if abs(t - zs[i][0]) <= 0.35]
            if Counter(jan).most_common(1)[0][0] == zid:
                tot += min(zs[i][0] - zs[i - 1][0], 0.5)
        return tot


def montar_produtos(cena: Cena, cfg: dict) -> list[Produto]:
    """Trilhas de item filtradas (perto da mão ou dentro de uma zona) e emendadas
    quando a oclusão é curta (mão cobrindo o produto não cria outro produto)."""
    A, W, H = cena.A, cena.W, cena.H
    pedacos = []
    for iid, obs in A["itens"].items():
        am = []
        for o in obs:
            t, b, conf = o[0], o[1], o[2]
            cls = o[3] if len(o) > 3 else "?"
            bn = [b[0] / W, b[1] / H, b[2] / W, b[3] / H]
            area = (bn[2] - bn[0]) * (bn[3] - bn[1])
            if area > 0.12 or area < 0.0006:
                continue
            cx, cy = (bn[0] + bn[2]) / 2, (bn[1] + bn[3]) / 2
            z = cena.zona(t, cx, cy)
            mao = cena.perto_de_mao(t, bn)
            if z is None and not mao:
                continue
            am.append((t, bn, z, mao, cls))
        if len(am) >= 3:
            pedacos.append(am)
    pedacos.sort(key=lambda a: a[0][0])
    produtos: list[Produto] = []
    for am in pedacos:
        alvo = None
        for p in produtos:
            gap = am[0][0] - p.fim
            if 0 <= gap <= cfg["ocl_max_s"]:
                a, b = p.amostras[-1][1], am[0][1]
                dc = abs((a[0] + a[2]) / 2 - (b[0] + b[2]) / 2) + abs((a[1] + a[3]) / 2 - (b[1] + b[3]) / 2)
                if dc <= 0.08 + gap * 0.15:
                    alvo = p
                    break
        if alvo is None:
            alvo = Produto(0)
            produtos.append(alvo)
        alvo.amostras.extend(am)
    produtos = [p for p in produtos if len(p.amostras) >= 4 and p.fim - p.ini >= 0.4]
    return produtos


def produto_da_mao(cena: Cena, t0, t1, zona="leitor", depois=1.5) -> Produto | None:
    """Sem detecção do produto: a caixa segue a mão que o leva pela área de leitura."""
    votos = Counter()
    for t in cena.ts_maos:
        if t0 - 0.5 <= t <= t1 + 0.5:
            for pid, m in cena.maos[float(t)]:
                if cena.perto(zona, t, (m[0] + m[2]) / 2, (m[1] + m[3]) / 2):
                    votos[pid] += 1
    if not votos:
        return None
    pid = votos.most_common(1)[0][0]
    p = Produto(0)
    p.sintetico = True
    ultimo = None
    for t in cena.ts_maos:
        if not (t0 - 1.0 <= t <= t1 + depois):
            continue
        cand = [m for q, m in cena.maos[float(t)] if q == pid]
        if not cand:
            continue
        # a mão que está (ou estava) mais perto da área de leitura
        m = min(cand, key=lambda m: 0 if cena.perto(zona, t, (m[0] + m[2]) / 2, (m[1] + m[3]) / 2) else (1 if ultimo is None else abs(m[0] - ultimo[0]) + abs(m[1] - ultimo[1])))
        ultimo = m
        # produto na mão: um pouco maior que a mão, com teto (câmera perto deixa a mão enorme)
        cx, cy = (m[0] + m[2]) / 2, (m[1] + m[3]) / 2
        w, h = min((m[2] - m[0]) * 1.4, 0.16), min((m[3] - m[1]) * 1.4, 0.2)
        b = [max(0, cx - w / 2), max(0, cy - h / 2), min(1, cx + w / 2), min(1, cy + h / 2)]
        p.amostras.append((float(t), b, cena.zona(float(t), cx, cy), True, "mão"))
    return p if len(p.amostras) >= 3 else None


DEPURA: list = []
LIMIAR_PARADO = 0.018


def objetos_parados(video: Path, cena: Cena, zid: str, min_s: float, passo_s=0.5):
    """Objeto deixado na zona (o detector de produto pode não reconhecer, ex.: vidro
    deitado): compara a zona com o fundo vazio do começo do vídeo; o que aparece,
    fica parado e sem mão por cima por `min_s` vira um produto parado."""
    import cv2

    if zid not in cena.zonas:
        return []
    cap = cv2.VideoCapture(str(video))
    fps = cap.get(cv2.CAP_PROP_FPS) or 30
    W, H = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH)), int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    pul = max(1, int(round(fps * passo_s)))
    S = np.array([[W, 0, 0], [0, H, 0], [0, 0, 1]], dtype=np.float64)
    Si = np.linalg.inv(S)

    def M3(t):
        m = D.zona_no_instante(cena.A, t)
        return np.vstack([np.array(m).reshape(2, 3), [0, 0, 1]]) if m else np.eye(3)

    M0 = M3(0.0)
    poli0 = cena.poli(zid, 0.0)
    pts = np.array([[x * W, y * H] for x, y in poli0], np.int32)
    x0, y0, w, h = cv2.boundingRect(pts)
    amostras = []  # (t, máscara binária da diferença, quadro cinza)
    fundo = []
    idx = 0
    while True:
        ok = cap.grab()
        if not ok:
            break
        if idx % pul == 0:
            ok, img = cap.retrieve()
            if not ok:
                break
            t = idx / fps
            # alinha o quadro ao enquadramento do começo (a câmera pode se mexer)
            Mt = M3(t)
            if not np.allclose(Mt, M0, atol=1e-3):
                Ap = S @ M0 @ np.linalg.inv(Mt) @ Si
                img = cv2.warpAffine(img, Ap[:2], (W, H), borderMode=cv2.BORDER_REPLICATE)
                para_t0 = lambda x, y: (Ap @ np.array([x, y, 1.0]))[:2]
            else:
                para_t0 = lambda x, y: (x, y)
            g = cv2.GaussianBlur(cv2.cvtColor(img[y0:y0 + h, x0:x0 + w], cv2.COLOR_BGR2GRAY), (7, 7), 0)
            m = np.zeros((h, w), np.uint8)
            cv2.fillPoly(m, [pts - [x0, y0]], 255)
            # a borda das zonas vizinhas (cesto mexido, sacola) não é objeto deixado
            for viz in cena.zonas:
                if viz != zid:
                    pv = np.array([[x * W, y * H] for x, y in cena.poli(viz, 0.0)], np.int32) - [x0, y0]
                    cv2.fillPoly(m, [pv], 0)
                    cv2.polylines(m, [pv], True, 0, 40)
            # mãos e pessoas por cima da zona não contam (é movimento, não objeto deixado)
            for _, mb in cena.maos_em(t, 0.3):
                a = para_t0(mb[0] * W, mb[1] * H)
                b = para_t0(mb[2] * W, mb[3] * H)
                cv2.rectangle(m, (int(a[0]) - x0 - 10, int(a[1]) - y0 - 10), (int(b[0]) - x0 + 10, int(b[1]) - y0 + 10), 0, -1)
            amostras.append((t, g, m, (x0, y0, w, h)))
            if t <= 6.0:
                fundo.append(g)
        idx += 1
    cap.release()
    if not fundo or not amostras:
        return []
    ref = np.median(np.stack(fundo), axis=0).astype(np.uint8)
    e_ref = cv2.dilate(cv2.Canny(ref, 40, 120), np.ones((7, 7), np.uint8))
    seq = []
    for t, g, m, (x0, y0, w, h) in amostras:
        if g.shape != ref.shape:
            seq.append((t, None))
            continue
        # só bordas novas (contorno que não existia no fundo): reflexo e luz não
        # criam borda; objeto retirado tira borda em vez de criar
        e_t = cv2.Canny(g, 40, 120)
        novo = (e_t > 0) & (e_ref == 0) & (m > 0)
        d = cv2.morphologyEx(novo.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8))
        d = cv2.morphologyEx(d, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
        n, lab, st, _ = cv2.connectedComponentsWithStats(d)
        area_z = max(1, int((m > 0).sum()))
        if n > 1:
            k = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
            if DEPURA:
                DEPURA.append((round(t, 1), round(st[k, cv2.CC_STAT_AREA] / area_z, 3)))
            if st[k, cv2.CC_STAT_AREA] / area_z >= LIMIAR_PARADO:
                bx, by, bw, bh = st[k, :4]
                seq.append((t, [(x0 + bx) / W, (y0 + by) / H, (x0 + bx + bw) / W, (y0 + by + bh) / H]))
                continue
        seq.append((t, None))
    # trechos em que a mesma mancha fica parada (caixa estável)
    out, cur = [], []
    for t, b in seq:
        if b is not None and cur and (D.iou(b, cur[-1][1]) >= 0.3 or D.sobre_menor(b, cur[-1][1]) >= 0.6):
            cur.append((t, b))
        elif b is None and cur and t - cur[-1][0] <= 1.5:
            continue  # oclusão curta (mão passando) não quebra
        else:
            if cur and cur[-1][0] - cur[0][0] >= min_s:
                out.append(cur)
            cur = [(t, b)] if b is not None else []
    if cur and cur[-1][0] - cur[0][0] >= min_s:
        out.append(cur)
    cinza = {round(t, 3): g for t, g, _, _ in amostras}

    def textura(t, b):
        g = cinza.get(round(t, 3))
        if g is None:
            return 0.0
        xa, ya = int(b[0] * W) - x0, int(b[1] * H) - y0
        xb, yb = int(b[2] * W) - x0, int(b[3] * H) - y0
        r = g[max(0, ya):max(ya + 1, yb), max(0, xa):max(xa + 1, xb)]
        return float(cv2.Laplacian(r, cv2.CV_64F).var()) if r.size > 4 else 0.0

    prods = []
    for tr in out:
        # chegada (objeto deixado aumenta a textura da zona) x retirada (diminui)
        bmed = np.median(np.array([b for _, b in tr]), axis=0).tolist()
        t0 = tr[0][0]
        antes = [textura(t, bmed) for t, _, _, _ in amostras if t0 - 4.0 <= t <= t0 - 1.5]
        depois = [textura(t, bmed) for t, _ in tr[:6]]
        if DEPURA:
            DEPURA.append(("seg", round(t0, 1), round(tr[-1][0], 1), round(float(np.median(antes)) if antes else -1, 1), round(float(np.median(depois)), 1)))
        # (com bordas novas, retirada não gera mancha; a textura fica só no diagnóstico)
        p = Produto(0)
        arr = np.array([b for _, b in tr])
        med = [float(np.percentile(arr[:, 0], 15)), float(np.percentile(arr[:, 1], 15)), float(np.percentile(arr[:, 2], 85)), float(np.percentile(arr[:, 3], 85))]
        for t, _ in tr:
            Mt = M3(t)
            B = Mt @ np.linalg.inv(M0)
            c1 = B @ np.array([med[0], med[1], 1.0])
            c2 = B @ np.array([med[2], med[3], 1.0])
            p.amostras.append((t, [float(c1[0]), float(c1[1]), float(c2[0]), float(c2[1])], zid, False, "objeto parado"))
        prods.append(p)
    return prods


# --------------------------------------------------------------- casamento com o PDV


def passagens_da_camera(dados: dict, papel: str, principal: bool, cfg: dict, bips: list[EventoPDV]) -> list[dict]:
    """Passagens pelo leitor desta câmera. Janela longa com vários bips = produtos em sequência."""
    out = []
    if principal:
        for p in dados.get("passagens", []):
            ini, fim, n = float(p["ini"]), float(p["fim"]), int(p.get("itens", 1))
            dentro = [b for b in bips if ini - 0.3 <= b.t <= fim + 0.3]
            if fim - ini > 3.0 and len(dentro) > n:
                for b in dentro:
                    out.append({"ini": max(ini, b.t - 1.2), "fim": b.t, "itens": 1, "origem": "janela"})
            else:
                out.append({"ini": ini, "fim": fim, "itens": n, "origem": "camera"})
    # passagem vista só por esta câmera (ex.: câmera do leitor de frente)
    for d in dados.get("divergencias", []):
        if d["camera"] != papel or d["tipo"] not in ("ITEM_SEM_BIP", "ITENS_JUNTOS", "PRODUTO_DIFERENTE"):
            continue
        tc = float(d["detalhes"].get("t_camera", d["t"]))
        if not any(p["ini"] - 1 <= tc <= p["fim"] + 1 for p in out):
            n = int(d["detalhes"].get("vistos", 1) or 1)
            out.append({"ini": tc - 0.4, "fim": tc + 0.2, "itens": n, "origem": "camera"})
    out.sort(key=lambda p: p["ini"])
    return out


def casar_bips(passagens: list[dict], bips: list[EventoPDV], tol: float):
    """Bip dentro da passagem primeiro; depois o mais perto, dentro da tolerância."""
    for p in passagens:
        p["bips"] = []
    livres = list(range(len(bips)))
    for p in passagens:
        for i in list(livres):
            if len(p["bips"]) >= p["itens"]:
                break
            if p["ini"] - 0.3 <= bips[i].t <= p["fim"] + 0.3:
                p["bips"].append(bips[i])
                livres.remove(i)
    pares = sorted(
        ((min(abs(bips[i].t - p["ini"]), abs(bips[i].t - p["fim"])), j, i) for j, p in enumerate(passagens) for i in livres),
        key=lambda x: x[0],
    )
    for dist, j, i in pares:
        p = passagens[j]
        if dist <= tol and i in livres and len(p["bips"]) < p["itens"]:
            p["bips"].append(bips[i])
            livres.remove(i)
    return [bips[i] for i in livres]


def _norm(s: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", s.lower()) if unicodedata.category(c) != "Mn")


def item_diferente(video: Path, ts, caixas, registrado: str, cat: dict, margem: float):
    """Voto em vários quadros da passagem: só é diferente se a maioria aponta o
    mesmo outro produto do catálogo, com folga sobre o registrado."""
    votos = [r for r in (_reconhecer(video, t, c, registrado, cat) for t, c in zip(ts, caixas)) if r]
    if not votos:
        return None
    contagem = Counter(r["visto"] for r in votos)
    visto, n = contagem.most_common(1)[0]
    sel = [r for r in votos if r["visto"] == visto]
    p_visto = float(np.mean([r["p_visto"] for r in sel]))
    p_reg = float(np.mean([r["registrado"] for r in votos]))
    dif = visto != registrado and n >= max(2, (len(votos) + 1) // 2 + (len(votos) % 2 == 0)) and p_visto >= 0.45 and p_visto - p_reg >= margem
    return {"visto": visto, "p_visto": round(p_visto, 3), "registrado": round(p_reg, 3), "votos": f"{n}/{len(votos)}", "diferente": dif}


def _reconhecer(video: Path, t: float, caixa, registrado: str, cat: dict):
    if registrado not in cat or caixa is None:
        return None
    img = D.ler_quadro(video, t)
    if img is None:
        return None
    H, W = img.shape[:2]
    rc = D.recorte(img, caixa, W, H, 16, acima=0.15, lados=0.15)
    if rc is None:
        return None
    nomes = list(cat)
    import torch

    c = D.clip()
    with torch.no_grad():
        txt = c.proc(text=[f"a photo of {cat[n]['visual']}" for n in nomes], return_tensors="pt", padding=True)
        te = c.mod.get_text_features(**txt)
        te = te if isinstance(te, torch.Tensor) else te.pooler_output
        te = te / te.norm(dim=-1, keepdim=True)
        im = c.proc(images=[D.cv2.cvtColor(rc, D.cv2.COLOR_BGR2RGB)], return_tensors="pt")
        ie = c.mod.get_image_features(pixel_values=im["pixel_values"])
        ie = ie if isinstance(ie, torch.Tensor) else ie.pooler_output
        ie = ie / ie.norm(dim=-1, keepdim=True)
        p = (100 * ie @ te.T).softmax(dim=-1)[0].tolist()
    pr = p[nomes.index(registrado)]
    melhor = max(range(len(nomes)), key=lambda i: p[i])
    return {"registrado": round(pr, 3), "visto": nomes[melhor], "p_visto": round(p[melhor], 3)}


# --------------------------------------------------------------- regras só do PDV


def regras_pdv(eventos: list[EventoPDV], cfg: dict, cliente_presente=lambda t: True) -> list[dict]:
    """Irregularidades que vêm só dos eventos do PDV (cancelamento, desconto, gaveta, peso).
    Nos vídeos de simulação não há esses eventos; com a integração, passam a valer."""
    out = []

    def seguidos(tipo, n, jan, codigo):
        ts = [e.t for e in eventos if e.tipo == tipo]
        for i, t in enumerate(ts):
            perto = [u for u in ts[: i + 1] if t - u <= jan]
            if len(perto) >= n and not any(o["codigo"] == codigo and t - o["t"] <= jan for o in out):
                out.append({"codigo": codigo, "t": t, "texto": f"{IRREG[codigo][0]} · {len(perto)} em {int(jan)} s"})
            elif not cliente_presente(t) and not any(o["codigo"] == codigo and abs(t - o["t"]) < 1 for o in out):
                out.append({"codigo": codigo, "t": t, "texto": f"{IRREG[codigo][0]} · sem cliente"})

    seguidos("cancelamento", cfg["cancelamentos_seguidos"], cfg["cancelamentos_janela_s"], "CANCELAMENTO_SUSPEITO")
    seguidos("desconto", cfg["descontos_seguidos"], cfg["descontos_janela_s"], "DESCONTO_SUSPEITO")
    vendas = [e.t for e in eventos if e.tipo in ("bip", "pagamento")]
    for e in eventos:
        if e.tipo == "gaveta" and not any(-cfg["gaveta_sem_venda_s"] <= e.t - v <= 30 for v in vendas):
            out.append({"codigo": "GAVETA_SEM_VENDA", "t": e.t, "texto": IRREG["GAVETA_SEM_VENDA"][0]})
        if e.tipo == "peso":
            esp, med = float(e.extra.get("esperado_kg", 0)), float(e.extra.get("medido_kg", 0))
            if esp > 0 and abs(med - esp) / esp > cfg["peso_tolerancia"]:
                out.append({"codigo": "PESO_DIVERGENTE", "t": e.t, "produto": e.produto, "texto": f"PESO DIVERGENTE · {med:.2f} kg / {esp:.2f} kg"})
    return out


# --------------------------------------------------------------- montagem final


CONTAGEM_IRREG = {"NAO_REGISTRADO", "QTD_DIVERGENTE", "PASSAGEM_POR_FORA", "LEITURA_BURLADA", "ITEM_ESCONDIDO"}


def _unidades(b):
    """Unidades de um bipe para o contador: 2x conta 2; item pesado (kg) conta 1."""
    q = float(getattr(b, "qtd", 1) or 1)
    return int(round(q)) if q >= 1 and abs(q - round(q)) < 1e-6 else 1


def processar(A, dados: dict, cid: str, papel: str, operador: bool, video: Path, pasta: Path) -> dict:
    """Devolve trilhas de produto, eventos de irregularidade e contagem para o painel."""
    cfg = regras(f"{cid}-{papel}")
    cena = Cena(A)
    tem_leitor = "leitor" in cena.zonas
    principal = tem_leitor and papel == "sacola"
    eventos_pdv = fonte_para(dados, pasta).eventos()
    bips = [e for e in eventos_pdv if e.tipo == "bip"]
    pagamento = next((e.t for e in eventos_pdv if e.tipo == "pagamento"), None)
    produtos = montar_produtos(cena, cfg)
    irregs = []  # {codigo, t, texto, produto(obj)|None, pessoa}

    passagens = passagens_da_camera(dados, papel, principal, cfg, bips) if tem_leitor else []
    sobra = casar_bips(passagens, bips, cfg["tolerancia_bip_s"]) if passagens else list(bips)
    if principal:
        for b in list(sobra):
            p = produto_da_mao(cena, b.t - 1.2, b.t)
            if p is not None:
                produtos.append(p)
                ps = {"ini": b.t - 1.2, "fim": b.t, "itens": 1, "origem": "mão + bip", "bips": [b], "produtos": [p]}
                p.passagens.append(ps)
                passagens.append(ps)
                sobra.remove(b)
        passagens.sort(key=lambda p: p["ini"])

    # cada passagem ganha o(s) produto(s) que a câmera rastreou na área de leitura
    for ps in passagens:
        if "produtos" in ps:
            continue
        cand = sorted(
            ((p.tempo_em("leitor", ps["ini"] - cfg["janela_decisao_s"], ps["fim"] + cfg["janela_decisao_s"]), p) for p in produtos),
            key=lambda x: -x[0],
        )
        donos = [p for tempo, p in cand if tempo >= cfg["leitura_min_s"] and not p.passagens][: ps["itens"]]
        if not donos:
            p = produto_da_mao(cena, ps["ini"], ps["fim"], depois=cfg["tolerancia_bip_s"] + 3.0)
            if p is not None:
                produtos.append(p)
                donos = [p]
        ps["produtos"] = donos
        for p in donos:
            p.passagens.append(ps)

    cat = catalogo()

    def por_peso(nome):
        return "(kg)" in nome or (nome in cat and cat[nome].get("peso_kg") is None)

    for ps in passagens:
        # vários itens pesados juntos (frutas, legumes) entram num bip só: não é quantidade divergente
        if ps["bips"] and all(por_peso(b.produto) for b in ps["bips"]):
            ps["itens"] = len(ps["bips"])
        nb, n = len(ps["bips"]), ps["itens"]
        decide = ps["fim"] + cfg["tolerancia_bip_s"]
        donos = ps["produtos"]
        for k, b in enumerate(ps["bips"]):
            if k < len(donos):
                donos[k].status.append((b.t, "ok", f"✓ {curto(b.produto)}"))
        if ps.get("origem") == "mão + bip":
            continue
        if nb == 0:
            codigo = "NAO_REGISTRADO"
            if not principal and papel == "leitor":
                codigo = "NAO_REGISTRADO"
            texto = IRREG[codigo][0]
            alvo = donos[0] if donos else None
            irregs.append({"codigo": codigo, "t": decide, "texto": texto, "produto": alvo, "passagem": ps})
            for p in donos:
                p.status.append((decide, "irreg", texto))
        elif nb < n:
            texto = f"QTD DIVERGENTE · {n} detectados / {nb} registrado{'s' if nb > 1 else ''}"
            resto = donos[nb:] or donos[-1:]
            irregs.append({"codigo": "QTD_DIVERGENTE", "t": decide, "texto": texto, "produto": resto[0] if resto else None, "passagem": ps})
            for p in resto:
                p.status = [s for s in p.status if s[0] < decide] + [(decide, "irreg", texto)]
        # produto visto x registrado (reconhecimento pelo catálogo)
        for k, b in enumerate(ps["bips"]):
            dono = donos[k] if k < len(donos) else None
            # recorte confiável: produto detectado (não a região da mão) ou a caixa do detector da passagem
            ts = [ps["ini"] + f * max(ps["fim"] - ps["ini"], 0.6) for f in (0.0, 0.5, 1.0)]
            if dono is not None and not dono.sintetico:
                caixas = [dono.caixa_em(t, 0.4) for t in ts]
            else:
                cx = next((d.get("caixa") for d in dados.get("divergencias", []) if d["camera"] == papel and abs(float(d["detalhes"].get("t_camera", d["t"])) - ps["ini"]) <= 1.0), None)
                caixas = [cx] * 3
            caixa = next((c for c in caixas if c), None)
            r = item_diferente(video, ts, caixas, b.produto, cat, cfg["item_diferente_margem"]) if caixa else None
            ps.setdefault("reconhecimento", []).append(r)
            if r and r["diferente"]:
                texto = f"ITEM DIFERENTE · bipou {curto(b.produto, 16)}"
                t = b.t + 0.3
                irregs.append({"codigo": "ITEM_DIFERENTE", "t": t, "texto": texto, "produto": dono, "passagem": ps, "caixa": caixa})
                if dono:
                    dono.status.append((t, "irreg", texto))

    # produto parado ao lado do leitor (fora do fluxo) por muito tempo
    if "fora_do_fluxo" in cena.zonas:
        parados = objetos_parados(video, cena, "fora_do_fluxo", cfg["fora_do_fluxo_min_s"])
        produtos.extend(parados)
    for p in produtos:
        if p.sintetico:
            continue
        zs = [(t, z) for t, _, z, _, _ in p.amostras]
        ini = None
        for t, z in zs:
            if z == "fora_do_fluxo":
                ini = t if ini is None else ini
                if t - ini >= cfg["fora_do_fluxo_min_s"]:
                    texto = IRREG["LEITURA_BURLADA"][0] + " · ao lado do leitor"
                    irregs.append({"codigo": "LEITURA_BURLADA", "t": t, "texto": texto, "produto": p})
                    p.status.append((t, "irreg", texto))
                    break
            elif z is not None:
                ini = None

    # no pagamento: produto ainda no cesto/carrinho ou na esteira
    if pagamento is not None:
        for p in produtos:
            if p.sintetico or p.passagens:
                continue
            for zid, codigo in (("cesto", "VENDA_FINALIZADA_COM_ITENS" if operador else "ITEM_NO_CARRINHO"), ("esteira", "VENDA_FINALIZADA_COM_ITENS")):
                if zid == "esteira" and not any(a[3] for a in p.amostras):
                    continue  # objeto parado desde o início, nunca manuseado: não é item da venda
                if zid in cena.zonas and p.tempo_em(zid, pagamento, pagamento + 5.0) >= cfg["carrinho_no_pagamento_min_s"]:
                    texto = IRREG[codigo][0]
                    t = max(pagamento, p.ini)
                    irregs.append({"codigo": codigo, "t": t, "texto": texto, "produto": p})
                    p.status.append((t, "irreg", texto))
                    break

    # produto levado à sacola sem passar pela leitura (ou passado por fora pelo operador)
    if tem_leitor and "sacola" in cena.zonas:
        for p in produtos:
            if p.sintetico or p.passagens or p.tempo_em("leitor") > 0:
                continue
            fora = [t for t, _, z, mao, _ in p.amostras if z is None and mao]
            sac = p.tempo_em("sacola")
            if fora and sac >= cfg["escondido_min_s"] and p.fim - fora[0] >= 1.0 and p.tempo_em(None) >= cfg["escondido_min_s"]:
                t_ent = next(t for t, _, z, _, _ in p.amostras if z == "sacola" and t > fora[0])
                if any(abs(b.t - t_ent) <= cfg["tolerancia_bip_s"] for b in bips):
                    continue
                codigo = "PASSAGEM_POR_FORA" if operador else "ITEM_ESCONDIDO"
                texto = IRREG[codigo][0]
                irregs.append({"codigo": codigo, "t": t_ent, "texto": texto, "produto": p})
                p.status.append((t_ent, "irreg", texto))

    # cancelado e levado: cancelamento depois do bip e o produto segue para a sacola
    for e in eventos_pdv:
        if e.tipo != "cancelamento":
            continue
        for ps in passagens:
            for k, b in enumerate(ps["bips"]):
                if b.produto == e.produto and b.t < e.t and k < len(ps["produtos"]):
                    p = ps["produtos"][k]
                    if p.fim > e.t and p.tempo_em("sacola", e.t) > 0:
                        texto = IRREG["CANCELADO_E_LEVADO"][0]
                        irregs.append({"codigo": "CANCELADO_E_LEVADO", "t": e.t, "texto": texto, "produto": p})
                        p.status.append((e.t, "irreg", texto))

    # saída sem pagamento (autoatendimento): houve bip, não houve pagamento e o cliente saiu
    if not operador and bips and pagamento is None and cena.pessoas:
        ult = max(cena.pessoas.items(), key=lambda kv: kv[1][-1][0])
        if ult[1][-1][0] - bips[-1].t >= cfg["saida_sem_pagamento_s"]:
            irregs.append({"codigo": "SAIDA_SEM_PAGAMENTO", "t": ult[1][-1][0], "texto": IRREG["SAIDA_SEM_PAGAMENTO"][0], "produto": None, "pessoa": ult[0]})

    def cliente_presente(t):
        return any(any(abs(u - t) <= 5 for u, _ in obs) for obs in cena.pessoas.values())

    for r in regras_pdv(eventos_pdv, cfg, cliente_presente):
        irregs.append({**r, "produto": None})

    # ---------- saída: trilhas com estado por quadro
    produtos = [p for p in produtos if p.amostras]
    produtos.sort(key=lambda p: p.ini)
    trilhas = []
    for n, p in enumerate(produtos, 1):
        p.n = n
        p.amostras.sort(key=lambda a: a[0])
        neutro = D.rot(f"Produto {n}", D.BRANCO, "produtos")
        no_leitor = D.rot(f"Produto {n}", D.AZUL, "produtos")
        est = sorted(p.status, key=lambda s: s[0])
        chaves = []
        for t, b, z, _, _ in p.amostras:
            atual = None
            for s in est:
                if s[0] <= t + 1e-6:
                    atual = s
            if atual is None or atual[1] == "neutro":
                r = no_leitor if z == "leitor" else neutro
            elif atual[1] == "ok":
                r = D.rot(atual[2], D.VERDE, "produtos")
            else:
                r = D.rot(atual[2], D.VERMELHO, "irregularidades", True)
            chaves.append([t, *b, r])
        trilhas.append({"id": f"x{n}", "k": D.suavizar(chaves, 1)})

    eventos = []
    for i, ir in enumerate(sorted(irregs, key=lambda x: x["t"]), 1):
        p = ir.get("produto")
        caixa = ir.get("caixa") or (p.caixa_em(ir["t"], 1.5) if p else None)
        pessoa = ir.get("pessoa")
        if pessoa is None and caixa is not None:
            pessoa = cena.pessoa_mais_perto(ir["t"], caixa)
        fim = max(ir["t"] + 3.0, min(p.fim, ir["t"] + 12.0)) if p else ir["t"] + 3.0
        eventos.append({
            "id": f"R{i:02d}",
            "codigo": ir["codigo"],
            "t": round(ir["t"], 2),
            "ini": round(ir["t"], 2),
            "fim": round(fim, 2),
            "trilha": f"x{p.n}" if p else None,
            "pessoa": f"p{pessoa}" if pessoa is not None else None,
            "zona": IRREG[ir["codigo"]][1] if IRREG[ir["codigo"]][1] in cena.zonas else None,
            "caixa": [round(v, 4) for v in caixa] if caixa else None,
            "texto": ir["texto"],
            "passagem": [round(ir["passagem"]["ini"], 2), round(ir["passagem"]["fim"], 2)] if ir.get("passagem") else None,
        })

    contagem = None
    if principal:
        contagem = {
            "detectados": sorted(round(ps["ini"], 2) for ps in passagens for _ in range(ps["itens"])),
            "registrados": sorted(round(b.t, 2) for b in bips for _ in range(_unidades(b))),
            # instantes em que o motor decidiu uma falta de registro: o contador só fica
            # vermelho depois disso (produto no leitor antes do bipe não é divergência)
            "divergencias": sorted(e["t"] for e in eventos if e["codigo"] in CONTAGEM_IRREG),
            "fonte_pdv": fonte_para(dados, pasta).nome,
            "tolerancia_s": cfg["tolerancia_bip_s"],
        }
    diag = {
        "passagens": [{"ini": round(p["ini"], 2), "fim": round(p["fim"], 2), "itens": p["itens"], "bips": [b.produto for b in p["bips"]], "produtos": [q.n for q in p["produtos"]], "rec": p.get("reconhecimento")} for p in passagens],
        "bips_sem_passagem": [(round(b.t, 1), b.produto) for b in sobra],
    }
    return {"trilhas": trilhas, "eventos": eventos, "contagem": contagem, "diag": diag}
