// Pose de tudo em cada quadro de A Neblina #2 (a sala já cheia de neblina no chão; todos agachados quietos).
import * as THREE from "three";
import { NOINK } from "../pisa/ink";
import { FogWorld } from "./world";
import { FPS, T, shotAt, camAt, clamp01, sm, lerp } from "./story";
import { V } from "../aviao/models";
// tempos das falas na "coreografia"; a voz final é esticada até eles por warp (story.ts)
import LINES from "./lines_cena.json";

type Line = { texto: string; voz: string; t0: number; t1: number };
/** quem está falando no tempo t (para mexer a boca do personagem certo) */
const talking = (t: number, voz: string) => (LINES as Line[]).some((l) => l.voz.startsWith(voz) && !l.voz.includes("@") && t >= l.t0 && t <= l.t1);

export const updateWorld = (W: FogWorld, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) => {
  const t = f / FPS, id = shotAt(f).id;
  const c = camAt(f);
  cam.position.copy(c.pos); cam.up.set(0, 1, 0); cam.lookAt(c.look); cam.rotateZ(c.roll);
  cam.fov = c.fov; cam.near = 0.04; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  cam.layers.enable(NOINK);

  W.sky.position.copy(cam.position);
  const focus = c.look.clone();
  W.sun.position.copy(V(2, 1.5, -1)).addScaledVector(V(0.8, 0.6, 0.15).normalize(), 60); W.sun.target.position.set(2, 0, -1);
  const sc = W.sun.shadow.camera; sc.left = -16; sc.right = 16; sc.top = 16; sc.bottom = -16; sc.near = 10; sc.far = 140; sc.updateProjectionMatrix();
  W.alarm.intensity = 0;
  // a neblina já encostou na escola: paredão parado lá fora, ar denso
  W.wall.forEach((sp, i) => {
    const u = sp.userData as { z: number; y: number; k: number; dx: number };
    sp.position.set(9 + u.dx + Math.sin(t * 0.4 + i) * 0.8, u.y + Math.sin(t * 0.3 + i) * 0.3, u.z + Math.cos(t * 0.25 + i) * 1.2);
    sp.scale.setScalar(u.k * (1 + 0.15 * Math.sin(t * 0.5 + i)));
  });
  W.fog.color.set("#dfe6ea"); W.fog.near = lerp(7, 4.5, clamp01(t / 40)); W.fog.far = lerp(30, 22, clamp01(t / 40));
  scene.fog = W.fog; scene.background = null;

  const blink = (i: number) => { const k = (Math.round(f) + i * 37) % 71; return k === 0 || k === 3 ? 0.5 : k === 1 || k === 2 ? 1 : 0; };
  const mouth = (voz: string) => (talking(t, voz) ? Math.abs(Math.sin(t * 17)) * 0.6 : 0);
  const faceTo = (ch: { root: THREE.Object3D }, x: number, z: number) => Math.atan2(x - ch.root.position.x, z - ch.root.position.z);
  const me = c.pos;
  const atDoor = id === 1 || id === 2 || id === 10 || id === 11;

  // ---- professor (perto da mesa, de pé, quieto)
  const P = W.prof;
  P.root.position.set(atDoor ? 1.7 : 0.6, 0, atDoor ? -3.5 : -3.0);
  P.root.rotation.y = atDoor ? faceTo(P, -6, -5) : faceTo(P, me.x, me.z);
  const shh = id === 4 ? sm((t - 11.2) / 0.4) : 0;
  const pale = id === 9;
  P.pose({ t, face: talking(t, "pm_santa") ? "talk" : "shock", mouth: mouth("pm_santa"), blink: blink(1), fwdR: shh * 2.4, elbowR: 0.2 + shh * 1.9,
    lean: pale ? 0.06 : -0.04, nod: id === 6 ? 0.12 : 0 });

  // ---- Bia
  const B = W.bia;
  B.root.position.set(3.2, 0, -1.2);
  B.root.rotation.y = id === 3 || id === 7 ? faceTo(B, me.x, me.z) : faceTo(B, -6, -5);
  B.pose({ t, face: talking(t, "pf_dora") ? "talk" : "shock", mouth: mouth("pf_dora"), blink: blink(2), fwdL: 0.2, fwdR: 0.2, elbowL: 0.3, elbowR: 0.3, lean: 0.05 });

  // ---- colegas encolhidos no fundo
  W.kids.forEach((k, i) => {
    k.root.position.set(3.9 - i * 0.2, 0, -3.4 - i * 0.9);
    k.root.rotation.y = faceTo(k, -6, -5);
    k.pose({ t: t + i, face: "shock", blink: blink(5 + i), lean: 0.08, fwdL: 0.2, elbowL: 0.3 });
  });
  W.caio.root.visible = false;

  // ---- porta: sombra no visor (a "mãe") e maçaneta girando no fim
  const shadowOn = t >= T.mae - 0.2;
  (W.doorShadow.material as THREE.MeshBasicMaterial).opacity = shadowOn ? 0.85 : 0;
  const turn = t >= T.macaneta ? t - T.macaneta : 0;
  const knob = W.door.children[2];
  knob.position.set(0.08, 1.05 + Math.sin(turn * 5) * 0.05 * (turn > 0 ? 1 : 0), 1.05 + Math.cos(turn * 5) * 0.03 * (turn > 0 ? 1 : 0));
  const shake = turn > 0 ? (Math.round(f) % 2 ? 1 : -1) * 0.02 * Math.min(1, turn) : 0;
  W.door.rotation.y = turn > 1.2 ? -0.05 * Math.min(1, (turn - 1.2) / 1.2) + shake : shake;
  W.door.position.x = -6.05;

  // ---- neblina no chão: já espalhada no começo e crescendo, saindo por baixo da porta
  W.floorFog.forEach((sp, i) => {
    const a = t + 5 - i * 0.12;
    const m = sp.material as THREE.MeshBasicMaterial;
    sp.visible = true;
    const ang = (i * 0.9) % 1.6 - 0.8, dist = Math.min(8, 0.5 + a * 0.45);
    sp.position.set(-5.85 + Math.cos(ang) * dist, 0.04 + (i % 4) * 0.03, -5 + Math.sin(ang) * dist * 0.9);
    sp.rotation.y = t * 0.2 + i;
    const sz = 2.0 + a * 0.45 + (i % 3) * 0.4; sp.scale.set(sz, 1, sz * 0.8); m.opacity = Math.min(0.95, 0.6 + a * 0.05);
  });

  // ---- seus braços (presos à câmera) e o celular
  W.arms.position.copy(cam.position); W.arms.quaternion.copy(cam.quaternion);
  const holding = id === 8;
  const rest = -0.5;
  W.armL.position.set(holding ? -0.1 : -0.24, holding ? -0.36 : rest, holding ? -0.56 : -0.55);
  W.armR.position.set(holding ? 0.1 : 0.24, holding ? -0.36 : rest, holding ? -0.56 : -0.55);
  W.armL.scale.setScalar(holding ? 0.8 : 1); W.armR.scale.setScalar(holding ? 0.8 : 1);
  W.armL.rotation.set(0, 0.2, 0); W.armR.rotation.set(0, -0.2, 0);
  W.phone.visible = holding;
  W.phone.position.set(0, -0.24 + (t >= T.msg && t < T.msg + 0.4 ? Math.sin(t * 110) * 0.004 : 0), -0.55); W.phone.rotation.set(0.15, 0, 0);
  (W.screen.material as THREE.MeshBasicMaterial).map = t >= T.data ? W.texMap : W.texChat;
  void atDoor;
  return focus;
};

export const focusAt = (W: FogWorld, f: number): THREE.Vector3 => {
  const s = shotAt(f);
  if (s.id === 1 || s.id === 2 || s.id === 10) return V(-5.8, 1.2, -5);
  if (s.id === 3 || s.id === 7) return W.bia.root.position.clone().add(V(0, 1.5, 0));
  if (s.id === 4 || s.id === 5 || s.id === 6 || s.id === 9) return W.prof.root.position.clone().add(V(0, 1.6, 0));
  if (s.id === 8) return W.phone.getWorldPosition(new THREE.Vector3());
  return V(-5.7, 1.05, -5);
};
