"""Som de A Neblina #4 (o público votou ESCADA): trilha de suspense + efeitos, vozes intocadas.
uso (na pasta audio):  ..\\.venv\\Scripts\\python.exe neb04.py   ->  out/neb04/mix_bruto.wav (normalizar depois com ffmpeg)"""
import os
import numpy as np
from dsp import SR, ns, rng, lp, hp, bp, pan, st, place, fades, colored, read_wav, write_wav
import sfx_gen as G

import json, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# pasta das vozes do Gemini (voice.wav + lines.json); no GitHub vem como argumento
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "out", "neb04g")
# Os tempos abaixo estão na "coreografia" (1ª gravação). W() leva cada um para o vídeo final, igual ao warp de
# src/videos/neblina-p04/story.ts: o começo de cada fala na voz final liga ao começo da mesma fala na coreografia.
_fin = json.load(open(os.path.join(OUT, "lines.json"), encoding="utf-8"))
_cen = json.load(open(os.path.join(ROOT, "src", "videos", "neblina-p04", "lines_cena.json"), encoding="utf-8"))
assert len(_fin) == len(_cen), "o número de falas mudou: refaça a coreografia"
ANCH = [(0, 0)] + [(a["t0"], b["t0"]) for a, b in zip(_fin[1:], _cen[1:])] + [(_fin[-1]["t1"], _cen[-1]["t1"]), (_fin[-1]["t1"] + 1.1, 49.9)]
def W(s):
    if s <= 0: return s
    for (a1, b1), (a2, b2) in zip(ANCH, ANCH[1:]):
        if s <= b2: return a1 + (s - b1) / (b2 - b1) * (a2 - a1)
    return ANCH[-1][0] + (s - ANCH[-1][1])
DUR = round((W(49.9) + 4.6) * 30) / 30      # igual ao TOTAL_FINAL do vídeo
N = ns(DUR)
_place = place
def place(buf, x, t, gain=1.0):  # noqa: F811 — todo efeito é posto no tempo do vídeo final
    return _place(buf, x, W(t), gain)

POLL = 49.9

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
pad(0.0, 14.0, [43, 50], 0.10, 0.4)                  # descendo a escada correndo
pad(14.0, 12.6, [44, 47, 51], 0.09, 0.8)             # o professor confessa
pad(26.6, 15.2, [42, 43, 49], 0.11, 0.8)             # a voz de cima, a mensagem do Caio
pad(41.8, POLL - 41.8, [41, 42, 48, 53], 0.13, 0.2)  # a voz atrás da porta: cluster até a votação
pad(POLL, 4.6, [38, 45], 0.12, 0.3)                  # votação: grave sustentado
# coração batendo, acelerando
t = 0.5; bpm = 80
while t < 49.4:
    for d, g in [(0, 0.5), (0.18, 0.32)]:
        n = ns(0.25); tt = np.arange(n) / SR
        x = np.sin(2 * np.pi * np.cumsum(55 * np.exp(-tt * 20) + 38) / SR) * np.exp(-tt * 16) * g
        place(mus, st(x), t + d)
    bpm = min(140, bpm + 1.1); t += 60 / bpm
# stingers: a voz atrás, o Caio aparece, o Caio vira, a voz sai do Caio, a mão, votação
for t0, ms in [(0.0, [50, 51, 57]), (26.6, [56, 57, 63]), (29.9, [55, 56, 62]), (41.8, [50, 51, 57, 58]), (44.6, [49, 50, 56, 57]), (POLL, [33, 45])]:
    for m in ms:
        place(mus, pan(tone(m2f(m), 2.4, (1, .6, .4, .2), 1.0, 0.01) * 0.12, 0), t0)
mus = fades(lp(mus, 7000), 0.01, 1.2)

# ------------------------------------------------------------------ efeitos
sfx = np.zeros((2, N))
# vento/neblina no corredor
n = N; tt = np.arange(n) / SR
wind = lp(colored(n, rng(7), -1.0), 500) * 0.8 + bp(colored(n, rng(8), -0.5), 300, 2500) * 0.3
place(sfx, st(norm(wind, 0.28)), 0)
# passos descendo a escada: correndo até 14 s, depois devagar até parar em ~32 s
def passos(t0, t1, passo, g, seed, off):
    k = 0
    while t0 < t1:
        n = ns(0.12); tt = np.arange(n) / SR
        x = lp(colored(n, rng(seed + k), 0), 700) * np.exp(-tt * 40)
        place(sfx, pan(norm(x, g), off * (k % 2 * 2 - 1)), t0)
        k += 1; t0 += passo
passos(0.1, 14.0, 0.32, 0.38, 20, 0.15)
passos(0.25, 14.0, 0.34, 0.2, 120, 0.3)
passos(14.0, 31.5, 0.62, 0.22, 220, 0.15)
passos(14.3, 31.5, 0.66, 0.12, 320, 0.3)
# respiração ofegante
for k in range(10):
    n = ns(0.5); tt = np.arange(n) / SR
    x = bp(colored(n, rng(160 + k), 0), 500, 4000) * np.sin(np.pi * tt / 0.5) ** 2
    place(sfx, st(norm(x, 0.12)), 0.8 + k * 1.7)
# a mão do Caio passa raspando: sopro rápido
n = ns(0.5); tt = np.arange(n) / SR
place(sfx, st(norm(bp(colored(n, rng(61), 0), 800, 5000) * np.sin(np.pi * tt / 0.5), 0.3)), 0.3)
# o sopro grave da voz lá de cima
n = ns(2.5); tt = np.arange(n) / SR
sopro = lp(colored(n, rng(90), -1.0), 400) * np.sin(np.pi * tt / 2.5) ** 2
place(sfx, st(norm(sopro, 0.45)), 26.3)
# celular vibrando (zumbido curto, 3 pulsos)
for k in range(3):
    n = ns(0.18); tt = np.arange(n) / SR
    place(sfx, st(norm(np.sin(2 * np.pi * 180 * tt) * np.sin(2 * np.pi * 45 * tt) ** 2, 0.3)), 29.6 + k * 0.25)
# a voz atrás da porta: sopro grave + zumbido
n = ns(2.5); tt = np.arange(n) / SR
sopro2 = lp(colored(n, rng(91), -1.0), 500) * np.sin(np.pi * tt / 2.5) ** 2
place(sfx, st(norm(sopro2, 0.45)), 41.5)
# a maçaneta treme e gira: metal arranhando, depois a porta range
n = ns(1.6); tt = np.arange(n) / SR
tremor = bp(colored(n, rng(70), 0), 1500, 6000) * (np.sin(2 * np.pi * 18 * tt) > 0) * np.minimum(1, tt / 0.2) * np.exp(-tt / 1.2)
place(sfx, pan(norm(tremor, 0.22), 0.2), 43.0)
n = ns(2.6); tt = np.arange(n) / SR
creak = np.sin(2 * np.pi * np.cumsum(180 + 80 * np.sin(tt * 1.8) + 25 * tt) / SR) * np.clip(tt / 0.4, 0, 1) * np.minimum(1, (2.6 - tt) / 0.4)
place(sfx, pan(norm(lp(creak, 1400), 0.25), 0.0), 45.1)
# batida grave quando gira
n = ns(0.6); tt = np.arange(n) / SR
bum = np.sin(2 * np.pi * np.cumsum(70 * np.exp(-tt * 8) + 35) / SR) * np.exp(-tt * 6)
place(sfx, st(norm(bum, 0.5)), 44.6)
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
