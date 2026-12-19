// A Neblina — Parte 4 (o público votou ESCADA). Você desce a escada com a Bia e o professor, deixando o Caio no topo;
// no fim da escada está a porta de um "subsolo" que a escola não tem. Tempos das falas em lines.json (voz do Gemini).
// A escada fica longe da escola (z = -250 para baixo): ver ST em world.ts. d = distância descida.
import * as THREE from "three";
import { V } from "../aviao/models";
import { clamp01, sm, lerp } from "../aviao/story";
import { ST } from "./world";

export const FPS = 30;
export const POLL = 49.9;             // começa a tela "O que você faria?" (tempo da coreografia)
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
  caio: 3.0,      // o Caio para no topo da escada
  para: 14,       // vocês deixam de correr
  mae1: 26.6,     // a voz da "mãe" lá de cima
  cel: 29.9,      // o celular vibra
  porta: 41.8,    // a voz atrás da porta
  abre: 44.6,     // a maçaneta gira e a porta se entreabre
};
export type Shot = { id: number; a: number; b: number };
const starts = lc.map((l) => l.t0);
// um plano por fala (13 falas): cada um começa no início da fala e vai até o início da próxima
export const SHOTS: Shot[] = starts.map((t0, i) => ({ id: i + 1, a: i === 0 ? 0 : Math.round(t0 * FPS), b: i + 1 < starts.length ? Math.round(starts[i + 1] * FPS) : TOTAL + 999 }));
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];

// onde cada um está
export const X_ME = ST.SX + 0.45, X_BIA = ST.SX - 0.05, X_PROF = ST.SX + 0.6;
const SLOPE = ST.H / ST.D, LS = ST.N * ST.D;
/** altura do chão na distância u descida (u negativo = patamar do topo) */
export const floorU = (u: number) => -Math.min(Math.max(u, 0), LS) * SLOPE;
export const zOfU = (u: number) => ST.Z0 - u;
export const floorZ = (z: number) => floorU(ST.Z0 - z);
const DK: [number, number][] = [[0, 0], [4, 4.5], [11, 14], [20, 21], [32, 26.4], [300, 26.7]];
/** distância que você já desceu */
export const dMe = (t: number) => {
  let i = 0; while (i < DK.length - 2 && t >= DK[i + 1][0]) i++;
  const [t0, z0] = DK[i], [t1, z1] = DK[i + 1];
  return lerp(z0, z1, sm(clamp01((t - t0) / (t1 - t0))) * 0.5 + clamp01((t - t0) / (t1 - t0)) * 0.5);
};
export const zMe = (t: number) => zOfU(dMe(t));
export const correndo = (t: number) => t < T.para;
export const andando = (t: number) => dMe(t + 0.05) - dMe(t) > 0.006;
export const BIA_DZ = 1.7, PROF_DZ = 2.8;
/** o Caio: corre atrás de vocês no começo e para no topo da escada */
export const caioU = (t: number) => lerp(-2.2, 2.0, sm(clamp01(t / T.caio)));

type Key = { look: [number, number, number]; fov: number };
// olhar em relação à sua posição: [dx, altura sobre o chão do alvo, dz]  (dz negativo = para baixo da escada)
const BIAL: [number, number, number] = [X_BIA - X_ME, 1.4, BIA_DZ];
const PROFL: [number, number, number] = [X_PROF - X_ME, 1.55, PROF_DZ];
const FRENTE: [number, number, number] = [-0.3, 0.9, -9];
const PORTA: [number, number, number] = [-0.45, 1.2, -(ST.LT - 26.7)];
const KEYS: Record<number, [Key, Key]> = {
  1: [{ look: [0.3, 1.4, 2.6], fov: 66 }, { look: [0.1, 1.4, 3.6], fov: 58 }],         // olha pra trás: a mão do Caio, no topo
  2: [{ look: BIAL, fov: 62 }, { look: BIAL, fov: 54 }],                               // a Bia, chorando
  3: [{ look: PROFL, fov: 54 }, { look: PROFL, fov: 48 }],                             // o professor manda descer
  4: [{ look: FRENTE, fov: 66 }, { look: [-0.3, 0.9, -7], fov: 60 }],                  // você pergunta, de olho no fundo
  5: [{ look: PROFL, fov: 46 }, { look: PROFL, fov: 38 }],                             // o professor confessa
  6: [{ look: BIAL, fov: 52 }, { look: BIAL, fov: 46 }],                               // a Bia pergunta
  7: [{ look: PROFL, fov: 38 }, { look: PROFL, fov: 32 }],                             // "eu voltei sozinho"
  8: [{ look: [0.0, 1.9, 7], fov: 62 }, { look: [0.0, 2.1, 7.5], fov: 54 }],           // a voz lá de cima: a neblina desce a escada
  9: [{ look: [0.0, 1.2, -0.5], fov: 52 }, { look: [0.0, 1.25, -0.5], fov: 46 }],      // o celular
  10: [{ look: BIAL, fov: 48 }, { look: BIAL, fov: 42 }],                              // a Bia lê a mensagem
  11: [{ look: PROFL, fov: 44 }, { look: PROFL, fov: 38 }],                            // o professor, apavorado
  12: [{ look: PORTA, fov: 50 }, { look: [PORTA[0], 1.1, PORTA[2] + 0.3], fov: 40 }],  // a porta lá embaixo
  13: [{ look: [PORTA[0], 1.05, PORTA[2] + 0.3], fov: 36 }, { look: [PORTA[0], 1.0, PORTA[2] + 0.8], fov: 28 }], // a maçaneta gira
};
export const KICKS = [T.mae1, T.cel, T.porta];
export type Cam = { pos: THREE.Vector3; look: THREE.Vector3; fov: number; roll: number; walking: boolean };
export const camAt = (f: number): Cam => {
  const t = f / FPS, s = shotAt(f);
  const [a, b] = KEYS[s.id] ?? KEYS[13];
  const u = clamp01((f - s.a) / Math.max(1, Math.min(s.b, s.a + 5 * FPS) - s.a)), w = sm(u);
  const z = zMe(t);
  const L = (x: [number, number, number], y: [number, number, number]) => V(lerp(x[0], y[0], w), lerp(x[1], y[1], w), lerp(x[2], y[2], w));
  const rel = L(a.look as [number, number, number], b.look as [number, number, number]);
  const pos = V(X_ME, 1.55 + floorZ(z), z), look = V(X_ME + rel.x, floorZ(z + rel.z) + rel.y, z + rel.z);
  const walking = andando(t);
  const medo = s.id >= 8 ? 0.012 : 0;
  const bob = walking ? Math.abs(Math.sin(t * (correndo(t) ? 6.2 : 3.4))) * (correndo(t) ? 0.06 : 0.03) : Math.sin(t * 1.6) * 0.006 + Math.sin(t * 23) * medo;
  const sway = walking ? Math.sin(t * 3.1) * 0.03 : Math.sin(t * 0.9) * 0.006 + Math.sin(t * 17) * medo;
  const kick = KICKS.reduce((acc, k) => { const d = t - k; return d >= 0 && d < 0.2 ? acc + (1 - d / 0.2) * 0.03 * (Math.round(d * FPS) % 2 ? 1 : -1) : acc; }, 0);
  pos.y += bob + kick; look.y += bob * 0.6;
  return { pos, look, fov: lerp(a.fov, b.fov, w), roll: sway + kick * 0.5, walking };
};
export { clamp01, sm, lerp };
