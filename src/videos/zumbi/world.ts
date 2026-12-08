// Mundo do Último Aviso #1: casa do Léo (quarto em cima, hall embaixo), rua à noite, vizinhos, postes, cachorro, zumbis.
import * as THREE from "three";
import { Char, toon, roller } from "../dumont3d/chars";
import { NOINK } from "../pisa/ink";
import { V, box, mesh, canvasTex, toonMap, tree } from "../aviao/models";
import { house, streetLamp, dog, doghouse, car, screenTex, phone } from "./props";
import { Light, LAMP_OFF } from "./story";

export const SKY: Record<Light, [string, string]> = { night: ["#070b1c", "#1f2547"], day: ["#2f73cf", "#bcd6f0"] };
export const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() } },
  vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} ",
  fragmentShader: "uniform vec3 top; uniform vec3 hor; varying vec3 vP; void main(){ float u = clamp(vP.y*1.6,0.0,1.0); gl_FragColor = vec4(mix(hor, top, pow(u,0.7)),1.0);} ",
});
const W_BED = "#3d4a6b", W_HALL = "#6b5a4a", W_OUT = "#d9cdb8";

export class ZombieWorld {
  root = new THREE.Group();
  sky: THREE.Mesh; moon: THREE.Mesh;
  hemi = new THREE.HemisphereLight("#9fb0e0", "#2a2438", 0.5);
  sun = new THREE.DirectionalLight("#9fb4ff", 0.8);
  fog = new THREE.Fog("#1f2547", 18, 140);
  leo: Char; mom: Char; zombies: Char[] = [];
  door: THREE.Group; knob: THREE.Group; spill: THREE.MeshBasicMaterial; feet: THREE.Mesh[] = [];
  bedPhone: THREE.Group; handPhone: THREE.Group; phoneLight = new THREE.PointLight("#ff3b30", 0, 5, 1.5);
  hallLight = new THREE.PointLight("#ffd9a0", 2.2, 9, 1.5);
  blanket: THREE.Mesh; lamps: ReturnType<typeof streetLamp>[] = []; winMats: THREE.MeshBasicMaterial[] = []; leoWin: THREE.MeshBasicMaterial;
  pup: THREE.Group; taxi: THREE.Group; bag: THREE.Group;
  texAlert: THREE.Texture; texVoz: THREE.Texture;

  constructor() {
    const R = this.root;
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 16), skyMat); this.sky.layers.set(NOINK); this.sky.frustumCulled = false;
    this.moon = mesh(new THREE.SphereGeometry(9, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color("#f3eedc").multiplyScalar(1.6), toneMapped: false, fog: false }), V(-120, 150, -260), { noink: true });
    R.add(this.sky, this.moon, this.hemi, this.sun, this.sun.target, this.hallLight, this.phoneLight);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.03;

    // ---------------- chão, rua, calçadas
    const grass = canvasTex(256, 256, (g) => { g.fillStyle = "#3f6a3a"; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 500; i++) { g.fillStyle = i % 2 ? "rgba(20,50,20,.35)" : "rgba(120,160,90,.25)"; g.fillRect((i * 97) % 256, (i * 211) % 256, 3, 10); } }, [60, 60]);
    R.add(mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), toonMap(grass), V(0, -0.02, 0)));
    const road = canvasTex(512, 128, (g) => { g.fillStyle = "#2e3138"; g.fillRect(0, 0, 512, 128); g.fillStyle = "#e9d98a"; for (let x = 0; x < 512; x += 64) g.fillRect(x, 60, 34, 8); }, [10, 1]);
    R.add(mesh(new THREE.PlaneGeometry(200, 8).rotateX(-Math.PI / 2), toonMap(road), V(0, 0, 11)));
    for (const z of [6, 16]) R.add(mesh(box(200, 0.12, 2), toon("#8f9199"), V(0, 0.06, z)));
    R.add(mesh(box(1.4, 0.05, 5), toon("#a7a29a"), V(2.5, 0.03, 2.5))); // caminho até a porta

    // ---------------- casa do Léo (frente em z = 0)
    const out = toon(W_OUT), bed = toon(W_BED), hall = toon(W_HALL);
    const wall = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) => R.add(mesh(box(w, h, d), m, V(x, y, z), { cast: true }));
    // fachada com a porta (x 1,9–3,1) e a janela do quarto (x -1–1, y 3,8–5,3)
    wall(6.9, 3, 0.3, -1.55, 1.5, 0, out); wall(1.9, 3, 0.3, 4.05, 1.5, 0, out); wall(1.2, 0.7, 0.3, 2.5, 2.65, 0, out);
    wall(4, 3, 0.3, -3, 4.5, 0, out); wall(4, 3, 0.3, 3, 4.5, 0, out); wall(2, 0.8, 0.3, 0, 3.4, 0, out); wall(2, 0.7, 0.3, 0, 5.65, 0, out);
    for (const s of [-1, 1]) wall(0.3, 6, 8, s * 5, 3, -4, out);
    wall(10, 6, 0.3, 0, 3, -8, out);
    // pintura de dentro (quarto azul, hall marrom) colada nas paredes
    for (const s of [-1, 1]) { R.add(mesh(box(0.02, 2.95, 7.6), bed, V(s * 4.84, 4.5, -4))); R.add(mesh(box(0.02, 2.95, 7.6), hall, V(s * 4.84, 1.5, -4))); }
    R.add(mesh(box(9.6, 2.95, 0.02), bed, V(0, 4.5, -7.84))); R.add(mesh(box(9.6, 2.95, 0.02), hall, V(0, 1.5, -7.84)));
    R.add(mesh(box(10, 0.2, 8), toon("#6b4a32"), V(0, 3.0, -4)));          // piso do quarto / teto do hall
    R.add(mesh(box(10, 0.1, 8), toon("#7a5a3a"), V(0, 0.02, -4)));         // piso do hall
    R.add(mesh(box(10, 0.2, 8), toon("#2a2f3a"), V(0, 6.05, -4)));         // teto do quarto
    for (const s of [-1, 1]) { const r = mesh(box(10.8, 0.3, 5.4), toon("#5a3138"), V(0, 7.15, -4 + s * 2.05), { cast: true }); r.rotation.x = s * 0.6; R.add(r); }
    // moldura da janela do quarto + vidro escuro por fora (aceso quando o Léo olha)
    for (const [w, h, x, y] of [[2.2, 0.12, 0, 3.8], [2.2, 0.12, 0, 5.3], [0.12, 1.5, -1.05, 4.55], [0.12, 1.5, 1.05, 4.55], [0.08, 1.5, 0, 4.55]] as number[][]) R.add(mesh(box(w, h, 0.36), toon("#e9e4d8"), V(x, y, 0)));
    this.leoWin = new THREE.MeshBasicMaterial({ color: "#1a2238", transparent: true, opacity: 0.0, depthWrite: false });
    // porta da frente (dobradiça em x = 1,9) com maçaneta que gira
    this.door = new THREE.Group(); this.door.position.set(1.9, 0, 0.02);
    this.door.add(mesh(box(1.2, 2.3, 0.08), toon("#7a3b2c"), V(0.6, 1.15, 0), { cast: true }));
    for (const y of [0.6, 1.6]) this.door.add(mesh(box(0.8, 0.6, 0.02), toon("#6a3226"), V(0.6, y, -0.05)));
    this.knob = new THREE.Group(); this.knob.position.set(1.05, 1.05, -0.09);
    this.knob.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.08, 10).rotateX(Math.PI / 2), toon("#c9a24a"), V(0, 0, 0)));
    this.knob.add(mesh(box(0.2, 0.04, 0.04), toon("#c9a24a"), V(0.08, 0, -0.05)));
    this.door.add(this.knob); R.add(this.door);
    // luz de fora que entra por baixo da porta + sombra de dois pés
    this.spill = new THREE.MeshBasicMaterial({ color: "#cfd8ff", transparent: true, opacity: 0, depthWrite: false });
    R.add(mesh(new THREE.PlaneGeometry(1.1, 0.7).rotateX(-Math.PI / 2), this.spill, V(2.5, 0.08, -0.4), { noink: true }));
    for (const dx of [-0.16, 0.16]) { const f = mesh(new THREE.PlaneGeometry(0.16, 0.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#0c0d14", transparent: true, opacity: 0.85 }), V(2.5 + dx, 0.09, -0.3), { noink: true }); f.visible = false; this.feet.push(f); R.add(f); }
    this.hallLight.position.set(2.5, 2.6, -4.5);
    // escada e quadros no hall
    for (let i = 0; i < 8; i++) R.add(mesh(box(1.2, 0.36, 0.4), toon("#6b4a32"), V(-3.9, 0.18 + i * 0.36, -2.0 - i * 0.4), { cast: true }));
    R.add(mesh(box(0.9, 0.7, 0.05), toon("#c9a24a"), V(4.8, 1.7, -3), { noink: true }).rotateY(-Math.PI / 2));

    // ---------------- quarto: cama, criado-mudo, celular
    R.add(mesh(box(2.2, 0.5, 3.6), toon("#6b4a32"), V(-2.6, 3.35, -4.6), { cast: true }));
    R.add(mesh(box(2.1, 0.2, 3.5), toon("#eef0f4"), V(-2.6, 3.7, -4.6)));
    R.add(mesh(box(1.2, 0.22, 0.6), toon("#f4f4f2"), V(-2.6, 3.9, -6.0), { cast: true }));
    this.blanket = mesh(box(2.15, 0.3, 2.3), toon("#2f5fa8"), V(-2.6, 3.95, -3.75), { cast: true }); R.add(this.blanket);
    R.add(mesh(box(0.8, 0.9, 0.7), toon("#8a5a33"), V(-0.9, 3.55, -6.0), { cast: true }));
    this.texAlert = screenTex("ALERTA DE EMERGÊNCIA", ["NÃO ABRA", "A PORTA.", "NÃO SAIA", "DE CASA."], "#d23a2f");
    this.texVoz = screenTex("ALERTA DE EMERGÊNCIA", ["ELES", "IMITAM", "VOZES."], "#d23a2f");
    this.bedPhone = phone(this.texAlert); this.bedPhone.rotation.x = -Math.PI / 2; this.bedPhone.position.set(-0.9, 4.02, -6.0); R.add(this.bedPhone);
    this.handPhone = phone(this.texVoz);
    R.add(mesh(box(1.4, 1.0, 0.04), toon("#c23a3a"), V(-2.6, 4.9, -7.8))); // pôster
    R.add(mesh(new THREE.PlaneGeometry(2.0, 1.5), this.leoWin, V(0, 4.55, 0.17), { noink: true }));

    // ---------------- vizinhos, postes, árvores
    const cores: [string, string][] = [["#c9b28f", "#5a3138"], ["#a9bcc9", "#3a3f4a"], ["#d6c0a0", "#6a3a2a"], ["#b7c4a0", "#3a4a3a"]];
    const spots: [number, number, number][] = [[-16, 0, 0], [16, 0, 0], [-30, 0, 0], [30, 0, 0], [-21, 18, Math.PI], [-7, 18, Math.PI], [7, 18, Math.PI], [21, 18, Math.PI]];
    spots.forEach(([x, z, ry], i) => { const h = house(...cores[i % 4]); h.g.position.set(x, 0, z); h.g.rotation.y = ry; R.add(h.g); this.winMats.push(...h.wins); });
    [30, 18, 6, -6, -18, -30].forEach((x) => { const l = streetLamp(); l.g.position.set(x, 0, 6.4); R.add(l.g); this.lamps.push(l); });
    for (let i = 0; i < 12; i++) R.add(tree(-60 + i * 11 + (i % 2) * 3, i % 2 ? -14 : 32, 1.8 + (i % 3) * 0.4));
    void LAMP_OFF;

    // ---------------- cachorro e casinha no quintal
    const dh = doghouse(); dh.position.set(4.2, 0, 1.6); R.add(dh);
    this.pup = dog(); R.add(this.pup);

    // ---------------- personagens
    this.leo = new Char({ shirt: "#2f8a5f", skin: "#c99067", hat: "hair", hair: "#1d1612" });
    this.leo.hold.add(this.handPhone); this.handPhone.position.set(0, -0.05, 0.08); this.handPhone.rotation.set(-1.3, 0, 0);
    this.mom = new Char({ shirt: "#e27aa0", skin: "#c99067", hat: "bun", hair: "#1d1612", skirt: true });
    this.bag = roller("#3f6fb5"); this.taxi = car("#f2c14e");
    R.add(this.leo.root, this.mom.root, this.bag, this.taxi);
    const zl = ["#5a5f6a", "#6b4f4f", "#4f5d6b", "#6a6250", "#4a5a4a", "#5d4f66"];
    for (let i = 0; i < 18; i++) {
      const z = new Char({ shirt: zl[i % zl.length], skin: i % 3 ? "#9fb39a" : "#a9b7a4", hat: i % 3 === 0 ? "curly" : i % 3 === 1 ? "hair" : "bun", hair: "#2a2730", scale: 0.95 + (i % 4) * 0.04 });
      z.root.position.set(-9 + (i % 6) * 3.4 + (i % 2) * 0.8, 0, 8.6 + Math.floor(i / 6) * 2.2 + (i % 3) * 0.4);
      this.zombies.push(z); R.add(z.root);
    }
  }
}
