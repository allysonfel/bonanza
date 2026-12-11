"""Motor de demarcação do Bonanza: gera as caixas, rótulos, zonas e status que o
painel desenha por cima dos vídeos (ao vivo e replay).

Para cada vídeo de câmera:
1. pose + rastreamento (YOLO11-pose + BoT-SORT): cada pessoa ganha um ID que
   acompanha o movimento; da pose saem a cabeça, as mãos e o tronco;
2. itens (YOLO-World, vocabulário aberto) rastreados com ID, só perto das mãos
   ou dentro das zonas de interesse (leitor, sacola, cesto, balcão);
3. movimento da câmera (ORB + RANSAC contra a imagem de referência da zona):
   as zonas acompanham a imagem quando a câmera treme;
4. EPI (câmeras de EPI): o CLIP avalia touca, luva e avental em cada quadro;
   o status NÃO é decidido por um quadro: janela de 1 s, maioria, histerese e
   tempo mínimo para trocar; alerta só quando "sem touca" se mantém;
5. suavização das caixas (média móvel centrada) para o movimento ficar fluido;
   o painel ainda interpola entre os quadros analisados.

Saída (por câmera): demarcacao.json (EPI) ou demarcacao-<papel>.json
(autoatendimento / caixa), mais dados.json e evidências do EPI refeitos.

Uso (de dentro de bonanza/):
    <venv>/bin/python motor/demarcar.py epi            # 4 câmeras de EPI
    <venv>/bin/python motor/demarcar.py caixas         # caixas e autoatendimento
    <venv>/bin/python motor/demarcar.py compra-1       # só uma pasta
Dependências: ultralytics, torch, transformers, opencv-python-headless, lap.
"""

from __future__ import annotations

import json
import math
import os
import sys
from collections import defaultdict
from pathlib import Path

import cv2
import numpy as np
import torch

# rodando como script: produtos.py importa "demarcar" e precisa ver este mesmo módulo
# (uma tabela de rótulos só)
if __name__ == "__main__":
    sys.modules.setdefault("demarcar", sys.modules[__name__])

RAIZ = Path(__file__).resolve().parent.parent
PUB = RAIZ / "public"
MODELOS = Path(__file__).resolve().parent / "modelos"
DISP = "mps" if torch.backends.mps.is_available() else "cpu"

# --------------------------------------------------------------- câmeras

# Zonas desenhadas sobre a imagem de referência de cada montagem de câmera
# (coordenadas 0-1). O motor alinha cada quadro com essa referência.
Z_SACOLA = {
    "ref": ("autoatendimento/compra-3/camera-sacola.mp4", 2.0),
    "zonas": [
        {"id": "leitor", "poli": [[0.02, 0.40], [0.29, 0.34], [0.345, 0.48], [0.31, 0.86], [0.0, 0.85]]},
        {"id": "sacola", "poli": [[0.355, 0.49], [0.735, 0.47], [0.77, 0.60], [0.92, 0.86], [0.92, 0.93], [0.30, 0.93], [0.335, 0.76]]},
    ],
}
Z_LEITOR = {
    "ref": ("autoatendimento/compra-6/camera-sacola.mp4", 2.0),
    "zonas": [
        {"id": "leitor", "poli": [[0.345, 0.615], [0.645, 0.61], [0.695, 1.0], [0.295, 1.0]]},
        {"id": "cesto", "poli": [[0.0, 0.50], [0.06, 0.475], [0.285, 0.49], [0.30, 0.62], [0.25, 1.0], [0.0, 1.0]]},
    ],
}
Z_CESTO = {
    "ref": ("autoatendimento/compra-1/camera-cesto.mp4", 2.0),
    "zonas": [
        {"id": "cesto", "poli": [[0.30, 0.45], [0.84, 0.435], [0.975, 0.47], [0.99, 0.64], [0.93, 0.70], [0.32, 0.705], [0.29, 0.61]]},
        {"id": "fora_do_fluxo", "poli": [[0.315, 0.705], [0.645, 0.705], [0.655, 0.885], [0.305, 0.885]]},
    ],
}

# Caixas com operador: zona do leitor, balcão e a área restrita do operador.
CAIXAS = {
    "caixa-1": {
        "ref": ("autoatendimento/caixa-1/camera-sacola.mp4", 2.0),
        "zonas": [
            {"id": "leitor", "poli": [[0.385, 0.62], [0.53, 0.555], [0.565, 0.60], [0.56, 0.93], [0.45, 0.97], [0.37, 0.80]]},
            {"id": "operador", "poli": [[0.60, 0.0], [1.0, 0.0], [1.0, 1.0], [0.56, 1.0], [0.56, 0.60]]},
        ],
        "operador": "operador",
    },
    "caixa-2": {
        "ref": ("autoatendimento/caixa-2/camera-sacola.mp4", 2.0),
        "zonas": [
            {"id": "leitor", "poli": [[0.31, 0.60], [0.58, 0.57], [0.61, 0.70], [0.34, 0.75]]},
            {"id": "operador", "poli": [[0.42, 0.12], [0.68, 0.12], [0.68, 0.70], [0.44, 0.72]]},
        ],
        "operador": "operador",
    },
    "caixa-3": {
        "ref": ("autoatendimento/caixa-3/camera-sacola.mp4", 2.0),
        "zonas": [
            {"id": "esteira", "poli": [[0.47, 0.16], [0.62, 0.16], [0.61, 0.52], [0.48, 0.52]]},
            {"id": "leitor", "poli": [[0.475, 0.565], [0.565, 0.565], [0.565, 0.69], [0.47, 0.69]]},
            {"id": "sacola", "poli": [[0.38, 0.70], [0.62, 0.70], [0.62, 0.84], [0.38, 0.84]]},
            {"id": "operador", "poli": [[0.57, 0.36], [0.84, 0.36], [0.86, 0.98], [0.56, 0.98]]},
        ],
        "operador": "operador",
    },
    "caixa-4": {
        "ref": ("autoatendimento/caixa-4/camera-sacola.mp4", 2.0),
        "zonas": [
            {"id": "balcao", "poli": [[0.06, 0.15], [0.95, 0.12], [0.96, 0.47], [0.05, 0.49]]},
            {"id": "leitor", "poli": [[0.64, 0.33], [0.80, 0.32], [0.80, 0.47], [0.64, 0.48]]},
            {"id": "operador", "poli": [[0.03, 0.49], [0.97, 0.47], [0.97, 0.72], [0.03, 0.74]]},
        ],
        "operador": "operador",
    },
}

MONTAGEM = {"sacola": Z_SACOLA, "leitor": Z_LEITOR, "cesto": Z_CESTO}

EPI = {
    "epi-sala-cortes": {"zona": None},
    "epi-cozinha": {"zona": None},
    "epi-acougue": {"zona": None},
    # área de trabalho = atrás do balcão de vidro; quem está no corredor é cliente
    "epi-frios": {"zona": [[0.08, 1.0], [0.62, 0.0], [1.0, 0.0], [1.0, 1.0]]},
}

# --------------------------------------------------------------- rótulos

# Cada caixa desenhada aponta para um rótulo desta tabela (texto, cor e grupo
# do filtro no painel: zonas, pessoas, epi, pdv).
ROTULOS: list[dict] = []
_IDX: dict[str, int] = {}


def rot(texto: str, cor: str, grupo: str, alerta: bool = False) -> int:
    chave = f"{texto}|{grupo}"
    if chave not in _IDX:
        _IDX[chave] = len(ROTULOS)
        ROTULOS.append({"t": texto, "c": cor, "g": grupo, **({"a": 1} if alerta else {})})
    return _IDX[chave]


AZUL, VERDE, VERMELHO, CINZA, AMARELO, ROXO, BRANCO = "#5FD3FF", "#22c55e", "#ff4136", "#a3a3a3", "#f59e0b", "#c084fc", "#e5e7eb"

# --------------------------------------------------------------- modelos

_pose = _mundo = _clip = None


def pose():
    global _pose
    if _pose is None:
        from ultralytics import YOLO
        _pose = YOLO(str(MODELOS / "yolo11m-pose.pt"))
    return _pose


def mundo():
    global _mundo
    if _mundo is None:
        from ultralytics import YOLOWorld
        _mundo = YOLOWorld(str(MODELOS / "yolov8s-worldv2.pt"))
        _mundo.set_classes(ITENS_CLASSES)
    return _mundo


ITENS_CLASSES = ["product package", "bottle", "can", "box", "fruit", "snack bag", "jar", "bread", "carton", "chocolate bar", "lottery ticket", "cigarette pack",
                 "banana", "apple", "toothpaste", "sponge", "deodorant", "detergent bottle", "battery pack", "grocery item"]

PROMPTS = {
    "touca": (
        ["a photo of a person wearing a hairnet", "a photo of a person wearing a white disposable cap", "a photo of a person wearing a white chef hat", "a photo of hair covered by a hair net"],
        ["a photo of a person with bare head and visible hair", "a photo of a person wearing a baseball cap", "a photo of a person wearing a blue cap with a visor", "a photo of a worker wearing a colored uniform cap", "a photo of a person wearing a hood", "a photo of a bald head"],
    ),
    "luva": (
        ["a photo of a hand wearing a disposable glove", "a photo of a hand in a blue nitrile glove", "a photo of a hand in a white latex glove", "a photo of a hand wearing a black rubber glove", "a photo of a hand wearing a green glove"],
        ["a photo of a bare hand with visible skin", "a photo of a bare human hand", "a photo of fingers without gloves"],
    ),
    "avental": (
        ["a photo of a person wearing a white apron", "a photo of a person wearing a butcher apron", "a photo of a worker wearing a plastic apron", "a photo of a person in a white lab coat", "a photo of a cook in a white chef jacket"],
        ["a photo of a person wearing a t-shirt", "a photo of a person wearing a dark jacket", "a photo of a person in casual clothes", "a photo of a person wearing a colored polo shirt"],
    ),
}


class Clip:
    def __init__(self):
        from transformers import CLIPModel, CLIPProcessor
        self.proc = CLIPProcessor.from_pretrained("openai/clip-vit-base-patch16")
        self.mod = CLIPModel.from_pretrained("openai/clip-vit-base-patch16").eval()
        self.txt = {}
        with torch.no_grad():
            for k, (com, sem) in PROMPTS.items():
                t = self.proc(text=com + sem, return_tensors="pt", padding=True)
                e = self.mod.get_text_features(**t)
                e = e if isinstance(e, torch.Tensor) else e.pooler_output
                self.txt[k] = (e / e.norm(dim=-1, keepdim=True), len(com))

    def prob(self, item: str, recortes: list[np.ndarray]) -> list[float]:
        if not recortes:
            return []
        with torch.no_grad():
            ims = self.proc(images=[cv2.cvtColor(r, cv2.COLOR_BGR2RGB) for r in recortes], return_tensors="pt")
            e = self.mod.get_image_features(pixel_values=ims["pixel_values"])
            e = e if isinstance(e, torch.Tensor) else e.pooler_output
            e = e / e.norm(dim=-1, keepdim=True)
            t, n = self.txt[item]
            p = (100 * e @ t.T).softmax(dim=-1)
        return p[:, :n].sum(dim=1).tolist()


def clip() -> Clip:
    global _clip
    if _clip is None:
        _clip = Clip()
    return _clip


# --------------------------------------------------------------- geometria

def iou(a, b) -> float:
    ix = max(0.0, min(a[2], b[2]) - max(a[0], b[0]))
    iy = max(0.0, min(a[3], b[3]) - max(a[1], b[1]))
    inter = ix * iy
    return inter / ((a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - inter + 1e-9)


def dentro(poli, x, y) -> bool:
    return cv2.pointPolygonTest(np.array(poli, dtype=np.float32), (float(x), float(y)), False) >= 0


def caixa_de_pontos(pts, margem_x, margem_y_cima, margem_y_baixo, W, H):
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    x1, x2, y1, y2 = min(xs), max(xs), min(ys), max(ys)
    return [max(0, x1 - margem_x) / W, max(0, y1 - margem_y_cima) / H, min(W, x2 + margem_x) / W, min(H, y2 + margem_y_baixo) / H]


# keypoints COCO: 0 nariz, 1-2 olhos, 3-4 orelhas, 5-6 ombros, 7-8 cotovelos, 9-10 punhos, 11-12 quadris
def partes(box, kp, W, H, kmin=0.45):
    """Cabeça, mãos e tronco a partir da pose (pixels -> 0-1). None se a parte não aparece."""
    x1, y1, x2, y2 = box
    alt = y2 - y1
    vis = lambda i: kp[i][2] >= kmin
    out = {"cabeca": None, "maos": [None, None], "tronco": None}
    rosto = [kp[i] for i in range(5) if vis(i)]
    if len(rosto) >= 2 or (len(rosto) == 1 and (vis(5) or vis(6))):
        ombros = [kp[i] for i in (5, 6) if vis(i)]
        larg_ombro = abs(kp[5][0] - kp[6][0]) if len(ombros) == 2 else 0
        xs = [p[0] for p in rosto]
        s = max(max(xs) - min(xs) if len(rosto) > 1 else 0, larg_ombro * 0.45, alt * 0.10, 14)
        cx, cy = sum(xs) / len(xs), sum(p[1] for p in rosto) / len(rosto)
        out["cabeca"] = [max(0, cx - s * 0.85) / W, max(0, cy - s * 1.25) / H, min(W, cx + s * 0.85) / W, min(H, cy + s * 0.75) / H]
    for lado, (ip, ic) in enumerate(((9, 7), (10, 8))):
        if vis(ip):
            px, py = kp[ip][0], kp[ip][1]
            if vis(ic):
                dx, dy = px - kp[ic][0], py - kp[ic][1]
                ante = math.hypot(dx, dy)
            else:
                dx, dy, ante = 0, alt * 0.05, alt * 0.12
            ante = max(ante, alt * 0.08, 18)
            cx, cy = px + dx * 0.35, py + dy * 0.35
            s = ante * 0.42
            out["maos"][lado] = [max(0, cx - s) / W, max(0, cy - s) / H, min(W, cx + s) / W, min(H, cy + s) / H]
    tr = [kp[i] for i in (5, 6, 11, 12) if vis(i)]
    if len([1 for i in (5, 6) if vis(i)]) == 2 and len(tr) >= 3:
        out["tronco"] = caixa_de_pontos(tr, (x2 - x1) * 0.08, alt * 0.02, alt * 0.06, W, H)
    return out


def recorte(img, b, W, H, min_px=20, acima=0.0, lados=0.0):
    """Recorte da caixa (0-1). acima/lados: margem extra (fração do tamanho) para dar contexto ao CLIP."""
    if acima or lados:
        w, h = b[2] - b[0], b[3] - b[1]
        b = [max(0.0, b[0] - w * lados), max(0.0, b[1] - h * acima), min(1.0, b[2] + w * lados), b[3]]
    px = [int(b[0] * W), int(b[1] * H), int(math.ceil(b[2] * W)), int(math.ceil(b[3] * H))]
    if min(px[2] - px[0], px[3] - px[1]) < min_px:
        return None
    return img[px[1]:px[3], px[0]:px[2]].copy()


# --------------------------------------------------------------- movimento da câmera

class Alinhador:
    """Afim (similaridade) que leva a imagem de referência ao quadro atual."""

    def __init__(self, ref_img):
        self.orb = cv2.ORB_create(2500)
        g = cv2.cvtColor(ref_img, cv2.COLOR_BGR2GRAY)
        self.H0, self.W0 = g.shape
        self.kp0, self.d0 = self.orb.detectAndCompute(g, None)
        self.bf = cv2.BFMatcher(cv2.NORM_HAMMING, crossCheck=True)
        self.ultimo = np.array([[1, 0, 0], [0, 1, 0]], dtype=np.float64)

    def __call__(self, img, mascaras):
        g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        if g.shape != (self.H0, self.W0):
            g = cv2.resize(g, (self.W0, self.H0))
        m = np.full(g.shape, 255, np.uint8)
        for b in mascaras:  # pessoas e mãos mexem: fora da conta
            cv2.rectangle(m, (int(b[0] * self.W0), int(b[1] * self.H0)), (int(b[2] * self.W0), int(b[3] * self.H0)), 0, -1)
        kp, d = self.orb.detectAndCompute(g, m)
        if d is None or self.d0 is None or len(kp) < 40:
            return self.ultimo, False
        pares = sorted(self.bf.match(self.d0, d), key=lambda x: x.distance)[:600]
        if len(pares) < 40:
            return self.ultimo, False
        a = np.float32([self.kp0[p.queryIdx].pt for p in pares])
        b = np.float32([kp[p.trainIdx].pt for p in pares])
        M, inl = cv2.estimateAffinePartial2D(a, b, method=cv2.RANSAC, ransacReprojThreshold=4.0, maxIters=3000, confidence=0.99)
        if M is None or inl is None or inl.sum() < 35:
            return self.ultimo, False
        esc = math.hypot(M[0, 0], M[1, 0])
        if not 0.6 < esc < 1.6:
            return self.ultimo, False
        self.ultimo = M
        return M, True


def ler_quadro(video: Path, t: float):
    cap = cv2.VideoCapture(str(video))
    cap.set(cv2.CAP_PROP_POS_MSEC, t * 1000)
    ok, img = cap.read()
    cap.release()
    return img if ok else None


# --------------------------------------------------------------- suavização e decisão

def suavizar(chaves: list[list], janela: int = 2) -> list[list]:
    """Média móvel centrada nas coordenadas (t, x1, y1, x2, y2, rótulo)."""
    if len(chaves) < 3:
        return chaves
    arr = np.array([k[1:5] for k in chaves], dtype=np.float64)
    ts = np.array([k[0] for k in chaves])
    out = []
    for i, k in enumerate(chaves):
        sel = [j for j in range(max(0, i - janela), min(len(chaves), i + janela + 1)) if abs(ts[j] - ts[i]) <= 0.45]
        w = np.array([1.0 / (1 + abs(j - i)) for j in sel])
        m = (arr[sel] * w[:, None]).sum(0) / w.sum()
        out.append([k[0], *[round(float(v), 4) for v in m], *k[5:]])
    return out


def decidir(amostras: list[tuple[float, float | None]], janela=1.0, alto=0.60, baixo=0.38, min_validas=5, sumir_s=1.5, ficar_s=0.5):
    """Status por instante (com/sem/?) sem decidir por um quadro só.

    Janela causal de `janela` s; média e maioria das amostras válidas;
    histerese (sobe acima de `alto`, desce abaixo de `baixo`); a troca só vale
    depois de se manter por `ficar_s`; sem amostra válida por `sumir_s` vira "?".
    """
    estados = []
    atual, candidato, desde = "?", None, None
    ultimo_valido = -99.0
    for i, (t, p) in enumerate(amostras):
        if p is not None:
            ultimo_valido = t
        jan = [q for (tt, q) in amostras[: i + 1] if t - tt <= janela and q is not None]
        alvo = atual
        if len(jan) >= min_validas:
            media = float(np.mean(jan))
            votos_com = sum(1 for q in jan if q >= 0.5) / len(jan)
            if media >= alto and votos_com > 0.5:
                alvo = "com"
            elif media <= baixo and votos_com < 0.5:
                alvo = "sem"
        elif t - ultimo_valido > sumir_s:
            alvo = "?"
        if alvo != atual:
            if candidato != alvo:
                candidato, desde = alvo, t
            if t - desde >= ficar_s:
                atual, candidato = alvo, None
        else:
            candidato = None
        estados.append(atual)
    return estados


# --------------------------------------------------------------- análise de um vídeo

def analisar(video: Path, tipo: str, montagem: dict | None, passo: int, zona_epi=None, operador_zona: str | None = None):
    """tipo: 'epi' | 'pdv' (caixa com operador) | 'auto' (autoatendimento)."""
    cap = cv2.VideoCapture(str(video))
    fps = cap.get(cv2.CAP_PROP_FPS) or 15
    W, H = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH)), int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    n = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    zonas = montagem["zonas"] if montagem else []
    alin = None
    if montagem:
        rv, rt = montagem["ref"]
        ref = ler_quadro(PUB / rv, rt)
        alin = Alinhador(ref)
    modelo_pose = pose()
    modelo_pose.predictor = None  # rastreador novo para cada vídeo
    usar_itens = tipo in ("pdv", "auto")
    if usar_itens:
        mundo().predictor = None

    pessoas = defaultdict(list)   # id -> [(t, box, kp)]
    itens = defaultdict(list)     # id -> [(t, box, conf)]
    movimento = []                # (t, M 2x3 normalizado)
    imagens = {}                  # t -> img (só EPI, para evidências)
    idx = 0
    while True:
        ok, img = cap.read()
        if not ok:
            break
        if idx % passo:
            idx += 1
            continue
        t = round(idx / fps, 3)
        idx += 1
        r = modelo_pose.track(img, persist=True, tracker="botsort.yaml", device=DISP, conf=0.30, iou=0.6, imgsz=960, verbose=False, classes=[0])[0]
        caixas_pessoas = []
        if r.boxes is not None and r.boxes.id is not None:
            for b, i, k in zip(r.boxes.xyxy.cpu().numpy(), r.boxes.id.cpu().numpy().astype(int), r.keypoints.data.cpu().numpy()):
                pessoas[int(i)].append((t, [float(b[0]), float(b[1]), float(b[2]), float(b[3])], k.tolist()))
                caixas_pessoas.append([b[0] / W, b[1] / H, b[2] / W, b[3] / H])
        if usar_itens:
            ri = mundo().track(img, persist=True, tracker="bytetrack.yaml", device=DISP, conf=0.12, iou=0.5, imgsz=960, verbose=False)[0]
            if ri.boxes is not None and ri.boxes.id is not None:
                for b, i, c, k in zip(ri.boxes.xyxy.cpu().numpy(), ri.boxes.id.cpu().numpy().astype(int), ri.boxes.conf.cpu().numpy(), ri.boxes.cls.cpu().numpy().astype(int)):
                    itens[int(i)].append((t, [float(b[0]), float(b[1]), float(b[2]), float(b[3])], float(c), ITENS_CLASSES[int(k)]))
        if alin is not None:
            M, _ = alin(img, caixas_pessoas)
            # pixels da referência -> pixels do quadro; guardado em 0-1
            Wr, Hr = alin.W0, alin.H0
            S = np.array([[Wr, 0, 0], [0, Hr, 0], [0, 0, 1]], dtype=np.float64)
            Si = np.array([[1 / Wr, 0, 0], [0, 1 / Hr, 0], [0, 0, 1]], dtype=np.float64)
            M3 = np.vstack([M, [0, 0, 1]])
            Mn = (Si @ M3 @ S)[:2]
            movimento.append((t, Mn))
        if tipo == "epi":
            imagens[t] = img
        if idx % 150 == 1:
            print(f"   {video.parent.name}/{video.name} {t:.1f}s / {n / fps:.1f}s · {len(pessoas)} pessoas · {len(itens)} itens", flush=True)
    cap.release()
    return {"W": W, "H": H, "fps": fps, "dur": n / fps, "pessoas": pessoas, "itens": itens, "mov": movimento, "zonas": zonas, "imagens": imagens}


CACHE = Path(__file__).resolve().parent / "cache"


def analisar_com_cache(video: Path, tipo: str, montagem, passo: int, chave: str, usar_cache: bool):
    """Detecções brutas guardadas em motor/cache (fora do Git) para ajustar regras sem reprocessar o vídeo."""
    import pickle
    arq = CACHE / f"{chave}.pkl"
    if usar_cache and arq.exists():
        A = pickle.loads(arq.read_bytes())
        A["zonas"] = montagem["zonas"] if montagem else []
        return A
    A = analisar(video, tipo, montagem, passo)
    CACHE.mkdir(exist_ok=True)
    arq.write_bytes(pickle.dumps({k: (dict(v) if isinstance(v, defaultdict) else v) for k, v in A.items() if k != "imagens"}))
    return A


def zonas_no_tempo(A):
    """Movimento da câmera suavizado (mediana de 1 s) em quadros-chave a cada 0,5 s."""
    if not A["mov"]:
        return []
    ts = np.array([m[0] for m in A["mov"]])
    Ms = np.array([m[1].reshape(-1) for m in A["mov"]])
    chaves = []
    t = 0.0
    while t <= ts[-1] + 1e-6:
        sel = np.abs(ts - t) <= 0.5
        if sel.any():
            m = np.median(Ms[sel], axis=0)
            chaves.append([round(t, 2), *[round(float(v), 4) for v in m]])
        t += 0.5
    # câmera parada: um quadro só
    if chaves and all(np.allclose(c[1:], chaves[0][1:], atol=0.004) for c in chaves):
        return [chaves[0]] if not np.allclose(chaves[0][1:], [1, 0, 0, 0, 1, 0], atol=0.004) else []
    return chaves


def mover(poli, M):
    return [[M[0] * x + M[1] * y + M[2], M[3] * x + M[4] * y + M[5]] for x, y in poli]


def zona_no_instante(A, t):
    if not A["mov"]:
        return None
    i = min(range(len(A["mov"])), key=lambda j: abs(A["mov"][j][0] - t))
    return A["mov"][i][1].reshape(-1).tolist()


# --------------------------------------------------------------- PDV e autoatendimento

NOME_ZONA = {"leitor": "Área de leitura", "sacola": "Sacolas", "cesto": "Cesto", "balcao": "Balcão", "fora_do_fluxo": "Fora do fluxo", "operador": "Área do operador", "esteira": "Esteira", "area_trabalho": "Área de trabalho"}


def montar_pdv(A, tipo: str, operador_zona: str | None):
    W, H = A["W"], A["H"]
    trilhas = []
    zonas_por_id = {z["id"]: z["poli"] for z in A["zonas"]}
    r_op = rot("Operador", AZUL, "pessoas")
    r_cli = rot("Cliente", AMARELO, "pessoas")
    r_mao = rot("Mão", ROXO, "pdv")
    r_item = rot("Item", BRANCO, "pdv")
    r_item_leitor = rot("Item no leitor", AZUL, "pdv")
    r_item_sacola = rot("Item na sacola", VERDE, "pdv")
    r_item_cesto = rot("Item no cesto", VERDE, "pdv")
    r_item_fora = rot("Item fora do fluxo", AMARELO, "pdv")
    maos_por_t = defaultdict(list)

    def zona_do_ponto(t, x, y):
        M = zona_no_instante(A, t)
        for zid, poli in zonas_por_id.items():
            p = mover(poli, M) if M else poli
            if dentro(p, x, y):
                return zid
        return None

    for pid, obs in pessoas_validas(A["pessoas"], A["dur"]):
        votos = []
        chaves = []
        maos = [[], []]
        for t, b, kp in obs:
            bn = [b[0] / W, b[1] / H, b[2] / W, b[3] / H]
            if operador_zona and operador_zona in zonas_por_id:
                cx, cy = (bn[0] + bn[2]) / 2, (bn[1] + bn[3]) / 2
                votos.append(zona_do_ponto(t, cx, cy) == operador_zona)
            chaves.append([t, *bn])
            pt = partes(b, kp, W, H)
            for lado in (0, 1):
                if pt["maos"][lado]:
                    maos[lado].append([t, *pt["maos"][lado]])
                    maos_por_t[t].append(pt["maos"][lado])
        papel = r_op if votos and sum(votos) / len(votos) >= 0.5 else r_cli
        if tipo == "auto":
            papel = r_cli
        trilhas.append({"id": f"p{pid}", "k": [[*k, papel] for k in suavizar(chaves)]})
        for lado in (0, 1):
            if len(maos[lado]) >= 3:
                trilhas.append({"id": f"p{pid}m{lado}", "pai": f"p{pid}", "k": [[*k, r_mao] for k in suavizar(maos[lado], 1)]})

    # itens: perto de uma mão ou dentro de uma zona; trilha curta é ruído
    for iid, obs in A["itens"].items():
        if len(obs) < 4:
            continue
        chaves = []
        for t, b, c, *_ in obs:
            bn = [b[0] / W, b[1] / H, b[2] / W, b[3] / H]
            area = (bn[2] - bn[0]) * (bn[3] - bn[1])
            if area > 0.12 or area < 0.0006:
                continue
            cx, cy = (bn[0] + bn[2]) / 2, (bn[1] + bn[3]) / 2
            z = zona_do_ponto(t, cx, cy)
            perto_mao = any(iou(bn, m) > 0.02 or (abs((m[0] + m[2]) / 2 - cx) < (bn[2] - bn[0]) * 0.8 + 0.03 and abs((m[1] + m[3]) / 2 - cy) < (bn[3] - bn[1]) * 0.8 + 0.03) for m in maos_por_t.get(t, []))
            if z in (None, "operador") and not perto_mao:
                continue
            r = {"leitor": r_item_leitor, "sacola": r_item_sacola, "cesto": r_item_cesto, "fora_do_fluxo": r_item_fora}.get(z or "", r_item)
            chaves.append([t, *bn, r])
        if len(chaves) < 4:
            continue
        # fatias contínuas (buraco > 0,6 s quebra a trilha)
        fatia = [chaves[0]]
        partes_trilha = []
        for k in chaves[1:]:
            if k[0] - fatia[-1][0] > 0.6:
                partes_trilha.append(fatia)
                fatia = []
            fatia.append(k)
        partes_trilha.append(fatia)
        for j, f in enumerate(partes_trilha):
            if len(f) >= 4:
                trilhas.append({"id": f"i{iid}" + (f"-{j}" if j else ""), "k": suavizar(f, 1)})
    return trilhas


def pessoas_validas(pessoas, dur):
    """Trilha de pessoa com pelo menos 0,6 s (ou 4 quadros): o resto é ruído."""
    for pid, obs in sorted(pessoas.items()):
        if len(obs) >= 4 and obs[-1][0] - obs[0][0] >= 0.5:
            yield pid, obs


# --------------------------------------------------------------- EPI

def cabeca_encoberta(cab, t, pid, por_t, W, H):
    """Cabeça cortada na borda de cima ou atrás de outra pessoa mais perto da câmera:
    a amostra não vale (nem com nem sem touca) para não gerar alerta falso."""
    if cab[1] <= 0.004:
        return True
    hx1, hy1, hx2, hy2 = cab[0] * W, cab[1] * H, cab[2] * W, cab[3] * H
    area = max(1.0, (hx2 - hx1) * (hy2 - hy1))
    meu = next((b for q, b in por_t.get(t, []) if q == pid), None)
    for q, b in por_t.get(t, []):
        if q == pid or meu is None or b[3] <= meu[3]:
            continue  # só quem está mais perto da câmera (pé mais embaixo) encobre
        ix = max(0.0, min(hx2, b[2]) - max(hx1, b[0]))
        iy = max(0.0, min(hy2, b[3]) - max(hy1, b[1]))
        if ix * iy / area > 0.25:
            return True
    return False


def montar_epi(A, zona):
    W, H = A["W"], A["H"]
    por_t = {}
    for q, obs in A["pessoas"].items():
        for t, b, _ in obs:
            por_t.setdefault(t, []).append((q, b))
    c = clip()
    r_pes = rot("Pessoa", BRANCO, "pessoas")
    R = {
        "touca": {"com": rot("Touca ✓", VERDE, "epi"), "sem": rot("Touca ✗", VERMELHO, "epi", True), "?": rot("Touca ?", CINZA, "epi")},
        "luva": {"com": rot("Luva ✓", VERDE, "epi"), "sem": rot("Luva ✗", VERMELHO, "epi"), "?": None},
        "avental": {"com": rot("Avental ✓", VERDE, "epi"), "sem": rot("Avental ✗", VERMELHO, "epi"), "?": None},
    }
    trilhas, resumo = [], []
    for pid, obs in pessoas_validas(A["pessoas"], A["dur"]):
        if zona is not None:
            pes = [o for o in obs if dentro(zona, (o[1][0] + o[1][2]) / 2 / W, o[1][3] / H)]
            if len(pes) < max(4, len(obs) * 0.5):
                continue
        corpo, cab, maos, tronco = [], [], [[], []], []
        p_touca, p_luva, p_avental = [], [], []
        for t, b, kp in obs:
            img = A["imagens"][t]
            bn = [b[0] / W, b[1] / H, b[2] / W, b[3] / H]
            corpo.append([t, *bn])
            pt = partes(b, kp, W, H)
            if pt["cabeca"] and not cabeca_encoberta(pt["cabeca"], t, pid, por_t, W, H):
                # média do recorte justo (cabeça) com um largo (gorro alto inteiro + contexto):
                # o justo corta o topo de gorros altos; o largo sozinho pega a cabeça vizinha
                rc = recorte(img, pt["cabeca"], W, H, 18)
                rl = recorte(img, pt["cabeca"], W, H, 18, acima=0.8, lados=0.4)
                pr = c.prob("touca", [rc, rl]) if rc is not None else None
                p_touca.append((t, float(np.mean(pr)) if pr else None, pt["cabeca"]))
            else:
                p_touca.append((t, None, None))
            pl = []
            for lado in (0, 1):
                m = pt["maos"][lado]
                if m:
                    rc = recorte(img, m, W, H, 16)
                    pr = c.prob("luva", [rc])[0] if rc is not None else None
                    maos[lado].append((t, pr, m))
                    if pr is not None:
                        pl.append(pr)
                else:
                    maos[lado].append((t, None, None))
            p_luva.append((t, float(np.mean(pl)) if pl else None))
            if pt["tronco"]:
                rc = recorte(img, pt["tronco"], W, H, 24)
                p_avental.append((t, c.prob("avental", [rc])[0] if rc is not None else None, pt["tronco"]))
            else:
                p_avental.append((t, None, None))

        st_touca = decidir([(t, p) for t, p, _ in p_touca])
        st_luva = decidir(p_luva, alto=0.62, baixo=0.35)
        st_avental = decidir([(t, p) for t, p, _ in p_avental], alto=0.62, baixo=0.38)

        trilhas.append({"id": f"p{pid}", "k": [[*k, r_pes] for k in suavizar(corpo)]})
        # cabeça: caixa só quando a cabeça aparece; o rótulo usa o status decidido
        ultimo = None
        kc = []
        for (t, p, bx), s in zip(p_touca, st_touca):
            if bx is None and ultimo is not None and t - ultimo[0] <= 0.6:
                bx = ultimo[1]
            if bx is not None:
                kc.append([t, *bx, R["touca"][s]])
                if p is not None:
                    ultimo = (t, bx)
        if len(kc) >= 3:
            trilhas.append({"id": f"p{pid}c", "pai": f"p{pid}", "k": suavizar(kc, 1)})
        for lado in (0, 1):
            km = [[t, *bx, R["luva"][s]] for (t, p, bx), s in zip(maos[lado], st_luva) if bx is not None and R["luva"][s] is not None]
            if len(km) >= 3:
                trilhas.append({"id": f"p{pid}m{lado}", "pai": f"p{pid}", "k": suavizar(km, 1)})
        ka = [[t, *bx, R["avental"][s]] for (t, p, bx), s in zip(p_avental, st_avental) if bx is not None and R["avental"][s] is not None]
        if len(ka) >= 3:
            trilhas.append({"id": f"p{pid}a", "pai": f"p{pid}", "k": suavizar(ka, 1)})
        resumo.append({"pid": pid, "obs": obs, "touca": list(zip([o[0] for o in obs], st_touca)), "luva": st_luva, "avental": st_avental, "p_touca": p_touca, "cabecas": p_touca})
    return trilhas, resumo


ALERTA_APOS_S = 1.5  # "sem touca" mantido por pelo menos isto vira alerta


def sobre_menor(a, b):
    """Interseção sobre a área da caixa menor (uma trilha curta dentro da outra)."""
    ix = max(0.0, min(a[2], b[2]) - max(a[0], b[0]))
    iy = max(0.0, min(a[3], b[3]) - max(a[1], b[1]))
    menor = min((a[2] - a[0]) * (a[3] - a[1]), (b[2] - b[0]) * (b[3] - b[1]))
    return ix * iy / menor if menor > 0 else 0.0


def alertas_epi(resumo):
    alertas = []
    for r in resumo:
        ini = None
        for t, s in r["touca"]:
            if s == "sem":
                ini = t if ini is None else ini
                if t - ini >= ALERTA_APOS_S:
                    b = next(o[1] for o in r["obs"] if o[0] == t)
                    alertas.append((t, r["pid"], b))
                    break
            else:
                ini = None
    # mesma pessoa partida em duas trilhas: alerta no mesmo lugar em até 3 s é o mesmo
    unicos = []
    for a in sorted(alertas):
        if not any(abs(a[0] - u[0]) <= 3 and (iou(a[2], u[2]) > 0.3 or sobre_menor(a[2], u[2]) > 0.5) for u in unicos):
            unicos.append(a)
    return unicos


# --------------------------------------------------------------- desenho (evidências)

def desenhar(img, trilhas, t, W, H, destaque=None):
    """Mesma aparência do painel: caixa fina colorida, rótulo com fundo da cor."""
    out = img.copy()
    for tr in trilhas:
        k = chave_em(tr["k"], t)
        if not k:
            continue
        r = ROTULOS[k[5]]
        cor = tuple(int(r["c"][i:i + 2], 16) for i in (5, 3, 1))
        x1, y1, x2, y2 = int(k[1] * W), int(k[2] * H), int(k[3] * W), int(k[4] * H)
        esp = 3 if (destaque and tr["id"] == destaque) else 2
        cv2.rectangle(out, (x1, y1), (x2, y2), cor, esp)
        txt = r["t"].replace("✓", "OK").replace("✗", "X")
        (tw, th), _ = cv2.getTextSize(txt, cv2.FONT_HERSHEY_SIMPLEX, 0.45, 1)
        cv2.rectangle(out, (x1, max(0, y1 - th - 6)), (x1 + tw + 6, y1), cor, -1)
        cv2.putText(out, txt, (x1 + 3, y1 - 4), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (0, 0, 0) if r["c"] in (VERDE, AMARELO, AZUL, BRANCO, CINZA) else (255, 255, 255), 1, cv2.LINE_AA)
    return out


def chave_em(k, t, tol=0.3):
    best = None
    for c in k:
        if abs(c[0] - t) <= tol and (best is None or abs(c[0] - t) < abs(best[0] - t)):
            best = c
    return best


def gravar_jpg(caminho: Path, img, q=85):
    caminho.parent.mkdir(parents=True, exist_ok=True)
    caminho.write_bytes(cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, q])[1].tobytes())


# --------------------------------------------------------------- saída

def salvar_demarcacao(destino: Path, A, trilhas, extra=None):
    zonas = [{"id": z["id"], "nome": NOME_ZONA.get(z["id"], z["id"]), "poli": z["poli"]} for z in A["zonas"]]
    usados = sorted({k[5] for tr in trilhas for k in tr["k"]})
    mapa = {o: n for n, o in enumerate(usados)}
    for tr in trilhas:
        for k in tr["k"]:
            k[5] = mapa[k[5]]
            k[0] = round(k[0], 3)
    dados = {
        "v": 1,
        "largura": A["W"],
        "altura": A["H"],
        "passo": round(1 / analise_fps(A), 3),
        "rotulos": [ROTULOS[o] for o in usados],
        "zonas": zonas,
        "mov": zonas_no_tempo(A),
        "trilhas": trilhas,
        **(extra or {}),
    }
    destino.write_text(json.dumps(dados, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"   -> {destino.relative_to(RAIZ)}: {len(trilhas)} trilhas, {sum(len(t['k']) for t in trilhas)} caixas, {destino.stat().st_size // 1024} KB", flush=True)


def analise_fps(A):
    ts = sorted({o[0] for obs in A["pessoas"].values() for o in obs} | {o[0] for obs in A["itens"].values() for o in obs})
    if len(ts) < 2:
        return A["fps"]
    return 1 / float(np.median(np.diff(ts)))


def processar_epi(nome: str):
    pasta = PUB / "epi" / nome
    print(f"[{nome}]", flush=True)
    A = analisar(pasta / "video.mp4", "epi", None, passo=1)
    zona = EPI[nome]["zona"]
    if zona:
        A["zonas"] = [{"id": "area_trabalho", "poli": zona}]
    trilhas, resumo = montar_epi(A, zona)
    alertas = alertas_epi(resumo)
    W, H = A["W"], A["H"]

    # dados.json do painel (quadros, pessoas e alertas) refeitos com as regras novas
    dados = json.loads((pasta / "dados.json").read_text())
    quadros = defaultdict(list)
    pessoas_saida = []
    for r in resumo:
        st = dict(r["touca"])
        for t, b, kp in r["obs"]:
            bn = [round(b[0] / W, 4), round(b[1] / H, 4), round(b[2] / W, 4), round(b[3] / H, 4)]
            cab = next((c for (tt, p, c) in r["cabecas"] if tt == t and c), None)
            quadros[t].append({"id": r["pid"], "b": bn, "c": [round(v, 4) for v in cab] if cab else bn, "s": st[t]})
        sts = [s for _, s in r["touca"] if s != "?"]
        final = max(set(sts), key=sts.count) if sts else "?"
        probs = [p for _, p, _ in r["p_touca"] if p is not None]
        pessoas_saida.append({"id": r["pid"], "ini": r["obs"][0][0], "fim": r["obs"][-1][0], "status": final, "prob": round(float(np.mean(probs)), 3) if probs else 0, "amostras": len(probs)})
    dados["quadros"] = [{"t": t, "p": quadros[t]} for t in sorted(quadros)]
    dados["pessoas"] = pessoas_saida

    ev = pasta / "evidencias"
    for f in ev.glob("*.jpg"):
        f.unlink()
    alertas_saida = []
    for n, (t, pid, b) in enumerate(alertas, 1):
        aid = f"E{n:02d}"
        img = A["imagens"][t]
        gravar_jpg(ev / f"{aid}.jpg", desenhar(img, trilhas, t, W, H, destaque=f"p{pid}c"))
        x1, y1, x2, y2 = int(b[0]), int(b[1]), int(b[2]), int(b[3])
        rec = img[max(0, y1 - 10):min(H, y1 + int((y2 - y1) * 0.6)), max(0, x1 - 10):min(W, x2 + 10)]
        if rec.size:
            rec = cv2.resize(rec, (max(1, int(rec.shape[1] * 240 / max(rec.shape[0], 1))), 240))
        gravar_jpg(ev / f"{aid}-pessoa.jpg", rec if rec.size else img)
        alertas_saida.append({"id": aid, "t": round(t, 2), "pessoa": pid, "caixa": [round(b[0] / W, 4), round(b[1] / H, 4), round(b[2] / W, 4), round(b[3] / H, 4)], "quadro": f"{aid}.jpg", "recorte": f"{aid}-pessoa.jpg", "prob": next(p["prob"] for p in pessoas_saida if p["id"] == pid), "trilha": f"p{pid}c"})
    dados["alertas"] = alertas_saida
    dados["motor"] = {"detector": "yolo11m-pose + BoT-SORT", "classificador": "openai/clip-vit-base-patch16", "fps_analise": round(analise_fps(A), 2), "janela_s": 1.0, "alerta_apos_s": ALERTA_APOS_S, "prob_sem": 0.40, "prob_com": 0.60}
    (pasta / "dados.json").write_text(json.dumps(dados, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    salvar_demarcacao(pasta / "demarcacao.json", A, trilhas, {"eventos": [{"id": a["id"], "t": a["t"], "trilha": a["trilha"], "texto": "Sem touca"} for a in alertas_saida]})
    print(f"   alertas: {[(a['id'], a['t']) for a in alertas_saida]}", flush=True)


USAR_CACHE = os.environ.get("BZ_CACHE") == "1"


def montagem_de(cid: str, papel: str):
    if cid in CAIXAS:
        return CAIXAS[cid]
    return MONTAGEM[{"sacola": "leitor" if cid == "compra-6" else "sacola"}.get(papel, papel)]


def so_analisar(cid: str):
    pasta = PUB / "autoatendimento" / cid
    dados = json.loads((pasta / "dados.json").read_text())
    for cam in dados["cameras"]:
        print(f"[{cid}/{cam['papel']}] análise", flush=True)
        analisar_com_cache(pasta / f"camera-{cam['papel']}.mp4", "pdv" if cid in CAIXAS else "auto", montagem_de(cid, cam["papel"]), 2, f"{cid}-{cam['papel']}", False)


def processar_compra(cid: str):
    pasta = PUB / "autoatendimento" / cid
    dados = json.loads((pasta / "dados.json").read_text())
    operador = cid in CAIXAS
    print(f"[{cid}] {'caixa com operador' if operador else 'autoatendimento'}", flush=True)
    for cam in dados["cameras"]:
        video = pasta / f"camera-{cam['papel']}.mp4"
        mont = montagem_de(cid, cam["papel"])
        A = analisar_com_cache(video, "pdv" if operador else "auto", mont, 2, f"{cid}-{cam['papel']}", USAR_CACHE)
        trilhas = [tr for tr in montar_pdv(A, "pdv" if operador else "auto", mont.get("operador")) if not tr["id"].startswith("i")]
        import produtos as P
        res = P.processar(A, dados, cid, cam["papel"], operador, video, pasta)
        trilhas += res["trilhas"]
        eventos = res["eventos"]
        # cada divergência do painel é ligada à irregularidade que o motor detectou
        divs = [d for d in dados["divergencias"] if d["camera"] == cam["papel"]]
        for d in divs:
            tc = float(d["detalhes"].get("t_camera", d["t"]))
            compat = P.DE_DIVERGENCIA.get(d["tipo"], ())
            cand = [e for e in eventos if not e.get("div") and e["codigo"] in compat and tc - 3.0 <= e["t"] <= tc + 6.0]
            if not cand and d["tipo"] == "ITEM_FORA_DO_FLUXO":
                cand = [e for e in eventos if not e.get("div") and e["codigo"] in compat and tc - 3.0 <= e["t"] <= float(d["detalhes"].get("saiu_t", tc + 60))]
            if cand:
                e = min(cand, key=lambda e: abs(e["t"] - tc))
                e["div"] = d["id"]
            else:
                print(f"   AVISO {d['id']} {d['tipo']} @ {tc:.1f}s sem irregularidade do motor: caixa fixa", flush=True)
                cod = compat[0] if compat else "NAO_REGISTRADO"
                e = {"id": d["id"], "codigo": cod, "t": round(tc, 2), "ini": round(tc, 2), "fim": round(tc + 3.0, 2), "trilha": None, "pessoa": None, "zona": P.IRREG[cod][1], "caixa": d.get("caixa"), "texto": P.IRREG[cod][0], "div": d["id"]}
                eventos.append(e)
            e["id"] = d["id"]
            d["irregularidade"] = {"codigo": e["codigo"], "texto": e["texto"], "t": e["t"], "produto": e["trilha"]}
        # a mesma divergência vista também por esta câmera (tempo da compra = tempo desta câmera)
        for d in dados["divergencias"]:
            if d["camera"] == cam["papel"]:
                continue
            compat = P.DE_DIVERGENCIA.get(d["tipo"], ())
            cand = [e for e in eventos if not e.get("div") and e["codigo"] in compat and float(d["t"]) - 3.0 <= e["t"] <= float(d["t"]) + 6.0]
            if cand:
                e = min(cand, key=lambda e: abs(e["t"] - float(d["t"])))
                e["div"] = e["id"] = d["id"]
        for e in eventos:
            if not e.get("div"):
                print(f"   NOVA {e['codigo']} @ {e['t']}s ({e['texto']}) produto={e['trilha']}", flush=True)
        eventos.sort(key=lambda e: e["t"])
        res["eventos_divs"] = {e["div"]: e for e in eventos if e.get("div") and any(d["id"] == e["div"] for d in divs)}
        # replay: clipe limpo de 10 s (sem retângulo gravado na imagem) e foto do
        # momento com a demarcação completa; o painel desenha as marcas por cima do clipe
        for d in divs:
            ev = res["eventos_divs"][d["id"]]
            tc = float(d["detalhes"].get("t_camera", d["t"]))
            # o clipe mostra o momento em que o produto fica vermelho (e o que veio antes)
            ini = max(0.0, round(ev["t"] - 6.0 if ev["t"] - tc > 3.5 else min(tc - 6.0, ev["t"] - 3.0), 2))
            d["clipe_ini"] = ini
            if d.get("clipe"):
                clipe_limpo(video, pasta / "clipes" / d["clipe"], ini, 10.0)
            if d.get("quadro"):
                img = ler_quadro(video, ev["t"])
                if img is not None:
                    out = desenhar(img, trilhas, ev["t"], A["W"], A["H"], destaque=ev["trilha"])
                    if d.get("caixa") and not ev["trilha"]:
                        x1, y1, x2, y2 = d["caixa"]
                        cv2.rectangle(out, (int(x1 * A["W"]), int(y1 * A["H"])), (int(x2 * A["W"]), int(y2 * A["H"])), (54, 65, 255), 3)
                    gravar_jpg(pasta / "evidencias" / d["quadro"], out)
                    # recorte do produto/pessoa destacado
                    cx = ev.get("caixa")
                    if cx:
                        H0, W0 = img.shape[:2]
                        w, h = cx[2] - cx[0], cx[3] - cx[1]
                        rc = recorte(img, [max(0, cx[0] - w * 0.4), max(0, cx[1] - h * 0.4), min(1, cx[2] + w * 0.4), min(1, cx[3] + h * 0.4)], W0, H0, 8)
                        if rc is not None:
                            nome = d["quadro"].replace(".jpg", "-produto.jpg")
                            gravar_jpg(pasta / "evidencias" / nome, cv2.resize(rc, (max(1, int(rc.shape[1] * 240 / rc.shape[0])), 240)))
                            d["recorte_produto"] = nome
        # zonas no formato do painel (com contorno preciso) também no dados.json
        cam["zonas"] = [{"id": z["id"], "poli": z["poli"]} for z in mont["zonas"]]
        salvar_demarcacao(pasta / f"demarcacao-{cam['papel']}.json", A, trilhas, {"eventos": eventos, "contagem": res["contagem"]})
    (pasta / "dados.json").write_text(json.dumps(dados, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def clipe_limpo(video: Path, destino: Path, ini: float, dur: float):
    import subprocess
    destino.parent.mkdir(parents=True, exist_ok=True)
    tmp = destino.with_suffix(".tmp.mp4")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{ini:.3f}", "-i", str(video), "-t", f"{dur:.3f}", "-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(tmp)], check=True)
    tmp.replace(destino)


def main():
    alvos = sys.argv[1:] or ["epi", "caixas"]
    for a in alvos:
        if a == "epi":
            for n in EPI:
                processar_epi(n)
        elif a == "caixas":
            for p in sorted((PUB / "autoatendimento").iterdir()):
                if (p / "dados.json").exists():
                    processar_compra(p.name)
        elif a == "cache":
            for p in sorted((PUB / "autoatendimento").iterdir()):
                if (p / "dados.json").exists():
                    so_analisar(p.name)
        elif a in EPI:
            processar_epi(a)
        else:
            processar_compra(a)


if __name__ == "__main__":
    main()
