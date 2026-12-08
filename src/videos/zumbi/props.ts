// Objetos do Último Aviso #1: casas vizinhas, poste, cachorro, casinha, carro, celular com tela.
import * as THREE from "three";
import { toon } from "../dumont3d/chars";
import { V, box, mesh, canvasTex, unlit } from "../aviao/models";

/** casa simples (frente virada para +z) com janelas que acendem: devolve as materiais das janelas */
export const house = (wall: string, roof: string) => {
  const g = new THREE.Group();
  g.add(mesh(box(8, 5.5, 7), toon(wall), V(0, 2.75, -3.5), { cast: true }));
  for (const s of [-1, 1]) {
    const r = mesh(box(8.6, 0.25, 4.6), toon(roof), V(0, 6.4, -3.5 + s * 1.75), { cast: true });
    r.rotation.x = s * 0.62; g.add(r);
  }
  g.add(mesh(box(1.1, 2.1, 0.1), toon("#2a2230"), V(1.8, 1.05, 0.02)));
  const wins: THREE.MeshBasicMaterial[] = [];
  for (const [x, y] of [[-2, 1.8], [-2, 4.2], [1.8, 4.2]]) {
    const m = new THREE.MeshBasicMaterial({ color: "#11141f", toneMapped: false });
    g.add(mesh(box(1.4, 1.1, 0.06), toon("#1d1820"), V(x, y, 0.02)));
    g.add(mesh(new THREE.PlaneGeometry(1.2, 0.9), m, V(x, y, 0.06), { noink: true }));
    wins.push(m);
  }
  return { g, wins };
};

/** poste: devolve a lâmpada, a mancha de luz no chão e a luz */
export const streetLamp = () => {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.09, 0.12, 5.2, 10), toon("#3a3f4a"), V(0, 2.6, 0), { cast: true }));
  g.add(mesh(box(0.12, 0.12, 1.3), toon("#3a3f4a"), V(0, 5.15, 0.6)));
  g.add(mesh(box(0.5, 0.18, 0.5), toon("#2a2f3a"), V(0, 5.05, 1.2)));
  const bulbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffd9a0").multiplyScalar(2.2), toneMapped: false });
  const bulb = mesh(box(0.36, 0.08, 0.36), bulbMat, V(0, 4.93, 1.2), { noink: true });
  const poolMat = new THREE.MeshBasicMaterial({ color: "#ffcf8a", transparent: true, opacity: 0.22, depthWrite: false });
  const pool = mesh(new THREE.CircleGeometry(3.2, 32).rotateX(-Math.PI / 2), poolMat, V(0, 0.03, 1.2), { noink: true });
  const light = new THREE.PointLight("#ffcf8a", 14, 13, 1.6); light.position.set(0, 4.7, 1.2);
  g.add(bulb, pool, light);
  return { g, bulbMat, poolMat, light };
};

/** cachorro de desenho: corpo, cabeça (grupo "head") com focinho e orelhas, rabo (grupo "tail") */
export const dog = () => {
  const g = new THREE.Group();
  const fur = toon("#b07a3c"), dark = toon("#2a1d18");
  const body = mesh(new THREE.CapsuleGeometry(0.22, 0.45, 6, 14), fur, V(0, 0.45, 0), { cast: true }); body.rotation.x = Math.PI / 2;
  g.add(body);
  for (const [x, z] of [[-0.13, 0.25], [0.13, 0.25], [-0.13, -0.25], [0.13, -0.25]]) g.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.32, 8), fur, V(x, 0.16, z), { cast: true }));
  const head = new THREE.Group(); head.name = "head"; head.position.set(0, 0.68, 0.42);
  head.add(mesh(new THREE.SphereGeometry(0.2, 16, 12), fur, V(0, 0, 0), { cast: true }));
  head.add(mesh(new THREE.CapsuleGeometry(0.08, 0.12, 4, 10), toon("#d9a868"), V(0, -0.05, 0.2)).rotateX(Math.PI / 2));
  head.add(mesh(new THREE.SphereGeometry(0.045, 10, 8), dark, V(0, -0.02, 0.32)));
  for (const s of [-1, 1]) {
    const ear = mesh(new THREE.ConeGeometry(0.07, 0.2, 8), dark, V(s * 0.12, 0.17, -0.02)); ear.rotation.z = -s * 0.4; head.add(ear);
    head.add(mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: "#111" }), V(s * 0.08, 0.05, 0.17), { noink: true }));
  }
  const jaw = mesh(box(0.12, 0.04, 0.16), dark, V(0, -0.13, 0.17)); jaw.name = "jaw"; head.add(jaw);
  const tail = new THREE.Group(); tail.name = "tail"; tail.position.set(0, 0.55, -0.45);
  tail.add(mesh(new THREE.CylinderGeometry(0.03, 0.02, 0.3, 6), fur, V(0, 0.15, 0)));
  tail.rotation.x = -0.7; g.add(head, tail);
  return g;
};
export const doghouse = () => {
  const g = new THREE.Group();
  g.add(mesh(box(1.3, 1.0, 1.4), toon("#8a5a33"), V(0, 0.5, 0), { cast: true }));
  for (const s of [-1, 1]) { const r = mesh(box(1.5, 0.08, 0.95), toon("#c23a3a"), V(s * 0.38, 1.22, 0), { cast: true }); r.rotation.z = -s * 0.75; g.add(r); }
  g.add(mesh(new THREE.CircleGeometry(0.32, 20), new THREE.MeshBasicMaterial({ color: "#0d0b10" }), V(0, 0.42, 0.71), { noink: true }));
  return g;
};

/** carro (táxi amarelo na lembrança) — frente +x */
export const car = (col: string) => {
  const g = new THREE.Group();
  g.add(mesh(box(4.2, 0.8, 1.8), toon(col), V(0, 0.7, 0), { cast: true }));
  g.add(mesh(box(2.2, 0.75, 1.6), toon(col), V(-0.3, 1.45, 0), { cast: true }));
  for (const s of [-1, 1]) g.add(mesh(box(1.9, 0.55, 0.02), new THREE.MeshBasicMaterial({ color: "#2b3a52" }), V(-0.3, 1.45, s * 0.81), { noink: true }));
  g.add(mesh(box(0.7, 0.25, 0.4), toon("#1d1820"), V(-0.3, 1.95, 0)));
  for (const x of [-1.35, 1.35]) for (const z of [-0.9, 0.9]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.3, 16), toon("#1d1820")); w.rotation.x = Math.PI / 2; w.position.set(x, 0.38, z); w.castShadow = true; g.add(w);
  }
  return g;
};

const FONT = (s: number) => `800 ${s}px Helvetica, Arial, sans-serif`;
/** tela de celular (retrato) com cabeçalho e texto em linhas */
export const screenTex = (titulo: string, linhas: string[], cor: string) => canvasTex(360, 640, (c) => {
  c.fillStyle = "#0b0d14"; c.fillRect(0, 0, 360, 640);
  c.fillStyle = "#e9edf5"; c.font = FONT(30); c.textAlign = "center"; c.fillText("03:00", 180, 70);
  c.fillStyle = cor; c.beginPath(); (c as CanvasRenderingContext2D & { roundRect: Function }).roundRect(22, 190, 316, 250, 26); c.fill();
  c.fillStyle = "#ffffff"; c.font = FONT(26); c.fillText(titulo, 180, 236);
  c.font = FONT(40); linhas.forEach((l, i) => c.fillText(l, 180, 300 + i * 52));
});
export const phone = (tex: THREE.Texture) => {
  const g = new THREE.Group();
  g.add(mesh(box(0.34, 0.6, 0.035), toon("#15171d"), V(0, 0, 0)));
  const scr = mesh(new THREE.PlaneGeometry(0.3, 0.54), unlit(tex), V(0, 0, 0.019), { noink: true }); scr.name = "screen";
  g.add(scr);
  return g;
};
