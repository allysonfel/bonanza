"""Prévia da demarcação: desenha demarcacao*.json sobre o vídeo, com a mesma
interpolação do painel, e grava uma folha de quadros (JPG) ou um MP4.

Uso: python motor/previa.py <video.mp4> <demarcacao.json> <saida.jpg|.mp4> [t1 t2 ...]
"""

from __future__ import annotations

import json
import sys

import cv2
import numpy as np


def interp(k, t, buraco=0.6):
    if not k or t < k[0][0] - 0.05 or t > k[-1][0] + 0.05:
        return None
    lo, hi = 0, len(k) - 1
    while lo < hi:
        m = (lo + hi + 1) // 2
        if k[m][0] <= t:
            lo = m
        else:
            hi = m - 1
    a = k[lo]
    b = k[lo + 1] if lo + 1 < len(k) else None
    if b is None or b[0] - a[0] > buraco:
        return a if abs(t - a[0]) <= 0.15 else None
    f = (t - a[0]) / (b[0] - a[0]) if b[0] > a[0] else 0
    return [t, *[a[i] + (b[i] - a[i]) * f for i in range(1, 5)], a[5] if f < 0.5 else b[5]]


def mov_em(mov, t):
    if not mov:
        return None
    if t <= mov[0][0]:
        return mov[0][1:]
    for a, b in zip(mov, mov[1:]):
        if a[0] <= t <= b[0]:
            f = (t - a[0]) / (b[0] - a[0])
            return [a[i] + (b[i] - a[i]) * f for i in range(1, 7)]
    return mov[-1][1:]


def cor(h):
    return tuple(int(h[i:i + 2], 16) for i in (5, 3, 1))


def desenhar(img, D, t):
    H, W = img.shape[:2]
    out = img.copy()
    M = mov_em(D.get("mov"), t)
    for z in D["zonas"]:
        pts = [(M[0] * x + M[1] * y + M[2], M[3] * x + M[4] * y + M[5]) if M else (x, y) for x, y in z["poli"]]
        p = np.array([[int(x * W), int(y * H)] for x, y in pts], np.int32)
        cv2.polylines(out, [p], True, (255, 211, 95), 2, cv2.LINE_AA)
        cv2.putText(out, z["nome"], (int(min(x for x, _ in pts) * W) + 4, int(min(y for _, y in pts) * H) + 16), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (255, 211, 95), 1, cv2.LINE_AA)
    for tr in D["trilhas"]:
        k = interp(tr["k"], t)
        if not k:
            continue
        r = D["rotulos"][int(k[5])]
        c = cor(r["c"])
        x1, y1, x2, y2 = int(k[1] * W), int(k[2] * H), int(k[3] * W), int(k[4] * H)
        cv2.rectangle(out, (x1, y1), (x2, y2), c, 2)
        txt = r["t"].replace("✓", "OK").replace("✗", "X") + ("" if "pai" in tr else f" #{tr['id']}")
        (tw, th), _ = cv2.getTextSize(txt, cv2.FONT_HERSHEY_SIMPLEX, 0.42, 1)
        cv2.rectangle(out, (x1, max(0, y1 - th - 6)), (x1 + tw + 6, y1), c, -1)
        cv2.putText(out, txt, (x1 + 3, y1 - 4), cv2.FONT_HERSHEY_SIMPLEX, 0.42, (0, 0, 0), 1, cv2.LINE_AA)
    cv2.putText(out, f"{t:.2f}s", (8, H - 10), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 255, 255), 2)
    return out


def main():
    video, dem, saida = sys.argv[1:4]
    D = json.load(open(dem))
    cap = cv2.VideoCapture(video)
    fps = cap.get(cv2.CAP_PROP_FPS)
    n = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    if saida.endswith(".mp4"):
        W, H = int(cap.get(3)), int(cap.get(4))
        vw = cv2.VideoWriter(saida, cv2.VideoWriter_fourcc(*"mp4v"), fps, (W, H))
        i = 0
        while True:
            ok, img = cap.read()
            if not ok:
                break
            vw.write(desenhar(img, D, i / fps))
            i += 1
        vw.release()
        return
    ts = [float(x) for x in sys.argv[4:]] or list(np.linspace(0.5, n / fps - 0.5, 8))
    ims = []
    for t in ts:
        cap.set(cv2.CAP_PROP_POS_MSEC, t * 1000)
        ok, img = cap.read()
        if ok:
            im = desenhar(img, D, t)
            s = 640 / im.shape[1]
            ims.append(cv2.resize(im, (640, int(im.shape[0] * s))))
    h = max(i.shape[0] for i in ims)
    linhas = [np.hstack([np.pad(a, ((0, h - a.shape[0]), (0, 0), (0, 0))) for a in ims[j:j + 2]] + ([np.zeros((h, 640, 3), np.uint8)] if len(ims[j:j + 2]) == 1 else [])) for j in range(0, len(ims), 2)]
    cv2.imwrite(saida, np.vstack(linhas), [cv2.IMWRITE_JPEG_QUALITY, 80])


if __name__ == "__main__":
    main()
