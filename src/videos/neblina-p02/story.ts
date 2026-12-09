// A Neblina — Parte 2 (série de suspense em primeira pessoa). Tempos das falas em lines.json (Kokoro).
// Mapa da sala: frente (lousa) em z = -8, janelas na parede x = +6 (a quadra fica lá fora, x > 6), porta na parede
// x = -6 perto da frente (z = -5). Você senta em (0,5, 1,5).
import * as THREE from "three";
import { V } from "../aviao/models";
import { clamp01, sm, lerp } from "../aviao/story";

export const FPS = 30;
export const TOTAL = 1410;            // 47 s na coreografia: falas até 42,1 s + votação
export const POLL = 42.3;             // começa a tela "O que você faria?" (tempo da coreografia)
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
  mae: 4.6, msg: 24.6, data: 29.0, recebi: 33.2, mae2: 36.3, macaneta: 39.3,
};
export type Shot = { id: number; a: number; b: number };
const F = (s: number) => Math.round(s * FPS);
export const SHOTS: Shot[] = [
  { id: 1, a: 0, b: F(4.58) },         // no chão da sala: a neblina cobre tudo
  { id: 2, a: F(4.58), b: F(7.62) },   // a porta: voz da "mãe"
  { id: 3, a: F(7.62), b: F(11.05) },  // a Bia, tremendo
  { id: 4, a: F(11.05), b: F(14.48) }, // o professor sussurra
  { id: 5, a: F(14.48), b: F(18.29) }, // você encara o professor
  { id: 6, a: F(18.29), b: F(22.49) }, // professor: "dez anos"
  { id: 7, a: F(22.49), b: F(24.44) }, // a Bia: "outro Caio?"
  { id: 8, a: F(24.44), b: F(32.86) }, // o celular: mensagem do Caio e a data
  { id: 9, a: F(32.86), b: F(36.25) }, // professor pálido
  { id: 10, a: F(36.25), b: F(39.3) }, // a porta de novo
  { id: 11, a: F(39.3), b: TOTAL + 999 }, // a maçaneta gira (+ votação)
];
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const KNOCKS: number[] = [];

// câmera: sempre na altura dos olhos; "bob" só ao andar (aqui todo mundo fica agachado perto da mesa do professor)
type Key = { t: number; pos: [number, number, number]; look: [number, number, number]; fov: number; walk?: boolean };
const KEYS: Record<number, Key[]> = {
  1: [{ t: 0, pos: [2.0, 1.3, -1.8], look: [-6, 0.2, -5], fov: 74 }, { t: 4.58, pos: [2.0, 1.3, -1.8], look: [-6, 0.3, -5], fov: 68 }],
  2: [{ t: 4.58, pos: [2.0, 1.4, -1.8], look: [-6, 1.4, -5], fov: 62 }, { t: 7.62, pos: [2.0, 1.4, -1.8], look: [-6, 1.5, -5], fov: 54 }],
  3: [{ t: 7.62, pos: [2.1, 1.5, -1.5], look: [3.2, 1.4, -1.2], fov: 68 }, { t: 11.05, pos: [2.1, 1.5, -1.5], look: [3.2, 1.45, -1.2], fov: 62 }],
  4: [{ t: 11.05, pos: [1.6, 1.55, -2.0], look: [0.6, 1.5, -3.0], fov: 72 }, { t: 14.48, pos: [1.6, 1.54, -2.0], look: [0.6, 1.5, -3.0], fov: 64 }],
  5: [{ t: 14.48, pos: [1.9, 1.5, -1.6], look: [0.6, 1.55, -3.0], fov: 62 }, { t: 18.29, pos: [1.9, 1.5, -1.6], look: [0.6, 1.55, -3.0], fov: 56 }],
  6: [{ t: 18.29, pos: [1.5, 1.6, -2.3], look: [0.6, 1.6, -3.0], fov: 54 }, { t: 22.49, pos: [1.4, 1.6, -2.35], look: [0.6, 1.62, -3.0], fov: 46 }],
  7: [{ t: 22.49, pos: [2.1, 1.5, -1.5], look: [3.2, 1.4, -1.2], fov: 62 }, { t: 24.44, pos: [2.1, 1.5, -1.5], look: [3.2, 1.4, -1.2], fov: 56 }],
  8: [{ t: 24.44, pos: [2.0, 1.52, -1.8], look: [2.0, 0.7, -2.4], fov: 68 }, { t: 32.86, pos: [2.0, 1.5, -1.8], look: [2.0, 0.75, -2.4], fov: 60 }],
  9: [{ t: 32.86, pos: [1.6, 1.55, -2.0], look: [0.6, 1.5, -3.0], fov: 66 }, { t: 36.25, pos: [1.6, 1.54, -2.0], look: [0.6, 1.5, -3.0], fov: 56 }],
  10: [{ t: 36.25, pos: [2.0, 1.45, -1.8], look: [-6, 1.4, -5], fov: 58 }, { t: 39.3, pos: [1.2, 1.45, -2.4], look: [-6, 1.3, -5], fov: 50 }],
  11: [{ t: 39.3, pos: [-2.6, 1.45, -4.4], look: [-6, 1.15, -5], fov: 66 }, { t: 42.3, pos: [-2.8, 1.45, -4.5], look: [-6, 1.1, -5], fov: 56 }, { t: 47, pos: [-2.9, 1.45, -4.5], look: [-6, 1.1, -5], fov: 48 }],
};
export const KICKS = [T.msg, T.macaneta];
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
