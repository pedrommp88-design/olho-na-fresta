// A Neblina — Parte 2: suspense em primeira pessoa (~61 s). Acabamento da Torre de Pisa + lente olho de peixe,
// legendas das falas, selo "PARTE 2", mensagem do celular no topo e a votação no final.
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, Audio, getInputProps, interpolate, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useFrame, useThree } from "@react-three/fiber";
import { BlendFunction, BloomEffect, Effect, EffectComposer, EffectPass, RenderPass, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { InkPass, noInkFallback } from "../pisa/ink";
import { LensBlur } from "../pisa/lensblur";
import { GradeEffect, GRADES, GRADE_STRENGTH, gradeFor } from "../pisa/grade";
import { FogWorld } from "./world";
import { updateWorld, focusAt } from "./animate";
import { TOTAL_FINAL, FPS, POLL, T, shotAt, warpF, unwarp } from "./story";
// tempos no vídeo final (a voz do Gemini); a cena 3D roda na coreografia via warpF
const PN = unwarp(POLL), MSG = unwarp(T.msg), MSG_FIM = unwarp(T.msgFim), DATA = unwarp(T.data), DATA_FIM = unwarp(T.dataFim);
import LINES from "./lines.json";

export const NEBLINA02_FRAMES = TOTAL_FINAL;

/** lente olho de peixe: curva as bordas como câmera de ação presa na cabeça */
class FisheyeEffect extends Effect {
  constructor(k = 0.28) {
    super("Fisheye", `uniform float k;
      void mainUv(inout vec2 uv) {
        vec2 c = uv - 0.5;
        vec2 a = c * vec2(0.5625, 1.0);
        float r2 = dot(a, a);
        uv = 0.5 + c * (1.0 - k * 0.6 + k * r2 * 2.2);
      }`, { uniforms: new Map([["k", new THREE.Uniform(k)]]) });
  }
}
const makeBloom = () => {
  const b = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.5, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 });
  const mip = b.mipmapBlurPass; const setSize = mip.setSize.bind(mip);
  mip.setSize = (w: number, h: number) => setSize(Math.round((1920 * w) / Math.max(h, 1)), 1920);
  return b;
};
const fwd = new THREE.Vector3();
const CINF: Record<number, number> = { 1: 9, 2: 6, 3: 10, 4: 6, 5: 12, 6: 10, 7: 8, 8: 7, 9: 10, 10: 8, 11: 9, 12: 7 };

const Inner: React.FC = () => {
  const f = warpF(useCurrentFrame());
  const { camera, scene } = useThree();
  const world = useMemo(() => new FogWorld(), []);
  const fx = useMemo(() => ({
    ink: new InkPass(scene, camera as THREE.PerspectiveCamera),
    lens: new LensBlur({ maxCoC: 24, nearScale: 1.2 }),
    bloom: makeBloom(),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
    grade: new GradeEffect(GRADES.day, GRADE_STRENGTH.day),
    fish: new FisheyeEffect(0.28),
  }), [camera, scene]);
  useEffect(() => () => fx.ink.dispose(), [fx]);
  const gl = useThree((st) => st.gl);
  const size = useThree((st) => st.size);
  const nopost = (getInputProps() as { nopost?: boolean }).nopost;
  const composer = useMemo(() => {
    // modo "rapido" (GitHub, sem placa de vídeo): sem suavização extra das bordas e sombra menor
    const rapido = (getInputProps() as { rapido?: boolean }).rapido;
    if (rapido) world.sun.shadow.mapSize.set(1024, 1024);
    const c = new EffectComposer(gl, { multisampling: rapido ? 0 : 4, frameBufferType: THREE.HalfFloatType });
    c.addPass(new RenderPass(scene, camera));
    c.addPass(fx.ink);
    c.addPass(new EffectPass(camera, fx.lens.pre));
    c.addPass(new EffectPass(camera, fx.lens.main));
    c.addPass(new EffectPass(camera, fx.bloom, fx.tone, fx.grade));
    c.addPass(new EffectPass(camera, fx.fish));
    return c;
  }, [gl, scene, camera, fx]);
  useEffect(() => { composer.setSize(size.width, size.height); }, [composer, size]);
  useEffect(() => () => { composer.removeAllPasses(); }, [composer]);
  useFrame((_, dt) => { if (nopost) gl.render(scene, camera); else composer.render(dt); }, 1);
  const cam = camera as THREE.PerspectiveCamera;
  updateWorld(world, f, cam, scene);
  noInkFallback(world.root);
  cam.getWorldDirection(fwd);
  fx.lens.focus = Math.max(0.3, focusAt(world, f).sub(cam.position).dot(fwd));
  fx.lens.cInf = CINF[shotAt(f).id] ?? 8;
  gradeFor(fx.grade, "day"); fx.grade.amount = 0.55;
  return <primitive object={world.root} dispose={null} />;
};

type Line = { texto: string; voz: string; t0: number; t1: number };
const FONT = "'Segoe UI', Helvetica, Arial, sans-serif";
const Legenda: React.FC<{ t: number }> = ({ t }) => {
  const l = (LINES as Line[]).find((x) => t >= x.t0 - 0.05 && t <= x.t1 + 0.3);
  if (!l || t >= PN) return null;
  const estranha = l.voz.includes("@");
  return (
    <div style={{ position: "absolute", top: "60%", left: 70, right: 70, textAlign: "center", fontFamily: FONT, fontWeight: 800, fontSize: 50, lineHeight: 1.18,
      color: estranha ? "#ffb4a8" : "#ffffff", fontStyle: estranha ? "italic" : "normal",
      textShadow: "0 0 6px #000, 0 3px 0 #000, 3px 0 0 #000, -3px 0 0 #000, 0 -3px 0 #000" }}>{l.texto}</div>
  );
};
const Mensagem: React.FC<{ t: number }> = ({ t }) => {
  const msg = t >= MSG && t < MSG_FIM, data = t >= DATA && t < DATA_FIM;
  if (!msg && !data) return null;
  const t0 = msg ? MSG : DATA;
  const o = interpolate(t, [t0, t0 + 0.25], [0, 1], { extrapolateRight: "clamp" });
  return (
    <div style={{ position: "absolute", top: 150, left: 60, right: 60, opacity: o, background: "#ffffff", borderRadius: 26, padding: "26px 34px", fontFamily: FONT, boxShadow: "0 8px 30px rgba(0,0,0,.35)" }}>
      <div style={{ color: data ? "#c8323f" : "#2f9a5f", fontWeight: 800, fontSize: 32 }}>{data ? "📅 Data da mensagem" : "Caio"}</div>
      <div style={{ color: "#111", fontWeight: 700, fontSize: 42, marginTop: 6 }}>{data ? "Enviada há 10 anos" : "Não confia no professor."}</div>
    </div>
  );
};
const Votacao: React.FC<{ t: number }> = ({ t }) => {
  if (t < PN) return null;
  const o = interpolate(t, [PN, PN + 0.5], [0, 1], { extrapolateRight: "clamp" });
  const btn = (cor: string, emoji: string, txt: string, sub: string, d: number) => (
    <div style={{ background: cor, borderRadius: 26, padding: "26px 36px", marginTop: 30, transform: `scale(${interpolate(t, [PN + d, PN + d + 0.3], [0.85, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })})` }}>
      <div style={{ color: "#fff", fontWeight: 900, fontSize: 60 }}>{emoji} {txt}</div>
      <div style={{ color: "rgba(255,255,255,.85)", fontWeight: 700, fontSize: 30, marginTop: 4 }}>{sub}</div>
    </div>
  );
  return (
    <AbsoluteFill style={{ background: `rgba(10,14,20,${0.6 * o})`, opacity: o, justifyContent: "center", padding: "0 90px", fontFamily: FONT }}>
      <div style={{ color: "#fff", fontWeight: 900, fontSize: 84, textAlign: "center", lineHeight: 1.05 }}>O QUE VOCÊ FARIA?</div>
      <div style={{ color: "#f2c14e", fontWeight: 800, fontSize: 36, textAlign: "center", marginTop: 18 }}>COMENTA UMA PALAVRA 👇</div>
      {btn("#c8323f", "👀", "OLHAR", "vira e encara a voz da \"mãe\"", 0.3)}
      {btn("#2f5fa8", "🏃", "CORRER", "foge pelo corredor sem olhar pra trás", 0.5)}
      <div style={{ color: "rgba(255,255,255,.85)", fontWeight: 700, fontSize: 32, textAlign: "center", marginTop: 34 }}>A mais votada decide a PARTE 3</div>
    </AbsoluteFill>
  );
};

export const Neblina02Short: React.FC = () => {
  const f = useCurrentFrame(), t = f / FPS;
  const withAudio = (getInputProps() as { audio?: boolean }).audio;
  return (
    <AbsoluteFill style={{ background: "#dfe6ea" }}>
      <ThreeCanvas width={1080} height={1920} shadows gl={{ alpha: false, antialias: false, stencil: false, powerPreference: "high-performance", toneMappingExposure: 1.0 }}
        camera={{ fov: 72, near: 0.04, far: 1500 }}>
        <Inner />
      </ThreeCanvas>
      {t < PN && <div style={{ position: "absolute", top: 70, left: 60, background: "#d23a2f", color: "#fff", fontFamily: FONT, fontWeight: 900, fontSize: 40, padding: "8px 26px", borderRadius: 14, border: "4px solid #ffffff" }}>PARTE 2</div>}
      <Mensagem t={t} />
      <Legenda t={t} />
      <Votacao t={t} />
      {withAudio && <Audio src={staticFile("neb02g/mix.wav")} />}
    </AbsoluteFill>
  );
};
