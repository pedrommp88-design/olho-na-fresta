// Modelos do episódio do avião (Deu Ruim #1): avião de linha, caminhão de combustível, balança, carro de corrida etc.
import * as THREE from "three";
import { toon } from "../dumont3d/chars";
import { NOINK } from "../pisa/ink";

export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);

export const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, rep?: [number, number]) => {
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  draw(cv.getContext("2d")!);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); }
  return t;
};
const FONT = (s: number) => `800 ${s}px Helvetica, Arial, sans-serif`;
export const unlit = (map: THREE.Texture) => new THREE.MeshBasicMaterial({ map, toneMapped: false });
export const toonMap = (map: THREE.Texture) => new THREE.MeshToonMaterial({ map, gradientMap: (toon("#fff") as THREE.MeshToonMaterial).gradientMap });

export const mesh = (g: THREE.BufferGeometry, m: THREE.Material, pos: THREE.Vector3, o: { cast?: boolean; recv?: boolean; noink?: boolean } = {}) => {
  const x = new THREE.Mesh(g, m);
  x.position.copy(pos);
  x.castShadow = o.cast ?? false; x.receiveShadow = o.recv ?? true;
  if (o.noink) x.layers.set(NOINK);
  return x;
};
/** vara entre dois pontos (cordas, mangueira, pernas da balança) */
export const stick = (a: THREE.Vector3, b: THREE.Vector3, r: number, col: string) => {
  const d = b.clone().sub(a), L = d.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, 8), toon(col));
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
  m.castShadow = true;
  return m;
};

// ------------------------------------------------------------------ avião de linha (frente = +x)
const fanTex = canvasTex(256, 256, (g) => {
  g.fillStyle = "#1c1f26"; g.beginPath(); g.arc(128, 128, 128, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#8a93a3";
  for (let i = 0; i < 14; i++) {
    g.save(); g.translate(128, 128); g.rotate((i / 14) * Math.PI * 2);
    g.beginPath(); g.moveTo(14, -6); g.quadraticCurveTo(80, -26, 118, -6); g.lineTo(118, 8); g.quadraticCurveTo(70, 4, 14, 8); g.fill(); g.restore();
  }
  g.fillStyle = "#d9dde4"; g.beginPath(); g.arc(128, 128, 22, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#1c1f26"; g.beginPath(); g.moveTo(128, 112); g.lineTo(136, 128); g.lineTo(128, 128); g.fill();
});
export const airliner = () => {
  const g = new THREE.Group();
  const white = toon("#f6f6f3"), red = toon("#c8323f"), grey = toon("#b9bec7"), dark = toon("#2a2f3a");
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(1.7, 22, 10, 28), white);
  body.rotation.z = Math.PI / 2; body.castShadow = true; body.receiveShadow = true;
  const belly = new THREE.Mesh(new THREE.CylinderGeometry(1.72, 1.72, 21, 28, 1, true, Math.PI * 0.62, Math.PI * 0.76), grey);
  belly.rotation.z = Math.PI / 2;
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(1.73, 1.73, 21, 28, 1, true, Math.PI * 0.4, Math.PI * 0.1), red);
  stripe.rotation.z = Math.PI / 2;
  const stripe2 = stripe.clone(); stripe2.rotation.x = Math.PI; stripe2.rotation.z = -Math.PI / 2;
  g.add(body, belly, stripe, stripe2);
  // janelas (as duas laterais) e para-brisa
  const winM = new THREE.MeshBasicMaterial({ color: "#1d2a40" });
  for (let x = -9; x <= 9.5; x += 0.85) for (const s of [-1, 1]) {
    const w = mesh(box(0.34, 0.42, 0.06), winM, V(x, 0.55, s * 1.63), { noink: true });
    w.rotation.x = s * 0.33; g.add(w);
  }
  const shield = mesh(box(1.1, 0.5, 2.2), new THREE.MeshBasicMaterial({ color: "#1d2a40" }), V(11.6, 0.95, 0), { noink: true });
  shield.rotation.z = -0.45; g.add(shield);
  // porta (do lado +z)
  g.add(mesh(box(0.9, 1.7, 0.08), toon("#dfe3ea"), V(9.2, 0.0, 1.7)));
  // asas enflechadas (pontas pra trás)
  for (const s of [-1, 1]) {
    const w = mesh(box(4.6, 0.32, 13), white, V(0.6, -0.9, s * 7.4), { cast: true });
    w.rotation.y = -s * 0.45; g.add(w);
    const tip = mesh(box(1.0, 1.1, 0.2), red, V(-2.0, -0.4, s * 13.6), { cast: true }); g.add(tip);
  }
  // motores com ventoinha que gira
  const fans: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    const eng = mesh(new THREE.CylinderGeometry(1.0, 0.82, 3.6, 24), grey, V(3.2, -1.95, s * 5.3), { cast: true });
    eng.rotation.z = Math.PI / 2; g.add(eng);
    const lip = mesh(new THREE.TorusGeometry(0.95, 0.12, 10, 28), dark, V(5.0, -1.95, s * 5.3));
    lip.rotation.y = Math.PI / 2; g.add(lip);
    const fan = new THREE.Mesh(new THREE.CircleGeometry(0.9, 40), new THREE.MeshBasicMaterial({ map: fanTex }));
    const holder = new THREE.Group(); holder.position.set(5.08, -1.95, s * 5.3); holder.rotation.y = Math.PI / 2;
    fan.layers.set(NOINK); holder.add(fan); g.add(holder); fans.push(fan);
    g.add(mesh(box(1.8, 0.9, 0.3), white, V(2.0, -1.2, s * 5.3)));
  }
  // cauda vermelha com a folha branca
  const fin = mesh(box(4.4, 5.2, 0.32), red, V(-11.2, 3.2, 0), { cast: true }); fin.rotation.z = 0.5; g.add(fin);
  const leaf = canvasTex(256, 256, (c) => {
    c.fillStyle = "#c8323f"; c.fillRect(0, 0, 256, 256); c.fillStyle = "#ffffff";
    c.beginPath(); c.moveTo(128, 30); c.lineTo(150, 90); c.lineTo(205, 80); c.lineTo(175, 130); c.lineTo(215, 150); c.lineTo(140, 165);
    c.lineTo(136, 225); c.lineTo(120, 225); c.lineTo(116, 165); c.lineTo(41, 150); c.lineTo(81, 130); c.lineTo(51, 80); c.lineTo(106, 90); c.closePath(); c.fill();
  });
  for (const s of [-1, 1]) { const l = mesh(new THREE.PlaneGeometry(2.4, 2.4), unlit(leaf), V(-11.6, 3.4, s * 0.18), { noink: true }); l.rotation.z = 0.5; if (s < 0) l.rotation.y = Math.PI; g.add(l); }
  for (const s of [-1, 1]) { const st = mesh(box(2.6, 0.22, 4.4), white, V(-11.4, 0.6, s * 2.6), { cast: true }); st.rotation.y = -s * 0.4; g.add(st); }
  // trem de pouso (nome "nose" para dobrar no pouso)
  const wheel = () => { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.34, 18), toon("#1d1820")); w.rotation.x = Math.PI / 2; w.castShadow = true; return w; };
  for (const s of [-1, 1]) {
    g.add(mesh(box(0.25, 1.2, 0.25), grey, V(0.4, -2.2, s * 2.6)));
    for (const dx of [-0.5, 0.5]) { const w = wheel(); w.position.set(0.4 + dx, -2.75, s * 2.6); g.add(w); }
  }
  const nose = new THREE.Group(); nose.name = "nose"; nose.position.set(9.4, -1.5, 0);
  nose.add(mesh(box(0.2, 1.1, 0.2), grey, V(0, -0.6, 0)));
  const nw = wheel(); nw.position.set(0, -1.25, 0); nose.add(nw);
  g.add(nose);
  g.userData.fans = fans;
  return g;
};
/** altura do centro do avião quando ele está no chão */
export const PLANE_GROUND_Y = 3.17;

// ------------------------------------------------------------------ caminhão de combustível com marcador
export const fuelTruck = () => {
  const g = new THREE.Group();
  const cab = mesh(box(2.2, 2.2, 2.4), toon("#e0a12f"), V(3.4, 1.5, 0), { cast: true });
  const glass = mesh(box(0.05, 0.9, 2.0), new THREE.MeshBasicMaterial({ color: "#2b3a52" }), V(4.52, 1.95, 0), { noink: true });
  const tank = mesh(new THREE.CapsuleGeometry(1.15, 3.6, 8, 20), toon("#eceae4"), V(0, 1.7, 0), { cast: true });
  tank.rotation.z = Math.PI / 2;
  const chassis = mesh(box(7.4, 0.4, 2.2), toon("#2a2f3a"), V(0.7, 0.55, 0));
  g.add(cab, glass, tank, chassis);
  for (const x of [-1.6, 0.2, 3.6]) for (const z of [-1.1, 1.1]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.35, 18), toon("#1d1820")); w.rotation.x = Math.PI / 2; w.position.set(x, 0.48, z); w.castShadow = true; g.add(w);
  }
  // marcador redondo na lateral (+z)
  const dial = canvasTex(256, 256, (c) => {
    c.fillStyle = "#f7f4ea"; c.beginPath(); c.arc(128, 128, 120, 0, Math.PI * 2); c.fill();
    c.lineWidth = 10; c.strokeStyle = "#241726"; c.stroke();
    c.lineWidth = 6; for (let i = 0; i <= 8; i++) { const a = Math.PI * (0.8 + (i / 8) * 1.4); c.beginPath(); c.moveTo(128 + Math.cos(a) * 96, 128 + Math.sin(a) * 96); c.lineTo(128 + Math.cos(a) * 112, 128 + Math.sin(a) * 112); c.stroke(); }
    c.fillStyle = "#c8323f"; c.font = FONT(44); c.textAlign = "center"; c.fillText("E", 52, 200); c.fillStyle = "#2f9a5f"; c.fillText("F", 204, 200);
  });
  const face = mesh(new THREE.CircleGeometry(0.55, 32), unlit(dial), V(1.2, 1.9, 1.17), { noink: true });
  const rim = mesh(new THREE.TorusGeometry(0.56, 0.06, 8, 32), toon("#2a2f3a"), V(1.2, 1.9, 1.16));
  const needle = new THREE.Group(); needle.name = "needle"; needle.position.set(1.2, 1.9, 1.19);
  needle.add(mesh(box(0.05, 0.45, 0.02), new THREE.MeshBasicMaterial({ color: "#c8323f" }), V(0, 0.2, 0), { noink: true }));
  g.add(face, rim, needle);
  return g;
};

// ------------------------------------------------------------------ prancheta (vai na mão do mecânico)
export const clipboard = () => {
  const g = new THREE.Group();
  const paper = canvasTex(128, 170, (c) => {
    c.fillStyle = "#ffffff"; c.fillRect(0, 0, 128, 170); c.strokeStyle = "#2f5fa8"; c.lineWidth = 4;
    for (let y = 40; y < 160; y += 22) { c.beginPath(); c.moveTo(14, y); c.lineTo(100 - (y % 3) * 10, y); c.stroke(); }
  });
  const board = new THREE.Mesh(box(0.34, 0.45, 0.03), toon("#8a5a33")); board.position.set(0, -0.12, 0.1); board.rotation.x = -0.6;
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.38), unlit(paper)); sheet.position.set(0, 0.0, 0.02); sheet.layers.set(NOINK);
  board.add(sheet); g.add(board);
  return g;
};

// ------------------------------------------------------------------ balança de dois pratos (quilo x libra)
const sackTex = (txt: string, bg: string) => canvasTex(256, 128, (c) => {
  c.fillStyle = bg; c.fillRect(0, 0, 256, 128); c.strokeStyle = "#3a2418"; c.lineWidth = 8; c.strokeRect(4, 4, 248, 120);
  c.fillStyle = "#3a2418"; c.font = FONT(76); c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(txt, 128, 68);
});
export const balance = () => {
  const g = new THREE.Group();
  const brass = "#c9a24a";
  g.add(mesh(new THREE.CylinderGeometry(1.4, 1.7, 0.4, 32), toon("#7a4a2c"), V(0, 0.2, 0), { cast: true }));
  g.add(mesh(new THREE.CylinderGeometry(0.16, 0.2, 4.2, 16), toon(brass), V(0, 2.4, 0), { cast: true }));
  const beam = new THREE.Group(); beam.name = "beam"; beam.position.set(0, 4.5, 0);
  beam.add(mesh(box(4.8, 0.22, 0.22), toon(brass), V(0, 0, 0), { cast: true }));
  beam.add(mesh(new THREE.SphereGeometry(0.3, 16, 12), toon(brass), V(0, 0, 0)));
  g.add(beam);
  const pans: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const pan = new THREE.Group(); pan.name = s < 0 ? "panL" : "panR";
    // duas cordas por prato (com uma só parece forca)
    for (const dz of [-0.55, 0.55]) pan.add(stick(V(0, 0, 0), V(0, -2.3, dz), 0.025, "#4a3020"));
    pan.add(mesh(new THREE.CylinderGeometry(1.1, 0.9, 0.18, 28), toon(brass), V(0, -2.4, 0), { cast: true }));
    pans.push(pan); g.add(pan);
  }
  // saco grande de 1 quilo (esquerda) e pacotinho de 1 libra (direita)
  const kg = mesh(new THREE.SphereGeometry(0.85, 24, 18), toon("#e6c993"), V(0, -1.75, 0), { cast: true }); kg.scale.set(1, 1.05, 0.8);
  const lb = mesh(new THREE.SphereGeometry(0.55, 24, 18), toon("#cfe0f2"), V(0, -2.0, 0), { cast: true }); lb.scale.set(1, 1.0, 0.8);
  // etiqueta plana na frente de cada saco, virada pra câmera (+z), sem luz para ficar legível
  const tagKg = mesh(new THREE.PlaneGeometry(1.0, 0.5), unlit(sackTex("1 KG", "#f7ecd2")), V(0, -1.7, 0.72), { noink: true });
  const tagLb = mesh(new THREE.PlaneGeometry(0.9, 0.45), unlit(sackTex("1 LB", "#eef4fb")), V(0, -1.95, 0.5), { noink: true });
  pans[0].add(kg, tagKg); pans[1].add(lb, tagLb);
  g.userData = { beam, pans };
  return g;
};

// ------------------------------------------------------------------ carro de corrida, pneus, bandeira, árvore, nuvem
export const raceCar = (col: string) => {
  const g = new THREE.Group();
  g.add(mesh(box(3.2, 0.55, 1.5), toon(col), V(0, 0.55, 0), { cast: true }));
  g.add(mesh(box(1.2, 0.5, 1.1), toon(col), V(-0.2, 1.0, 0), { cast: true }));
  g.add(mesh(box(0.4, 0.4, 1.0), new THREE.MeshBasicMaterial({ color: "#2b3a52" }), V(0.45, 1.0, 0), { noink: true }));
  g.add(mesh(box(0.5, 0.08, 1.7), toon("#1d1820"), V(-1.5, 1.0, 0)));
  for (const x of [-1.05, 1.05]) for (const z of [-0.8, 0.8]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.3, 16), toon("#1d1820")); w.rotation.x = Math.PI / 2; w.position.set(x, 0.36, z); w.castShadow = true; g.add(w);
  }
  return g;
};
export const tireStack = (n = 4) => {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.18, 10, 20), toon(i % 2 ? "#e9edf5" : "#1d1820")); t.rotation.x = Math.PI / 2; t.position.y = 0.18 + i * 0.34; t.castShadow = true; g.add(t); }
  return g;
};
export const checkerFlag = () => {
  const g = new THREE.Group();
  const tex = canvasTex(256, 160, (c) => { for (let x = 0; x < 8; x++) for (let y = 0; y < 5; y++) { c.fillStyle = (x + y) % 2 ? "#111" : "#fff"; c.fillRect(x * 32, y * 32, 32, 32); } });
  g.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.5, 8), toon("#c9ccd2"), V(0, 2.25, 0), { cast: true }));
  const f = mesh(new THREE.PlaneGeometry(1.8, 1.1), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }), V(0.92, 3.9, 0), { noink: true });
  f.name = "flag"; g.add(f);
  return g;
};
export const tree = (x: number, z: number, s = 1) => {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * s, 0.25 * s, 2 * s, 8), toon("#6b4a32")); trunk.position.y = s; trunk.castShadow = true;
  const crown = new THREE.Mesh(new THREE.SphereGeometry(1.5 * s, 16, 12), toon("#4f9a3c")); crown.position.y = 2.7 * s; crown.castShadow = true;
  g.add(trunk, crown); g.position.set(x, 0, z);
  return g;
};
export const cloud = (s: number) => {
  const g = new THREE.Group();
  const m = toon("#ffffff");
  for (let i = 0; i < 6; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), m);
    b.position.set((i - 2.5) * 1.3 * s, Math.sin(i * 2.1) * 0.4 * s, Math.cos(i * 1.7) * 0.8 * s);
    b.scale.setScalar(s * (1.1 + (i % 3) * 0.35)); g.add(b);
  }
  return g;
};
