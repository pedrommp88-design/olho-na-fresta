// A Neblina — Parte 3 (o público votou CORRER). Você foge pelo corredor com a Bia e o professor; no fim do corredor
// (a escada) está o Caio, de costas. Tempos das falas em lines.json (voz do Gemini).
// Corredor: x de -6,1 a -9,6 (centro -7,85), corre ao longo de z (para z negativo). Escada ao fundo, em z = -37.
import * as THREE from "three";
import { V } from "../aviao/models";
import { clamp01, sm, lerp } from "../aviao/story";

export const FPS = 30;
export const POLL = 52.8;             // começa a tela "O que você faria?" (tempo da coreografia)
export const TOTAL = Math.round((POLL + 4.6) * FPS);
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
export const warpF = (f: number) => interp(f / FPS, 0) * FPS;
export const unwarp = (s: number) => interp(s, 1);
export const TOTAL_FINAL = Math.round((unwarp(POLL) + 4.6) * FPS);

// momentos da coreografia
export const T = {
  mae1: 7.4,      // a voz da "mãe" atrás de vocês
  para: 24.2,     // vocês param de correr
  alguem: 28.3,   // a Bia vê alguém no fim do corredor
  vira: 34.8,     // o Caio começa a virar
  mae2: 40.2,     // a voz da "mãe" sai do Caio
  mao: 47.5,      // o Caio estica a mão
};
export type Shot = { id: number; a: number; b: number };
const starts = lc.map((l) => l.t0);
// um plano por fala (13 falas): cada um começa no início da fala e vai até o início da próxima
export const SHOTS: Shot[] = starts.map((t0, i) => ({ id: i + 1, a: i === 0 ? 0 : Math.round(t0 * FPS), b: i + 1 < starts.length ? Math.round(starts[i + 1] * FPS) : TOTAL + 999 }));
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];

// onde cada um está
export const X_ME = -7.4, X_BIA = -7.9, X_PROF = -7.25;
const ZK: [number, number][] = [[0, -5.6], [2.85, -9.5], [11, -21], [20, -29], [T.para, -31.6], [31, -31.6], [47.5, -32.0], [200, -32.0]];
/** onde você está no corredor (z) */
export const zMe = (t: number) => {
  let i = 0; while (i < ZK.length - 2 && t >= ZK[i + 1][0]) i++;
  const [t0, z0] = ZK[i], [t1, z1] = ZK[i + 1];
  return lerp(z0, z1, clamp01((t - t0) / (t1 - t0)));
};
export const correndo = (t: number) => t < T.para;
export const BIA_DZ = 1.7, PROF_DZ = 2.8;
/** o Caio: de costas lá no fim; vira, e depois dá uns passos na sua direção */
export const caioZ = (t: number) => lerp(-35.7, -34.2, sm(clamp01((t - 41) / 9)));
export const caioRot = (t: number) => Math.PI * (1 - sm(clamp01((t - T.vira) / 2.8)));

type Key = { pos?: number; look: [number, number, number]; fov: number };
// olhar em relação à sua posição: [dx, y, dz]  (dz negativo = para o fundo do corredor)
const BIAL: [number, number, number] = [X_BIA - X_ME, 1.4, BIA_DZ];
const PROFL: [number, number, number] = [X_PROF - X_ME, 1.55, PROF_DZ];
const FRENTE: [number, number, number] = [-0.45, 1.35, -9];
const CAIOL = (z: number): [number, number, number] => [-0.5, 1.2, z];
const KEYS: Record<number, [Key, Key]> = {
  1: [{ look: FRENTE, fov: 72 }, { look: [-0.4, 1.35, -9], fov: 68 }],            // corre pelo corredor
  2: [{ look: BIAL, fov: 66 }, { look: BIAL, fov: 62 }],                          // olha para trás: a Bia
  3: [{ look: [-0.5, 1.2, 5.5], fov: 68 }, { look: [-0.5, 1.2, 5.5], fov: 60 }],   // a "mãe": a neblina se levanta atrás
  4: [{ look: PROFL, fov: 54 }, { look: PROFL, fov: 48 }],                        // o professor, gritando
  5: [{ look: FRENTE, fov: 66 }, { look: [-0.4, 1.3, -8], fov: 62 }],             // você pergunta, de olho no corredor
  6: [{ look: PROFL, fov: 46 }, { look: PROFL, fov: 40 }],                        // o professor confessa
  7: [{ look: BIAL, fov: 58 }, { look: BIAL, fov: 52 }],                          // você pergunta; a Bia reage
  8: [{ look: BIAL, fov: 56 }, { look: BIAL, fov: 50 }],                          // a Bia aponta
  9: [{ look: CAIOL(-3.7), fov: 46 }, { look: CAIOL(-3.7), fov: 40 }],            // o Caio, de costas
  10: [{ look: CAIOL(-3.7), fov: 40 }, { look: CAIOL(-3.2), fov: 34 }],           // o Caio vira
  11: [{ look: CAIOL(-3.0), fov: 32 }, { look: CAIOL(-2.6), fov: 28 }],           // a voz sai do Caio
  12: [{ look: [BIAL[0], 1.45, BIA_DZ], fov: 54 }, { look: [PROFL[0], 1.5, PROF_DZ], fov: 52 }], // Bia e professor, em choque
  13: [{ look: CAIOL(-2.4), fov: 46 }, { look: CAIOL(-2.2), fov: 40 }, ],         // a mão do Caio vem na sua direção
};
export const KICKS = [T.mae1, T.mae2];
export type Cam = { pos: THREE.Vector3; look: THREE.Vector3; fov: number; roll: number; walking: boolean };
export const camAt = (f: number): Cam => {
  const t = f / FPS, s = shotAt(f);
  const [a, b] = KEYS[s.id] ?? KEYS[13];
  const u = clamp01((f - s.a) / Math.max(1, Math.min(s.b, s.a + 5 * FPS) - s.a)), w = sm(u);
  const z = zMe(t);
  const L = (x: [number, number, number], y: [number, number, number]) => V(lerp(x[0], y[0], w), lerp(x[1], y[1], w), lerp(x[2], y[2], w));
  const rel = L(a.look as [number, number, number], b.look as [number, number, number]);
  const pos = V(X_ME, 1.55, z), look = V(X_ME + rel.x, rel.y, z + rel.z);
  const walking = correndo(t);
  const medo = s.id >= 9 ? 0.012 : 0;
  const bob = walking ? Math.abs(Math.sin(t * 6.2)) * 0.06 : Math.sin(t * 1.6) * 0.006 + Math.sin(t * 23) * medo;
  const sway = walking ? Math.sin(t * 3.1) * 0.03 : Math.sin(t * 0.9) * 0.006 + Math.sin(t * 17) * medo;
  const kick = KICKS.reduce((acc, k) => { const d = t - k; return d >= 0 && d < 0.2 ? acc + (1 - d / 0.2) * 0.03 * (Math.round(d * FPS) % 2 ? 1 : -1) : acc; }, 0);
  pos.y += bob + kick; look.y += bob * 0.6;
  return { pos, look, fov: lerp(a.fov, b.fov, w), roll: sway + kick * 0.5, walking };
};
export { clamp01, sm, lerp };
