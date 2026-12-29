'use client';
import { useId } from 'react';
import { BASE } from '@/lib/supabase';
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
  const photo = k === 'photo_glass' || k === 'photo_multi' || k === 'photo_blocks' || k === 'photo_brown', blocks = k === 'blocks' || k === 'photo_blocks';
  const body = `url(#${id}${k === 'photo_brown' ? 'n' : photo ? 'd' : 'w'})`, o = photo ? 0.55 : 0.5;
  return (<>
    <defs>
      <radialGradient id={id + 'w'} cx=".33" cy=".28" r=".95"><stop offset="0" stopColor="#ffffff" /><stop offset=".55" stopColor="#d6f1fa" /><stop offset="1" stopColor="#8fd3e8" /></radialGradient>
      <linearGradient id={id + 'd'} x1="0" y1="0" x2=".25" y2="1"><stop offset="0" stopColor="#d9ecff" /><stop offset=".45" stopColor="#6f7f95" /><stop offset="1" stopColor="#1b2230" /></linearGradient>
      <linearGradient id={id + 'n'} x1="0" y1="0" x2=".25" y2="1"><stop offset="0" stopColor="#fef3c7" /><stop offset=".45" stopColor="#b7793f" /><stop offset="1" stopColor="#4a2410" /></linearGradient>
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
      {k === 'photo_brown' && <Sun x={-12} y={-12} r={5} />}
      {k === 'white_glass' && <><path d="M0 -17L15 -5L0 19L-15 -5Z M-15 -5H15 M-6 -5L0 19L6 -5L0 -17Z" fill="rgba(255,255,255,.4)" stroke="#0891b2" strokeWidth="1.4" strokeLinejoin="round" /><Star x={17} y={14} s={0.7} /></>}
      {k === 'polycarbonate' && <><path d="M0 -19L16.500 -9.500V9.500L0 19L-16.500 9.500V-9.500Z" fill="rgba(255,255,255,.45)" stroke="#0f766e" strokeWidth="2" strokeLinejoin="round" /><text y="5" textAnchor="middle" fontSize="14" fontWeight="800" fill="#0f766e">PC</text></>}
      {k === 'blue_rise' && <><path d="M-30 6q7.500 -9 15 0t15 0t15 0t15 0V30H-30Z" fill="#1d4ed8" opacity=".6" /><path d="M-30 14q7.500 -8 15 0t15 0t15 0t15 0V30H-30Z" fill="#1e3a8a" opacity=".55" /><path d="M0 -2V-20M-7 -13L0 -20L7 -13" fill="none" stroke="#1d4ed8" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></>}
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
// عدسة لاصقة: قزحية ملوّنة داخل عدسة شفافة
const IRIS = { cl_silver: ['#e2e8f0', '#64748b'], cl_neo_cosmo: ['#c4b5fd', '#6d28d9'], cl_freshlook: ['#6ee7b7', '#047857'] };
const Contact = ({ k, id }) => (<g><defs><radialGradient id={id + 'i'}><stop offset=".3" stopColor={IRIS[k][0]} /><stop offset="1" stopColor={IRIS[k][1]} /></radialGradient></defs>
  <circle r="31" fill="#e0f2fe" fillOpacity=".75" stroke="#7dd3fc" strokeWidth="1.6" /><circle r="20" fill={`url(#${id}i)`} />
  {Array.from({ length: 24 }, (_, i) => <line key={i} y1="-10" y2="-18.500" stroke="#fff" strokeOpacity=".45" strokeWidth="1.2" transform={`rotate(${i * 15})`} />)}
  <circle r="8" fill="#0f172a" /><circle cx="-4" cy="-5" r="3" fill="#fff" /><path d="M-24 -10A26 26 0 0 1 -8 -25" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" /></g>);
const Drop = ({ y = 0 }) => <path transform={`translate(0 ${y})`} d="M0 -8C5 -1 6 2 6 4A6 6 0 0 1 -6 4C-6 2-5 -1 0 -8Z" fill="#fff" opacity=".9" />;
const ITEMS = {
  ac_spray: <><rect x="-13" y="-8" width="26" height="40" rx="6" fill="#38bdf8" stroke="#0369a1" strokeWidth="1.6" /><path d="M-6 -8V-15H-14V-23H9Q12 -23 12 -19V-15H6V-8Z" fill="#0c4a6e" /><Drop y={13} /><g fill="#7dd3fc"><circle cx="-20" cy="-19" r="2" /><circle cx="-26" cy="-24" r="1.6" /><circle cx="-26" cy="-14" r="1.6" /><circle cx="-31" cy="-19" r="1.4" /></g></>,
  ac_solution: <><path d="M-15 -8Q-15 -14 -8 -15H8Q15 -14 15 -8V26Q15 32 9 32H-9Q-15 32 -15 26Z" fill="#ccfbf1" stroke="#0f766e" strokeWidth="1.6" /><path d="M-14 6Q-7 2 0 6T14 6V26Q14 31 9 31H-9Q-14 31 -14 26Z" fill="#14b8a6" /><rect x="-7" y="-27" width="14" height="12" rx="3" fill="#0f766e" /><Drop y={18} /></>,
  ac_cloth: <><path d="M-26 -18Q-8 -25 4 -19T28 -20Q24 -2 28 22Q10 17 -2 23T-27 21Q-22 2 -26 -18Z" fill="#f9a8d4" stroke="#be185d" strokeWidth="1.6" /><path d="M28 22Q14 18 10 21Q12 8 26 5Z" fill="#fce7f3" stroke="#be185d" strokeWidth="1.4" /><path d="M-18 -10Q-4 -15 8 -11M-19 0Q-6 -4 6 -1" fill="none" stroke="#fff" strokeWidth="1.8" strokeDasharray="4 4" strokeLinecap="round" /></>,
  ac_leather_case: <><rect x="-32" y="-13" width="64" height="32" rx="12" fill="#92400e" stroke="#451a03" strokeWidth="1.6" /><path d="M-32 -1Q-32 -13 -20 -13H20Q32 -13 32 -1Q16 9 0 9T-32 -1Z" fill="#b45309" stroke="#451a03" strokeWidth="1.4" /><circle cy="8" r="3.4" fill="#fcd34d" stroke="#78350f" /><path d="M-26 -3Q-24 -9 -18 -9H18Q24 -9 26 -3" fill="none" stroke="#fde68a" strokeWidth="1.2" strokeDasharray="3 3" /></>,
  ac_plastic_box: <><path d="M-30 -2L-24 -24H24L30 -2Z" fill="#cbd5e1" fillOpacity=".8" stroke="#475569" strokeWidth="1.6" strokeLinejoin="round" /><rect x="-32" y="-2" width="64" height="24" rx="6" fill="#64748b" stroke="#334155" strokeWidth="1.6" /><rect x="-6" y="-6" width="12" height="9" rx="2.500" fill="#e2e8f0" stroke="#334155" /><path d="M-18 -18H8" stroke="#fff" strokeWidth="2.500" strokeLinecap="round" /></>,
};
// نظارة جاهزة: إطار + لون العدسة
const READY = { ac_rg_blocks: ['#1d4ed8', '#93c5fd', '#dbeafe'], ac_rg_filter: ['#92400e', '#f59e0b', '#fde68a'], ac_rg_jangal: ['#5b21b6', '#c4b5fd', '#f5f3ff'] };
const Ready = ({ k, id }) => { const [f, a, b] = READY[k]; return (<g><defs><linearGradient id={id + 'g'} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={b} /><stop offset="1" stopColor={a} /></linearGradient></defs>
  <path d="M-33 -5Q-36 -20 -27 -22M33 -5Q36 -20 27 -22" fill="none" stroke={f} strokeWidth="3" strokeLinecap="round" />
  {[-17, 17].map((x) => <rect key={x} x={x - 15} y="-10" width="30" height="25" rx="10" fill={`url(#${id}g)`} stroke={f} strokeWidth="3.500" />)}
  <path d="M-3 -2Q0 -6 3 -2" fill="none" stroke={f} strokeWidth="3.500" strokeLinecap="round" /><path d="M-25 -3L-18 -7M9 -3L16 -7" stroke="#fff" strokeWidth="2.500" strokeLinecap="round" /></g>); };
// صور حقيقية (public/items) داخل دائرة
const PHOTO = { ac_chain: 'chain', ac_kids_strap: 'kids-strap', ac_cord: 'cord' };
const Photo = ({ k, id }) => (<g><clipPath id={id + 'p'}><circle r="32" /></clipPath>
  <image href={`${BASE}/items/${PHOTO[k]}.webp`} x="-32" y="-32" width="64" height="64" preserveAspectRatio="xMidYMid slice" clipPath={`url(#${id}p)`} /><circle r="32" fill="none" stroke="#fff" strokeWidth="2.500" /><circle r="33.500" fill="none" stroke="rgba(16,34,74,.25)" /></g>);
export default function GlassesArt({ k, c, width = 112, className = '' }) {
  const uid = useId().replace(/\W/g, '');
  return (<svg className={'art ' + className} width={width} height={width} viewBox="0 0 120 120" aria-hidden="true">
    <ellipse cx="60" cy="112" rx="30" ry="4.5" fill="rgba(16,34,74,.14)" />
    <g transform="translate(60 58) scale(1.5)">{READY[k] ? <Ready k={k} id={uid} /> : PHOTO[k] ? <Photo k={k} id={uid} /> : ITEMS[k] || (IRIS[k] ? <Contact k={k} id={uid} /> : <Lens k={k} c={c} id={uid} />)}</g>
    <Star x={106} y={16} s={1.1} /><Star x={12} y={98} s={0.7} />
  </svg>);
}
