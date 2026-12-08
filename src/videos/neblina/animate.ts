// Pose de tudo em cada quadro de A Neblina #1.
import * as THREE from "three";
import { NOINK } from "../pisa/ink";
import { FogWorld } from "./world";
import { FPS, T, KNOCKS, POLL, shotAt, camAt, clamp01, sm, lerp } from "./story";
import { V } from "../aviao/models";
// tempos das falas na "coreografia" (a primeira gravação); a voz final é esticada até eles por warp (story.ts)
import LINES from "./lines_cena.json";

const back = (x: number) => { const u = clamp01(x), c1 = 1.9, c3 = c1 + 1; return 1 + c3 * (u - 1) ** 3 + c1 * (u - 1) ** 2; };
type Line = { texto: string; voz: string; t0: number; t1: number };
/** quem está falando no tempo t (para mexer a boca do personagem certo) */
const talking = (t: number, voz: string) => (LINES as Line[]).some((l) => l.voz.startsWith(voz) && !l.voz.includes("@") && t >= l.t0 && t <= l.t1);

export const updateWorld = (W: FogWorld, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) => {
  const t = f / FPS, s = shotAt(f), id = s.id;
  const c = camAt(f);
  cam.position.copy(c.pos); cam.up.set(0, 1, 0); cam.lookAt(c.look); cam.rotateZ(c.roll);
  cam.fov = c.fov; cam.near = 0.04; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  cam.layers.enable(NOINK);

  // ---- luz de dia nublado entrando pelas janelas; alarme vermelho no começo
  W.sky.position.copy(cam.position);
  const focus = c.look.clone();
  W.sun.position.copy(V(2, 1.5, -1)).addScaledVector(V(0.8, 0.6, 0.15).normalize(), 60); W.sun.target.position.set(2, 0, -1);
  const sc = W.sun.shadow.camera; sc.left = -16; sc.right = 16; sc.top = 16; sc.bottom = -16; sc.near = 10; sc.far = 140; sc.updateProjectionMatrix();
  W.alarm.intensity = t < 7.7 ? 6 * (0.5 + 0.5 * Math.sin(t * 7)) : 0;
  // ---- a neblina chega: paredão de fumaça vindo de longe até encostar na escola
  // no "engolindo a quadra" (6,4 s) ela já está no meio da quadra; no "não volta" (~19 s) encosta na escola
  const KF: [number, number][] = [[0, 64], [6.4, 30], [13, 17], [19, 9]];
  let front = KF[KF.length - 1][1];
  for (let k = 0; k < KF.length - 1; k++) if (t < KF[k + 1][0]) { front = lerp(KF[k][1], KF[k + 1][1], sm((t - KF[k][0]) / (KF[k + 1][0] - KF[k][0]))); break; }
  const p = clamp01((64 - front) / 55);
  W.wall.forEach((sp, i) => {
    const u = sp.userData as { z: number; y: number; k: number; dx: number };
    sp.position.set(front + u.dx + Math.sin(t * 0.4 + i) * 0.8, u.y + Math.sin(t * 0.3 + i) * 0.3, u.z + Math.cos(t * 0.25 + i) * 1.2);
    sp.scale.setScalar(u.k * (1 + 0.15 * Math.sin(t * 0.5 + i)));
  });
  W.fog.color.set("#dfe6ea"); W.fog.near = lerp(60, 5, p); W.fog.far = lerp(320, 26, p);
  scene.fog = W.fog; scene.background = null;

  const blink = (i: number) => { const k = (Math.round(f) + i * 37) % 71; return k === 0 || k === 3 ? 0.5 : k === 1 || k === 2 ? 1 : 0; };
  const gest = (t0: number, d = 0.32) => (t < t0 - 0.14 ? 0 : t < t0 ? -0.22 * sm((t - (t0 - 0.14)) / 0.14) : back((t - t0) / d));
  const mouth = (voz: string) => (talking(t, voz) ? Math.abs(Math.sin(t * 17)) : 0);
  const faceTo = (ch: { root: THREE.Object3D }, x: number, z: number) => Math.atan2(x - ch.root.position.x, z - ch.root.position.z);
  const me = c.pos;

  // ---- professor
  const P = W.prof;
  if (id <= 5) {
    P.root.position.set(-0.6, 0, -6.6); P.root.rotation.y = faceTo(P, me.x, me.z);
    const yell = gest(0.2, 0.4);
    P.pose({ t, face: talking(t, "pm_santa") ? "talk" : "shock", mouth: mouth("pm_santa"), blink: blink(1), armL: 0.4 + yell * 1.2, armR: 0.4 + yell * 1.2, elbowL: 0.6, elbowR: 0.6, lean: -yell * 0.08 });
  } else if (id === 6) {
    const u = sm((t - 17.3) / 1.6);
    P.root.position.set(lerp(-2.5, -5.1, u), 0, lerp(-6.2, -4.4, u));
    P.root.rotation.y = u < 1 ? faceTo(P, -6, -5) : faceTo(P, me.x, me.z);
    P.pose({ t, walk: u > 0.02 && u < 0.98 ? t * 1.8 : undefined, face: talking(t, "pm_santa") ? "talk" : "neutral", mouth: mouth("pm_santa"), blink: blink(1),
      fwdR: u >= 1 && t < 19 ? 1.3 : 0, elbowR: 0.4, nod: 0.05 });
  } else if (id >= 9) {
    const close = id === 10;
    // na cena 11 ele sai da frente (fica do lado), para a câmera ver a porta
    P.root.position.set(close ? 0.6 : id === 11 ? -0.4 : -4.4, 0, close ? -3.0 : id === 11 ? -1.3 : -3.8);
    P.root.rotation.y = close ? faceTo(P, me.x, me.z) : faceTo(P, -6, -5);
    const shh = close ? gest(T.responde - 0.1, 0.35) : 0;
    P.pose({ t, face: talking(t, "pm_santa") ? "talk" : "shock", mouth: mouth("pm_santa") * 0.5, blink: blink(1), fwdR: shh * 2.5, elbowR: 0.2 + shh * 1.9, lean: close ? -0.05 : 0.1, nod: close ? 0.1 : 0 });
  } else {
    P.root.position.set(-4.6, 0, -4.2); P.root.rotation.y = faceTo(P, me.x, me.z);
    P.pose({ t, face: "neutral", blink: blink(1) });
  }

  // ---- Bia
  const B = W.bia;
  const biaTalk = talking(t, "pf_dora");
  if (id <= 2) { B.root.position.set(4.7, 0, -1.6); B.root.rotation.y = Math.PI / 2; }
  else if (id === 3 || id === 4) { B.root.position.set(4.6, 0, -2.0); B.root.rotation.y = id === 3 ? faceTo(B, me.x, me.z) : Math.PI / 2 - 0.3; }
  else if (id === 5) { B.root.position.set(5.35, 0, -1.6); B.root.rotation.y = Math.PI / 2; }
  else { B.root.position.set(3.5, 0, -1.75); B.root.rotation.y = id === 8 ? faceTo(B, me.x - 0.2, me.z) : faceTo(B, id >= 9 ? -6 : me.x, id >= 9 ? -5 : me.z); }
  const glass = id === 5;
  B.pose({ t, face: biaTalk ? "talk" : id >= 9 || id === 4 ? "shock" : "neutral", mouth: mouth("pf_dora"), blink: blink(2),
    fwdL: glass ? 1.5 : id === 8 ? 0.9 : 0.2, fwdR: glass ? 1.5 : 0.2, elbowL: glass ? 0.3 : id === 8 ? 1.2 : 0.25, elbowR: glass ? 0.3 : 0.25,
    lean: glass ? -0.12 : id === 8 ? -0.18 : 0, nod: id === 8 ? 0.3 : 0, hop: glass && t > T.volta && t < T.volta + 0.3 ? 0.05 : 0 });

  // ---- colegas na janela (vão se afastando depois)
  W.kids.forEach((k, i) => {
    const away = id >= 6;
    k.root.position.set(away ? 3.6 - i * 0.3 : 5.1 - i * 0.2, 0, -2.6 - i * 1.3 + (away ? 0.4 : 0));
    k.root.rotation.y = away ? faceTo(k, -6, -5) : Math.PI / 2;
    k.pose({ t: t + i, face: id >= 9 ? "shock" : id >= 4 ? "shock" : "neutral", blink: blink(5 + i), lean: away ? 0.08 : -0.06, fwdL: id === 2 && i % 2 ? 1.4 : 0.2, elbowL: 0.3 });
  });

  // ---- o vulto do Caio andando dentro da neblina; para no "volta" e some
  const C = W.caio;
  C.root.visible = t >= 11.4 && t < 16.7;
  if (C.root.visible) {
    const stop = t >= T.volta + 0.3;
    C.root.position.set(lerp(21, 18, clamp01((t - 11.4) / 4)), 0, -6 + Math.sin(t * 0.7) * 0.3);
    C.root.rotation.y = stop ? -Math.PI / 2 : Math.PI + 0.4;
    C.pose({ t, walk: stop ? undefined : t * 1.3, face: "blank", blink: 0, fwdL: 0.3, fwdR: 0.2, nod: 0.1 });
  }

  // ---- porta: batidas, sombra no visor
  const knock = KNOCKS.reduce((a, k) => (t >= k && t < k + 0.18 ? a + (1 - (t - k) / 0.18) : a), 0);
  W.door.position.x = -6.05 + knock * 0.03 * (Math.round(f) % 2 ? 1 : -1);
  (W.doorShadow.material as THREE.MeshBasicMaterial).opacity = t >= 30.2 ? 0.85 : 0;
  // ---- a neblina entrando por baixo da porta e se espalhando no chão
  W.floorFog.forEach((sp, i) => {
    const a = t - (38.6 + i * 0.1);
    const m = sp.material as THREE.MeshBasicMaterial;
    if (a < 0) { m.opacity = 0; sp.visible = false; return; }
    sp.visible = true;
    const ang = (i * 0.9) % 1.6 - 0.8, dist = Math.min(5, 0.3 + a * 1.2);
    sp.position.set(-5.85 + Math.cos(ang) * dist, 0.04 + (i % 4) * 0.03, -5 + Math.sin(ang) * dist * 0.8);
    sp.rotation.y = t * 0.2 + i;
    const sz = 1.2 + a * 0.9 + (i % 3) * 0.4; sp.scale.set(sz, 1, sz * 0.8); m.opacity = Math.min(0.9, a * 0.7);
  });

  // ---- seus braços (presos à câmera)
  W.arms.position.copy(cam.position); W.arms.quaternion.copy(cam.quaternion);
  const holding = id === 7 || id === 8;
  const pointing = id === 4 ? sm((t - T.ali + 0.2) / 0.3) : 0;
  const swing = c.walking ? Math.sin(t * 6.2) * 0.04 : 0;
  const rest = id === 1 ? -0.4 : -0.5;
  W.armL.position.set(holding ? -0.1 : -0.24, holding ? -0.36 : rest + swing, holding ? -0.56 : -0.55);
  W.armR.position.set(holding ? 0.1 : lerp(0.24, 0.16, pointing), holding ? -0.36 : lerp(rest - swing, -0.14, pointing), holding ? -0.56 : lerp(-0.55, -0.72, pointing));
  W.armL.scale.setScalar(holding ? 0.8 : 1); W.armR.scale.setScalar(holding ? 0.8 : 1);
  W.armL.rotation.set(0, 0.2, 0); W.armR.rotation.set(pointing * 0.4, -0.2, 0);
  W.phone.visible = holding;
  W.phone.position.set(0, -0.24 + (t >= 21.2 && t < 21.6 ? Math.sin(t * 110) * 0.004 : 0), -0.55); W.phone.rotation.set(0.15, 0, 0);
  (W.screen.material as THREE.MeshBasicMaterial).map = t >= T.localizacao + 0.3 ? W.texMap : W.texChat;
  void POLL;
  return focus;
};

export const focusAt = (W: FogWorld, f: number): THREE.Vector3 => {
  const s = shotAt(f);
  if (s.id === 1) return W.prof.root.position.clone().add(V(0, 1.6, 0));
  if (s.id === 2 || s.id === 4) return V(22, 1.4, -4);
  if (s.id === 3 || s.id === 5) return W.bia.root.position.clone().add(V(0, 1.5, 0));
  if (s.id === 6 || s.id === 9) return V(-5.8, 1.5, -5);
  if (s.id === 7 || s.id === 8) return f / FPS < 27.3 && s.id === 8 ? W.bia.root.position.clone().add(V(0, 1.4, 0)) : W.phone.getWorldPosition(new THREE.Vector3());
  if (s.id === 10) return W.prof.root.position.clone().add(V(0, 1.6, 0));
  return V(-5.6, 0.2, -4.8);
};
