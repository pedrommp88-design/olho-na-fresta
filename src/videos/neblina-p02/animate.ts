// Pose de tudo em cada quadro de A Neblina #2 (o público votou ABRIR: você abre a porta para a "mãe").
import * as THREE from "three";
import { NOINK } from "../pisa/ink";
import { FogWorld } from "./world";
import { FPS, T, shotAt, camAt, clamp01, sm, lerp, BIA_POS, PROF_POS, PHONE_POS } from "./story";
import { V } from "../aviao/models";
// tempos das falas na "coreografia"; a voz final é esticada até eles por warp (story.ts)
import LINES from "./lines_cena.json";

type Line = { texto: string; quem: string; t0: number; t1: number };
/** quem está falando no tempo t (para mexer a boca do personagem certo) */
const talking = (t: number, quem: string) => (LINES as Line[]).some((l) => l.quem === quem && t >= l.t0 && t <= l.t1);

export const updateWorld = (W: FogWorld, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) => {
  const t = f / FPS, id = shotAt(f).id;
  const c = camAt(f);
  cam.position.copy(c.pos); cam.up.set(0, 1, 0); cam.lookAt(c.look); cam.rotateZ(c.roll);
  cam.fov = c.fov; cam.near = 0.04; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  cam.layers.enable(NOINK);

  W.sky.position.copy(cam.position);
  const focus = c.look.clone();
  W.sun.position.copy(V(-2, 1.5, -3)).addScaledVector(V(0.8, 0.6, 0.15).normalize(), 60); W.sun.target.position.set(-2, 0, -3);
  const sc = W.sun.shadow.camera; sc.left = -16; sc.right = 16; sc.top = 16; sc.bottom = -16; sc.near = 10; sc.far = 140; sc.updateProjectionMatrix();
  // luz de emergência vermelha piscando fraco depois que a porta abre (e forte quando a voz fala atrás de você)
  const pisca = Math.round(f / 9) % 2 ? 1 : 0.35;
  W.alarm.intensity = t < T.abre + 1 ? 0 : t < T.mae ? 0.6 * pisca : 2.2 * pisca;
  W.alarm.position.set(-3, 3.0, -4.5);

  // paredão parado lá fora
  W.wall.forEach((sp, i) => {
    const u = sp.userData as { z: number; y: number; k: number; dx: number };
    sp.position.set(9 + u.dx + Math.sin(t * 0.4 + i) * 0.8, u.y + Math.sin(t * 0.3 + i) * 0.3, u.z + Math.cos(t * 0.25 + i) * 1.2);
    sp.scale.setScalar(u.k * (1 + 0.15 * Math.sin(t * 0.5 + i)));
  });
  // depois que a porta abre, o ar da sala vai ficando branco
  const dentro = clamp01((t - T.abre) / 40);
  W.fog.color.set("#dfe6ea"); W.fog.near = lerp(9, 3.0, dentro); W.fog.far = lerp(34, 14, dentro);
  scene.fog = W.fog; scene.background = null;

  // ---- porta: abre para dentro em T.abre e fica aberta
  const ab = sm(clamp01((t - T.abre) / 1.4));
  const tranco = t >= T.abre && t < T.abre + 0.25 ? 0.03 * (Math.round(f) % 2 ? 1 : -1) : 0;
  W.door.rotation.y = ab * 1.35 + tranco;
  W.door.position.x = -6.05;
  (W.doorShadow.material as THREE.MeshBasicMaterial).opacity = t < T.abre ? 0.85 : 0; // a sombra no visor some: não tem ninguém

  // ---- corredor cheio de neblina
  W.corridorFog.forEach((sp, i) => {
    const u = sp.userData as { z: number; y: number; k: number; x: number };
    sp.position.set(u.x + Math.sin(t * 0.5 + i) * 0.3, u.y + Math.sin(t * 0.4 + i) * 0.15, u.z + Math.cos(t * 0.3 + i) * 0.8);
    sp.scale.setScalar(u.k * (1 + 0.12 * Math.sin(t * 0.6 + i)));
    (sp.material as THREE.SpriteMaterial).opacity = 0.85;
  });

  // ---- neblina no chão: entra pela porta aberta e se espalha pela sala
  W.floorFog.forEach((sp, i) => {
    const a = t - T.abre - 0.3 - i * 0.12;
    const m = sp.material as THREE.MeshBasicMaterial;
    sp.visible = a > 0;
    const ang = (i * 0.9) % 1.6 - 0.8, dist = Math.min(8, 0.4 + Math.max(0, a) * 0.32);
    sp.position.set(-5.85 + Math.cos(ang) * dist, 0.04 + (i % 4) * 0.03, -5 + Math.sin(ang) * dist * 0.9);
    sp.rotation.y = t * 0.2 + i;
    const sz = 1.4 + Math.max(0, a) * 0.35 + (i % 3) * 0.4; sp.scale.set(sz, 1, sz * 0.8); m.opacity = Math.min(0.92, Math.max(0, a) * 0.25);
  });

  // ---- a "figura": neblina que se levanta entre você e a porta quando a voz fala atrás de você (nunca vira gente)
  const fg = clamp01((t - T.mae + 0.5) / 3.5);
  W.figura.forEach((sp, i) => {
    const h = 0.25 + (i / 8) * 1.55 * fg;
    sp.position.set(-5.65 + Math.sin(t * 0.7 + i) * 0.06, h, -4.9 + Math.cos(t * 0.6 + i * 1.3) * 0.06);
    sp.scale.setScalar(0.55 + (i % 3) * 0.12 - (i / 8) * 0.18);
    (sp.material as THREE.SpriteMaterial).opacity = fg * (0.65 - (i / 8) * 0.25);
  });

  const blink = (i: number) => { const k = (Math.round(f) + i * 37) % 71; return k === 0 || k === 3 ? 0.5 : k === 1 || k === 2 ? 1 : 0; };
  const mouth = (quem: string) => (talking(t, quem) ? Math.abs(Math.sin(t * 17)) * 0.6 : 0);
  const faceTo = (ch: { root: THREE.Object3D }, x: number, z: number) => Math.atan2(x - ch.root.position.x, z - ch.root.position.z);
  const me = c.pos;
  const susto = t >= T.mae; // os dois veem algo atrás de você
  const recua = susto ? sm(clamp01((t - T.mae) / 1.2)) : 0;

  // ---- professor (em frente à mesa dele)
  const P = W.prof;
  P.root.position.set(PROF_POS[0], 0, PROF_POS[1]);
  P.root.rotation.y = susto ? faceTo(P, -5.6, -4.9) : faceTo(P, me.x, me.z);
  const aponta = id === 4 ? sm(clamp01((t - 12.1) / 0.4)) : 0; // aponta para a porta: "fecha essa porta!"
  P.pose({ t, face: talking(t, "PROFESSOR") ? "talk" : "shock", mouth: mouth("PROFESSOR"), blink: blink(1),
    fwdR: aponta * 1.5 + recua * 0.9, elbowR: 0.2 + recua * 0.8, fwdL: recua * 0.9, elbowL: recua * 0.8,
    lean: id === 10 ? 0.06 : recua * 0.12, nod: id === 8 || id === 10 ? 0.14 : 0 });

  // ---- Bia
  const B = W.bia;
  B.root.position.set(BIA_POS[0] - (id === 2 ? sm(clamp01((t - 3.6) / 0.6)) * 0.4 : 0), 0, BIA_POS[1]);
  B.root.rotation.y = susto ? faceTo(B, -5.6, -4.9) : id === 7 ? faceTo(B, PROF_POS[0], PROF_POS[1]) : faceTo(B, me.x, me.z);
  const estica = id === 2 ? sm(clamp01((t - 3.6) / 0.4)) : 0; // estica o braço: "sai de perto da porta!"
  B.pose({ t, face: talking(t, "BIA") ? "talk" : "shock", mouth: mouth("BIA"), blink: blink(2),
    fwdR: 0.2 + estica * 1.3 + recua * 0.8, fwdL: 0.2 + recua * 1.1, elbowL: 0.3 + recua * 0.9, elbowR: 0.3, lean: 0.05 + recua * 0.1 });

  // ---- colegas encolhidos no fundo
  W.kids.forEach((k, i) => {
    k.root.position.set(3.9 - i * 0.2, 0, -3.4 - i * 0.9);
    k.root.rotation.y = faceTo(k, -6, -5);
    k.pose({ t: t + i, face: "shock", blink: blink(5 + i), lean: 0.08, fwdL: 0.2, elbowL: 0.3 });
  });
  W.caio.root.visible = false;

  // ---- celular do Caio no chão: acende e vibra em T.vibra; você pega antes da mensagem
  const naMao = id === 6 || id === 9;
  W.floorPhone.visible = t < T.msg - 0.2;
  const vib = t >= T.vibra && t < T.vibra + 0.6 ? Math.sin(t * 120) * 0.006 : 0;
  W.floorPhone.position.set(PHONE_POS[0] + vib, PHONE_POS[1], PHONE_POS[2]); W.floorPhone.rotation.y = 0.5;
  W.floorScreen.visible = t >= T.vibra;

  // ---- seus braços (presos à câmera) e o celular
  W.arms.position.copy(cam.position); W.arms.quaternion.copy(cam.quaternion);
  // mão direita na porta: sobe no fim da caminhada e desce depois que a porta abre
  const empurra = id === 1 ? sm(clamp01((t - 2.4) / 1.0)) : id === 3 ? 1 - sm(clamp01((t - T.abre - 1.0) / 0.8)) : 0;
  const rest = -0.5;
  W.armL.position.set(naMao ? -0.1 : -0.24, naMao ? -0.36 : rest, naMao ? -0.56 : -0.55);
  W.armR.position.set(naMao ? 0.1 : 0.24 - empurra * 0.08, naMao ? -0.36 : rest + empurra * 0.28, naMao ? -0.56 : -0.55 - empurra * 0.18);
  W.armL.scale.setScalar(naMao ? 0.8 : 1); W.armR.scale.setScalar(naMao ? 0.8 : 1);
  W.armL.rotation.set(0, 0.2, 0); W.armR.rotation.set(0, -0.2, 0);
  W.phone.visible = naMao;
  W.phone.position.set(0, -0.24, -0.55); W.phone.rotation.set(0.15, 0, 0);
  (W.screen.material as THREE.MeshBasicMaterial).map = t >= T.data ? W.texMap : W.texChat;
  return focus;
};

export const focusAt = (W: FogWorld, f: number): THREE.Vector3 => {
  const s = shotAt(f);
  if (s.id === 1 || s.id === 3) return V(-6.0, 1.2, -5);
  if (s.id === 2 || s.id === 7) return W.bia.root.position.clone().add(V(0, 1.45, 0));
  if (s.id === 4 || s.id === 8 || s.id === 10) return W.prof.root.position.clone().add(V(0, 1.6, 0));
  if (s.id === 5) return V(PHONE_POS[0], 0.05, PHONE_POS[2]);
  if (s.id === 6 || s.id === 9) return W.phone.getWorldPosition(new THREE.Vector3());
  if (s.id === 11) return V(-2.6, 1.45, -4.2);
  return V(-5.2, 1.2, -4.75);
};
