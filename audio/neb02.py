"""Som de A Neblina #2 (o público votou ABRIR): trilha de suspense + efeitos, vozes intocadas.
uso (na pasta audio):  ..\\.venv\\Scripts\\python.exe neb02.py   ->  out/neb02/mix_bruto.wav (normalizar depois com ffmpeg)"""
import os
import numpy as np
from dsp import SR, ns, rng, lp, hp, bp, pan, st, place, fades, colored, read_wav, write_wav
import sfx_gen as G

import json, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# pasta das vozes do Gemini (voice.wav + lines.json); no GitHub vem como argumento
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "out", "neb02g")
# Os tempos abaixo estão na "coreografia" (1ª gravação). W() leva cada um para o vídeo final, igual ao warp de
# src/videos/neblina-p02/story.ts: o começo de cada fala na voz final liga ao começo da mesma fala na coreografia.
_fin = json.load(open(os.path.join(OUT, "lines.json"), encoding="utf-8"))
_cen = json.load(open(os.path.join(ROOT, "src", "videos", "neblina-p02", "lines_cena.json"), encoding="utf-8"))
assert len(_fin) == len(_cen), "o número de falas mudou: refaça a coreografia"
ANCH = [(0, 0)] + [(a["t0"], b["t0"]) for a, b in zip(_fin[1:], _cen[1:])] + [(_fin[-1]["t1"], _cen[-1]["t1"]), (_fin[-1]["t1"] + 1.1, 56.2)]
def W(s):
    if s <= 0: return s
    for (a1, b1), (a2, b2) in zip(ANCH, ANCH[1:]):
        if s <= b2: return a1 + (s - b1) / (b2 - b1) * (a2 - a1)
    return ANCH[-1][0] + (s - ANCH[-1][1])
DUR = round((W(56.2) + 4.6) * 30) / 30      # igual ao TOTAL_FINAL do vídeo
N = ns(DUR)
_place = place
def place(buf, x, t, gain=1.0):  # noqa: F811 — todo efeito é posto no tempo do vídeo final
    return _place(buf, x, W(t), gain)

POLL = 56.2

def norm(x, peak=1.0):
    m = np.max(np.abs(x)) or 1.0
    return x * (peak / m)
def env_ad(n, a, d):
    t = np.arange(n) / SR
    return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / d)
def tone(f, dur, harm=(1, .5, .25), dec=0.5, att=0.004):
    n = ns(dur); t = np.arange(n) / SR
    return sum(a * np.sin(2 * np.pi * f * (k + 1) * t) for k, a in enumerate(harm)) * env_ad(n, att, dec)
m2f = lambda m: 440 * 2 ** ((m - 69) / 12)

# ------------------------------------------------------------------ trilha: colchão grave que sobe de tensão
mus = np.zeros((2, N))
def pad(t0, dur, midis, g, att=1.0):
    dur = W(t0 + dur) - W(t0)  # o colchão estica junto com as falas
    n = ns(dur); tt = np.arange(n) / SR
    env = np.minimum(1, tt / att) * np.minimum(1, (dur - tt) / 0.8)
    for m in midis:
        f = m2f(m)
        x = (np.sin(2 * np.pi * f * tt) + 0.35 * np.sin(2 * np.pi * f * 2.003 * tt) + 0.2 * np.sin(2 * np.pi * f * 0.5 * tt)) * env * g
        place(mus, pan(lp(x, 1800), 0.2 * ((m % 3) - 1)), t0)
pad(0.0, 6.5, [43, 50], 0.10, 0.4)                   # indo até a porta
pad(6.5, 10.9, [44, 47, 51], 0.09, 0.3)              # a porta abre: corredor vazio
pad(17.4, 19.3, [43, 46, 49], 0.09, 1.0)             # o celular do Caio, a mensagem, o professor
pad(36.7, 9.6, [42, 43, 49], 0.11, 0.6)              # a data: dez anos
pad(46.3, POLL - 46.3, [41, 42, 48, 53], 0.13, 0.2)  # a voz atrás de você: cluster até a votação
pad(POLL, 4.6, [38, 45], 0.12, 0.3)                  # votação: grave sustentado
# coração batendo, acelerando
t = 0.5; bpm = 70
while t < 55.5:
    for d, g in [(0, 0.5), (0.18, 0.32)]:
        n = ns(0.25); tt = np.arange(n) / SR
        x = np.sin(2 * np.pi * np.cumsum(55 * np.exp(-tt * 20) + 38) / SR) * np.exp(-tt * 16) * g
        place(mus, st(x), t + d)
    bpm = min(135, bpm + 1.3); t += 60 / bpm
# stingers: porta abre, mensagem, data, a voz atrás de você, votação
for t0, ms in [(6.5, [57, 58]), (21.5, [56, 57, 63]), (36.8, [55, 56, 62]), (46.3, [50, 51, 57, 58]), (POLL, [33, 45])]:
    for m in ms:
        place(mus, pan(tone(m2f(m), 2.4, (1, .6, .4, .2), 1.0, 0.01) * 0.12, 0), t0)
mus = fades(lp(mus, 7000), 0.01, 1.2)

# ------------------------------------------------------------------ efeitos
sfx = np.zeros((2, N))
# vento/neblina: abafado com a porta fechada, mais alto e aberto depois que a porta abre
n = N; tt = np.arange(n) / SR
aberta = np.clip((tt - W(6.5)) / 1.2, 0, 1)
wind = lp(colored(n, rng(7), -1.0), 500) * (0.3 + 0.7 * aberta) + bp(colored(n, rng(8), -0.5), 300, 2500) * 0.35 * aberta
place(sfx, st(norm(wind, 0.28)), 0)
# passos até a porta
for k, t0 in enumerate([0.3, 0.85, 1.4, 1.95, 2.5, 3.0]):
    n = ns(0.12); tt = np.arange(n) / SR
    x = lp(colored(n, rng(20 + k), 0), 600) * np.exp(-tt * 45)
    place(sfx, pan(norm(x, 0.35), 0.15 * (k % 2 * 2 - 1)), t0)
# maçaneta (clique) e a porta rangendo ao abrir
n = ns(0.18); tt = np.arange(n) / SR
clic = (np.sin(2 * np.pi * 2400 * tt) + bp(colored(n, rng(70), 0), 1500, 7000)) * np.exp(-tt * 40)
place(sfx, pan(norm(clic, 0.45), -0.35), 6.25)
n = ns(2.2); tt = np.arange(n) / SR
creak = np.sin(2 * np.pi * np.cumsum(170 + 70 * np.sin(tt * 3) + 50 * tt) / SR) * np.clip(tt / 0.4, 0, 1) * np.minimum(1, (2.2 - tt) / 0.3)
place(sfx, pan(norm(lp(creak, 1500), 0.28), -0.35), 6.5)
# chiado da neblina entrando pela porta aberta
n = ns(48.0); tt = np.arange(n) / SR
hiss = bp(colored(n, rng(50), 0), 600, 5000) * (0.35 + 0.65 * np.clip(tt / 30, 0, 1)) * np.minimum(1, tt / 1.5)
place(sfx, pan(norm(hiss, 0.2), -0.4), 7.0)
# celular vibrando no chão (madeira) e o "plim" da mensagem e da data
n = ns(0.6); tt = np.arange(n) / SR
vib = np.sin(2 * np.pi * 150 * tt) * (np.sin(2 * np.pi * 9 * tt) > 0) * np.minimum(1, (0.6 - tt) / 0.05)
place(sfx, pan(norm(vib, 0.4), -0.2), 17.6)
place(sfx, st(tone(1318, 0.5, (1, .3), 0.18) * 0.18), 21.5)
place(sfx, st(tone(1568, 0.5, (1, .3), 0.18) * 0.18), 36.8)
# a voz atrás de você: um sopro grave que passa de trás pra frente
n = ns(2.5); tt = np.arange(n) / SR
sopro = lp(colored(n, rng(90), -1.0), 400) * np.sin(np.pi * tt / 2.5) ** 2
place(sfx, st(norm(sopro, 0.45)), 45.9)
# "tic" da votação
for k in range(int((4.6 - 0.6) / 0.5)):
    place(sfx, st(tone(2200, 0.05, (1,), 0.012) * 0.08), POLL + 0.5 + k * 0.5)
sfx = fades(sfx, 0.01, 1.0)

# ------------------------------------------------------------------ mistura (vozes intocadas)
voice, _sr = read_wav(os.path.join(OUT, "voice.wav"))
voice = voice if voice.shape[0] == 2 else np.vstack([voice[0], voice[0]])
v = np.zeros((2, N)); L = min(N, voice.shape[1]); v[:, :L] = voice[:, :L]
rms = lambda x: np.sqrt(np.mean(x ** 2) + 1e-12)
vr = rms(v[:, np.abs(v[0]) > 1e-4])
mus *= (vr * 10 ** (-13 / 20)) / rms(mus)
sfx *= (vr * 10 ** (-10 / 20)) / rms(sfx)
mix = v + mus + sfx
write_wav(os.path.join(OUT, "mix_bruto.wav"), mix * (0.9 / max(1e-9, np.max(np.abs(mix)))))
print(f"mix bruto: {N / SR:.3f} s")
