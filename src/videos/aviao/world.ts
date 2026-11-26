// Mundo do Deu Ruim #1: céu (x=0), pátio (1000), balança (2000), cabine (3000), Gimli (4000). A pose de cada quadro
// fica em animate.ts.
import * as THREE from "three";
import { Char, toon } from "../dumont3d/chars";
import { NOINK } from "../pisa/ink";
import { PX, Light } from "./story";
import { V, box, mesh, canvasTex, toonMap, unlit, airliner, fuelTruck, clipboard, balance, raceCar, tireStack, checkerFlag, tree, cloud, stick, PLANE_GROUND_Y } from "./models";

export const SKY: Record<Light, [string, string]> = { day: ["#2f73cf", "#bcd6f0"], golden: ["#6a4f8c", "#ffcf8a"] };
export const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() } },
  vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} ",
  fragmentShader: "uniform vec3 top; uniform vec3 hor; varying vec3 vP; void main(){ float u = clamp(vP.y*1.6,0.0,1.0); gl_FragColor = vec4(mix(hor, top, pow(u,0.7)),1.0);} ",
});
const grassTex = () => canvasTex(512, 512, (g) => {
  g.fillStyle = "#6fb24a"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) { g.strokeStyle = i % 3 ? "rgba(40,110,40,.35)" : "rgba(200,230,120,.35)"; g.lineWidth = 3; const x = (i * 97) % 512, y = (i * 211) % 512; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 4, y - 14); g.stroke(); }
}, [40, 40]);
const runwayTex = () => canvasTex(512, 128, (g) => {
  g.fillStyle = "#8d929a"; g.fillRect(0, 0, 512, 128);
  g.fillStyle = "#f4f2ea"; for (let x = 10; x < 512; x += 64) g.fillRect(x, 58, 36, 10);
  g.fillStyle = "rgba(40,40,48,.25)"; for (let i = 0; i < 40; i++) g.fillRect((i * 131) % 512, (i * 53) % 128, 30, 3);
}, [12, 1]);

export type Puff = { m: THREE.Mesh; mat: THREE.MeshBasicMaterial };
export class PlaneWorld {
  root = new THREE.Group();
  sky: THREE.Mesh;
  hemi = new THREE.HemisphereLight("#dcecff", "#b49a78", 1.0);
  sun = new THREE.DirectionalLight("#fff3e0", 2.6);
  fog = new THREE.Fog("#bcd6f0", 50, 300);
  // céu
  skyPlane: THREE.Group; clouds: THREE.Group[] = [];
  // pátio
  parked: THREE.Group; truck: THREE.Group; mech: Char; captain: Char; board: THREE.Group;
  // balança
  scale: THREE.Group;
  // cabine
  capSeat: Char; copSeat: Char; alarms: THREE.Mesh[] = [];
  // Gimli
  glider: THREE.Group; cars: THREE.Group[] = []; crowd: Char[] = []; passengers: Char[] = []; flag: THREE.Group;
  puffs: Puff[] = []; sparks: THREE.Mesh[] = [];

  constructor() {
    const R = this.root;
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 16), skyMat);
    this.sky.layers.set(NOINK); this.sky.frustumCulled = false;
    R.add(this.sky, this.hemi, this.sun, this.sun.target);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0003; this.sun.shadow.normalBias = 0.02;

    // ============ CÉU (x = 0): o avião fica parado e as nuvens passam
    this.skyPlane = airliner(); R.add(this.skyPlane);
    for (let i = 0; i < 26; i++) {
      const c = cloud(3 + (i % 4) * 1.6);
      c.position.set(-300 + i * 24, -34 - (i % 3) * 8, -90 + ((i * 53) % 180));
      this.clouds.push(c); R.add(c);
    }

    // ============ PÁTIO (x = 1000)
    const P = PX.patio;
    R.add(mesh(new THREE.PlaneGeometry(400, 300).rotateX(-Math.PI / 2), toon("#a3a7ae"), V(P, 0, -60)));
    R.add(mesh(new THREE.PlaneGeometry(600, 400).rotateX(-Math.PI / 2), toonMap(grassTex()), V(P, -0.05, -200)));
    for (let i = -8; i <= 8; i++) R.add(mesh(box(4, 0.02, 0.4), toon("#f2d24a"), V(P + i * 9, 0.01, 8), { noink: true }));
    this.parked = airliner(); this.parked.position.set(P - 6, PLANE_GROUND_Y, -6); this.parked.rotation.y = -0.25; R.add(this.parked);
    // hangar ao fundo
    const hangar = new THREE.Group();
    const roof = mesh(new THREE.CylinderGeometry(16, 16, 40, 32, 1, false, 0, Math.PI), toon("#7d93ad"), V(0, 6, 0), { cast: true });
    roof.rotation.set(0, 0, Math.PI / 2); roof.rotation.y = Math.PI / 2;
    hangar.add(roof, mesh(box(32, 12, 40), toon("#8fa3bb"), V(0, 6, 0)), mesh(box(20, 10, 0.4), toon("#2a2f3a"), V(0, 5, 20.1)));
    hangar.position.set(P + 30, 0, -70); R.add(hangar);
    for (let i = 0; i < 14; i++) R.add(tree(P - 90 + i * 14, -110 - (i % 3) * 8, 2 + (i % 3) * 0.4));
    this.truck = fuelTruck(); this.truck.position.set(P + 1, 0, 0.2); R.add(this.truck);
    // mangueira do caminhão até a asa
    R.add(stick(V(P - 1.5, 1.2, 0.2), V(P - 6.5, 2.3, -5), 0.08, "#1d1820"));
    this.mech = new Char({ shirt: "#f08a2c", skin: "#e8b58a", hat: "cap", hatCol: "#2f5fa8", scale: 1.0 });
    this.board = clipboard(); this.mech.hold.add(this.board);
    this.captain = new Char({ shirt: "#f4f4f2", skin: "#f1c7a0", hat: "cap", hatCol: "#1f2a44", hair: "#5a3b2a", tie: "#1f2a44", collar: true, mustache: true, scale: 1.04 });
    R.add(this.mech.root, this.captain.root);

    // ============ BALANÇA (x = 2000)
    const B = PX.balanca;
    R.add(mesh(new THREE.PlaneGeometry(80, 80).rotateX(-Math.PI / 2), toon("#f1e3c8"), V(B, 0, 0)));
    R.add(mesh(new THREE.PlaneGeometry(80, 30), toon("#2f9a8f"), V(B, 15, -12)));
    for (const [x, c] of [[-9, "#f2c14e"], [9, "#e0663b"]] as [number, string][]) R.add(mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.4, 24), toon(c), V(B + x, 0.2, -4), { cast: true }));
    this.scale = balance(); this.scale.position.set(B, 0, 0); R.add(this.scale);

    // ============ CABINE (x = 3000): painel na frente (+x), os dois pilotos atrás, sentados
    const C = PX.cabine;
    R.add(mesh(box(8, 0.2, 6), toon("#3a404c"), V(C - 1, -0.6, 0)));
    R.add(mesh(box(0.3, 4, 6), toon("#7c8698"), V(C - 3.6, 1.4, 0)));
    for (const z of [-3, 3]) R.add(mesh(box(8, 4, 0.3), toon("#7c8698"), V(C - 1, 1.4, z)));
    R.add(mesh(box(8, 0.3, 6), toon("#6b7486"), V(C - 1, 3.4, 0)));
    const dash = canvasTex(512, 160, (g) => {
      g.fillStyle = "#2a2f3a"; g.fillRect(0, 0, 512, 160);
      for (let i = 0; i < 8; i++) { const x = 40 + i * 62; g.fillStyle = "#11151c"; g.beginPath(); g.arc(x, 70, 24, 0, Math.PI * 2); g.fill(); g.strokeStyle = "#e9edf5"; g.lineWidth = 3; g.beginPath(); g.moveTo(x, 70); g.lineTo(x + 14 * Math.cos(i), 70 - 14 * Math.sin(i + 1)); g.stroke(); }
      g.fillStyle = "#3f6fb5"; g.fillRect(200, 110, 110, 36);
    });
    // painel baixo (topo em y = 0,85) para os pilotos aparecerem por cima dele
    R.add(mesh(box(1.0, 0.7, 5.6), toon("#2a2f3a"), V(C + 1.6, 0.5, 0), { cast: true }));
    const panel = mesh(new THREE.PlaneGeometry(5.4, 0.6), unlit(dash), V(C + 1.08, 0.55, 0), { noink: true }); panel.rotation.y = -Math.PI / 2; R.add(panel);
    for (let i = 0; i < 6; i++) {
      const a = mesh(box(0.3, 0.1, 0.3), new THREE.MeshBasicMaterial({ color: new THREE.Color("#ff3b30").multiplyScalar(2.5), toneMapped: false }), V(C + 1.7, 0.9, -2.2 + i * 0.88), { noink: true });
      this.alarms.push(a); R.add(a);
    }
    // vidro do para-brisa: só os montantes (a câmera olha de fora pra dentro)
    for (const z of [-2.8, 2.8]) R.add(mesh(box(0.15, 2.6, 0.15), toon("#1d1820"), V(C + 2.1, 2.0, z)));
    for (const z of [-1.2, 1.2]) R.add(mesh(box(0.5, 1.9, 0.9), toon("#5a3b2a"), V(C - 1.35, 0.6, z), { cast: true }));
    this.capSeat = new Char({ shirt: "#f4f4f2", skin: "#f1c7a0", hat: "cap", hatCol: "#1f2a44", hair: "#5a3b2a", tie: "#1f2a44", collar: true, mustache: true });
    this.copSeat = new Char({ shirt: "#f4f4f2", skin: "#e9b98e", hat: "hair", hair: "#2a201a", tie: "#1f2a44", collar: true });
    this.capSeat.root.position.set(C - 0.75, -0.25, -1.2); this.copSeat.root.position.set(C - 0.75, -0.25, 1.2);
    this.capSeat.root.rotation.y = this.copSeat.root.rotation.y = Math.PI / 2;
    R.add(this.capSeat.root, this.copSeat.root);

    // ============ GIMLI (x = 4000): base aérea antiga que virou pista de corrida
    const G = PX.gimli;
    R.add(mesh(new THREE.PlaneGeometry(900, 500).rotateX(-Math.PI / 2), toonMap(grassTex()), V(G, -0.04, 0)));
    R.add(mesh(new THREE.PlaneGeometry(420, 14).rotateX(-Math.PI / 2), toonMap(runwayTex()), V(G, 0, 0)));
    for (let i = 0; i < 26; i++) R.add(tree(G - 260 + i * 22, -60 - (i % 4) * 10, 2.2 + (i % 3) * 0.5));
    // cerca, pneus, bandeira e o público do lado +z
    for (let x = 10; x <= 90; x += 2) R.add(mesh(box(0.1, 1.1, 0.1), toon("#c9ccd2"), V(G + x, 0.55, 9.5)));
    R.add(mesh(box(80, 0.08, 0.08), toon("#c9ccd2"), V(G + 50, 1.0, 9.5)));
    for (const x of [14, 30, 70, 88]) { const s = tireStack(); s.position.set(G + x, 0, 8.3); R.add(s); }
    this.flag = checkerFlag(); this.flag.position.set(G + 56, 0, 8.6); R.add(this.flag);
    const carCols = ["#e2453c", "#2f5fa8", "#f2c14e", "#2f9a5f", "#8a5ad8"];
    carCols.forEach((c, i) => { const car = raceCar(c); car.position.set(G + 44 + i * 5.2, 0, (i % 2 ? -2.6 : 2.6)); car.rotation.y = Math.PI; this.cars.push(car); R.add(car); });
    const looks = [
      { shirt: "#e2453c", skin: "#ffe0bf", hat: "hair" as const, hair: "#5a3b2a" }, { shirt: "#f3d35a", skin: "#c99067", hat: "cap" as const, hatCol: "#3f6fb5" },
      { shirt: "#2f9a5f", skin: "#f1c7a0", hat: "curly" as const, hair: "#2a201a" }, { shirt: "#f08a2c", skin: "#e9b98e", hat: "bun" as const, hair: "#c9893a" },
      { shirt: "#8a5ad8", skin: "#8a5a3c", hat: "curly" as const, hair: "#1d1612" }, { shirt: "#3f6fb5", skin: "#ffe0bf", hat: "bun" as const, hair: "#2a201a", skirt: true },
      { shirt: "#e27aa0", skin: "#f1c7a0", hat: "hair" as const, hair: "#c9893a" }, { shirt: "#2f8a8a", skin: "#a8714a", hat: "cap" as const, hatCol: "#f2c14e" },
    ];
    for (let i = 0; i < 16; i++) { const c = new Char(looks[i % looks.length]); c.root.position.set(G + 34 + i * 2.3 + (i % 2) * 0.6, 0, 11.2 + (i % 3) * 0.9); this.crowd.push(c); R.add(c.root); }
    for (let i = 0; i < 8; i++) { const c = new Char({ ...looks[(i + 3) % looks.length], scale: 0.95 }); this.passengers.push(c); R.add(c.root); }
    this.glider = airliner(); R.add(this.glider);

    // fumaça e faíscas (usadas no céu e no pouso)
    for (let i = 0; i < 16; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: "#5e6170", transparent: true, opacity: 0, depthWrite: false });
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.6, 12, 10), mat); m.layers.set(NOINK); this.puffs.push({ m, mat }); R.add(m);
    }
    for (let i = 0; i < 18; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffd24a").multiplyScalar(3), toneMapped: false });
      const s = new THREE.Mesh(box(0.12, 0.12, 0.12), mat); s.layers.set(NOINK); s.visible = false; this.sparks.push(s); R.add(s);
    }
  }
}
