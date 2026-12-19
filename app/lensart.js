'use client';
import { useId } from 'react';
const COL = { blue: ['#60a5fa', '#1d4ed8'], green: ['#4ade80', '#15803d'] };
const Sun = ({ x, y, r = 4.5 }) => (<g transform={`translate(${x} ${y})`}><circle r={r + 3.2} fill="#fde68a" opacity=".45" /><circle r={r} fill="#fbbf24" stroke="#f59e0b" strokeWidth=".6" />
  {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <line key={a} y1={-(r + 2)} y2={-(r + 5)} stroke="#fbbf24" strokeWidth="1.8" strokeLinecap="round" transform={`rotate(${a})`} />)}</g>);
const Mount = () => (<g><path d="M-30 10L-15 -9L-7 2L5 -14L30 10Z" fill="#38a3bd" opacity=".7" /><path d="M-30 10L-20 -2L-12 6L-4 -3L8 10Z" fill="#0e7490" opacity=".45" /></g>);
const Lines = () => <path d="M-12 15H12M-9 20H9M-6 25H6" stroke="#0e7490" strokeWidth="1.7" strokeLinecap="round" opacity=".7" />;
const Corridor = ({ light }) => <path d="M-13 -24H13L7 12V30H-7V12Z" fill={light ? 'rgba(255,255,255,.34)' : 'url(#corr)'} />;
const Shield = () => (<g><path d="M0 -15L12 -11V-1C12 8 6 13 0 16C-6 13-12 8-12-1V-11Z" fill="rgba(255,255,255,.3)" stroke="#fff" strokeWidth="2.6" strokeLinejoin="round" />
  <path d="M-4.5 0L-1 3.5L5 -4" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></g>);
const Star = ({ x, y, s = 1, fill = '#fff', stroke = '#7dd3fc' }) => <path transform={`translate(${x} ${y}) scale(${s})`} d="M0 -7L1.8 -1.8L7 0L1.8 1.8L0 7L-1.8 1.8L-7 0L-1.8 -1.8Z" fill={fill} stroke={stroke} strokeWidth=".8" className="twinkle" />;

function Lens({ k, c, id }) {
  const photo = k === 'photo_glass' || k === 'photo_multi' || k === 'photo_blocks', blocks = k === 'blocks' || k === 'photo_blocks';
  const body = `url(#${id}${photo ? 'd' : 'w'})`, o = photo ? 0.55 : 0.5;
  return (<>
    <defs>
      <radialGradient id={id + 'w'} cx=".33" cy=".28" r=".95"><stop offset="0" stopColor="#ffffff" /><stop offset=".55" stopColor="#d6f1fa" /><stop offset="1" stopColor="#8fd3e8" /></radialGradient>
      <linearGradient id={id + 'd'} x1="0" y1="0" x2=".25" y2="1"><stop offset="0" stopColor="#d9ecff" /><stop offset=".45" stopColor="#6f7f95" /><stop offset="1" stopColor="#1b2230" /></linearGradient>
      <linearGradient id={id + 'r'} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#0f2a5a" /><stop offset=".5" stopColor="#2a9db5" /><stop offset="1" stopColor="#0f2a5a" /></linearGradient>
      <linearGradient id={id + 'b'} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#3b82f6" /><stop offset=".5" stopColor="#14b8a6" /><stop offset="1" stopColor="#22c55e" /></linearGradient>
      {c && <linearGradient id={id + 'x'} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={COL[c][0]} /><stop offset="1" stopColor={COL[c][1]} /></linearGradient>}
      <linearGradient id="corr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#22d3ee" stopOpacity=".15" /><stop offset="1" stopColor="#0e7490" stopOpacity=".38" /></linearGradient>
      <linearGradient id={id + 's'} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".85" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
      <clipPath id={id + 'c'}><circle r="30" /></clipPath>
    </defs>
    <circle r="30" fill={body} />
    <g clipPath={`url(#${id}c)`}>
      {k === 'photo_glass' && <Sun x={-12} y={-12} r={5} />}
      {k === 'multi' && <><Mount /><Lines /><Corridor /></>}
      {k === 'photo_multi' && <><Corridor light /><Sun x={15} y={-15} r={3.6} /></>}
      {blocks && <>
        <rect x="-30" y="-30" width="60" height="60" fill={`url(#${id}${c ? 'x' : 'b'})`} opacity={o} />
        <path d="M-30 -17q4-5 8 0t8 0t8 0M-30 -9q4-5 8 0t8 0" fill="none" stroke="#dbeafe" strokeWidth="1.8" opacity=".9" strokeLinecap="round" />
        <Shield />{photo && <Sun x={18} y={-18} r={3.2} />}</>}
      {k === 'bifocal' && <><Mount /><Sun x={14} y={-15} r={3.6} />
        <path d="M-18 7H18A18 16 0 0 1 -18 7Z" fill="rgba(255,255,255,.85)" stroke="#0e7490" strokeWidth="1.8" />
        <text y="20" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#0e7490">Aa</text></>}
      {k === 'freelux' && <><Corridor /><path d="M-22 -2q7-6 14 0t14 0t14 0" fill="none" stroke="#db2777" strokeWidth="1.6" opacity=".55" strokeLinecap="round" />
        <text y="-9" textAnchor="middle" fontSize="11" fontWeight="800" fill="#db2777">FL</text>
        <Star x={15} y={-16} s={0.8} fill="#fce7f3" stroke="#db2777" /><Star x={-16} y={14} s={0.55} fill="#fce7f3" stroke="#db2777" /></>}
      {k === 'white_plastic' && <><Star x={11} y={-11} s={1.2} /><Star x={-14} y={10} s={0.75} /><Star x={14} y={15} s={0.5} /></>}
      <ellipse cx="-9" cy="-15" rx="19" ry="9" transform="rotate(-32 -9 -15)" fill={`url(#${id}s)`} />
      <path className="glint" d="M-6 -34H4L-10 34H-20Z" fill="#fff" />
    </g>
    <circle r="28" fill="none" stroke="#fff" strokeOpacity=".4" strokeWidth=".9" />
    <circle r="30" fill="none" stroke={`url(#${id}r)`} strokeWidth="4" />
    <path d="M13 25A28 28 0 0 0 25 13" stroke="#fff" strokeWidth="2" strokeLinecap="round" fill="none" opacity=".55" />
  </>);
}
export default function GlassesArt({ k, c, width = 112, className = '' }) {
  const uid = useId().replace(/\W/g, '');
  return (<svg className={'art ' + className} width={width} height={width} viewBox="0 0 120 120" aria-hidden="true">
    <ellipse cx="60" cy="112" rx="30" ry="4.5" fill="rgba(16,34,74,.14)" />
    <g transform="translate(60 58) scale(1.5)"><Lens k={k} c={c} id={uid} /></g>
    <Star x={106} y={16} s={1.1} /><Star x={12} y={98} s={0.7} />
  </svg>);
}
