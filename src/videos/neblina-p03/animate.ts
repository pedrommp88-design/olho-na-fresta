// Pose de tudo em cada quadro de A Neblina #3 (o público votou CORRER: vocês fogem pelo corredor).
import * as THREE from "three";
import { NOINK } from "../pisa/ink";
import { FogWorld } from "./world";
import { FPS, T, shotAt, camAt, clamp01, sm, lerp, zMe, correndo, caioZ, caioRot, X_BIA, X_PROF, X_ME, BIA_DZ, PROF_DZ } from "./story";
import { V } from "../aviao/models";
import LINES from "./lines_cena.json";

type Line = { texto: string; quem: string; t0: number; t1: number };
const talking = (t: number, quem: string) => (LINES as Line[]).some((l) => l.quem === quem && t >= l.t0 && t <= l.t1);

export const updateWorld = (W: FogWorld, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) => {
  const t = f / FPS, id = shotAt(f).id;
  const c = camAt(f), z = zMe(t);
  cam.position.copy(c.pos); cam.up.set(0, 1, 0); cam.lookAt(c.look); cam.rotateZ(c.roll);
  cam.fov = c.fov; cam.near = 0.04; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  cam.layers.enable(NOINK);

  W.sky.position.copy(cam.position);
  const focus = c.look.clone();
  W.sun.target.position.set(X_ME, 0, z); W.sun.position.set(X_ME - 2, 1.5, z).addScaledVector(V(0.8, 0.6, 0.15).normalize(), 60);
  const sc = W.sun.shadow.camera; sc.left = -16; sc.right = 16; sc.top = 16; sc.bottom = -16; sc.near = 10; sc.far = 140; sc.updateProjectionMatrix();
  // luz de emergência vermelha piscando, forte quando a voz sai do Caio
  const pisca = Math.round(f / 9) % 2 ? 1 : 0.35;
  W.alarm.intensity = t < T.mae1 ? 0.25 * pisca : t < T.mae2 ? 0.7 * pisca : 2.4 * pisca;
  W.alarm.position.set(X_ME, 3.0, z - 2);

  W.wall.forEach((sp) => { sp.visible = false; });
  const dentro = clamp01(t / 50);
  W.fog.color.set("#dfe6ea"); W.fog.near = lerp(7, 4.2, dentro); W.fog.far = lerp(26, 15, dentro);
  scene.fog = W.fog; scene.background = null;

  // porta da sala lá atrás: aberta
  W.door.rotation.y = 1.35; W.door.position.x = -6.05;
  (W.doorShadow.material as THREE.MeshBasicMaterial).opacity = 0;
  W.floorFog.forEach((sp) => { sp.visible = false; });
  W.floorPhone.visible = false; W.phone.visible = false;

  // neblina do corredor: fica atrás de você (te seguindo) e no fundo, atrás do Caio; o meio fica limpo
  W.corridorFog.forEach((sp, i) => {
    const u = sp.userData as { z: number; y: number; k: number; x: number };
    const atras = i % 3 !== 0;
    const zz = atras ? z + 2 + ((i * 53) % 11) : -38 + ((i * 7) % 4) * 0.5;
    sp.position.set(-7.85 + (u.x + 7.5) * 0.5 + Math.sin(t * 0.5 + i) * 0.3, u.y + Math.sin(t * 0.4 + i) * 0.15, zz + Math.cos(t * 0.3 + i) * 0.5);
    sp.scale.setScalar(u.k * (1 + 0.12 * Math.sin(t * 0.6 + i)));
    (sp.material as THREE.SpriteMaterial).opacity = atras ? 0.5 : 0.55;
  });

  // ---- a "figura": neblina que se levanta atrás de vocês quando a voz fala (nunca vira gente)
  const fg = clamp01((t - T.mae1 + 0.5) / 3.5);
  W.figura.forEach((sp, i) => {
    const h = 0.25 + (i / 8) * 1.55 * fg;
    sp.position.set(-7.85 + Math.sin(t * 0.7 + i) * 0.1, h, z + 5.2 + Math.cos(t * 0.6 + i * 1.3) * 0.08);
    sp.scale.setScalar(0.7 + (i % 3) * 0.14 - (i / 8) * 0.2);
    (sp.material as THREE.SpriteMaterial).opacity = fg * (0.65 - (i / 8) * 0.25);
  });

  const blink = (i: number) => { const k = (Math.round(f) + i * 37) % 71; return k === 0 || k === 3 ? 0.5 : k === 1 || k === 2 ? 1 : 0; };
  const mouth = (quem: string) => (talking(t, quem) ? Math.abs(Math.sin(t * 17)) * 0.6 : 0);
  const run = correndo(t);
  const ph = t * 2.6; // fase da passada
  const apavora = t >= T.mae2;

  // ---- Bia (logo atrás de você) e professor (mais atrás); olham para o Caio quando vocês param
  const B = W.bia, P = W.prof;
  B.root.position.set(X_BIA, 0, z + BIA_DZ); P.root.position.set(X_PROF, 0, z + PROF_DZ);
  const faceTo = (ch: { root: THREE.Object3D }, x: number, zz: number) => Math.atan2(x - ch.root.position.x, zz - ch.root.position.z);
  B.root.rotation.y = run ? Math.PI : faceTo(B, -7.85, caioZ(t));
  P.root.rotation.y = run ? Math.PI : faceTo(P, -7.85, caioZ(t));
  const aponta = id === 8 ? sm(clamp01((t - 28.5) / 0.4)) : 0;
  B.pose({ t, walk: run ? ph : undefined, stride: 1.6, face: talking(t, "BIA") ? "talk" : "shock", mouth: mouth("BIA"), blink: blink(2),
    fwdR: run ? 0.5 : 0.2 + aponta * 1.3 + (apavora ? 0.5 : 0), fwdL: run ? 0.3 : 0.2 + (apavora ? 1.0 : 0), elbowL: 0.4, elbowR: 0.3, lean: run ? 0.15 : 0.05 });
  P.pose({ t: t + 1, walk: run ? ph + 0.3 : undefined, stride: 1.5, face: talking(t, "PROFESSOR") ? "talk" : "shock", mouth: mouth("PROFESSOR"), blink: blink(1),
    fwdR: run ? 0.4 : (apavora ? 1.5 : 0.3), fwdL: run ? 0.4 : (apavora ? 0.6 : 0.2), elbowR: 0.3, elbowL: 0.3, lean: run ? 0.12 : 0.08, nod: id === 6 ? 0.14 : 0 });

  // ---- colegas: ficaram na sala
  W.kids.forEach((k) => { k.root.visible = false; });

  // ---- Caio: vulto de costas no fim do corredor; vira (rosto branco, sem nada) e estica a mão para você
  const C = W.caio;
  C.root.visible = t >= 27.5; // surge no meio da neblina quando a Bia aponta
  C.root.position.set(-7.85, 0, caioZ(t)); C.root.rotation.y = caioRot(t);
  const passo = t > 41 && t < 50 ? t * 1.4 : undefined;
  const mao = sm(clamp01((t - T.mao) / 1.2));
  C.pose({ t, walk: passo, stride: 0.5, face: "blank", fwdR: mao * 1.55, elbowR: 0.1, fwdL: 0.0, lean: 0.04 + mao * 0.06 });

  // ---- seus braços (presos à câmera): balançam correndo
  W.arms.position.copy(cam.position); W.arms.quaternion.copy(cam.quaternion);
  const sw = run ? Math.sin(t * 6.2) * 0.07 : 0;
  W.armL.position.set(-0.24, -0.5 + sw, -0.55 + (run ? sw : 0)); W.armR.position.set(0.24, -0.5 - sw, -0.55 - (run ? sw : 0));
  W.armL.scale.setScalar(1); W.armR.scale.setScalar(1);
  W.armL.rotation.set(0, 0.2, 0); W.armR.rotation.set(0, -0.2, 0);
  return focus;
};

export const focusAt = (W: FogWorld, f: number): THREE.Vector3 => {
  const t = f / FPS, s = shotAt(f), z = zMe(t);
  if (s.id === 2 || s.id === 7 || s.id === 8) return V(X_BIA, 1.4, z + BIA_DZ);
  if (s.id === 4 || s.id === 6) return V(X_PROF, 1.55, z + PROF_DZ);
  if (s.id === 3) return V(-7.85, 1.2, z + 5.2);
  if (s.id === 12) return V(X_PROF, 1.5, z + PROF_DZ);
  if (s.id >= 9) return V(-7.85, 1.3, caioZ(t));
  return V(-7.85, 1.2, z - 7);
};
