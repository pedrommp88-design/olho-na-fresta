"""Som de A Neblina #1: trilha de suspense + efeitos, vozes intocadas.
uso (na pasta audio):  ..\\.venv\\Scripts\\python.exe neb01.py   ->  out/neb01/mix_bruto.wav (normalizar depois com ffmpeg)"""
import os
import numpy as np
from dsp import SR, ns, rng, lp, hp, bp, pan, st, place, fades, colored, read_wav, write_wav
import sfx_gen as G

import json, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# pasta das vozes do Gemini (voice.wav + lines.json); no GitHub vem como argumento
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "out", "neb01g")
# Os tempos abaixo estão na "coreografia" (1ª gravação). W() leva cada um para o vídeo final, igual ao warp de
# src/videos/neblina/story.ts: o começo de cada fala na voz final liga ao começo da mesma fala na coreografia.
_fin = json.load(open(os.path.join(OUT, "lines.json"), encoding="utf-8"))
_cen = json.load(open(os.path.join(ROOT, "src", "videos", "neblina", "lines_cena.json"), encoding="utf-8"))
assert len(_fin) == len(_cen), "o número de falas mudou: refaça a coreografia"
ANCH = [(0, 0)] + [(a["t0"], b["t0"]) for a, b in zip(_fin[1:], _cen[1:])] + [(_fin[-1]["t1"], _cen[-1]["t1"]), (_fin[-1]["t1"] + 1.1, 42.4)]
def W(s):
    if s <= 0: return s
    for (a1, b1), (a2, b2) in zip(ANCH, ANCH[1:]):
        if s <= b2: return a1 + (s - b1) / (b2 - b1) * (a2 - a1)
    return ANCH[-1][0] + (s - ANCH[-1][1])
DUR = round((W(42.4) + 4.6) * 30) / 30      # igual ao TOTAL_FINAL do vídeo
N = ns(DUR)
_place = place
def place(buf, x, t, gain=1.0):  # noqa: F811 — todo efeito é posto no tempo do vídeo final
    return _place(buf, x, W(t), gain)
KNOCKS = [30.3, 31.0, 31.7]
POLL = 42.4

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
pad(0.0, 8.0, [45, 52], 0.10, 0.2)                   # alarme: lá grave
pad(7.6, 9.8, [45, 48, 52], 0.08, 1.2)               # a neblina chegando (lá menor)
pad(17.2, 13.5, [44, 47, 51], 0.08, 1.0)             # "não volta" -> mensagem: meio tom abaixo, mais escuro
pad(30.4, 12.2, [43, 44, 50], 0.10, 0.6)             # a "mãe" na porta: cluster dissonante
pad(POLL, 4.6, [38, 45], 0.12, 0.3)           # votação: grave sustentado
# coração batendo (cena do celular até a porta), acelerando
t = 21.0; bpm = 70
while t < 42.2:
    for d, g in [(0, 0.55), (0.18, 0.35)]:
        n = ns(0.25); tt = np.arange(n) / SR
        x = np.sin(2 * np.pi * np.cumsum(55 * np.exp(-tt * 20) + 38) / SR) * np.exp(-tt * 16) * g
        place(mus, st(x), t + d)
    bpm = min(130, bpm + 2.2); t += 60 / bpm
# stingers: "não volta", "entrando", votação
for t0, ms in [(19.6, [57, 58]), (39.2, [56, 57, 63]), (POLL, [33, 45])]:
    for m in ms:
        place(mus, pan(tone(m2f(m), 2.4, (1, .6, .4, .2), 1.0, 0.01) * 0.12, 0), t0)
mus = fades(lp(mus, 7000), 0.01, 1.2)

# ------------------------------------------------------------------ efeitos
sfx = np.zeros((2, N))
# sirene da escola (dois tons) até a Bia falar
n = ns(7.9); tt = np.arange(n) / SR
fsir = np.where((tt * 1.25) % 1 < 0.5, 740, 600)
sir = np.sign(np.sin(2 * np.pi * np.cumsum(fsir) / SR)) * 0.5 + np.sin(2 * np.pi * np.cumsum(fsir) / SR) * 0.5
sir = bp(sir, 400, 3500) * np.minimum(1, tt / 0.05) * np.minimum(1, (7.9 - tt) / 0.6)
place(sfx, pan(norm(sir, 0.18), -0.3), 0.0)
# burburinho da sala no começo
place(sfx, st(G.babble(4.0, rng(3), 1.0, 1.0)) * 0.10 if G.babble(0.1, rng(3), 1.0, 1.0).ndim == 1 else G.babble(4.0, rng(3), 1.0, 1.0) * 0.10, 0.2)
# vento/neblina abafado lá fora, crescendo
n = N; tt = np.arange(n) / SR
wind = lp(colored(n, rng(7), -1.0), 500) * (0.2 + 0.8 * np.clip((tt - 3) / 20, 0, 1))
place(sfx, st(norm(wind, 0.25)), 0)
# janela batendo / passos do professor até a porta
for k, t0 in enumerate(np.arange(17.4, 18.9, 0.42)):
    n = ns(0.12); tt = np.arange(n) / SR
    place(sfx, pan(norm(lp(colored(n, rng(20 + k), 0), 900) * np.exp(-tt * 40), 0.25), -0.4), t0)
# tranca da porta
n = ns(0.3); tt = np.arange(n) / SR
place(sfx, pan(norm((np.sin(2 * np.pi * 1800 * tt) + bp(colored(n, rng(30), 0), 2000, 6000)) * np.exp(-tt * 30), 0.35), -0.5), 19.0)
# celular vibrando
n = ns(0.55); tt = np.arange(n) / SR
vib = np.sin(2 * np.pi * 160 * tt) * (np.sin(2 * np.pi * 9 * tt) > 0) * np.minimum(1, (0.55 - tt) / 0.05)
place(sfx, st(norm(vib, 0.35)), 21.2)
# ping da localização
place(sfx, st(tone(1568, 0.5, (1, .3), 0.18) * 0.18), 25.6)
# batidas na porta (madeira, devagar)
for k, t0 in enumerate(KNOCKS):
    n = ns(0.35); tt = np.arange(n) / SR
    x = np.sin(2 * np.pi * 110 * tt) * np.exp(-tt * 22) + bp(colored(n, rng(40 + k), 0), 200, 1800) * np.exp(-tt * 35) * 0.8
    place(sfx, pan(norm(x, 0.8), -0.45), t0)
# neblina entrando: chiado subindo
n = ns(4.0); tt = np.arange(n) / SR
hiss = bp(colored(n, rng(50), 0), 600, 5000) * np.clip(tt / 3.5, 0, 1) ** 1.5
place(sfx, pan(norm(hiss, 0.3), -0.4), 38.6)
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
