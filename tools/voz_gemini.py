"""Vozes dos personagens com o Gemini (Google AI Studio, plano grátis). A chave fica em .env (GEMINI_API_KEY=...),
enviada só no cabeçalho da requisição — nunca no endereço.
uso: .venv\\Scripts\\python.exe tools\\voz_gemini.py <roteiro.txt> <pasta-saida> [modelo]

Formato do roteiro: uma fala por linha, começando com o personagem e, opcional, o jeito de falar entre parênteses:
    PROFESSOR (gritando, desesperado): Ninguém sai da sala!
    BIA (com medo, quase chorando): Caio! Volta!
Os personagens e as vozes ficam em VOZES abaixo. Gera <saida>/voice.wav (48 kHz) e <saida>/lines.json
[{texto, voz, quem, t0, t1}] — o mesmo formato que as legendas do vídeo usam. Cada fala é guardada em <saida>/falas/
e só é pedida de novo se o texto mudar (economiza a cota grátis)."""
import base64, hashlib, json, re, subprocess, sys, time, urllib.error, urllib.request, wave
from pathlib import Path

import numpy as np

RAIZ = Path(__file__).resolve().parent.parent
roteiro, saida = Path(sys.argv[1]), Path(sys.argv[2])
MODELO = sys.argv[3] if len(sys.argv) > 3 else "gemini-2.5-flash-preview-tts"
# 4º argumento opcional: reaproveita as falas já geradas com OUTRO modelo (ex.: quando a cota diária de um acaba,
# gera só as que faltam com o outro modelo)
MODELO_CACHE = sys.argv[4] if len(sys.argv) > 4 else MODELO
PAUSA = 0.35   # silêncio entre falas (s)
SR = 24000     # o Gemini devolve PCM 16 bits, 24 kHz, mono

# personagem -> voz pronta do Gemini (troque aqui para testar outras)
VOZES = {
    "VOCE": "Puck",        # você (garoto, protagonista)
    "BIA": "Leda",         # amiga
    "PROFESSOR": "Charon", # professor (grave)
    "MAE": "Aoede",        # a "mãe" atrás da porta
    "NARRADOR": "Orus",
}


def chave() -> str:
    import os
    if os.environ.get("GEMINI_API_KEY"):  # no GitHub a chave vem do segredo
        return os.environ["GEMINI_API_KEY"].strip()
    if not (RAIZ / ".env").exists(): sys.exit("Falta a chave do Gemini (.env ou segredo GEMINI_API_KEY)")
    for linha in (RAIZ / ".env").read_text(encoding="utf-8").splitlines():
        if linha.strip().startswith("GEMINI_API_KEY="):
            k = linha.split("=", 1)[1].strip().strip('"')
            if k: return k
    sys.exit("Falta a chave: cole em .env, na linha GEMINI_API_KEY=")


def falar(texto: str, voz: str, jeito: str, k: str) -> bytes:
    # instrução de direção separada da fala: o modelo fala SÓ o que vem em TRANSCRIPT (antes ele lia a instrução junto)
    pedido = ("Read aloud ONLY the transcript, word for word, in Brazilian Portuguese with a natural Brazilian accent. "
              "Never read the notes.\n"
              f"### DIRECTOR'S NOTES\nPerformance: {jeito or 'natural'}\n"
              f"### TRANSCRIPT\n{texto}")
    corpo = {
        "contents": [{"parts": [{"text": pedido}]}],
        "generationConfig": {"responseModalities": ["AUDIO"],
                             "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": voz}}}},
    }
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{MODELO}:generateContent"
    req = urllib.request.Request(url, data=json.dumps(corpo).encode(), headers={"Content-Type": "application/json", "x-goog-api-key": k})
    for tentativa in range(6):
        try:
            with urllib.request.urlopen(req, timeout=120) as r:
                dados = json.load(r)
            parte = dados["candidates"][0]["content"]["parts"][0]["inlineData"]["data"]
            return base64.b64decode(parte)
        except urllib.error.HTTPError as e:
            msg = e.read().decode(errors="replace")[:300]
            if e.code in (429, 500, 503) and tentativa < 5:
                espera = 15 * (tentativa + 1)
                print(f"  ({e.code}) serviço ocupado ou limite por minuto; esperando {espera} s...")
                time.sleep(espera); continue
            sys.exit(f"Erro {e.code} do Gemini: {msg}")
        except (KeyError, IndexError):
            sys.exit(f"Resposta sem áudio: {json.dumps(dados)[:300]}")
    sys.exit("O Gemini não respondeu depois de várias tentativas.")


k = chave()
(saida / "falas").mkdir(parents=True, exist_ok=True)
falas = []
for linha in roteiro.read_text(encoding="utf-8-sig").splitlines():
    linha = linha.strip()
    if not linha or linha.startswith("#"): continue
    m = re.match(r"([A-ZÇÃÉ]+)\s*(?:\(([^)]*)\))?\s*:\s*(.+)", linha)
    if not m: sys.exit(f"Linha fora do formato: {linha}")
    quem, jeito, texto = m.group(1).replace("Ç", "C").replace("Ã", "A").replace("É", "E"), (m.group(2) or "").strip(), m.group(3).strip()
    if quem not in VOZES: sys.exit(f"Personagem sem voz definida: {quem}")
    falas.append((quem, jeito, texto))

partes, linhas, t = [], [], 0.0
for i, (quem, jeito, texto) in enumerate(falas):
    voz = VOZES[quem]
    nome = lambda mod: saida / "falas" / f"{i:02d}-{quem.lower()}-{hashlib.sha1(f'{mod}|{voz}|{jeito}|{texto}'.encode()).hexdigest()[:12]}.pcm"
    # reaproveita a fala já gerada com QUALQUER um dos modelos (o mesmo texto não gasta cota de novo)
    ja = [nome(m) for m in (MODELO_CACHE, MODELO, "gemini-3.8-flash-tts", "gemini-2.5-flash-preview-tts") if nome(m).exists()]
    arq = ja[0] if ja else nome(MODELO)
    if not arq.exists():
        print(f"{quem:<10} {texto[:60]}")
        arq.write_bytes(falar(texto, voz, jeito, k))
        time.sleep(4)  # respeita o limite por minuto do plano grátis
    audio = np.frombuffer(arq.read_bytes(), dtype="<i2").astype(np.float32) / 32768
    vivo = np.where(np.abs(audio) > 0.01)[0]
    if len(vivo): audio = audio[max(0, vivo[0] - 240): vivo[-1] + 600]
    dur = len(audio) / SR
    linhas.append({"texto": texto, "voz": quem.lower() + ("@estranha" if quem == "MAE" else ""), "quem": quem, "t0": round(t, 3), "t1": round(t + dur, 3)})
    partes += [audio, np.zeros(int(PAUSA * SR), dtype=np.float32)]
    t += dur + PAUSA

tudo = (np.clip(np.concatenate(partes), -1, 1) * 32767).astype("<i2")
bruto = saida / "voice_24k.wav"
with wave.open(str(bruto), "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(tudo.tobytes())
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(bruto), "-ar", "48000", "-ac", "1", str(saida / "voice.wav")], check=True)
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(bruto), "-b:a", "128k", str(saida / "voice.mp3")], check=True)
(saida / "lines.json").write_text(json.dumps(linhas, ensure_ascii=False, indent=1), encoding="utf-8")
print(f"{len(linhas)} falas, {t:.2f} s")
for l in linhas: print(f"{l['t0']:6.2f}-{l['t1']:6.2f}  {l['quem']:<10} {l['texto']}")
