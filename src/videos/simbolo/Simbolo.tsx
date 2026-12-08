// Símbolo do canal: porta entreaberta no escuro, dois olhos vazios na fresta, neblina escorrendo por baixo.
// Mesmo traço dos bonecos 3D (contorno quase preto, grosso). Tudo dentro do círculo central (foto de perfil redonda).
import React from "react";
import { AbsoluteFill, getInputProps } from "remotion";

const INK = "#0b0a0c";
const W = 1024;

/** nuvem de neblina: vários círculos sobrepostos */
const Nuvem: React.FC<{ cx: number; cy: number; r: number; n: number; cor: string; op: number }> = ({ cx, cy, r, n, cor, op }) => (
  <g opacity={op}>
    {Array.from({ length: n }, (_, i) => {
      const x = cx + (i - (n - 1) / 2) * r * 0.95;
      const y = cy + Math.sin(i * 1.9) * r * 0.25;
      const rr = r * (0.85 + 0.35 * Math.abs(Math.sin(i * 2.3)));
      return <circle key={i} cx={x} cy={y} r={rr} fill={cor} />;
    })}
  </g>
);

export const SimboloArte: React.FC = () => {
  const semFundo = (getInputProps() as { transparente?: boolean }).transparente;
  return (
    <AbsoluteFill style={{ background: semFundo ? "transparent" : "#070b1c" }}>
      <svg width={W} height={W} viewBox={`0 0 ${W} ${W}`}>
        <defs>
          <radialGradient id="fundo" cx="50%" cy="42%" r="62%">
            <stop offset="0%" stopColor="#2a3358" />
            <stop offset="60%" stopColor="#121834" />
            <stop offset="100%" stopColor="#070b1c" />
          </radialGradient>
          <linearGradient id="madeira" x1="0" x2="1">
            <stop offset="0%" stopColor="#6b2f24" />
            <stop offset="100%" stopColor="#4a1f18" />
          </linearGradient>
          <linearGradient id="fresta" x1="0" x2="1">
            <stop offset="0%" stopColor="#020205" />
            <stop offset="100%" stopColor="#0d1022" />
          </linearGradient>
          <filter id="brilho" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="16" />
          </filter>
          <filter id="macio" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="6" />
          </filter>
          <clipPath id="circulo"><circle cx={512} cy={512} r={512} /></clipPath>
        </defs>

        <g clipPath={semFundo ? undefined : "url(#circulo)"}>
          {!semFundo && <rect width={W} height={W} fill="url(#fundo)" />}
          {/* lua fininha atrás */}
          {!semFundo && <circle cx={760} cy={250} r={54} fill="#f3eedc" opacity={0.9} />}
          {!semFundo && <circle cx={784} cy={236} r={50} fill="#1a2140" />}

          {/* batente da porta */}
          <rect x={312} y={190} width={400} height={600} rx={22} fill="#2a1612" stroke={INK} strokeWidth={22} />
          {/* a escuridão de dentro (fresta larga) */}
          <rect x={346} y={222} width={332} height={548} fill="url(#fresta)" />
          {/* olhos vazios na fresta (brilho + olho branco sem pupila, contorno grosso) */}
          <g>
            <ellipse cx={448} cy={420} rx={42} ry={50} fill="#cfe6ff" opacity={0.55} filter="url(#brilho)" />
            <ellipse cx={540} cy={420} rx={42} ry={50} fill="#cfe6ff" opacity={0.55} filter="url(#brilho)" />
            <ellipse cx={448} cy={420} rx={30} ry={36} fill="#f2f4ea" stroke={INK} strokeWidth={10} transform="rotate(-8 448 420)" />
            <ellipse cx={540} cy={420} rx={30} ry={36} fill="#f2f4ea" stroke={INK} strokeWidth={10} transform="rotate(8 540 420)" />
          </g>
          {/* folha da porta, aberta só um pouco (em perspectiva), cobrindo a direita da fresta */}
          <path d="M 586 214 L 690 196 L 690 784 L 586 770 Z" fill="url(#madeira)" stroke={INK} strokeWidth={18} strokeLinejoin="round" />
          <path d="M 604 262 L 672 252 L 672 452 L 604 458 Z" fill="none" stroke="#3a1712" strokeWidth={10} strokeLinejoin="round" />
          <path d="M 604 520 L 672 518 L 672 728 L 604 724 Z" fill="none" stroke="#3a1712" strokeWidth={10} strokeLinejoin="round" />
          <circle cx={604} cy={494} r={13} fill="#c9a24a" stroke={INK} strokeWidth={6} />
          {/* luz fria vazando por baixo da porta */}
          <rect x={346} y={756} width={332} height={14} fill="#cfd8ff" opacity={0.85} />

          {/* neblina escorrendo por baixo e se espalhando no chão */}
          <Nuvem cx={512} cy={850} r={92} n={9} cor="#9aa6c4" op={0.55} />
          <Nuvem cx={512} cy={812} r={70} n={8} cor="#dfe6ee" op={0.9} />
          <g filter="url(#macio)"><Nuvem cx={512} cy={786} r={46} n={7} cor="#f7f9fa" op={0.95} /></g>
          <Nuvem cx={512} cy={905} r={110} n={9} cor="#c4cde0" op={0.7} />
        </g>
        {/* anel fino na borda (some no círculo do YouTube, mas dá acabamento quando aparece quadrado) */}
        {!semFundo && <circle cx={512} cy={512} r={500} fill="none" stroke="#2a3358" strokeWidth={14} />}
      </svg>
    </AbsoluteFill>
  );
};
