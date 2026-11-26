"""Encurta as pausas longas da narração e corrige o tempo das palavras junto.
uso: python tools/apertar.py out/ep01 [pausa_max_s=0.32] [margem_final_s=0.6]
Lê <pasta>/voice.wav e words.json; guarda os originais como voice_original.wav / words_original.json."""
import json, shutil, sys, wave
from pathlib import Path

pasta = Path(sys.argv[1])
PAUSA = float(sys.argv[2]) if len(sys.argv) > 2 else 0.32
FIM = float(sys.argv[3]) if len(sys.argv) > 3 else 0.6

wav, wj = pasta / "voice.wav", pasta / "words.json"
orig_wav, orig_wj = pasta / "voice_original.wav", pasta / "words_original.json"
if not orig_wav.exists():
    shutil.copy(wav, orig_wav); shutil.copy(wj, orig_wj)
words = json.loads(orig_wj.read_text(encoding="utf-8"))

with wave.open(str(orig_wav), "rb") as r:
    params = r.getparams(); sr = r.getframerate(); fw = r.getsampwidth() * r.getnchannels()
    audio = r.readframes(r.getnframes())

def fatia(a: float, b: float) -> bytes:
    i, j = int(round(a * sr)) * fw, int(round(b * sr)) * fw
    return audio[i:j]

out, novo, t_out, cursor = [], [], 0.0, 0.0
inicio = max(0.0, words[0]["t"] - 0.08)  # tira o silêncio do começo, deixa 80 ms
cursor = inicio
for k, w in enumerate(words):
    fim_palavra = w["t"] + w["d"]
    prox = words[k + 1]["t"] if k + 1 < len(words) else fim_palavra + FIM
    gap = prox - fim_palavra
    corte = fim_palavra + min(gap, PAUSA) if k + 1 < len(words) else fim_palavra + FIM
    # copia do cursor até o fim da palavra + a pausa permitida
    seg = fatia(cursor, corte)
    novo.append({"w": w["w"], "t": round(t_out + (w["t"] - cursor), 3), "d": w["d"]})
    out.append(seg); t_out += len(seg) / fw / sr
    cursor = prox if k + 1 < len(words) else corte

with wave.open(str(wav), "wb") as o:
    o.setparams(params); o.writeframes(b"".join(out))
wj.write_text(json.dumps(novo, ensure_ascii=False, indent=1), encoding="utf-8")
print(f"antes {len(audio) / fw / sr:.2f} s -> depois {t_out:.2f} s ({len(novo)} palavras)")
