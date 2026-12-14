// A Neblina — Parte 2 (o público votou ABRIR). Tempos das falas em lines.json (voz do Gemini).
// Mapa da sala: frente (lousa) em z = -8, janelas na parede x = +6, porta na parede x = -6 (vão em z -5,6 a -4,4).
// Atrás da porta: o corredor (x < -6), tomado pela neblina. Você fica de pé perto da porta (-4,5; -4,85).
import * as THREE from "three";
import { V } from "../aviao/models";
import { clamp01, sm, lerp } from "../aviao/story";

export const FPS = 30;
export const POLL = 56.2;             // começa a tela "O que você faria?" (tempo da coreografia)
export const TOTAL = Math.round((POLL + 4.6) * FPS);
// A coreografia foi feita sobre a voz final (lines_cena.json = lines.json). Se as vozes forem geradas de novo
// (no GitHub, por exemplo), ANCH liga o começo de cada fala nova ao da coreografia e tudo estica junto.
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

// momentos da coreografia
export const T = {
  abre: 6.5,      // a porta abre
  vibra: 17.6,    // o celular do Caio vibra no chão
  msg: 21.5,      // "Não confia no professor"
  msgFim: 26.5,
  data: 36.8,     // a data: enviada há 10 anos
  dataFim: 41.1,
  mae: 46.3,      // a voz da mãe atrás de você
  vira: 49.3,     // você começa a virar
};
export type Shot = { id: number; a: number; b: number };
const F = (s: number) => Math.round(s * FPS);
export const SHOTS: Shot[] = [
  { id: 1, a: 0, b: F(3.5) },            // você anda até a porta
  { id: 2, a: F(3.5), b: F(6.0) },       // a Bia grita
  { id: 3, a: F(6.0), b: F(11.75) },     // a porta abre: corredor vazio, neblina entrando
  { id: 4, a: F(11.75), b: F(17.35) },   // o professor, furioso
  { id: 5, a: F(17.35), b: F(21.4) },    // o celular caído na porta
  { id: 6, a: F(21.4), b: F(26.5) },     // a mensagem do Caio
  { id: 7, a: F(26.5), b: F(30.65) },    // a Bia desconfia do professor
  { id: 8, a: F(30.65), b: F(36.6) },    // o professor: "dez anos"
  { id: 9, a: F(36.6), b: F(41.1) },     // a data da mensagem
  { id: 10, a: F(41.1), b: F(46.2) },    // o professor: "outro Caio"
  { id: 11, a: F(46.2), b: F(49.0) },    // a voz atrás de você: a Bia e o professor olham por cima do seu ombro
  { id: 12, a: F(49.0), b: TOTAL + 999 },// você vira devagar (+ votação)
];
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];

// onde cada um está
export const ME: [number, number, number] = [-4.5, 1.55, -4.85];
export const BIA_POS: [number, number] = [-2.4, -4.15];
export const PROF_POS: [number, number] = [-2.7, -5.3];
export const PHONE_POS: [number, number, number] = [-5.55, 0.02, -4.75];
const BIA_H: [number, number, number] = [BIA_POS[0], 1.42, BIA_POS[1]];
const PROF_H: [number, number, number] = [PROF_POS[0], 1.62, PROF_POS[1]];
const DOOR: [number, number, number] = [-6.05, 1.25, -5.0];

type Key = { t: number; pos: [number, number, number]; look: [number, number, number]; fov: number; walk?: boolean };
const KEYS: Record<number, Key[]> = {
  1: [{ t: 0, pos: [-1.6, 1.55, -3.3], look: [-6, 1.3, -5], fov: 70, walk: true }, { t: 3.5, pos: [-4.2, 1.55, -4.75], look: DOOR, fov: 60 }],
  2: [{ t: 3.5, pos: [-4.3, 1.55, -4.8], look: BIA_H, fov: 62 }, { t: 6.0, pos: [-4.3, 1.55, -4.8], look: [BIA_H[0], 1.45, BIA_H[2]], fov: 56 }],
  3: [{ t: 6.0, pos: [-4.4, 1.55, -4.85], look: DOOR, fov: 64 }, { t: 8.5, pos: [-4.55, 1.55, -4.7], look: [-9, 1.4, -4.9], fov: 62 },
      { t: 11.75, pos: [-4.65, 1.52, -4.65], look: [-9.4, 1.3, -4.9], fov: 54 }],
  4: [{ t: 11.75, pos: ME, look: PROF_H, fov: 58 }, { t: 17.35, pos: [-4.3, 1.55, -4.95], look: PROF_H, fov: 48 }],
  5: [{ t: 17.35, pos: [-4.75, 1.5, -4.7], look: [PHONE_POS[0], 0.0, PHONE_POS[2]], fov: 62 }, { t: 21.4, pos: [-4.9, 1.35, -4.7], look: [PHONE_POS[0], 0.0, PHONE_POS[2]], fov: 52 }],
  6: [{ t: 21.4, pos: ME, look: [-5.2, 0.85, -4.85], fov: 62 }, { t: 26.5, pos: ME, look: [-5.2, 0.85, -4.85], fov: 56 }],
  7: [{ t: 26.5, pos: ME, look: BIA_H, fov: 60 }, { t: 30.65, pos: ME, look: BIA_H, fov: 52 }],
  8: [{ t: 30.65, pos: ME, look: PROF_H, fov: 56 }, { t: 36.6, pos: [-3.9, 1.58, -5.0], look: PROF_H, fov: 46 }],
  9: [{ t: 36.6, pos: ME, look: [-5.2, 0.85, -4.85], fov: 60 }, { t: 41.1, pos: ME, look: [-5.2, 0.85, -4.85], fov: 52 }],
  10: [{ t: 41.1, pos: [-3.9, 1.58, -5.0], look: PROF_H, fov: 48 }, { t: 46.2, pos: [-3.6, 1.6, -5.05], look: PROF_H, fov: 40 }],
  // a Bia e o professor de frente para você, olhando para algo ATRÁS de você
  11: [{ t: 46.2, pos: [-4.7, 1.55, -4.85], look: [-2.55, 1.45, -4.75], fov: 68 }, { t: 49.0, pos: [-4.7, 1.55, -4.85], look: [-2.55, 1.45, -4.75], fov: 60 }],
  // você vira devagar para trás (para a porta)... e a votação corta no meio da virada
  12: [{ t: 49.0, pos: [-4.7, 1.55, -4.85], look: [-2.55, 1.45, -4.75], fov: 60 }, { t: 51.5, pos: [-4.7, 1.55, -4.85], look: [-4.6, 1.45, -2.6], fov: 60 },
       { t: 56.2, pos: [-4.7, 1.5, -4.85], look: [-6.5, 1.35, -4.9], fov: 54 }, { t: 61, pos: [-4.7, 1.5, -4.85], look: [-6.5, 1.35, -4.95], fov: 50 }],
};
export const KICKS = [T.abre, T.vibra, T.mae];
export type Cam = { pos: THREE.Vector3; look: THREE.Vector3; fov: number; roll: number; walking: boolean };
export const camAt = (f: number): Cam => {
  const t = f / FPS, s = shotAt(f), ks = KEYS[s.id];
  let i = 0;
  while (i < ks.length - 1 && t >= ks[i + 1].t) i++;
  const a = ks[i], b = ks[Math.min(i + 1, ks.length - 1)];
  const u = b.t > a.t ? clamp01((t - a.t) / (b.t - a.t)) : 0, w = sm(u);
  const L = (x: [number, number, number], y: [number, number, number]) => V(lerp(x[0], y[0], w), lerp(x[1], y[1], w), lerp(x[2], y[2], w));
  const pos = L(a.pos, b.pos), look = L(a.look, b.look);
  const walking = !!a.walk && u < 1;
  // passo: sobe e desce e balança de leve (câmera "na mão" de quem anda); parado, respira; no fim, a mão treme
  const medo = s.id === 12 ? 0.012 : 0;
  const bob = walking ? Math.abs(Math.sin(t * 6.2)) * 0.05 : Math.sin(t * 1.6) * 0.006 + Math.sin(t * 23) * medo;
  const sway = walking ? Math.sin(t * 3.1) * 0.025 : Math.sin(t * 0.9) * 0.006 + Math.sin(t * 17) * medo;
  const kick = KICKS.reduce((acc, k) => { const d = t - k; return d >= 0 && d < 0.2 ? acc + (1 - d / 0.2) * 0.03 * (Math.round(d * FPS) % 2 ? 1 : -1) : acc; }, 0);
  pos.y += bob + kick; look.y += bob * 0.6;
  return { pos, look, fov: lerp(a.fov, b.fov, w), roll: sway + kick * 0.5, walking };
};
export { clamp01, sm, lerp };
