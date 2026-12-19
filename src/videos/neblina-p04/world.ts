// Mundo de A Neblina #4: a escada que desce para um subsolo que não existe (e o corredor da parte 3), a sala de aula lá atrás,
// Bia, professor, Caio (vulto), seus braços e a neblina que se junta atrás de vocês.
import * as THREE from "three";
import { Char, toon } from "../dumont3d/chars";
import { NOINK } from "../pisa/ink";
import { V, box, mesh, canvasTex, toonMap, unlit, tree } from "../aviao/models";

export const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color("#8fa3b8") }, hor: { value: new THREE.Color("#dfe6ea") } },
  vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} ",
  fragmentShader: "uniform vec3 top; uniform vec3 hor; varying vec3 vP; void main(){ float u = clamp(vP.y*1.6,0.0,1.0); gl_FragColor = vec4(mix(hor, top, pow(u,0.7)),1.0);} ",
});
// fumaça macia para a neblina (sprite redondo com borda suave)
const puffTex = canvasTex(128, 128, (g) => {
  const r = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  r.addColorStop(0, "rgba(255,255,255,0.95)"); r.addColorStop(0.55, "rgba(245,248,250,0.55)"); r.addColorStop(1, "rgba(240,244,246,0)");
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
});
const FONT = (s: number) => `800 ${s}px Helvetica, Arial, sans-serif`;
const chatTex = (linhas: [string, boolean][], nome = "Caio", data = "") => canvasTex(360, 640, (c) => {
  c.fillStyle = "#0e1117"; c.fillRect(0, 0, 360, 640);
  c.fillStyle = "#1f2a36"; c.fillRect(0, 0, 360, 86); c.fillStyle = "#e9edf5"; c.font = FONT(30); c.textAlign = "left"; c.fillText(nome, 70, 54);
  c.fillStyle = "#e27aa0"; c.beginPath(); c.arc(36, 44, 20, 0, Math.PI * 2); c.fill();
  linhas.forEach(([txt, eu], i) => {
    const y = 140 + i * 110, x = eu ? 120 : 20;
    c.fillStyle = eu ? "#1f6f4a" : "#2a3340"; (c as unknown as { roundRect: Function }).roundRect(x, y, 220, 86, 18); c.fill();
    c.fillStyle = "#ffffff"; c.font = FONT(24); txt.split("|").forEach((l, k) => c.fillText(l, x + 16, y + 36 + k * 30));
  });
  if (data) { c.fillStyle = "#c8323f"; c.fillRect(0, 330, 360, 70); c.fillStyle = "#fff"; c.font = FONT(26); c.textAlign = "center"; c.fillText(data, 180, 374); }
});
/** a escada: SX centro, W largura, N degraus de altura H e fundo D; patamar até LT; topo em z = Z0 */
export const ST = { SX: -7.65, W: 2.8, N: 84, H: 0.19, D: 0.3, LT: 30.7, Z0: -250 };
export class FogWorld {
  root = new THREE.Group();
  sky = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 16), skyMat);
  hemi = new THREE.HemisphereLight("#dfe6ee", "#8a8276", 1.1);
  sun = new THREE.DirectionalLight("#eef2f6", 1.3);
  alarm = new THREE.PointLight("#ff2a1f", 0, 16, 1.4);
  fog = new THREE.Fog("#dfe6ea", 60, 320);
  bia: Char; prof: Char; caio: Char; kids: Char[] = [];
  wall: THREE.Sprite[] = []; floorFog: THREE.Mesh[] = [];
  door: THREE.Group; doorShadow: THREE.Mesh;
  arms: THREE.Group; armL: THREE.Group; armR: THREE.Group; phone: THREE.Group; screen: THREE.Mesh;
  texChat: THREE.Texture; texMap: THREE.Texture;
  lamp = new THREE.PointLight("#ffe9c8", 0, 20, 1.2); door2: THREE.Group; handle: THREE.Mesh; doorGlow: THREE.Mesh; stairFog: THREE.Sprite[] = [];
  floorPhone: THREE.Group; floorScreen: THREE.Mesh; corridorFog: THREE.Sprite[] = []; figura: THREE.Sprite[] = [];

  constructor() {
    const R = this.root;
    this.sky.layers.set(NOINK); this.sky.frustumCulled = false;
    R.add(this.sky, this.hemi, this.sun, this.sun.target, this.alarm);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.03;
    this.alarm.position.set(0, 3.1, -3);

    // ---------------- sala
    const wallM = toon("#e9e1cf"), low = toon("#4f7f8f");
    R.add(mesh(new THREE.PlaneGeometry(12, 14).rotateX(-Math.PI / 2), toon("#c9b28f"), V(0, 0.01, -1)));
    R.add(mesh(box(12, 0.2, 14), toon("#f4f1ea"), V(0, 3.5, -1)));
    for (let z = -6; z <= 4; z += 2.5) R.add(mesh(box(1.6, 0.05, 0.3), new THREE.MeshBasicMaterial({ color: "#fffdf4" }), V(0, 3.38, z), { noink: true }));
    R.add(mesh(box(12, 3.4, 0.25), wallM, V(0, 1.7, -8)));       // frente
    R.add(mesh(box(12, 3.4, 0.25), wallM, V(0, 1.7, 6)));        // fundo
    // parede da porta (x = -6), vão da porta em z -5,6 a -4,4
    R.add(mesh(box(0.25, 3.4, 10.4), wallM, V(-6, 1.7, 0.8))); R.add(mesh(box(0.25, 3.4, 2.4), wallM, V(-6, 1.7, -6.8))); R.add(mesh(box(0.25, 1.1, 1.2), wallM, V(-6, 2.85, -5)));
    // parede das janelas (x = +6): rodapé, faixa de cima e pilares; vãos abertos mostram a quadra
    R.add(mesh(box(0.25, 1.0, 14), wallM, V(6, 0.5, -1))); R.add(mesh(box(0.25, 0.6, 14), wallM, V(6, 3.1, -1)));
    for (let z = -8; z <= 6; z += 3.5) R.add(mesh(box(0.3, 3.4, 0.4), wallM, V(6, 1.7, z)));
    for (let z = -6.25; z <= 4.5; z += 3.5) R.add(mesh(box(0.06, 1.8, 0.06), toon("#5a5f6a"), V(6, 1.9, z)));
    // faixa colorida da parede da porta, com o vão da porta livre (z -5,6 a -4,4)
    R.add(mesh(box(0.05, 1.0, 12.1), low, V(-5.86, 0.5, 1.65))); R.add(mesh(box(0.05, 1.0, 2.4), low, V(-5.86, 0.5, -6.8)));
    // lousa, mesa do professor, carteiras
    R.add(mesh(box(5, 1.6, 0.06), toon("#2f5a46"), V(0, 1.8, -7.85)));
    const lousa = canvasTex(512, 160, (c) => { c.fillStyle = "#2f5a46"; c.fillRect(0, 0, 512, 160); c.fillStyle = "rgba(255,255,255,.85)"; c.font = "48px Comic Sans MS, sans-serif"; c.fillText("Prova sexta-feira!", 40, 70); c.fillText("cap. 4 e 5", 40, 130); });
    R.add(mesh(new THREE.PlaneGeometry(4.6, 1.4), unlit(lousa), V(0, 1.8, -7.8), { noink: true }));
    R.add(mesh(box(2.2, 0.8, 1.0), toon("#8a5a33"), V(-2.5, 0.4, -6.4), { cast: true }));
    for (let x = -4; x <= 4; x += 2.2) for (let z = -4; z <= 4; z += 2.4) {
      R.add(mesh(box(1.0, 0.06, 0.7), toon("#c9a270"), V(x, 0.75, z), { cast: true }));
      for (const dx of [-0.42, 0.42]) R.add(mesh(box(0.05, 0.72, 0.05), toon("#3a3f4a"), V(x + dx, 0.37, z)));
      R.add(mesh(box(0.5, 0.05, 0.5), toon("#3f6fb5"), V(x, 0.45, z + 0.6)));
    }
    // porta da sala (com visor de vidro) e a sombra atrás do visor
    this.door = new THREE.Group(); this.door.position.set(-6.05, 0, -5.6);
    this.door.add(mesh(box(0.08, 2.3, 1.2), toon("#7a3b2c"), V(0, 1.15, 0.6), { cast: true }));
    this.door.add(mesh(box(0.1, 0.6, 0.4), new THREE.MeshBasicMaterial({ color: "#b9c6cf" }), V(0, 1.6, 0.6), { noink: true }));
    this.door.add(mesh(new THREE.SphereGeometry(0.05, 10, 8), toon("#c9a24a"), V(0.08, 1.05, 1.05)));
    this.doorShadow = mesh(box(0.11, 0.45, 0.22), new THREE.MeshBasicMaterial({ color: "#2a2f3a", transparent: true, opacity: 0 }), V(0, 1.62, 0.6), { noink: true });
    this.door.add(this.doorShadow); R.add(this.door);

    // ---------------- lá fora: quadra, alambrado, árvores
    const quadra = canvasTex(512, 256, (c) => { c.fillStyle = "#4f8f6f"; c.fillRect(0, 0, 512, 256); c.strokeStyle = "#f4f2ea"; c.lineWidth = 5; c.strokeRect(20, 20, 472, 216); c.beginPath(); c.moveTo(256, 20); c.lineTo(256, 236); c.stroke(); c.beginPath(); c.arc(256, 128, 40, 0, Math.PI * 2); c.stroke(); });
    R.add(mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), toon("#7f8a77"), V(60, -0.02, 0)));
    R.add(mesh(new THREE.PlaneGeometry(36, 20).rotateX(-Math.PI / 2), toonMap(quadra), V(26, 0.0, -2)));
    for (const x of [9, 43]) { for (const z of [-3.5, -0.5]) R.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.2, 8), toon("#f4f2ea"), V(x, 1.1, z), { cast: true })); R.add(mesh(box(0.12, 0.12, 3.1), toon("#f4f2ea"), V(x, 2.2, -2))); }
    for (let i = 0; i < 14; i++) R.add(tree(14 + i * 4.2, i % 2 ? -16 : 12, 1.6 + (i % 3) * 0.3));
    R.add(mesh(box(0.3, 2.5, 60), toon("#b9b1a2"), V(48, 1.25, -2)));

    // ---------------- paredão de neblina (sprites) e neblina do chão (entra pela porta)
    for (let i = 0; i < 70; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: "#f2f5f7", transparent: true, depthWrite: false, opacity: 0.9 }));
      s.layers.set(NOINK); s.userData = { z: -30 + ((i * 37) % 60), y: 1 + (i % 5) * 2.2, k: 6 + (i % 4) * 3, dx: (i % 7) * 1.4 };
      this.wall.push(s); R.add(s);
    }
    // neblina rasteira: manchas deitadas no chão, em camadas, que saem do vão da porta e se espalham pela sala
    for (let i = 0; i < 26; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ map: puffTex, color: "#f7f9fa", transparent: true, depthWrite: false, opacity: 0 }));
      m.layers.set(NOINK); m.renderOrder = 3; m.userData = { i }; this.floorFog.push(m); R.add(m);
    }

    // ---------------- corredor atrás da porta (x de -6,1 a -9,6), tomado pela neblina
    R.add(mesh(new THREE.PlaneGeometry(3.6, 52).rotateX(-Math.PI / 2), toon("#9a9488"), V(-7.85, 0.005, -12)));
    R.add(mesh(box(3.6, 0.2, 52), toon("#e8e4da"), V(-7.85, 3.3, -12)));
    R.add(mesh(box(0.25, 3.4, 52), toon("#d9d2c0"), V(-9.7, 1.7, -12)));
    for (let z = -37; z <= 8; z += 0.9) R.add(mesh(box(0.35, 1.9, 0.8), toon(Math.round((z + 40) / 0.9) % 2 ? "#5f7f9a" : "#557590"), V(-9.45, 0.95, z), { cast: true })); // armários
    // fundo do corredor: parede e a placa da escada
    R.add(mesh(box(3.6, 3.4, 0.25), toon("#d9d2c0"), V(-7.85, 1.7, -37.7)));
    const placa = canvasTex(256, 128, (c) => { c.fillStyle = "#1f7a4a"; c.fillRect(0, 0, 256, 128); c.fillStyle = "#fff"; c.font = FONT(50); c.textAlign = "center"; c.fillText("ESCADA", 128, 64); c.font = FONT(44); c.fillText("↓", 128, 112); });
    R.add(mesh(new THREE.PlaneGeometry(1.6, 0.8), unlit(placa), V(-7.85, 2.3, -37.55), { noink: true }));
    R.add(mesh(box(1.1, 2.2, 0.06), toon("#2b2f38"), V(-7.85, 1.1, -37.55)));
    for (let i = 0; i < 30; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: "#f4f7f8", transparent: true, depthWrite: false, opacity: 0.0 }));
      sp.layers.set(NOINK); sp.userData = { z: -9 + ((i * 53) % 18), y: 0.4 + (i % 5) * 0.6, k: 1.8 + (i % 3) * 0.9, x: -7.0 - (i % 4) * 0.7 };
      this.corridorFog.push(sp); R.add(sp);
    }
    // a "figura": neblina que se junta, da altura de uma pessoa, entre você e a porta (nunca vira gente)
    for (let i = 0; i < 9; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: "#eef2f4", transparent: true, depthWrite: false, opacity: 0 }));
      sp.layers.set(NOINK); sp.userData = { i }; this.figura.push(sp); R.add(sp);
    }

    // ---------------- a escada que desce (longe, em z = Z0): topo plano, 84 degraus, patamar e a porta do "subsolo"
    {
      const SX = ST.SX, WD = ST.W, s = ST.H / ST.D, Ls = ST.N * ST.D, Lt = ST.LT, Ztop = ST.Z0;
      R.add(this.lamp);
      const wm = toon("#cfc8b6"), band = toon("#5f7f9a"), conc = toon("#8d8a82");
      // paredes dos lados: perfil (u = distância, v = altura) extrudado
      const prof = new THREE.Shape();
      prof.moveTo(-3, 0); prof.lineTo(0, 0); prof.lineTo(Ls, -Ls * s); prof.lineTo(Lt, -Ls * s);
      prof.lineTo(Lt, -Ls * s + 2.9); prof.lineTo(Ls, -Ls * s + 2.9); prof.lineTo(0, 2.9); prof.lineTo(-3, 2.9); prof.lineTo(-3, 0);
      for (const x of [SX - WD / 2 - 0.25, SX + WD / 2]) {
        const g = new THREE.ExtrudeGeometry(prof, { depth: 0.25, bevelEnabled: false }).rotateY(Math.PI / 2);
        R.add(mesh(g, wm, V(x, 0, Ztop)));
      }
      // degraus
      for (let i = 0; i < ST.N; i++) R.add(mesh(box(WD, 0.7, ST.D), i % 2 ? conc : toon("#9a968c"), V(SX, -(i + 0.5) * ST.H - 0.35, Ztop - (i + 0.5) * ST.D), { cast: false }));
      // chão do topo e do patamar, teto, paredes de fundo
      R.add(mesh(box(WD, 0.4, 3), conc, V(SX, -0.2, Ztop + 1.5)));
      R.add(mesh(box(WD, 0.4, Lt - Ls), conc, V(SX, -Ls * s - 0.2, Ztop - (Ls + Lt) / 2)));
      const sl = Ls * Math.sqrt(1 + s * s);
      const teto = mesh(box(WD, 0.25, sl), toon("#e8e4da"), V(SX, 2.9 - Ls * s / 2 + 0.12, Ztop - Ls / 2)); teto.rotation.x = -Math.atan(s); R.add(teto);
      R.add(mesh(box(WD, 0.25, 3), toon("#e8e4da"), V(SX, 3.0, Ztop + 1.5)));
      R.add(mesh(box(WD, 0.25, Lt - Ls), toon("#e8e4da"), V(SX, 3.0 - Ls * s - 0.1, Ztop - (Ls + Lt) / 2)));
      R.add(mesh(box(WD + 0.5, 3.6, 0.25), wm, V(SX, 1.8, Ztop + 3.1)));
      // faixa azul na parede e corrimão
      const fy = (u: number) => -Math.min(Math.max(u, 0), Ls) * s;
      for (const x of [SX - WD / 2 + 0.03, SX + WD / 2 - 0.03]) {
        const b = mesh(box(0.05, 0.6, sl), band, V(x, 1.1 - Ls * s / 2, Ztop - Ls / 2)); b.rotation.x = -Math.atan(s); R.add(b);
      }
      const rail = mesh(box(0.06, 0.06, sl), toon("#2b2f38"), V(SX + WD / 2 - 0.12, 1.0 - Ls * s / 2, Ztop - Ls / 2)); rail.rotation.x = -Math.atan(s); R.add(rail);
      // luzes de teto (faixas acesas) a cada 5 m
      for (let u = 2; u < Ls; u += 5) R.add(mesh(box(0.6, 0.05, 0.3), new THREE.MeshBasicMaterial({ color: "#fffdf0" }), V(SX, 2.78 + fy(u), Ztop - u), { noink: true }));
      // fundo: parede com o vão da porta (largura 1,2), o "vazio" aceso atrás e a porta
      const Zd = Ztop - Lt, yb = -Ls * s;
      R.add(mesh(box(WD / 2 - 0.6 + 0.25, 3.4, 0.3), wm, V(SX - 0.6 - (WD / 2 - 0.6 + 0.25) / 2 + 0.0, yb + 1.7, Zd)));
      R.add(mesh(box(WD / 2 - 0.6 + 0.25, 3.4, 0.3), wm, V(SX + 0.6 + (WD / 2 - 0.6 + 0.25) / 2, yb + 1.7, Zd)));
      R.add(mesh(box(1.2, 1.2, 0.3), wm, V(SX, yb + 2.8, Zd)));
      this.doorGlow = new THREE.Mesh(new THREE.PlaneGeometry(4, 3), new THREE.MeshBasicMaterial({ color: "#f4f7f8", transparent: true, opacity: 0 }));
      this.doorGlow.position.set(SX, yb + 1.3, Zd - 1.2); this.doorGlow.rotation.y = Math.PI; this.doorGlow.layers.set(NOINK); R.add(this.doorGlow);
      this.door2 = new THREE.Group(); this.door2.position.set(SX - 0.6, yb, Zd + 0.05);
      this.door2.add(mesh(box(1.2, 2.2, 0.08), toon("#59616b"), V(0.6, 1.1, 0), { cast: false }));
      const placaS = canvasTex(256, 96, (c) => { c.fillStyle = "#e8e4da"; c.fillRect(0, 0, 256, 96); c.fillStyle = "#222"; c.font = FONT(44); c.textAlign = "center"; c.fillText("SUBSOLO", 128, 62); });
      this.door2.add(mesh(new THREE.PlaneGeometry(0.9, 0.34), unlit(placaS), V(0.6, 1.75, 0.05), { noink: true }));
      this.handle = mesh(box(0.2, 0.04, 0.05), toon("#d9d2c0"), V(1.0, 1.0, 0.07));
      this.door2.add(this.handle); R.add(this.door2);
      for (let i = 0; i < 24; i++) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: "#f4f7f8", transparent: true, depthWrite: false, opacity: 0 }));
        sp.layers.set(NOINK); sp.userData = { i }; this.stairFog.push(sp); R.add(sp);
      }
    }

    // celular do Caio caído no chão, perto da porta
    this.floorPhone = new THREE.Group();
    this.floorPhone.add(mesh(box(0.13, 0.012, 0.24), toon("#15171d"), V(0, 0, 0)));
    this.floorScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.118, 0.215).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#ffffff" }));
    this.floorScreen.position.y = 0.007; this.floorScreen.layers.set(NOINK); this.floorPhone.add(this.floorScreen);
    R.add(this.floorPhone);

    // ---------------- personagens
    this.bia = new Char({ shirt: "#2f9a8f", skin: "#e9b98e", hat: "curly", hair: "#5a3b2a", skirt: false });
    this.prof = new Char({ shirt: "#a8b3c4", skin: "#c99067", hat: "hair", hair: "#3a3a40", tie: "#7a2f3a", collar: true, mustache: true, scale: 1.08 });
    this.caio = new Char({ shirt: "#3a3f4a", skin: "#8f8f92", hat: "hair", hair: "#1d1820", scale: 1.0 });
    R.add(this.bia.root, this.prof.root, this.caio.root);
    const looks = [{ shirt: "#e2453c", skin: "#ffe0bf", hat: "bun" as const, hair: "#c9893a" }, { shirt: "#f3d35a", skin: "#8a5a3c", hat: "curly" as const, hair: "#1d1612" },
      { shirt: "#3f6fb5", skin: "#f1c7a0", hat: "cap" as const, hatCol: "#e2453c" }, { shirt: "#8a5ad8", skin: "#c99067", hat: "hair" as const, hair: "#2a201a" }];
    looks.forEach((l, i) => { const c = new Char(l); c.root.position.set(5.1 - i * 0.2, 0, -2.6 - i * 1.3); c.root.rotation.y = Math.PI / 2; this.kids.push(c); R.add(c.root); });

    // ---------------- seus braços (presos à câmera) e o celular
    this.arms = new THREE.Group();
    const sleeve = toon("#2f5fa8"), skin = toon("#c99067");
    const arm = () => {
      const g = new THREE.Group();
      const s = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.42, 6, 12), sleeve); s.rotation.x = Math.PI / 2; s.position.z = 0.26; s.castShadow = true;
      const h = new THREE.Mesh(new THREE.SphereGeometry(0.065, 14, 10), skin); h.scale.set(1, 0.8, 1.2);
      g.add(s, h); return g;
    };
    this.armL = arm(); this.armR = arm();
    this.texChat = chatTex([["Não abre a|porta de baixo.", false]]);
    this.texMap = chatTex([["Não abre a|porta de baixo.", false]], "Caio", "ENVIADA AGORA");
    (this.floorScreen.material as THREE.MeshBasicMaterial).map = this.texChat;
    this.phone = new THREE.Group();
    this.phone.add(new THREE.Mesh(box(0.13, 0.24, 0.012), toon("#15171d")));
    this.screen = new THREE.Mesh(new THREE.PlaneGeometry(0.118, 0.215), unlit(this.texChat)); this.screen.position.z = 0.007; this.screen.layers.set(NOINK);
    this.phone.add(this.screen);
    this.arms.add(this.armL, this.armR, this.phone);
    R.add(this.arms);
  }
}
