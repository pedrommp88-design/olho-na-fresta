// Pose de tudo em cada quadro do Último Aviso #1.
import * as THREE from "three";
import { NOINK } from "../pisa/ink";
import { ZombieWorld, SKY, skyMat } from "./world";
import { FPS, T, KNOCKS, LAMP_OFF, shotAt, camAt, clamp01, sm, lerp } from "./story";
import { V } from "../aviao/models";

const back = (x: number) => { const u = clamp01(x), c1 = 1.9, c3 = c1 + 1; return 1 + c3 * (u - 1) ** 3 + c1 * (u - 1) ** 2; };
const RED = new THREE.Color("#ff3b30"), DARK = new THREE.Color("#11141f"), WARM = new THREE.Color("#3a2c22"), DAYW = new THREE.Color("#cfe0f2");

export const updateWorld = (W: ZombieWorld, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) => {
  const t = f / FPS, s = shotAt(f), id = s.id, day = s.light === "day";
  const c = camAt(f);
  cam.position.copy(c.pos); cam.up.set(0, 1, 0); cam.lookAt(c.look); cam.rotateZ(c.roll);
  cam.fov = c.fov; cam.near = 0.05; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  cam.layers.enable(NOINK);

  // ---- luz: lua azul de noite, sol de dia (lembrança)
  const [top, hor] = SKY[s.light];
  (skyMat.uniforms.top.value as THREE.Color).set(top); (skyMat.uniforms.hor.value as THREE.Color).set(hor);
  W.sky.position.copy(cam.position); W.moon.visible = !day;
  W.hemi.color.set(day ? "#dcecff" : "#8fa0d8"); W.hemi.groundColor.set(day ? "#b49a78" : "#241f33"); W.hemi.intensity = day ? 1.05 : 0.55;
  W.sun.color.set(day ? "#fff3e0" : "#9fb4ff"); W.sun.intensity = day ? 2.3 : 0.9;
  const focus = c.look.clone();
  const sunDir = day ? V(0.45, 0.8, 0.4).normalize() : V(-0.35, 0.75, 0.6).normalize();
  W.sun.position.copy(focus).addScaledVector(sunDir, 80); W.sun.target.position.copy(focus);
  const sc = W.sun.shadow.camera, Rr = id === 1 || id === 7 ? 40 : 14;
  sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 10; sc.far = 200; sc.updateProjectionMatrix();
  W.fog.color.set(hor); W.fog.near = day ? 60 : 16; W.fog.far = day ? 300 : 120;
  scene.fog = W.fog; scene.background = null;

  const blink = (i: number) => { const k = (Math.round(f) + i * 37) % 71; return k === 0 || k === 3 ? 0.5 : k === 1 || k === 2 ? 1 : 0; };
  const gest = (t0: number, d = 0.32) => (t < t0 - 0.14 ? 0 : t < t0 ? -0.22 * sm((t - (t0 - 0.14)) / 0.14) : back((t - t0) / d));

  // ---- janelas dos vizinhos: todos os celulares acendem vermelho às 3 da manhã
  W.winMats.forEach((m, i) => {
    if (day) { m.color.copy(DAYW); return; }
    const on = t >= T.tocou + (i % 5) * 0.03;
    if (on && t < 8.6) m.color.copy(RED).multiplyScalar(0.5 + 0.5 * Math.abs(Math.sin(t * 5 + i)));
    else m.color.copy(on ? WARM : DARK);
  });
  // ---- postes: apagam um por um (piscam antes)
  W.lamps.forEach((l, i) => {
    const off = LAMP_OFF[i], d = t - off;
    let k = day ? 0 : 1;
    if (!day && d > -0.3 && d < 0) k = Math.round(f) % 3 === 0 ? 0.2 : 1;
    if (!day && d >= 0) k = 0;
    l.bulbMat.color.set("#ffd9a0").multiplyScalar(k > 0 ? 2.2 * k : 0.15); l.poolMat.opacity = 0.22 * k; l.light.intensity = 14 * k;
  });
  // ---- celular do criado-mudo
  const scr = W.bedPhone.getObjectByName("screen") as THREE.Mesh;
  const rang = t >= T.tocou && t < 13;
  (scr.material as THREE.MeshBasicMaterial).color.setScalar(rang ? 1 : 0.02);
  W.phoneLight.position.set(-0.9, 4.35, -6.0);
  W.phoneLight.intensity = rang ? (t < 8.6 ? 2.5 + 1.5 * Math.abs(Math.sin(t * 6)) : 1.2) : 0;
  W.bedPhone.position.y = 4.02 + (t >= T.tocou && t < 4.5 ? Math.sin(t * 90) * 0.006 : 0);
  // ---- luz do hall (só nas cenas de dentro de casa, térreo)
  W.hallLight.intensity = id >= 8 && !day ? 2.4 : 0;

  // ---- Léo
  const L = W.leo;
  L.root.visible = id !== 12 && id !== 1;
  L.root.rotation.set(0, 0, 0); L.root.scale.setScalar(1);
  if (id <= 4) {
    // deitado de barriga pra cima (cabeça no travesseiro, em -z); no "virou" deita de lado
    const turn = sm((t - T.virou) / 0.6) * 1.25;
    L.root.position.set(-2.6, 3.86, -3.15);
    L.root.rotation.set(-Math.PI / 2, turn, 0);
    const awake = t >= T.tocou && t < T.dormir + 0.4;
    L.pose({ t, face: t >= T.golpe - 0.1 && t < T.virou + 0.4 ? "proud" : awake ? "neutral" : "neutral", blink: awake ? blink(1) : 1, armL: 0.1, armR: 0.1, elbowL: 0.1, elbowR: 0.1 });
  } else if (id === 5 || id === 6 || id === 7) {
    // na janela do quarto, olhando a rua
    L.root.position.set(0, 3.1, -0.85);
    L.root.rotation.y = 0;
    const scared = t >= T.gente - 0.1;
    L.pose({ t, face: t >= T.dele - 0.1 ? "shock" : scared ? "shock" : "neutral", blink: blink(1), lean: scared ? 0.08 : 0, fwdL: 0.5, elbowL: 1.2, fwdR: 0.5, elbowR: 1.2,
      hop: t >= T.dele && t < T.dele + 0.3 ? Math.sin(((t - T.dele) / 0.3) * Math.PI) * 0.05 : 0 });
  } else if (id === 8 || id === 9 || id === 11) {
    // no hall, de frente pra porta
    const near = id === 9 ? sm((t - 34.4) / 1.4) : 0;
    const backUp = id === 11 ? sm((t - T.vozes + 0.1) / 0.5) : 0;
    L.root.position.set(id === 11 ? 2.4 : 2.5, 0, (id === 9 ? lerp(-3.4, -1.5, near) : id === 11 ? -2.6 : -3.4) - backUp * 0.9);
    L.root.rotation.y = 0;
    const flinch = KNOCKS.reduce((a, k) => (t >= k && t < k + 0.3 ? Math.max(a, Math.sin(((t - k) / 0.3) * Math.PI)) : a), 0);
    const reach = id === 9 ? gest(T.mae - 0.3, 0.4) : 0;
    const relief = id === 9 && t >= T.mae - 0.1;
    const shock = id === 11 && t >= T.vozes - 0.1;
    L.pose({ t, walk: id === 9 && near > 0.02 && near < 0.98 ? t * 1.4 : undefined, stride: 0.6,
      face: shock ? "shock" : relief ? "smile" : id === 11 ? "neutral" : flinch > 0.1 ? "shock" : "neutral",
      blink: blink(1), lean: flinch * 0.15 + (shock ? 0.2 : 0), hop: flinch * 0.03,
      fwdR: id === 11 ? 1.45 : reach * 1.4, elbowR: id === 11 ? 1.5 : 0.3, armL: shock ? 0.7 : 0.2, elbowL: shock ? 1.4 : 0.25 });
  } else if (id === 10) {
    // lembrança: Léo na porta dando tchau pra mãe
    L.root.position.set(2.5, 0, 0.9); L.root.rotation.y = 0.3;
    L.pose({ t, face: "smile", blink: blink(1), armR: 2.3 + Math.sin(t * 9) * 0.35, elbowR: 0.4 });
  }

  // ---- celular na mão (cena 11): tela virada pro Léo, vibrando
  if (W.handPhone.parent !== W.root) W.root.add(W.handPhone);
  W.handPhone.visible = id === 11;
  if (id === 11) {
    const buzz = t >= T.vibrou && t < T.vibrou + 0.6 ? Math.sin(t * 120) * 0.008 : 0;
    W.handPhone.position.set(2.42 + buzz, 1.52, L.root.position.z + 0.42);
    W.handPhone.rotation.set(0.25, Math.PI, 0);
  }

  // ---- porta: batidas, maçaneta girando, luz por baixo e a sombra dos pés
  const knock = KNOCKS.concat([43.3]).reduce((a, k) => (t >= k && t < k + 0.18 ? a + (1 - (t - k) / 0.18) : a), 0);
  W.door.position.z = 0.02 + knock * 0.025 * (Math.round(f) % 2 ? 1 : -1);
  W.knob.rotation.z = id === 12 ? -sm((t - 43.6) / 2.0) * 0.9 : 0;
  const outside = !day && t >= T.bateu - 0.2;
  W.spill.opacity = outside ? 0.35 : 0;
  W.feet.forEach((ft, i) => { ft.visible = outside && t >= 30.0; ft.position.x = 2.5 + (i ? 0.16 : -0.16) + Math.sin(t * 0.8 + i) * 0.03; });

  // ---- cachorro: late, para de repente, se esconde na casinha
  const D = W.pup;
  D.visible = !day;
  const hidden = sm((t - T.todos) / 0.9);
  D.position.set(4.2, 0, lerp(2.9, 1.8, hidden)); D.rotation.y = 0;
  const head = D.getObjectByName("head")!, jaw = D.getObjectByName("jaw")!, tail = D.getObjectByName("tail")!;
  const barking = t < T.latir;
  head.rotation.x = barking ? -0.25 + Math.abs(Math.sin(t * 7)) * 0.2 : lerp(-0.05, 0.35, hidden);
  jaw.rotation.x = barking ? Math.abs(Math.sin(t * 14)) * 0.5 : 0;
  tail.rotation.set(barking ? -0.7 : lerp(-0.2, 0.9, sm((t - T.latir) / 0.6)), 0, barking ? Math.sin(t * 18) * 0.5 : 0);

  // ---- zumbis: aparecem na rua parados, balançando, e no "pra cima" olham pra janela do Léo
  const showZ = !day && t >= 19.6;
  const up = sm((t - (T.cima - 0.4)) / 0.8);
  W.zombies.forEach((z, i) => {
    z.root.visible = showZ;
    if (!showZ) return;
    const dx = 0 - z.root.position.x, dz = 0 - z.root.position.z;
    z.root.rotation.y = Math.atan2(dx, dz) + Math.sin(i * 1.7) * 0.08;
    z.pose({ t: t * 0.6 + i, face: "blank", blink: 0, nod: lerp(0.12, -0.55, up), tilt: Math.sin(t * 0.9 + i) * 0.12,
      fwdL: 0.5 + (i % 3) * 0.3, fwdR: 0.4 + (i % 2) * 0.4, elbowL: 0.2, elbowR: 0.15, lean: -0.04 + Math.sin(t * 0.7 + i) * 0.03, armL: 0.25, armR: 0.25 });
  });

  // ---- lembrança (cena 10): a mãe com a mala indo pro táxi
  W.mom.root.visible = W.bag.visible = W.taxi.visible = id === 10;
  if (id === 10) {
    const u = clamp01((t - 36.4) / 2.4);
    const M = W.mom;
    M.root.position.set(lerp(2.7, 3.6, u), 0, lerp(2.0, 8.2, u)); M.root.rotation.y = u < 0.85 ? 0.1 : -2.6;
    M.pose({ t, walk: u < 0.95 ? t * 1.6 : undefined, face: "smile", blink: blink(4), armL: 1.9 + Math.sin(t * 9) * 0.35, elbowL: 0.4, fwdR: 0.2 });
    W.bag.position.set(M.root.position.x + 0.45, 0, M.root.position.z - 0.5);
    W.taxi.position.set(5.6, 0, 10.2); W.taxi.rotation.y = 0;
  }
  return focus;
};

export const focusAt = (W: ZombieWorld, f: number): THREE.Vector3 => {
  const s = shotAt(f);
  if (s.id === 1 || s.id === 7) return V(0, 2.5, 9);
  if (s.id === 2) return W.bedPhone.position.clone();
  if (s.id === 4) return W.pup.position.clone().add(V(0, 0.6, 0.4));
  if (s.id === 5) return V(0, 1.5, 11);
  if (s.id === 6) return V(0, 4.6, 0);
  if (s.id === 9 && f / FPS < 35.05) return V(2.5, 0.1, -0.3);
  if (s.id === 10) return W.mom.root.position.clone().add(V(0, 1.4, 0));
  if (s.id === 12) return V(2.95, 1.05, 0);
  return W.leo.root.position.clone().add(V(0, 1.5, 0));
};
