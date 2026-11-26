// uso: node tools/voz.mjs narracao/ep01-aviao.txt out/ep01
// Gera a narração com a voz grátis do Edge (pt-BR) e o tempo de cada palavra:
//   <saida>/voice.wav (48 kHz) e <saida>/words.json [{ w, t, d }] em segundos.
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const [entrada, saida, voz = "pt-BR-AntonioNeural", ritmo = "+8%", tom = "-6Hz"] = process.argv.slice(2);
if (!entrada || !saida) { console.error("uso: node tools/voz.mjs <texto.txt> <pasta-saida>"); process.exit(1); }
const texto = fs.readFileSync(entrada, "utf8").replace(/\s+/g, " ").trim();
fs.mkdirSync(saida, { recursive: true });

// O serviço grátis do Edge às vezes derruba a conexão: tenta de novo até 8 vezes.
const gerar = async () => {
  const tts = new MsEdgeTTS();
  await tts.setMetadata(voz, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3, { wordBoundaryEnabled: true });
  const { audioStream, metadataStream } = tts.toStream(texto, { rate: ritmo, pitch: tom });
  const pedacos = [], palavras = [];
  metadataStream.on("data", (d) => {
    try {
      for (const m of JSON.parse(d.toString()).Metadata || [])
        if (m.Type === "WordBoundary") palavras.push({ w: m.Data.text.Text, t: m.Data.Offset / 1e7, d: m.Data.Duration / 1e7 });
    } catch {}
  });
  audioStream.on("data", (x) => pedacos.push(x));
  await new Promise((ok, falha) => { audioStream.on("end", ok); audioStream.on("error", falha); });
  await new Promise((r) => setTimeout(r, 400));
  if (!pedacos.length || !palavras.length) throw new Error("resposta vazia");
  return { pedacos, palavras };
};
process.on("uncaughtException", (e) => { ultimoErro = e; });
let ultimoErro = null, resultado = null;
for (let tentativa = 1; tentativa <= 8 && !resultado; tentativa++) {
  try { resultado = await gerar(); }
  catch (e) { ultimoErro = e; console.log(`tentativa ${tentativa} falhou (${e.message.slice(0, 60)}); tentando de novo...`); await new Promise((r) => setTimeout(r, 2500 * tentativa)); }
}
if (!resultado) { console.error("não consegui gerar a voz:", ultimoErro?.message); process.exit(1); }
const { pedacos, palavras } = resultado;

const mp3 = path.join(saida, "voice.mp3");
fs.writeFileSync(mp3, Buffer.concat(pedacos));
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", mp3, "-ar", "48000", "-ac", "1", path.join(saida, "voice.wav")]);
fs.writeFileSync(path.join(saida, "words.json"), JSON.stringify(palavras, null, 1));
const fim = palavras.length ? palavras.at(-1).t + palavras.at(-1).d : 0;
console.log(`palavras ${palavras.length}, duração da fala ${fim.toFixed(2)} s`);
process.exit(0);
