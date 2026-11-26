// Pose de tudo em cada quadro do Deu Ruim #1.
import * as THREE from "three";
import { NOINK } from "../pisa/ink";
import { PlaneWorld, SKY, skyMat } from "./world";
import { FPS, PX, T, shotAt, camAt, glidePath, clamp01, sm, eo, lerp } from "./story";
import { V, PLANE_GROUND_Y } from "./models";

const back = (x: number) => { const u = clamp01(x), c1 = 1.9, c3 = c1 + 1; return 1 + c3 * (u - 1) ** 3 + c1 * (u - 1) ** 2; };

/** onde o avião "em voo" está no tempo t (as câmeras das cenas 1, 4 e 7 acompanham esse ponto) */
export const planeAt = (t: number) => {
  if (t >= 22.25) { const p = glidePath(t); return V(PX.gimli + p.x, p.y, 0); }
  return V(0, 0, 0);
};

export const updateWorld = (W: PlaneWorld, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) => {
  const t = f / FPS, s = shotAt(f), id = s.id;
  const c = camAt(f, planeAt);
  cam.position.copy(c.pos); cam.up.set(0, 1, 0); cam.lookAt(c.look); cam.rotateZ(c.roll);
  cam.fov = c.fov; cam.near = 0.15; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  cam.layers.enable(NOINK);

  // ---- luz e céu
  const golden = s.light === "golden";
  const [top, hor] = SKY[s.light];
  (skyMat.uniforms.top.value as THREE.Color).set(top); (skyMat.uniforms.hor.value as THREE.Color).set(hor);
  W.sky.position.copy(cam.position);
  W.hemi.color.set(golden ? "#ffd9b0" : "#dcecff"); W.hemi.groundColor.set(golden ? "#7a5a7a" : "#b49a78"); W.hemi.intensity = golden ? 0.85 : 1.05;
  W.sun.color.set(golden ? "#ffb36b" : "#fff3e0"); W.sun.intensity = golden ? 2.9 : 2.3;
  const focus = c.look.clone();
  const sunDir = golden ? V(-0.35, 0.32, -0.88).normalize() : V(0.45, 0.8, 0.4).normalize();
  W.sun.position.copy(focus).addScaledVector(sunDir, 140); W.sun.target.position.copy(focus);
  const sc = W.sun.shadow.camera, Rr = id === 7 || id === 8 ? 45 : id === 1 || id === 4 ? 30 : 18;
  sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 300; sc.updateProjectionMatrix();
  W.fog.color.set(hor); W.fog.near = golden ? 70 : 60; W.fog.far = golden ? 480 : id === 1 || id === 4 ? 520 : 320;
  scene.fog = W.fog; scene.background = null;

  const blink = (i: number) => { const k = (Math.round(f) + i * 37) % 71; return k === 0 || k === 3 ? 0.5 : k === 1 || k === 2 ? 1 : 0; };
  const gest = (t0: number, d = 0.32) => (t < t0 - 0.14 ? 0 : t < t0 ? -0.22 * sm((t - (t0 - 0.14)) / 0.14) : back((t - t0) / d));
  const flap = (a: number, b: number) => (t >= a && t < b ? Math.abs(Math.sin(t * 17)) : 0);
  for (const p of W.puffs) { p.m.visible = false; }
  for (const k of W.sparks) k.visible = false;

  // ---- CÉU (cenas 1 e 4): nuvens passando, ventoinhas param, fumaça
  const inSky = id === 1 || id === 4;
  W.skyPlane.visible = inSky; for (const cl of W.clouds) cl.visible = inSky;
  if (inSky) {
    W.clouds.forEach((cl, i) => { const x0 = -300 + i * 24; cl.position.x = ((x0 - t * 26 + 320) % 640 + 640) % 640 - 320; });
    const off = id === 1 ? T.combustivel : T.apagaram;
    const fans = W.skyPlane.userData.fans as THREE.Mesh[];
    fans.forEach((fan, i) => {
      const tOff = off + (id === 4 ? i * 0.35 : 0);
      const spin = t < tOff ? t * 40 : tOff * 40 + (1 - Math.exp(-(t - tOff) * 2.5)) * 6;
      fan.rotation.z = -spin;
    });
    const dip = clamp01((t - off) / 1.6);
    W.skyPlane.position.set(0, -dip * 0.8 + Math.sin(t * 1.3) * 0.12, 0);
    W.skyPlane.rotation.set(Math.sin(t * 0.9) * 0.02, 0, -dip * 0.07);
    // fumaça saindo dos motores depois que apagam
    W.puffs.forEach((p, i) => {
      const side = i % 2 ? 1 : -1, k = Math.floor(i / 2), t0 = off + (id === 4 && side > 0 ? 0.35 : 0) + k * 0.18;
      const a = t - t0; if (a < 0 || a > 1.6) return;
      p.m.visible = true;
      p.m.position.set(1.4 - a * 9, -1.95 + a * 0.5 - W.skyPlane.position.y * -1 - 0.8 * dip, side * 5.3 + Math.sin(i) * 0.3);
      p.m.scale.setScalar(0.6 + a * 1.6); p.mat.opacity = 0.75 * (1 - a / 1.6);
    });
  }

  // ---- PÁTIO (cenas 2 e 3)
  const inYard = id === 2 || id === 3;
  W.parked.visible = W.truck.visible = W.mech.root.visible = W.captain.root.visible = inYard;
  if (inYard) {
    const P = PX.patio;
    // marcador: o ponteiro treme e cai no "quebrou", com faísca e fumacinha
    const needle = W.truck.getObjectByName("needle")!;
    const broke = t >= T.quebrou - 0.05;
    needle.rotation.z = broke ? 2.4 + Math.sin((t - T.quebrou) * 30) * 0.25 * Math.exp(-(t - T.quebrou) * 3) : -0.6 + Math.sin(t * 9) * 0.05;
    if (broke && t < T.quebrou + 0.6) W.sparks.slice(0, 8).forEach((k, i) => {
      const a = t - T.quebrou; k.visible = true;
      k.position.set(P + 2.2 + Math.cos(i * 0.8) * a * 2.2, 1.9 + Math.sin(i * 1.3) * a * 1.6 - a * a * 3, 1.25 + a * 0.6);
    });
    // mecânico: olha o marcador, se assusta, depois faz a conta na prancheta
    const M = W.mech;
    M.root.position.set(P + 3.2, 0, 3.2);
    const writing = t >= T.conta - 0.2 && id === 2;
    M.root.rotation.y = id === 3 ? 1.5 : writing ? 2.6 : 2.9;
    const jump = gest(T.quebrou, 0.25);
    const scribble = writing ? Math.sin(t * 22) * 0.08 : 0;
    M.pose({ t, face: id === 3 ? (t >= T.conferi - 0.05 ? (t < T.chefe + 0.4 ? "talk" : "proud") : "neutral") : broke && t < T.conta - 0.3 ? "shock" : writing ? "neutral" : "smile",
      mouth: flap(T.conferi - 0.05, T.chefe + 0.35), blink: blink(1),
      fwdR: id === 3 ? 0.9 + gest(T.conferi, 0.3) * 0.5 : 1.0, elbowR: 1.2, fwdL: writing ? 0.9 + scribble : id === 3 && t > T.chefe - 0.3 ? 2.6 : 0.1, elbowL: writing ? 1.4 : id === 3 && t > T.chefe - 0.3 ? 1.6 : 0.3,
      hop: jump > 0 && t < T.quebrou + 0.4 ? Math.sin(clamp01((t - T.quebrou) / 0.4) * Math.PI) * 0.12 : 0, nod: writing ? 0.35 : 0, lean: broke && t < T.conta - 0.3 ? 0.18 : 0 });
    // comandante: chega andando na cena 3 e pergunta "tem certeza?"
    const K = W.captain;
    const u = clamp01((t - 10.0) / 0.6);
    K.root.position.set(lerp(P + 7.5, P + 5.0, eo(u)), 0, lerp(4.6, 3.4, eo(u)));
    K.root.rotation.y = -1.4;
    const ask = gest(T.tem, 0.3);
    K.pose({ t, walk: u > 0 && u < 1 ? t * 1.8 : undefined, face: t >= T.tem - 0.05 && t < T.tem + 0.75 ? "talk" : t > T.chefe + 0.2 ? "smile" : "neutral", mouth: flap(T.tem - 0.05, T.tem + 0.7),
      blink: blink(2), tilt: ask * 0.18, fwdR: ask * 0.9, elbowR: 0.6, armL: 0.2 });
  }

  // ---- BALANÇA (cena 5): o quilo pesa mais que o dobro da libra
  W.scale.visible = id === 5;
  if (id === 5) {
    const beam = W.scale.userData.beam as THREE.Group, pans = W.scale.userData.pans as THREE.Group[];
    const tip = sm((t - (T.metade - 0.35)) / 0.5);
    const ang = lerp(0, 0.33, tip) + Math.sin((t - T.metade) * 14) * 0.05 * Math.exp(-Math.max(0, t - T.metade) * 4) * (t > T.metade ? 1 : 0);
    beam.rotation.z = ang;
    pans.forEach((p, i) => { const s2 = i ? 1 : -1; p.position.set(Math.cos(ang) * 2.3 * s2, 4.5 + Math.sin(ang) * 2.3 * s2, 0); });
  }

  // ---- CABINE (cena 6): alarmes piscando, comandante confiante no "planador"
  const inCab = id === 6;
  W.capSeat.root.visible = W.copSeat.root.visible = inCab;
  W.alarms.forEach((a) => (a.visible = inCab && Math.floor(t * 4) % 2 === 0));
  if (inCab) {
    const sure = t >= T.planador - 0.1;
    W.capSeat.pose({ t, face: sure ? "proud" : t >= T.sorte ? "neutral" : "shock", blink: blink(3), fwdL: 1.1, fwdR: 1.1, elbowL: 0.9, elbowR: 0.9, nod: sure ? -0.08 : 0.05,
      tilt: sure ? 0.12 : 0, lean: gest(T.planador, 0.3) * 0.08 });
    const look = sure ? 1 : 0;
    W.copSeat.root.rotation.y = Math.PI / 2 - look * 0.5;
    W.copSeat.pose({ t, face: sure && t > T.planador + 0.35 ? "grin" : "shock", blink: blink(5), armL: 0.3, fwdR: 0.6, elbowR: 1.0, hop: !sure ? Math.abs(Math.sin(t * 6)) * 0.02 : 0 });
  }

  // ---- GIMLI (cenas 7 e 8): planando, pista de corrida cheia de gente, pouso e todo mundo vivo
  const inG = id === 7 || id === 8;
  W.glider.visible = inG; W.flag.visible = inG;
  for (const ch of [...W.crowd, ...W.passengers]) ch.root.visible = inG;
  for (const car of W.cars) car.visible = inG;
  if (inG) {
    const G = PX.gimli, p = glidePath(t);
    W.glider.position.set(G + p.x, p.y, 0);
    W.glider.rotation.set(p.roll, 0, p.pitch);
    for (const fan of W.glider.userData.fans as THREE.Mesh[]) fan.rotation.z = 0.4; // motores parados
    // trem do nariz quebra no pouso: o nariz desce e arrasta soltando faíscas
    const landed = t >= T.pousou, d = t - T.pousou;
    const nose = W.glider.getObjectByName("nose")!;
    nose.scale.y = landed ? Math.max(0.05, 1 - d * 4) : 1;
    if (landed) W.glider.rotation.z = -0.08 * clamp01(d / 0.4) + (d < 0.4 ? 0.06 * (1 - d / 0.4) : 0);
    if (landed && d < 2.4) W.sparks.forEach((k, i) => {
      const a = ((d * 3 + i * 0.13) % 0.5); k.visible = true;
      k.position.set(W.glider.position.x + 11 - a * 6, 0.2 + a * 1.2 - a * a * 3, Math.sin(i * 2.3) * a * 3);
    });
    if (landed) W.glider.position.y = PLANE_GROUND_Y - 0.25 * clamp01(d / 0.4);
    W.flag.getObjectByName("flag")!.rotation.y = Math.sin(t * 6) * 0.25;
    // público: assusta quando o avião aparece, comemora no "vivo"
    W.crowd.forEach((ch, i) => {
      ch.root.rotation.y = Math.PI + Math.atan2(W.glider.position.x - ch.root.position.x, -(0 - ch.root.position.z)) * 0.25;
      const cheer = t >= T.vivo - 0.1 + (i % 4) * 0.05, scared = t >= T.gente - 0.3 && !cheer;
      const k = cheer ? Math.abs(Math.sin(t * 8 + i)) : 0;
      ch.pose({ t: t + i, face: cheer ? "cheer" : scared ? "shock" : "neutral", blink: blink(i + 7), armL: cheer ? 2.4 + Math.sin(t * 9 + i) * 0.25 : scared ? 0.6 : 0.2,
        armR: cheer ? 2.4 + Math.cos(t * 9 + i) * 0.25 : scared ? 0.6 : 0.2, elbowL: cheer ? 0.5 : scared ? 1.6 : 0.25, elbowR: cheer ? 0.5 : scared ? 1.6 : 0.25,
        hop: k * 0.12, squash: cheer ? (k - 0.5) * 0.1 : 0, lean: scared ? 0.15 : 0 });
    });
    // passageiros saindo pela porta (lado +z) e comemorando
    W.passengers.forEach((ch, i) => {
      const t0 = 28.0 + i * 0.32, a = t - t0;
      const door = V(W.glider.position.x + 9.2, 0, 2.2);
      if (a < 0) { ch.root.visible = false; return; }
      const walk = Math.min(a, 1.6);
      ch.root.position.set(door.x - i * 0.9 + Math.sin(i) * 0.6, 0, door.z + walk * 1.6 + (i % 3) * 0.4);
      ch.root.rotation.y = a < 1.6 ? 0.2 : -0.6 + Math.sin(i) * 0.4;
      const cheer = a > 1.4, k = cheer ? Math.abs(Math.sin(t * 8 + i)) : 0;
      ch.pose({ t: t + i, walk: a < 1.6 ? t * 1.9 : undefined, face: cheer ? "cheer" : "smile", blink: blink(i + 21), armL: cheer ? 2.3 : 0.2, armR: cheer ? 2.3 : 0.2, elbowL: cheer ? 0.5 : 0.25, elbowR: cheer ? 0.5 : 0.25, hop: k * 0.1 });
    });
    focus.copy(id === 7 && t < 24.85 ? W.glider.position : id === 7 ? W.crowd[6].root.position.clone().add(V(0, 1.5, 0)) : W.glider.position);
  }
  return focus;
};

/** ponto que a lente deixa em foco em cada cena */
export const focusAt = (W: PlaneWorld, f: number): THREE.Vector3 => {
  const t = f / FPS, s = shotAt(f);
  if (s.id === 2) return t < T.conta - 0.2 ? W.truck.position.clone().add(V(1.2, 1.9, 1.2)) : W.mech.root.position.clone().add(V(0, 1.5, 0));
  if (s.id === 3) return (t < 11.42 ? W.captain : W.mech).root.position.clone().add(V(0, 1.5, 0));
  if (s.id === 5) return W.scale.position.clone().add(V(0, 3, 0));
  if (s.id === 6) return W.capSeat.root.position.clone().add(V(0, 1.9, 0));
  if (s.id === 7 && t >= 24.85) return W.crowd[6].root.position.clone().add(V(0, 1.5, 0));
  if (s.id === 1 || s.id === 4 || s.id === 7 || s.id === 8) return W.skyPlane.visible ? W.skyPlane.position.clone() : W.glider.position.clone();
  return V(0, 0, 0);
};
