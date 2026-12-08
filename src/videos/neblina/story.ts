// A Neblina — Parte 1 (série de suspense em primeira pessoa). Tempos das falas em lines.json (Kokoro).
// Mapa da sala: frente (lousa) em z = -8, janelas na parede x = +6 (a quadra fica lá fora, x > 6), porta na parede
// x = -6 perto da frente (z = -5). Você senta em (0,5, 1,5).
import * as THREE from "three";
import { V } from "../aviao/models";
import { clamp01, sm, lerp } from "../aviao/story";

export const FPS = 30;
export const TOTAL = 1410;            // 47 s na coreografia: falas até 42,1 s + votação
export const POLL = 42.4;             // começa a tela "O que você faria?" (tempo da coreografia)
// A coreografia foi montada sobre a 1ª gravação (Kokoro). A voz final (Gemini) tem outros tempos: ANCH liga
// [tempo na voz final, tempo na coreografia] no começo de cada fala, e tudo estica junto.
// Calculado sozinho: o começo de cada fala na voz final (lines.json) liga ao começo da mesma fala na coreografia
// (lines_cena.json). Assim, se as vozes forem geradas de novo (no GitHub, por exemplo), tudo se ajusta.
import FINAL from "./lines.json";
import CENA from "./lines_cena.json";
type Fala = { t0: number; t1: number };
const lf = FINAL as Fala[], lc = CENA as Fala[];
if (lf.length !== lc.length) throw new Error(`lines.json tem ${lf.length} falas e lines_cena.json tem ${lc.length}`);
export const ANCH: [number, number][] = [
  [0, 0], ...lf.slice(1).map((l, i): [number, number] => [l.t0, lc[i + 1].t0]),
  [lf[lf.length - 1].t1, lc[lc.length - 1].t1], [lf[lf.length - 1].t1 + 1.1, POLL],
];
const interp = (x: number, i: 0 | 1) => {
  const j = 1 - i;
  if (x <= ANCH[0][i]) return ANCH[0][j];
  for (let k = 0; k < ANCH.length - 1; k++) if (x <= ANCH[k + 1][i]) { const u = (x - ANCH[k][i]) / (ANCH[k + 1][i] - ANCH[k][i]); return ANCH[k][j] + u * (ANCH[k + 1][j] - ANCH[k][j]); }
  return ANCH[ANCH.length - 1][j] + (x - ANCH[ANCH.length - 1][i]);
};
/** quadro do vídeo final -> quadro (fracionário) da coreografia */
export const warpF = (f: number) => interp(f / FPS, 0) * FPS;
/** segundo da coreografia -> segundo do vídeo final (para legendas, mensagens e votação) */
export const unwarp = (s: number) => interp(s, 1);
export const TOTAL_FINAL = Math.round((unwarp(POLL) + 4.6) * FPS); // votação fica 4,6 s na tela
export const T = {
  agora: 2.3, quadra: 6.4, cade: 10.4, ali: 11.7, volta: 15.2, naoVolta: 19.6,
  msg: 21.2, portao: 23.6, localizacao: 25.4, hospital: 27.6, abre: 30.6, buscar: 33.9,
  responde: 35.3, baixo: 37.4, entrando: 39.2,
};
export type Shot = { id: number; a: number; b: number };
const F = (s: number) => Math.round(s * FPS);
export const SHOTS: Shot[] = [
  { id: 1, a: 0, b: F(3.84) },        // sentado: professor gritando, alarme vermelho
  { id: 2, a: F(3.84), b: F(7.73) },  // na janela: a neblina engole a quadra
  { id: 3, a: F(7.73), b: F(11.65) }, // a Bia preocupada
  { id: 4, a: F(11.65), b: F(15.17) },// alguém andando dentro da neblina (você aponta)
  { id: 5, a: F(15.17), b: F(17.32) },// "Caio! Volta!" — o vulto para e some
  { id: 6, a: F(17.32), b: F(21.22) },// professor tranca a porta
  { id: 7, a: F(21.22), b: F(25.12) },// o celular: mensagem da mãe
  { id: 8, a: F(25.12), b: F(30.58) },// a Bia vê a localização: hospital
  { id: 9, a: F(30.58), b: F(35.3) }, // batidas, voz da "mãe" atrás da porta
  { id: 10, a: F(35.3), b: F(39.16) },// professor: "não responde"
  { id: 11, a: F(39.16), b: TOTAL + 999 }, // a neblina entra por baixo da porta (+ votação)
];
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const KNOCKS = [30.3, 31.0, 31.7];

// câmera: sempre na altura dos olhos (sentado 1,2 m, em pé 1,55 m); "bob" de passo quando anda
type Key = { t: number; pos: [number, number, number]; look: [number, number, number]; fov: number; walk?: boolean };
const KEYS: Record<number, Key[]> = {
  1: [{ t: 0, pos: [0.5, 1.2, 1.6], look: [-0.3, 1.45, -8], fov: 74 }, { t: 3.84, pos: [0.5, 1.22, 1.4], look: [0.6, 1.45, -8], fov: 72 }],
  2: [{ t: 3.84, pos: [3.6, 1.55, 1.9], look: [30, 1.2, 0], fov: 76, walk: true }, { t: 5.2, pos: [5.1, 1.55, 1.65], look: [30, 1.4, -1], fov: 74 }, { t: 7.73, pos: [5.3, 1.56, 1.6], look: [30, 1.5, -2], fov: 70 }],
  3: [{ t: 7.73, pos: [5.0, 1.55, 0.3], look: [4.6, 1.5, -2.0], fov: 72 }, { t: 11.65, pos: [5.0, 1.55, 0.2], look: [4.7, 1.5, -2.0], fov: 66 }],
  4: [{ t: 11.65, pos: [5.3, 1.56, 1.6], look: [24, 1.3, -5], fov: 70 }, { t: 15.17, pos: [5.4, 1.56, 1.55], look: [24, 1.3, -5.5], fov: 58 }],
  5: [{ t: 15.17, pos: [5.0, 1.55, 1.4], look: [5.6, 1.45, -1.6], fov: 72 }, { t: 17.32, pos: [5.0, 1.55, 1.3], look: [5.6, 1.5, -1.6], fov: 66 }],
  6: [{ t: 17.32, pos: [4.6, 1.55, 0.6], look: [-6, 1.4, -5], fov: 74 }, { t: 19.2, pos: [3.4, 1.55, -0.6], look: [-6, 1.4, -4.6], fov: 70, walk: true }, { t: 21.22, pos: [2.8, 1.55, -1.0], look: [-3.6, 1.5, -4.0], fov: 64 }],
  7: [{ t: 21.22, pos: [2.8, 1.55, -1.0], look: [2.8, 0.6, -1.5], fov: 70 }, { t: 25.12, pos: [2.8, 1.52, -1.0], look: [2.8, 0.75, -1.6], fov: 66 }],
  8: [{ t: 25.12, pos: [2.8, 1.52, -1.0], look: [3.6, 1.2, -1.6], fov: 72 }, { t: 27.3, pos: [2.8, 1.52, -1.0], look: [2.8, 0.7, -1.6], fov: 66 }, { t: 30.58, pos: [2.8, 1.5, -1.0], look: [2.8, 0.75, -1.6], fov: 62 }],
  9: [{ t: 30.58, pos: [2.6, 1.55, -1.2], look: [-6, 1.5, -5], fov: 70 }, { t: 35.3, pos: [2.0, 1.55, -1.6], look: [-6, 1.6, -5], fov: 54 }],
  10: [{ t: 35.3, pos: [1.6, 1.55, -2.0], look: [0.6, 1.5, -3.0], fov: 72 }, { t: 39.16, pos: [1.6, 1.54, -2.0], look: [0.6, 1.5, -3.0], fov: 64 }],
  11: [{ t: 39.16, pos: [1.4, 1.55, -2.4], look: [-6, 0.1, -5], fov: 72 }, { t: 42.4, pos: [1.2, 1.5, -2.6], look: [-6, 0.0, -5], fov: 60 }, { t: 47, pos: [1.1, 1.48, -2.7], look: [-6, 0.0, -5], fov: 52 }],
};
export const KICKS = [T.agora, T.ali, ...KNOCKS, T.entrando];
export type Cam = { pos: THREE.Vector3; look: THREE.Vector3; fov: number; roll: number; walking: boolean };
export const camAt = (f: number): Cam => {
  const t = f / FPS, s = shotAt(f), ks = KEYS[s.id];
  let i = 0;
  while (i < ks.length - 1 && t >= ks[i + 1].t) i++;
  const a = ks[i], b = ks[Math.min(i + 1, ks.length - 1)];
  const u = b.t > a.t ? (t - a.t) / (b.t - a.t) : 0, w = sm(u);
  const L = (x: [number, number, number], y: [number, number, number]) => V(lerp(x[0], y[0], w), lerp(x[1], y[1], w), lerp(x[2], y[2], w));
  const pos = L(a.pos, b.pos), look = L(a.look, b.look);
  const walking = !!a.walk && u < 1;
  // passo: sobe e desce e balança de leve (câmera "na mão" de quem anda); parado, respira
  const bob = walking ? Math.abs(Math.sin(t * 6.2)) * 0.05 : Math.sin(t * 1.6) * 0.006;
  const sway = walking ? Math.sin(t * 3.1) * 0.025 : Math.sin(t * 0.9) * 0.006;
  const kick = KICKS.reduce((acc, k) => { const d = t - k; return d >= 0 && d < 0.2 ? acc + (1 - d / 0.2) * 0.03 * (Math.round(d * FPS) % 2 ? 1 : -1) : acc; }, 0);
  pos.y += bob + kick; look.y += bob * 0.6;
  return { pos, look, fov: lerp(a.fov, b.fov, w), roll: sway + kick * 0.5, walking };
};
export { clamp01, sm, lerp };
