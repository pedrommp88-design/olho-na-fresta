"""Narração com o Kokoro (grátis, roda no PC, licença Apache 2.0 — pode usar em canal monetizado).
uso: .venv\\Scripts\\python.exe tools\\voz_kokoro.py <texto.txt> <pasta-saida> [voz=pm_alex] [velocidade=1.0]
Vozes do português do Brasil: pm_alex, pm_santa (masculinas), pf_dora (feminina).
Gera <saida>/voice.wav (48 kHz) e <saida>/words.json [{w, t, d}] — o mesmo formato do tools/voz.mjs.
O Kokoro não devolve o tempo de cada palavra em português: ele é estimado frase a frase, repartindo a duração real de
cada frase pelas palavras conforme o número de letras (bom para cortes e gestos; confira os pontos-chave nas fotos)."""
import json, re, subprocess, sys
from pathlib import Path

import numpy as np
import soundfile as sf
from kokoro import KPipeline

entrada, saida = Path(sys.argv[1]), Path(sys.argv[2])
voz = sys.argv[3] if len(sys.argv) > 3 else "pm_alex"
vel = float(sys.argv[4]) if len(sys.argv) > 4 else 1.0
PAUSA = float(sys.argv[5]) if len(sys.argv) > 5 else 0.28        # silêncio entre frases (s)
PAUSA_LINHA = float(sys.argv[6]) if len(sys.argv) > 6 else PAUSA  # silêncio extra no fim de cada linha (s)
saida.mkdir(parents=True, exist_ok=True)
# cada linha do arquivo pode começar com [voz] (ex.: "[pf_dora] Léo, abre.") para mudar de voz só naquela linha;
# dentro da linha, uma frase por vez: assim cada pedaço de áudio tem a duração exata da frase
frases = []  # (frase, voz, velocidade, nº da linha, é a última da linha)
linhas_txt = []
for linha in entrada.read_text(encoding="utf-8").splitlines():
    linha = linha.strip()
    if not linha: continue
    # [voz] ou [voz@velocidade] no começo da linha (ex.: "[pf_dora@0.82] Filho? Abre a porta.")
    m = re.match(r"\[(\w+)(?:@([\d.]+))?\]\s*(.*)", linha)
    v, vv, linha = (m.group(1), float(m.group(2)) if m.group(2) else vel, m.group(3)) if m else (voz, vel, linha)
    fs = [f.strip() for f in re.split(r"(?<=[.!?…])\s+", linha) if f.strip()]
    frases += [(f, v, vv, len(linhas_txt), i == len(fs) - 1) for i, f in enumerate(fs)]
    linhas_txt.append({"texto": linha, "voz": v + (f"@{vv}" if m and m.group(2) else ""), "t0": None, "t1": None})

SR = 24000
pipe = KPipeline(lang_code="p", repo_id="hexgrad/Kokoro-82M")
partes, palavras, t = [], [], 0.0
for fr, v, vv, nl, fim_linha in frases:
    audio = np.concatenate([np.asarray(a, dtype=np.float32) for _, _, a in pipe(fr, voice=v, speed=vv)])
    # corta o silêncio do começo e do fim da frase
    vivo = np.where(np.abs(audio) > 0.01)[0]
    if len(vivo): audio = audio[max(0, vivo[0] - 240): vivo[-1] + 480]
    dur = len(audio) / SR
    toks = fr.split()
    pesos = np.array([max(2, len(re.sub(r"\W", "", w))) for w in toks], dtype=float)
    ini = np.concatenate([[0], np.cumsum(pesos)[:-1]]) / pesos.sum() * dur
    for w, a, p in zip(toks, ini, pesos):
        palavras.append({"w": re.sub(r"[^\w\-]", "", w), "t": round(t + a, 3), "d": round(p / pesos.sum() * dur * 0.9, 3)})
    if linhas_txt[nl]["t0"] is None: linhas_txt[nl]["t0"] = round(t, 3)
    linhas_txt[nl]["t1"] = round(t + dur, 3)
    p = PAUSA + (PAUSA_LINHA if fim_linha else 0.0)
    partes += [audio, np.zeros(int(p * SR), dtype=np.float32)]
    t += dur + p

bruto = saida / "voice_24k.wav"
sf.write(bruto, np.concatenate(partes), SR)
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(bruto), "-ar", "48000", "-ac", "1", str(saida / "voice.wav")], check=True)
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(bruto), "-b:a", "128k", str(saida / "voice.mp3")], check=True)
(saida / "words.json").write_text(json.dumps(palavras, ensure_ascii=False, indent=1), encoding="utf-8")
(saida / "lines.json").write_text(json.dumps(linhas_txt, ensure_ascii=False, indent=1), encoding="utf-8")
print(f"{voz}: {len(palavras)} palavras, {t:.2f} s")
for w in palavras: print(f"{w['w']}@{w['t']:.2f}", end=" ")
print()
