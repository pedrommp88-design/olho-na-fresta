// Pose de tudo em cada quadro de A Neblina #4 (o público votou ESCADA: vocês descem a escada sem o Caio).
import * as THREE from "three";
import { NOINK } from "../pisa/ink";
import { FogWorld, ST } from "./world";
import { FPS, T, shotAt, camAt, clamp01, sm, lerp, zMe, dMe, correndo, andando, caioU, zOfU, floorZ, X_BIA, X_PROF, X_ME, BIA_DZ, PROF_DZ } from "./story";
import { V } from "../aviao/models";
import LINES from "./lines_cena.json";

type Line = { texto: string; quem: string; t0: number; t1: number };
const talking = (t: number, quem: string) => (LINES as Line[]).some((l) => l.quem === quem && t >= l.t0 && t <= l.t1);

export const updateWorld = (W: FogWorld, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) => {
  const t = f / FPS, id = shotAt(f).id;
  const c = camAt(f), z = zMe(t), d = dMe(t);
  cam.position.copy(c.pos); cam.up.set(0, 1, 0); cam.lookAt(c.look); cam.rotateZ(c.roll);
  cam.fov = c.fov; cam.near = 0.04; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  cam.layers.enable(NOINK);

  W.sky.position.copy(cam.position);
  const focus = c.look.clone();
  // escuro de escada: sol fraco, luz de lanterna que anda com você, luz de emergência vermelha piscando
  W.sun.intensity = 0.25; W.hemi.intensity = 0.85;
  W.sun.target.position.set(X_ME, c.pos.y - 1.5, z); W.sun.position.set(X_ME, c.pos.y + 20, z + 4);
  const sc = W.sun.shadow.camera; sc.left = -8; sc.right = 8; sc.top = 8; sc.bottom = -8; sc.near = 5; sc.far = 60; sc.updateProjectionMatrix();
  W.sun.castShadow = false;
  W.lamp.position.set(X_ME, c.pos.y + 0.9, z - 0.5); W.lamp.intensity = 2.2 + Math.sin(t * 31) * 0.05 * (t > T.mae1 ? 1 : 0);
  const pisca = Math.round(f / 9) % 2 ? 1 : 0.35;
  W.alarm.intensity = t < T.mae1 ? 0.5 * pisca : t < T.porta ? 0.9 * pisca : 2.4 * pisca;
  W.alarm.position.set(X_ME, c.pos.y + 1.3, z - 1.5);

  W.wall.forEach((sp) => { sp.visible = false; });
  W.fog.color.set("#c3ccd2"); W.fog.near = lerp(4.5, 3.5, clamp01(t / 45)); W.fog.far = lerp(24, 16, clamp01(t / 45));
  scene.fog = W.fog; scene.background = null;

  W.door.visible = false; W.doorShadow.visible = false;
  W.floorFog.forEach((sp) => { sp.visible = false; });
  W.floorPhone.visible = false;
  W.corridorFog.forEach((sp) => { sp.visible = false; });
  W.figura.forEach((sp) => { sp.visible = false; });

  // porta lá embaixo: maçaneta treme, gira, a porta se entreabre e a luz branca vaza
  const treme = t >= T.porta - 0.3 ? Math.sin(t * 40) * 0.05 * clamp01((T.abre - t) / 2) : 0;
  const gira = sm(clamp01((t - T.abre) / 0.5));
  W.handle.rotation.z = -gira * 0.6 + treme;
  const abre = sm(clamp01((t - (T.abre + 0.5)) / 2.6));
  W.door2.rotation.y = abre * 0.32;
  (W.doorGlow.material as THREE.MeshBasicMaterial).opacity = abre;
  const yb = -ST.N * ST.H, Zd = ST.Z0 - ST.LT;
  W.stairFog.forEach((sp, i) => {
    // neblina sai pela fresta da porta e escorre pelo chão em direção a vocês
    const m = (sp.material as THREE.SpriteMaterial);
    const o = t >= T.abre ? clamp01((t - T.abre) / 1.2) * 0.55 : 0;
    m.opacity = o; sp.scale.setScalar(0.9 + (i % 4) * 0.35);
    const k = ((t - T.abre) * 0.5 + i / 24) % 1;
    sp.position.set(ST.SX - 0.5 + ((i * 37) % 10) * 0.1 + Math.sin(t + i) * 0.1, yb + 0.25 + (i % 3) * 0.12, Zd + 0.3 + k * 3.2);
  });

  // neblina escorrendo pela escada, de cima, quando a voz da "mãe" fala (sprites do corredor reaproveitados)
  const desce = clamp01((t - T.mae1 + 0.5) / 4) * (t < T.porta ? 1 : 0.7);
  W.corridorFog.forEach((sp, i) => {
    const u = d - 3 - (i % 10) * 1.2 + Math.sin(t * 0.5 + i) * 0.3;
    sp.visible = desce > 0 && i < 18;
    sp.position.set(ST.SX + Math.sin(i * 2.3) * 0.9, -Math.min(Math.max(u, 0), ST.N * ST.D) * ST.H / ST.D + 0.9 + (i % 4) * 0.45, zOfU(u));
    sp.scale.setScalar(1.6 + (i % 3) * 0.7);
    (sp.material as THREE.SpriteMaterial).opacity = desce * 0.55;
  });

  const blink = (i: number) => { const k = (Math.round(f) + i * 37) % 71; return k === 0 || k === 3 ? 0.5 : k === 1 || k === 2 ? 1 : 0; };
  const mouth = (quem: string) => (talking(t, quem) ? Math.abs(Math.sin(t * 17)) * 0.6 : 0);
  const run = correndo(t), walk = andando(t);
  const ph = t * (run ? 2.6 : 1.5); // fase da passada

  // ---- Bia (logo atrás de você) e professor (mais atrás); olham para cima quando a voz vem de cima
  const B = W.bia, P = W.prof;
  const zb = z + BIA_DZ, zp = z + PROF_DZ;
  B.root.position.set(X_BIA, floorZ(zb), zb); P.root.position.set(X_PROF, floorZ(zp), zp);
  const olhaCima = sm(clamp01((t - T.mae1) / 0.5)) * (1 - sm(clamp01((t - (T.mae1 + 3.2)) / 0.5)));
  const olhaPorta = sm(clamp01((t - T.porta) / 0.5));
  const yaw = (base: number) => base - Math.PI * olhaCima; // PI = de frente para baixo; 0 = olhando para cima
  B.root.rotation.y = yaw(Math.PI); P.root.rotation.y = yaw(Math.PI);
  B.pose({ t, walk: walk ? ph : undefined, stride: run ? 1.6 : 0.8, face: talking(t, "BIA") ? "talk" : "shock", mouth: mouth("BIA"), blink: blink(2),
    fwdR: run ? 0.5 : 0.3 + olhaPorta * 0.3, fwdL: run ? 0.3 : 0.2, elbowL: 0.4, elbowR: 0.3, lean: run ? 0.15 : 0.05 });
  P.pose({ t: t + 1, walk: walk ? ph + 0.3 : undefined, stride: run ? 1.5 : 0.7, face: talking(t, "PROFESSOR") ? "talk" : "shock", mouth: mouth("PROFESSOR"), blink: blink(1),
    fwdR: run ? 0.4 : 0.3, fwdL: run ? 0.4 : 0.2, elbowR: 0.3, elbowL: 0.3, lean: run ? 0.12 : 0.08, nod: id === 7 ? 0.14 : 0 });

  // ---- colegas ficaram na sala
  W.kids.forEach((k) => { k.root.visible = false; });

  // ---- Caio: corre atrás de vocês, estica a mão e para no topo da escada (rosto branco)
  const C = W.caio, cu = caioU(t);
  C.root.visible = t < 12;
  C.root.position.set(ST.SX, floorZ(zOfU(cu)), zOfU(cu)); C.root.rotation.y = Math.PI;
  const movendo = t < T.caio;
  C.pose({ t, walk: movendo ? t * 2.2 : undefined, stride: 0.9, face: "blank", fwdR: 1.55, elbowR: 0.1, fwdL: 0.1, lean: 0.08 });

  // ---- seus braços (presos à câmera): balançam correndo
  W.arms.position.copy(cam.position); W.arms.quaternion.copy(cam.quaternion);
  const sw = run ? Math.sin(t * 6.2) * 0.07 : 0;
  W.armL.position.set(-0.24, -0.5 + sw, -0.55 + (run ? sw : 0)); W.armR.position.set(0.24, -0.5 - sw, -0.55 - (run ? sw : 0));
  W.armL.scale.setScalar(1); W.armR.scale.setScalar(1);
  W.armL.rotation.set(0, 0.2, 0); W.armR.rotation.set(0, -0.2, 0);
  // celular na mão: vibra e mostra a mensagem do Caio
  const naMao = t >= T.cel - 0.3 && t < 38.5;
  W.phone.visible = naMao;
  const vib = t >= T.cel - 0.3 && t < T.cel + 0.6 ? Math.sin(t * 90) * 0.01 : 0;
  W.phone.position.set(0.02 + vib, -0.2, -0.5); W.phone.rotation.set(0.1, 0, 0);
  (W.screen.material as THREE.MeshBasicMaterial).map = t >= T.cel + 0.5 ? W.texMap : W.texChat;
  if (naMao) { W.armR.position.set(0.12, -0.34, -0.5); W.armR.rotation.set(0, -0.1, 0); }
  return focus;
};

export const focusAt = (W: FogWorld, f: number): THREE.Vector3 => {
  const t = f / FPS, s = shotAt(f), z = zMe(t);
  if (s.id === 1) return V(ST.SX, floorZ(zOfU(caioU(t))) + 1.3, zOfU(caioU(t)));
  if (s.id === 2 || s.id === 6 || s.id === 10) return V(X_BIA, floorZ(z + BIA_DZ) + 1.4, z + BIA_DZ);
  if (s.id === 3 || s.id === 5 || s.id === 7 || s.id === 11) return V(X_PROF, floorZ(z + PROF_DZ) + 1.55, z + PROF_DZ);
  if (s.id === 8) return V(ST.SX, floorZ(z + 6) + 1.5, z + 6);
  if (s.id === 9) return W.phone.getWorldPosition(new THREE.Vector3());
  if (s.id >= 12) return V(ST.SX, floorZ(ST.Z0 - ST.LT) + 1.1, ST.Z0 - ST.LT + 0.1);
  return V(ST.SX, floorZ(z - 7) + 1.0, z - 7);
};
