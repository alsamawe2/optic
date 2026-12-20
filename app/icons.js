const P = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };
export const Plus = (p) => (<svg {...P} {...p}><path d="M12 5v14M5 12h14" /></svg>);
export const Trash = (p) => (<svg {...P} {...p}><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v5M14 11v5" /></svg>);
export const Send = (p) => (<svg {...P} {...p}><path d="M22 2L11 13M22 2l-7 20-4-9-9-4z" /></svg>);
export const List = (p) => (<svg {...P} {...p}><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" /></svg>);
export const Out = (p) => (<svg {...P} {...p}><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9" /></svg>);
export const Check = (p) => (<svg {...P} {...p}><path d="M5 13l4 4L19 7" /></svg>);
export const Phone = (p) => (<svg {...P} {...p}><path d="M22 16.9v3a2 2 0 01-2.2 2 19.8 19.8 0 01-8.6-3.1 19.5 19.5 0 01-6-6A19.8 19.8 0 012.1 4.2 2 2 0 014.1 2h3a2 2 0 012 1.7c.1 1 .4 1.9.7 2.8a2 2 0 01-.5 2.1L8.1 9.9a16 16 0 006 6l1.3-1.3a2 2 0 012.1-.4c.9.3 1.8.6 2.8.7a2 2 0 011.7 2z" /></svg>);
export const Lock = (p) => (<svg {...P} {...p}><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 018 0v4" /></svg>);
export const Store = (p) => (<svg {...P} {...p}><path d="M3 9l2-5h14l2 5M3 9v11h18V9M3 9a3 3 0 006 0 3 3 0 006 0 3 3 0 006 0M9 20v-6h6v6" /></svg>);
export const Edit = (p) => (<svg {...P} {...p}><path d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z" /></svg>);
export const Bell = (p) => (<svg {...P} {...p}><path d="M6 8a6 6 0 0112 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 003.4 0" /></svg>);
export const BellOff = (p) => (<svg {...P} {...p}><path d="M13.7 21a1.9 1.9 0 01-3.4 0M18.6 13A17 17 0 0118 8a6 6 0 00-9.3-5M6.3 6.3A6 6 0 006 8c0 7-3 9-3 9h14M1 1l22 22" /></svg>);
// جرس الإشعارات: إذا ملغاة يطلع عليه شخط أحمر
export const BellX = ({ off, ...p }) => (<svg {...P} {...p}><path d="M6 8a6 6 0 0112 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 003.4 0" />
  {off && <><path d="M3 3l18 18" style={{ stroke: 'var(--c)' }} strokeWidth="5" /><path d="M3 3l18 18" stroke="#dc2626" strokeWidth="2.6" /></>}</svg>);
export const Search = (p) => (<svg {...P} {...p}><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></svg>);
export const X = (p) => (<svg {...P} {...p}><path d="M18 6L6 18M6 6l12 12" /></svg>);
export const Ban = (p) => (<svg {...P} {...p}><circle cx="12" cy="12" r="9" /><path d="M5.6 5.6l12.8 12.8" /></svg>);
export const Info = (p) => (<svg {...P} {...p}><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></svg>);
export const Play = (p) => (<svg {...P} {...p}><circle cx="12" cy="12" r="9" /><path d="M10 8l6 4-6 4z" /></svg>);
export const Chev = (p) => (<svg {...P} {...p}><path d="M6 9l6 6 6-6" /></svg>);
export const Mega = (p) => (<svg {...P} {...p}><path d="M3 11v2a1 1 0 001 1h2l5 4V6L6 10H4a1 1 0 00-1 1zM15 8a5 5 0 010 8M18 5a9 9 0 010 14" /></svg>);
export const Truck = (p) => (<svg {...P} {...p}><path d="M1 6h13v10H1zM14 10h4l3 3v3h-7zM5.5 19.5a1.8 1.8 0 100-.01M17.5 19.5a1.8 1.8 0 100-.01" /></svg>);
export const Gear = (p) => (<svg {...P} {...p}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 00.3 1.9l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.9-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.9.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.9 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.9l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.9.3h0a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5h0a1.7 1.7 0 001.9-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.9v0a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z" /></svg>);
export const Ledger = (p) => (<svg {...P} {...p}><path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2zM9 8h6M9 12h6M9 16h3" /></svg>);
