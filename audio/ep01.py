"""Som do Deu Ruim #1 (avião sem combustível): trilha original sintetizada + efeitos, voz intocada.
uso (na pasta audio):  ..\\.venv\\Scripts\\python.exe ep01.py
Lê out/ep01/voice.wav e words.json; grava out/ep01/stem_music.wav, stem_sfx.wav e mix_bruto.wav (48 kHz, estéreo).
A normalização final (-14 LUFS, pico -1 dBTP) é feita depois com ffmpeg loudnorm."""
import json, os
import numpy as np
from dsp import SR, ns, rng, lp, hp, bp, pan, st, place, fades, colored, read_wav, write_wav
import sfx_gen as G

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "out", "ep01")
DUR = 1000 / 30
N = ns(DUR)
WORDS = json.load(open(os.path.join(OUT, "words.json"), encoding="utf-8"))
T = dict(combustivel=1.5, quebrou=8.28, conta=9.53, apagaram=15.51, metade=18.36, gente=26.33, pousou=26.99, vivo=28.71)
SHOT = dict(c1=(0, 4.7), patio=(4.7, 13.55), c4=(13.55, 16.25), bal=(16.25, 19.5), cab=(19.5, 22.25), plana=(22.25, 26.85), pouso=(26.85, DUR))


def S(x):  # garante estéreo
    return x if x.ndim == 2 else st(x)


def norm(x, peak=1.0):
    m = np.max(np.abs(x)) or 1.0
    return x * (peak / m)


def env_ad(n, a, d):
    t = np.arange(n) / SR
    return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / d)


def tone(f, dur, harm=(1, .5, .25), dec=0.5, att=0.004):
    n = ns(dur); t = np.arange(n) / SR
    x = sum(a * np.sin(2 * np.pi * f * (k + 1) * t) for k, a in enumerate(harm))
    return x * env_ad(n, att, dec)


m2f = lambda m: 440 * 2 ** ((m - 69) / 12)

# ------------------------------------------------------------------ trilha
mus = np.zeros((2, N))
def note(t, midi, dur, gain, p=0.0, harm=(1, .5, .25), dec=0.4, att=0.004):
    place(mus, pan(tone(m2f(midi), dur, harm, dec, att) * gain, p), t)

def kick(t, g=0.9):
    n = ns(0.35); tt = np.arange(n) / SR
    f = 120 * np.exp(-tt * 25) + 45
    place(mus, st(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 9) * g), t)

def hat(t, g=0.15, r=rng(5)):
    x = hp(colored(ns(0.06), r, 0.0), 6000) * env_ad(ns(0.06), 0.001, 0.02) * g
    place(mus, pan(x, 0.3), t)

BEAT = 60 / 110
# gancho: acordes curtos de suspense (lá menor) com bumbo
for k, b in enumerate(np.arange(0, 4.6, BEAT)):
    kick(b, 0.8 if k % 2 == 0 else 0.5)
    for m in ([57, 60, 64] if k % 4 < 2 else [55, 59, 62]):
        note(b, m, 0.35, 0.10, p=-0.2 + 0.4 * (m % 2), dec=0.18)
note(4.19, 45, 1.2, 0.35, harm=(1, .3), dec=0.6)  # "libra": nota grave
# história no pátio: pizzicato divertido em dó maior
prog = [[48, 52, 55], [53, 57, 60], [55, 59, 62], [48, 52, 55]]
for k, b in enumerate(np.arange(4.75, 13.5, BEAT / 2)):
    ch = prog[int(k // 8) % 4]
    if k % 2 == 0: note(b, ch[0] - 12, 0.3, 0.22, harm=(1, .2), dec=0.22)
    if k % 2 == 1: note(b, ch[(k // 2) % 3] + 12, 0.25, 0.08, p=0.25 * (1 if k % 4 == 1 else -1), dec=0.12)
    if k % 4 == 2: hat(b)
for b, m in [(8.24, 79), (8.36, 74), (8.48, 70)]:  # o marcador quebra: notinhas caindo
    note(b, m, 0.2, 0.1, dec=0.1)
# céu (motores apagando): pulso tenso que PARA no "apagaram"
for k, b in enumerate(np.arange(13.6, T["apagaram"] - 0.05, BEAT / 2)):
    note(b, 45 if k % 2 == 0 else 46, 0.25, 0.18, harm=(1, .4, .2), dec=0.18)
note(T["apagaram"] + 0.25, 33, 2.6, 0.30, harm=(1, .5), dec=1.6, att=0.4)  # silêncio pesado com drone grave
# explicação: tique-taque brincalhão
for k, b in enumerate(np.arange(16.3, 19.45, BEAT / 2)):
    note(b, 72 if k % 2 == 0 else 67, 0.15, 0.07, p=0.3 * (1 if k % 2 else -1), dec=0.06)
    if k % 4 == 0: note(b, 41, 0.3, 0.18, harm=(1, .2), dec=0.2)
note(T["metade"], 43, 0.8, 0.25, dec=0.35)
# cabine: pulso de tensão
for k, b in enumerate(np.arange(19.55, 22.2, BEAT / 2)):
    note(b, 40, 0.2, 0.15, harm=(1, .5, .3), dec=0.14)
for m in [64, 67, 71]:  # "planador": acorde que abre
    note(21.5, m, 1.0, 0.07, dec=0.5)
# planando: colchão esperançoso que sobe (fá -> sol -> lá menor -> dó)
pads = [(22.25, [53, 57, 60]), (23.4, [55, 59, 62]), (24.55, [57, 60, 64]), (25.7, [60, 64, 67])]
for t0, ch in pads:
    for m in ch:
        note(t0, m, 1.5, 0.06, p=0.2 * (m % 3 - 1), harm=(1, .6, .4, .2), dec=1.2, att=0.25)
for k, b in enumerate(np.arange(24.9, 26.95, BEAT / 4)):  # rufar até o pouso
    hat(b, 0.08 + 0.12 * k / 20)
# final vitorioso
kick(T["pousou"], 1.0)
for k, b in enumerate(np.arange(T["vivo"], DUR - 0.3, BEAT)):
    kick(b, 0.7 if k % 2 == 0 else 0.45); hat(b + BEAT / 2)
    for m in ([60, 64, 67, 72] if k % 4 < 2 else [65, 69, 72, 77]):
        note(b, m, 0.5, 0.07, p=0.3 * (m % 2 - 0.5), dec=0.3)
    note(b, 36 if k % 4 < 2 else 41, 0.45, 0.2, harm=(1, .3), dec=0.3)
for m in [48, 60, 64, 67, 72]:
    note(DUR - 2.2, m, 2.2, 0.08, dec=1.4)
mus = fades(lp(mus, 9000), 0.01, 0.8)

# abaixa a trilha enquanto a voz fala
duck = np.ones(N)
for w in WORDS:
    a, b = ns(max(0, w["t"] - 0.05)), ns(w["t"] + w["d"] + 0.1)
    duck[a:b] = 0.5
k = ns(0.08); duck = np.convolve(duck, np.ones(k) / k, mode="same")
mus *= duck[None, :]

# ------------------------------------------------------------------ efeitos
sfx = np.zeros((2, N))
R = rng(143)
def seg(a, b): return ns(b - a)

def jet(a, b, off_times):
    """zumbido de turbina; cada motor gira mais devagar e some depois do seu instante de apagar"""
    n = seg(a, b); t = np.arange(n) / SR + a
    x = np.zeros(n)
    for i, off in enumerate(off_times):
        f = np.where(t < off, 140.0, 140.0 * np.exp(-(t - off) * 1.4) + 20)
        amp = np.where(t < off, 1.0, np.exp(-(t - off) * 1.1))
        x += np.sin(2 * np.pi * np.cumsum(f * 7.3) / SR) * 0.15 * amp + np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.2 * amp
        x += lp(colored(n, rng(10 + i), -0.5), 1200) * 0.5 * amp
    return fades(norm(x, 0.5), 0.05, 0.1)

def pop(g=1.0, seed=1):
    n = ns(0.5); t = np.arange(n) / SR
    x = np.sin(2 * np.pi * np.cumsum(70 * np.exp(-t * 6) + 30) / SR) * np.exp(-t * 7)
    x += bp(colored(n, rng(seed), 0), 300, 3000) * np.exp(-t * 18) * 0.8
    return norm(x, g)

def crackle(dur, dens, g, seed):
    n = ns(dur); x = np.zeros(n); r = rng(seed)
    for _ in range(int(dur * dens)):
        i = int(r.integers(0, max(1, n - 300))); x[i:i + 200] += r.normal(0, 1, 200) * np.exp(-np.arange(200) / 30)
    return norm(hp(x, 1500), g)

# céu: turbina + vento; apagam
place(sfx, jet(0, 4.7, [T["combustivel"], T["combustivel"] + 0.2]), 0)
place(sfx, S(G.breeze(4.7, rng(2), 1.0, 0.2, 700)) * 0.25, 0)
place(sfx, pan(pop(0.8, 3), -0.2), T["combustivel"]); place(sfx, pan(pop(0.6, 4), 0.3), T["combustivel"] + 0.2)
place(sfx, jet(13.55, 16.25, [T["apagaram"], T["apagaram"] + 0.35]), 13.55)
place(sfx, S(G.breeze(2.7, rng(6), 1.0, 0.2, 700)) * 0.25, 13.55)
place(sfx, pan(pop(0.9, 7), -0.3), T["apagaram"]); place(sfx, pan(pop(0.8, 8), 0.3), T["apagaram"] + 0.35)
# pátio: vento leve, turbina distante, marcador dá choque, lápis riscando
place(sfx, S(G.breeze(8.85, rng(9), 0.8, 0.15, 900)) * 0.18, 4.7)
place(sfx, pan(lp(colored(seg(4.7, 9), rng(11), -0.3), 600) * 0.04, -0.6), 4.7)
place(sfx, pan(crackle(0.6, 70, 0.5, 12), 0.2), T["quebrou"])
place(sfx, pan(norm(bp(colored(ns(0.18), rng(13), 0), 2000, 7000) * env_ad(ns(0.18), 0.001, 0.05), 0.5), 0.2), T["quebrou"])
for k, b in enumerate(np.arange(T["conta"], 10.35, 0.16)):
    x = bp(colored(ns(0.12), rng(20 + k), 0), 2500, 6000) * np.sin(np.linspace(0, np.pi, ns(0.12))) * 0.12
    place(sfx, pan(x, 0.1), b)
# balança: "clonc" e balanço
n = ns(0.6); tt = np.arange(n) / SR
clonc = (np.sin(2 * np.pi * 520 * tt) + 0.6 * np.sin(2 * np.pi * 1310 * tt)) * np.exp(-tt * 9) + np.sin(2 * np.pi * 90 * tt) * np.exp(-tt * 14)
place(sfx, st(norm(clonc, 0.45)), T["metade"])
# cabine: alarme bipando
for k, b in enumerate(np.arange(19.6, 22.2, 0.25)):
    n = ns(0.1); tt = np.arange(n) / SR
    place(sfx, pan(np.sign(np.sin(2 * np.pi * (880 if k % 2 == 0 else 660) * tt)) * 0.035 * fades(np.ones(n), 0.003, 0.01), 0.15), b)
# planando: vento forte e passagem
place(sfx, S(G.breeze(4.6, rng(30), 1.2, 0.3, 1100)) * 0.3, 22.25)
place(sfx, S(G.whoosh(2.2, rng(31), 0.6)) * 0.5, 24.1)
place(sfx, S(G.babble(1.9, rng(32), 1.0, 1.0)) * 0.10, 24.95)
place(sfx, S(G.whoa(rng(33))) * 0.35, T["gente"] - 0.25)
# pouso: pancada, rangido do metal, faíscas
place(sfx, st(pop(1.0, 40)), T["pousou"])
n = seg(T["pousou"], T["pousou"] + 2.4); tt = np.arange(n) / SR
scrape = bp(colored(n, rng(41), 0), 800, 4000) * (1 - tt / 2.4) ** 1.5 * (0.7 + 0.3 * np.sin(2 * np.pi * 9 * tt))
place(sfx, st(norm(scrape, 0.35)), T["pousou"] + 0.05)
place(sfx, st(crackle(2.3, 40, 0.25, 42)), T["pousou"] + 0.05)
# todo mundo vivo: aplausos e vivas
place(sfx, S(G.applause(DUR - T["vivo"], rng(50), 40)) * 0.5, T["vivo"] - 0.1)
for i in range(4):
    place(sfx, pan(S(G.hurrah(rng(60 + i), 1.0 + 0.1 * i, 1.0))[0] * 0.3, -0.5 + i * 0.33), T["vivo"] + 0.1 + i * 0.4)
sfx = fades(sfx, 0.01, 0.6)

# ------------------------------------------------------------------ mistura (voz intocada; trilha e efeitos abaixo dela)
voice, _sr = read_wav(os.path.join(OUT, "voice.wav"))
voice = voice if voice.shape[0] == 2 else np.vstack([voice[0], voice[0]])
v = np.zeros((2, N)); L = min(N, voice.shape[1]); v[:, :L] = voice[:, :L]
rms = lambda x: np.sqrt(np.mean(x ** 2) + 1e-12)
vr = rms(v[:, np.abs(v[0]) > 1e-4])
mus *= (vr * 10 ** (-12 / 20)) / rms(mus)
sfx *= (vr * 10 ** (-9 / 20)) / rms(sfx)
mix = v + mus + sfx
write_wav(os.path.join(OUT, "stem_music.wav"), mus)
write_wav(os.path.join(OUT, "stem_sfx.wav"), sfx)
write_wav(os.path.join(OUT, "mix_bruto.wav"), mix * (0.9 / max(1e-9, np.max(np.abs(mix)))))
print(f"mix bruto: {N / SR:.3f} s")
