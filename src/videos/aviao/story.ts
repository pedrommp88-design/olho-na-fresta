// Tempos, cenas e câmera do Deu Ruim #1 (tempos tirados de out/ep01/words.json, voz já com pausas encurtadas).
import * as THREE from "three";
import { V } from "./models";

export const FPS = 30;
export const TOTAL = 1000; // 33,3 s (fala termina em 32,2 s)
// lugares num mundo só (deslocados em x)
export const PX = { ceu: 0, patio: 1000, balanca: 2000, cabine: 3000, gimli: 4000 };

// palavras-chave (s)
export const T = {
  combustivel: 1.5, libra: 4.19, canada: 4.79, quebrou: 8.28, conta: 9.53, tem: 10.48, conferi: 11.49, chefe: 12.89,
  voo: 14.18, apagaram: 15.51, contaSaiu: 16.47, libra2: 17.19, metade: 18.36, quilo: 19.01,
  sorte: 19.75, planador: 21.54, planou: 22.47, base: 23.11, pista: 24.96, gente: 26.33,
  pousou: 26.99, vivo: 28.71, apelido: 30.18, gimli: 31.51,
};
export type Light = "day" | "golden";
export type Shot = { id: number; a: number; b: number; light: Light };
const F = (s: number) => Math.round(s * FPS);
export const SHOTS: Shot[] = [
  { id: 1, a: 0, b: F(4.7), light: "day" },       // gancho: avião lá no alto, motores apagam
  { id: 2, a: F(4.7), b: F(10.4), light: "day" },   // pátio: marcador quebra, conta na mão
  { id: 3, a: F(10.4), b: F(13.55), light: "day" }, // "tem certeza?" / "conferi duas vezes"
  { id: 4, a: F(13.55), b: F(16.25), light: "day" },// no meio do voo, os dois motores apagam
  { id: 5, a: F(16.25), b: F(19.5), light: "day" }, // balança: quilo x libra
  { id: 6, a: F(19.5), b: F(22.25), light: "day" }, // cabine: o comandante pilotava planador
  { id: 7, a: F(22.25), b: F(26.85), light: "golden" }, // planando até a base / pista de corrida
  { id: 8, a: F(26.85), b: TOTAL + 999, light: "golden" }, // pouso e todo mundo vivo
];
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const FLASHES = [F(4.7), F(13.55), F(22.25)];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const sm = (x: number) => { const u = clamp01(x); return u * u * u * (u * (6 * u - 15) + 10); };
export const eo = (x: number) => 1 - (1 - clamp01(x)) ** 3;
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

// ------------------------------------------------------------------ trajeto do avião na chegada a Gimli (cenas 7 e 8)
/** posição (relativa a PX.gimli) e inclinação do avião no tempo t */
export const glidePath = (t: number) => {
  if (t < T.pousou) {
    const u = clamp01((t - 22.25) / (T.pousou - 22.25));
    return { x: lerp(-260, 0, u), y: lerp(48, 3.17, sm(Math.min(1, u * 1.02)) ** 0.85), pitch: lerp(-0.05, 0.06, u), roll: Math.sin(u * 5) * 0.05 * (1 - u) };
  }
  const d = t - T.pousou, stop = 2.4; // freia em 2,4 s
  const k = clamp01(d / stop);
  return { x: 46 * (1 - (1 - k) ** 2) * 0.62, y: 3.17, pitch: d < 0.5 ? 0.06 * (1 - d / 0.5) : 0, roll: 0 };
};

// ------------------------------------------------------------------ câmera
type Key = { t: number; pos: [number, number, number]; look: [number, number, number]; fov: number; roll?: number };
const G = PX.gimli, P = PX.patio, B = PX.balanca, C = PX.cabine;
// nas cenas 1, 4, 7 e 8 a câmera é relativa a um alvo que anda (ver camAt)
const KEYS: Record<number, Key[]> = {
  1: [
    { t: 0.0, pos: [30, 6, 40], look: [0, -1, 0], fov: 40 },
    { t: 2.6, pos: [22, 2.5, 30], look: [2, -1.4, 2], fov: 38, roll: 0.04 },
    { t: 4.7, pos: [16, 0.5, 24], look: [3, -1.8, 4], fov: 36, roll: 0.07 },
  ],
  2: [
    { t: 4.7, pos: [P - 30, 22, 46], look: [P - 2, 2, 0], fov: 44 },
    { t: 7.2, pos: [P + 5.6, 1.9, 8.2], look: [P + 3.0, 1.5, 2.6], fov: 38 },
    { t: 8.0, pos: [P + 3.4, 2.2, 5.6], look: [P + 2.2, 1.9, 1.2], fov: 34 },
    { t: 9.3, pos: [P + 3.2, 2.1, 5.0], look: [P + 2.2, 1.9, 1.2], fov: 30 },
    { t: 9.4, pos: [P + 5.6, 1.7, 6.2], look: [P + 3.2, 1.25, 3.2], fov: 36 },
    { t: 10.4, pos: [P + 5.3, 1.65, 5.8], look: [P + 3.2, 1.25, 3.2], fov: 31 },
  ],
  3: [
    { t: 10.4, pos: [P + 2.1, 1.75, 5.8], look: [P + 5.0, 1.55, 3.4], fov: 34 },
    { t: 11.4, pos: [P + 2.25, 1.75, 5.7], look: [P + 5.0, 1.55, 3.4], fov: 30 },
    { t: 11.42, pos: [P + 7.4, 1.9, 6.2], look: [P + 3.2, 1.45, 3.2], fov: 32 },
    { t: 13.55, pos: [P + 7.0, 1.85, 5.8], look: [P + 3.2, 1.45, 3.2], fov: 27 },
  ],
  4: [
    { t: 13.55, pos: [14, -0.4, 16], look: [4, -1.9, 5.3], fov: 36 },
    { t: 15.4, pos: [12, -1.0, 13.5], look: [4.5, -1.95, 5.3], fov: 32 },
    { t: 15.45, pos: [-6, 4, 26], look: [1, -0.5, 0], fov: 44, roll: -0.06 },
    { t: 16.25, pos: [-4, 3.2, 23], look: [1.5, -0.8, 0], fov: 40, roll: -0.09 },
  ],
  5: [
    { t: 16.25, pos: [B, 3.8, 20], look: [B, 3.0, 0], fov: 38 },
    { t: 18.0, pos: [B + 0.6, 3.6, 18], look: [B, 2.9, 0], fov: 37 },
    { t: 19.5, pos: [B + 1.0, 3.4, 16.5], look: [B, 2.8, 0], fov: 36, roll: -0.05 },
  ],
  6: [
    { t: 19.5, pos: [C + 5.4, 1.9, 0.0], look: [C - 0.7, 1.2, 0], fov: 38 },
    { t: 21.3, pos: [C + 4.9, 1.8, -0.3], look: [C - 0.7, 1.2, -0.6], fov: 34 },
    { t: 21.35, pos: [C + 3.0, 1.55, -1.4], look: [C - 0.75, 1.25, -1.2], fov: 30 },
    { t: 22.25, pos: [C + 2.8, 1.5, -1.35], look: [C - 0.75, 1.25, -1.2], fov: 26 },
  ],
  7: [
    { t: 22.25, pos: [-24, 6, 26], look: [4, -0.5, 0], fov: 46 },     // relativo ao avião
    { t: 24.8, pos: [-30, 9, 34], look: [6, -2, 0], fov: 48 },
    { t: 24.85, pos: [G + 30, 4, 30], look: [G - 40, 14, 0], fov: 50 }, // fixo: carros e público, avião chegando
    { t: 25.9, pos: [G + 31, 4.5, 32], look: [G - 30, 10, 0], fov: 50 },
    { t: 25.95, pos: [G + 46, 1.7, 4.8], look: [G + 47, 1.55, 12], fov: 46 },
    { t: 26.85, pos: [G + 46, 1.7, 5.4], look: [G + 47, 1.55, 12], fov: 40 },
  ],
  8: [
    { t: 26.85, pos: [G - 14, 2.6, 22], look: [G + 6, 3.0, 0], fov: 44 },
    { t: 28.2, pos: [G + 28, 2.4, 16], look: [G + 35, 1.6, 4], fov: 44 },
    { t: 30.0, pos: [G + 29, 3.4, 20], look: [G + 36, 1.8, 4], fov: 46 },
    { t: 33.4, pos: [G + 25, 8, 36], look: [G + 34, 3, 3], fov: 50 },
  ],
};
const CUTS = new Set([9.4, 11.42, 15.45, 21.35, 24.85, 25.95]);
const RELATIVE: Record<number, (t: number) => boolean> = { 1: () => true, 4: () => true, 7: (t) => t < 24.85 };
export const KICKS = [T.combustivel, T.quebrou, T.apagaram, T.pousou];

export type Cam = { pos: THREE.Vector3; look: THREE.Vector3; fov: number; roll: number };
/** planeAt devolve a posição do avião em voo (para as câmeras que acompanham) */
export const camAt = (f: number, planeAt: (t: number) => THREE.Vector3): Cam => {
  const t = f / FPS, s = shotAt(f), ks = KEYS[s.id];
  let i = 0;
  while (i < ks.length - 1 && t >= ks[i + 1].t) i++;
  const a = ks[i], b = ks[Math.min(i + 1, ks.length - 1)];
  let u = b.t > a.t ? (t - a.t) / (b.t - a.t) : 0;
  if (CUTS.has(b.t)) u = 0;
  const w = sm(u);
  const L = (x: [number, number, number], y: [number, number, number]) => V(lerp(x[0], y[0], w), lerp(x[1], y[1], w), lerp(x[2], y[2], w));
  const kick = KICKS.reduce((acc, k) => { const d = t - k; return d >= 0 && d < 0.23 ? acc + (1 - d / 0.23) * 0.06 * (Math.round(d * FPS) % 2 ? 1 : -1) : acc; }, 0);
  const pos = L(a.pos, b.pos), look = L(a.look, b.look);
  if (RELATIVE[s.id]?.(t)) { const p = planeAt(t); pos.add(p); look.add(p); }
  pos.y += kick; pos.x += kick * 0.5;
  return { pos, look, fov: lerp(a.fov, b.fov, w), roll: lerp(a.roll ?? 0, b.roll ?? 0, w) };
};
