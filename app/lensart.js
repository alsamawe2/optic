'use client';
import { useId } from 'react';
const NAVY = '#10224a', COL = { blue: '#3b82f6', green: '#22c55e' };
const Sun = ({ x, y, r = 4.5 }) => (<g transform={`translate(${x} ${y})`}><circle r={r} fill="#fbbf24" />
  {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <line key={a} y1={-(r + 2)} y2={-(r + 5)} stroke="#fbbf24" strokeWidth="1.8" strokeLinecap="round" transform={`rotate(${a})`} />)}</g>);
const Mount = () => <path d="M-26 8L-14 -8L-6 2L4 -12L22 8Z" fill="#5eb4c9" opacity=".6" />;
const Lines = () => <path d="M-12 14H12M-9 19H9M-6 24H6" stroke="#0e7490" strokeWidth="1.6" strokeLinecap="round" opacity=".65" />;
const Corridor = ({ light }) => <path d="M-13 -22H13L7 12V28H-7V12Z" fill={light ? 'rgba(255,255,255,.3)' : 'rgba(14,116,144,.22)'} />;
const Shield = () => (<g><path d="M0 -14L11 -10V-1C11 7 6 12 0 15C-6 12-11 7-11-1V-10Z" fill="rgba(255,255,255,.28)" stroke="#fff" strokeWidth="2.6" />
  <path d="M-4 0L-1 3L5 -4" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></g>);
const Star = ({ x, y, s = 1 }) => <path transform={`translate(${x} ${y}) scale(${s})`} d="M0 -7L1.8 -1.8L7 0L1.8 1.8L0 7L-1.8 1.8L-7 0L-1.8 -1.8Z" fill="#fff" stroke="#7dd3fc" strokeWidth=".8" className="twinkle" />;

function Lens({ k, c, id }) {
  const photo = k === 'photo_glass' || k === 'photo_multi' || k === 'photo_blocks';
  return (<>
    <defs>
      <radialGradient id={id + 'w'} cx=".35" cy=".3" r=".9"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#d3edf5" /></radialGradient>
      <linearGradient id={id + 'd'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#e2f2f8" /><stop offset=".5" stopColor="#8a97a5" /><stop offset="1" stopColor="#2b323c" /></linearGradient>
      <clipPath id={id + 'c'}><circle r="30" /></clipPath>
    </defs>
    <circle r="30" fill={`url(#${id}${photo ? 'd' : 'w'})`} />
    <g clipPath={`url(#${id}c)`}>
      {k === 'photo_glass' && <Sun x={-13} y={-13} />}
      {k === 'multi' && <><Mount /><Lines /><Corridor /></>}
      {k === 'photo_multi' && <><Corridor light /><Sun x={15} y={-15} r={3.5} /></>}
      {(k === 'blocks' || k === 'photo_blocks') && <>
        {c ? <rect x="-30" y="-30" width="60" height="60" fill={COL[c]} opacity={photo ? 0.5 : 0.42} />
           : <><rect x="-30" y="-30" width="30" height="60" fill={COL.blue} opacity={photo ? 0.5 : 0.42} /><rect x="0" y="-30" width="30" height="60" fill={COL.green} opacity={photo ? 0.5 : 0.42} /></>}
        <path d="M-30 -16q4-5 8 0t8 0t8 0M-30 -8q4-5 8 0t8 0" fill="none" stroke="#bfdbfe" strokeWidth="1.8" opacity=".9" />
        <Shield />{photo && <Sun x={17} y={-17} r={3.2} />}</>}
      {k === 'bifocal' && <><Mount /><Sun x={14} y={-15} r={3.4} />
        <path d="M-17 7H17A17 15 0 0 1 -17 7Z" fill="rgba(255,255,255,.8)" stroke="#0e7490" strokeWidth="1.8" />
        <text y="19" textAnchor="middle" fontSize="9" fontWeight="700" fill="#0e7490">Aa</text></>}
      {k === 'white_plastic' && <><Star x={11} y={-12} s={1.1} /><Star x={-14} y={9} s={0.7} /><Star x={13} y={14} s={0.5} /></>}
      <path className="glint" d="M-6 -34H4L-10 34H-20Z" fill="#fff" />
    </g>
    <circle r="30" fill="none" stroke={NAVY} strokeWidth="4.5" />
    <path d="M-21 -12A24 24 0 0 1 -6 -24" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" fill="none" opacity=".85" />
  </>);
}
export default function GlassesArt({ k, c, width = 140, className = '' }) {
  const uid = useId().replace(/\W/g, '');
  return (<svg className={'art ' + className} width={width} height={width * 0.5625} viewBox="0 0 160 90" aria-hidden="true">
    <g stroke={NAVY} fill="none" strokeWidth="4.5" strokeLinecap="round"><path d="M76 44Q80 35 84 44" /><path d="M17 42L5 27M143 42L155 27" /></g>
    <g transform="translate(46 50)"><Lens k={k} c={c} id={uid + 'a'} /></g>
    <g transform="translate(114 50)"><Lens k={k} c={c} id={uid + 'b'} /></g>
  </svg>);
}
