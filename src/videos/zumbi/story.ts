// Último Aviso — Apocalipse Zumbi, parte 1 (tempos de out/ua01/words.json, voz Kokoro pm_alex 1.1 + pf_dora na mãe).
// Mapa (z+ vai para a rua): casa do Léo na origem, frente em z = 0, quarto no 2º andar (y 3–6), hall no térreo;
// quintal z 0–5, calçada 5–7, rua 7–15, calçada 15–17, casas da frente com a fachada em z = 18.
import * as THREE from "three";
import { V } from "../aviao/models";
import { clamp01, sm, lerp } from "../aviao/story";

export const FPS = 30;
export const TOTAL = 1380; // 46 s (fala termina em 44,6 s)
export const T = {
  tocou: 2.2, alerta: 3.96, porta: 6.22, casa: 7.72, golpe: 9.89, virou: 10.58, dormir: 12.09,
  cachorros: 13.92, latir: 15.49, todos: 16.16, janela: 18.98, gente: 21.04, cima: 23.32, dele: 24.93,
  apagar: 27.46, uma1: 28.19, uma2: 28.72, bateu: 30.19, tres: 31.38, devagar: 32.69,
  leo: 33.98, mae: 35.71, viajando: 38.09, vibrou: 40.05, vozes: 42.05, parte: 43.1, amanha: 43.85,
};
export const KNOCKS = [30.25, 31.0, 31.75];
export const LAMP_OFF = [27.46, 27.85, 28.19, 28.46, 28.72, 29.0]; // do poste mais longe ao mais perto
export type Light = "night" | "day";
export type Shot = { id: number; a: number; b: number; light: Light };
const F = (s: number) => Math.round(s * FPS);
export const SHOTS: Shot[] = [
  { id: 1, a: 0, b: F(3.9), light: "night" },        // rua: todos os celulares acendem ao mesmo tempo
  { id: 2, a: F(3.9), b: F(8.55), light: "night" },  // a tela do alerta
  { id: 3, a: F(8.55), b: F(13.0), light: "night" }, // Léo na cama: "é golpe", vira pro lado
  { id: 4, a: F(13.0), b: F(18.0), light: "night" }, // o cachorro para de latir e se esconde
  { id: 5, a: F(18.0), b: F(21.6), light: "night" }, // Léo na janela: a rua cheia de gente
  { id: 6, a: F(21.6), b: F(25.8), light: "night" }, // de baixo: todos olhando pra janela dele
  { id: 7, a: F(25.8), b: F(29.6), light: "night" }, // os postes apagam um por um
  { id: 8, a: F(29.6), b: F(33.8), light: "night" }, // batidas na porta
  { id: 9, a: F(33.8), b: F(36.4), light: "night" }, // "Léo, abre. Sou eu, a mãe."
  { id: 10, a: F(36.4), b: F(39.1), light: "day" },  // lembrança: a mãe viajando
  { id: 11, a: F(39.1), b: F(42.95), light: "night" }, // o celular: "eles imitam vozes"
  { id: 12, a: F(42.95), b: TOTAL + 999, light: "night" }, // a maçaneta gira
];
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const FLASHES = [F(36.4), F(39.1)];

type Key = { t: number; pos: [number, number, number]; look: [number, number, number]; fov: number; roll?: number };
const KEYS: Record<number, Key[]> = {
  1: [
    { t: 0.0, pos: [-26, 9, 34], look: [-2, 2.5, 8], fov: 44 },
    { t: 3.9, pos: [-20, 7, 30], look: [0, 2.8, 8], fov: 42 },
  ],
  2: [
    { t: 3.9, pos: [-0.9, 4.65, -5.2], look: [-0.9, 3.92, -6.0], fov: 34 },
    { t: 8.55, pos: [-0.9, 4.45, -5.5], look: [-0.9, 3.92, -6.0], fov: 30 },
  ],
  3: [
    { t: 8.55, pos: [0.6, 5.6, -1.6], look: [-2.6, 3.7, -4.6], fov: 42 },
    { t: 10.4, pos: [0.2, 5.3, -2.2], look: [-2.6, 3.8, -4.6], fov: 38 },
    { t: 13.0, pos: [-0.2, 5.0, -2.7], look: [-2.6, 3.8, -4.7], fov: 33, roll: 0.03 },
  ],
  4: [
    { t: 13.0, pos: [9.5, 1.3, 7.5], look: [4.2, 0.7, 2.6], fov: 40 },
    { t: 15.4, pos: [8.6, 1.1, 6.4], look: [4.2, 0.6, 2.6], fov: 36 },
    { t: 15.45, pos: [6.2, 0.6, 4.6], look: [4.2, 0.5, 2.4], fov: 34 },
    { t: 18.0, pos: [5.9, 0.6, 4.3], look: [4.2, 0.45, 2.3], fov: 30 },
  ],
  5: [
    { t: 18.0, pos: [0.9, 4.9, -3.6], look: [0, 4.3, 0], fov: 40 },
    { t: 19.7, pos: [0.7, 4.75, -2.6], look: [-0.2, 3.2, 10], fov: 46 },
    { t: 21.6, pos: [0.6, 4.7, -2.2], look: [-0.2, 2.4, 11], fov: 42 },
  ],
  6: [
    { t: 21.6, pos: [3.0, 1.3, 17.5], look: [0, 3.6, 0], fov: 46 },
    { t: 24.0, pos: [1.8, 1.25, 15.5], look: [0, 4.3, 0], fov: 38 },
    { t: 25.8, pos: [0.9, 1.4, 13.5], look: [0, 4.5, 0], fov: 26, roll: -0.04 },
  ],
  7: [
    { t: 25.8, pos: [-34, 5, 11], look: [10, 2.0, 9], fov: 44 },
    { t: 29.6, pos: [-29, 4.2, 11.5], look: [12, 1.8, 9], fov: 40 },
  ],
  8: [
    { t: 29.6, pos: [-0.6, 1.7, -5.2], look: [2.5, 1.1, -0.3], fov: 42 },
    { t: 33.8, pos: [0.3, 1.6, -4.2], look: [2.5, 1.15, -0.3], fov: 34 },
  ],
  9: [
    { t: 33.8, pos: [2.2, 0.35, -1.9], look: [2.5, 0.15, 0], fov: 40 },
    { t: 35.0, pos: [2.3, 0.32, -1.6], look: [2.5, 0.15, 0], fov: 34 },
    { t: 35.05, pos: [0.8, 1.55, -1.6], look: [2.4, 1.2, -0.6], fov: 38 },
    { t: 36.4, pos: [0.9, 1.5, -1.5], look: [2.4, 1.2, -0.6], fov: 32 },
  ],
  10: [
    { t: 36.4, pos: [10, 2.4, 12], look: [3, 1.3, 4], fov: 42 },
    { t: 39.1, pos: [9, 2.2, 11], look: [3, 1.3, 4], fov: 38 },
  ],
  11: [
    { t: 39.1, pos: [1.3, 1.85, -3.6], look: [2.3, 1.55, -2.6], fov: 34 },
    { t: 41.0, pos: [1.4, 1.8, -3.5], look: [2.3, 1.5, -2.6], fov: 30 },
    { t: 41.05, pos: [3.2, 1.65, -1.2], look: [2.4, 1.55, -2.6], fov: 34 },
    { t: 42.95, pos: [3.1, 1.6, -1.35], look: [2.4, 1.55, -2.6], fov: 28, roll: 0.05 },
  ],
  12: [
    { t: 42.95, pos: [2.6, 1.45, -2.4], look: [2.95, 1.05, 0], fov: 36 },
    { t: 46.0, pos: [2.65, 1.25, -1.4], look: [2.95, 1.05, 0], fov: 26, roll: -0.06 },
  ],
};
const CUTS = new Set([15.45, 35.05, 41.05]);
export const KICKS = [T.tocou, ...KNOCKS, 43.3];

export type Cam = { pos: THREE.Vector3; look: THREE.Vector3; fov: number; roll: number };
export const camAt = (f: number): Cam => {
  const t = f / FPS, s = shotAt(f), ks = KEYS[s.id];
  let i = 0;
  while (i < ks.length - 1 && t >= ks[i + 1].t) i++;
  const a = ks[i], b = ks[Math.min(i + 1, ks.length - 1)];
  let u = b.t > a.t ? (t - a.t) / (b.t - a.t) : 0;
  if (CUTS.has(b.t)) u = 0;
  const w = sm(u);
  const L = (x: [number, number, number], y: [number, number, number]) => V(lerp(x[0], y[0], w), lerp(x[1], y[1], w), lerp(x[2], y[2], w));
  const kick = KICKS.reduce((acc, k) => { const d = t - k; return d >= 0 && d < 0.2 ? acc + (1 - d / 0.2) * 0.03 * (Math.round(d * FPS) % 2 ? 1 : -1) : acc; }, 0);
  const pos = L(a.pos, b.pos); pos.y += kick; pos.x += kick;
  return { pos, look: L(a.look, b.look), fov: lerp(a.fov, b.fov, w), roll: lerp(a.roll ?? 0, b.roll ?? 0, w) };
};
export { clamp01, sm, lerp };
