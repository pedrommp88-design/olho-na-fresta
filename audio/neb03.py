"""Som de A Neblina #3 (o público votou CORRER): trilha de suspense + efeitos, vozes intocadas.
uso (na pasta audio):  ..\\.venv\\Scripts\\python.exe neb03.py   ->  out/neb03/mix_bruto.wav (normalizar depois com ffmpeg)"""
import os
import numpy as np
from dsp import SR, ns, rng, lp, hp, bp, pan, st, place, fades, colored, read_wav, write_wav
import sfx_gen as G

import json, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# pasta das vozes do Gemini (voice.wav + lines.json); no GitHub vem como argumento
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "out", "neb03g")
# Os tempos abaixo estão na "coreografia" (1ª gravação). W() leva cada um para o vídeo final, igual ao warp de
# src/videos/neblina-p03/story.ts: o começo de cada fala na voz final liga ao começo da mesma fala na coreografia.
_fin = json.load(open(os.path.join(OUT, "lines.json"), encoding="utf-8"))
_cen = json.load(open(os.path.join(ROOT, "src", "videos", "neblina-p03", "lines_cena.json"), encoding="utf-8"))
assert len(_fin) == len(_cen), "o número de falas mudou: refaça a coreografia"
ANCH = [(0, 0)] + [(a["t0"], b["t0"]) for a, b in zip(_fin[1:], _cen[1:])] + [(_fin[-1]["t1"], _cen[-1]["t1"]), (_fin[-1]["t1"] + 1.1, 52.8)]
def W(s):
    if s <= 0: return s
    for (a1, b1), (a2, b2) in zip(ANCH, ANCH[1:]):
        if s <= b2: return a1 + (s - b1) / (b2 - b1) * (a2 - a1)
    return ANCH[-1][0] + (s - ANCH[-1][1])
DUR = round((W(52.8) + 4.6) * 30) / 30      # igual ao TOTAL_FINAL do vídeo
N = ns(DUR)
_place = place
def place(buf, x, t, gain=1.0):  # noqa: F811 — todo efeito é posto no tempo do vídeo final
    return _place(buf, x, W(t), gain)

POLL = 52.8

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
pad(0.0, 7.4, [43, 50], 0.10, 0.4)                   # correndo pelo corredor
pad(7.4, 16.8, [44, 47, 51], 0.09, 0.3)              # a voz atrás de vocês, o professor confessa
pad(24.2, 16.0, [42, 43, 49], 0.11, 0.8)             # param: alguém no fim do corredor
pad(40.2, POLL - 40.2, [41, 42, 48, 53], 0.13, 0.2)  # a voz sai do Caio: cluster até a votação
pad(POLL, 4.6, [38, 45], 0.12, 0.3)                  # votação: grave sustentado
# coração batendo, acelerando
t = 0.5; bpm = 80
while t < 52.0:
    for d, g in [(0, 0.5), (0.18, 0.32)]:
        n = ns(0.25); tt = np.arange(n) / SR
        x = np.sin(2 * np.pi * np.cumsum(55 * np.exp(-tt * 20) + 38) / SR) * np.exp(-tt * 16) * g
        place(mus, st(x), t + d)
    bpm = min(140, bpm + 1.1); t += 60 / bpm
# stingers: a voz atrás, o Caio aparece, o Caio vira, a voz sai do Caio, a mão, votação
for t0, ms in [(7.4, [50, 51, 57]), (28.3, [56, 57, 63]), (34.8, [55, 56, 62]), (40.2, [50, 51, 57, 58]), (47.5, [49, 50, 56, 57]), (POLL, [33, 45])]:
    for m in ms:
        place(mus, pan(tone(m2f(m), 2.4, (1, .6, .4, .2), 1.0, 0.01) * 0.12, 0), t0)
mus = fades(lp(mus, 7000), 0.01, 1.2)

# ------------------------------------------------------------------ efeitos
sfx = np.zeros((2, N))
# vento/neblina no corredor
n = N; tt = np.arange(n) / SR
wind = lp(colored(n, rng(7), -1.0), 500) * 0.8 + bp(colored(n, rng(8), -0.5), 300, 2500) * 0.3
place(sfx, st(norm(wind, 0.28)), 0)
# passos correndo (3 por segundo, mais pesados) até parar em 24,2
k = 0; t0 = 0.1
while t0 < 24.2:
    n = ns(0.12); tt = np.arange(n) / SR
    x = lp(colored(n, rng(20 + k), 0), 700) * np.exp(-tt * 40)
    place(sfx, pan(norm(x, 0.38), 0.15 * (k % 2 * 2 - 1)), t0)
    k += 1; t0 += 0.32
# passos atrás de vocês (Bia e professor) um pouco mais baixos
k = 0; t0 = 0.25
while t0 < 24.2:
    n = ns(0.12); tt = np.arange(n) / SR
    x = lp(colored(n, rng(120 + k), 0), 600) * np.exp(-tt * 40)
    place(sfx, pan(norm(x, 0.2), 0.3 * (k % 2 * 2 - 1)), t0)
    k += 1; t0 += 0.34
# respiração ofegante até parar
for k in range(14):
    n = ns(0.5); tt = np.arange(n) / SR
    x = bp(colored(n, rng(160 + k), 0), 500, 4000) * np.sin(np.pi * tt / 0.5) ** 2
    place(sfx, st(norm(x, 0.12)), 0.8 + k * 1.7)
# o sopro grave da voz atrás de vocês
n = ns(2.5); tt = np.arange(n) / SR
sopro = lp(colored(n, rng(90), -1.0), 400) * np.sin(np.pi * tt / 2.5) ** 2
place(sfx, st(norm(sopro, 0.45)), 7.1)
# quando param: silêncio pesado e um estalo; o Caio aparece
n = ns(0.3); tt = np.arange(n) / SR
place(sfx, st(norm(lp(colored(n, rng(60), 0), 300) * np.exp(-tt * 12), 0.3)), 24.3)
# o Caio vira: rangido lento + sopro agudo
n = ns(2.8); tt = np.arange(n) / SR
creak = np.sin(2 * np.pi * np.cumsum(140 + 60 * np.sin(tt * 2.2) + 30 * tt) / SR) * np.clip(tt / 0.5, 0, 1) * np.minimum(1, (2.8 - tt) / 0.4)
place(sfx, pan(norm(lp(creak, 1400), 0.25), 0.0), 34.8)
# a voz sai do Caio: sopro grave + zumbido
n = ns(2.5); tt = np.arange(n) / SR
sopro2 = lp(colored(n, rng(91), -1.0), 500) * np.sin(np.pi * tt / 2.5) ** 2
place(sfx, st(norm(sopro2, 0.45)), 39.9)
# a mão do Caio se estica: batida grave
n = ns(0.6); tt = np.arange(n) / SR
bum = np.sin(2 * np.pi * np.cumsum(70 * np.exp(-tt * 8) + 35) / SR) * np.exp(-tt * 6)
place(sfx, st(norm(bum, 0.5)), 47.5)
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
