// نغمات التنبيه (5): ملفات WAV بـ public/sounds، ونفس الملفات بقنوات إشعارات أندرويد (res/raw)
export const TONES = ['رنّة', 'قطرة', 'زجاج', 'كريستال', 'قيثارة'];
export const getTone = () => { try { const n = +localStorage.getItem('tone'); return n >= 1 && n <= TONES.length ? n : 1; } catch { return 1; } };
export const setTone = (n) => { try { localStorage.setItem('tone', String(n)); } catch {} };

// احتياط إذا الملف ما اشتغل: نغمة بسيطة بـ WebAudio. AudioContext واحد يتفعّل من أول لمسة
let ctx = null;
const audio = () => {
  try {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  } catch {}
  return ctx;
};
if (typeof window !== 'undefined') ['pointerdown', 'touchstart', 'keydown'].forEach((e) => window.addEventListener(e, audio, { once: true, passive: true, capture: true }));
const chime = () => {
  const a = audio(); if (!a) return;
  try {
    const t0 = a.currentTime + 0.03;
    [[880, 0], [1175, 0.17], [1568, 0.34]].forEach(([f, d]) => {
      const o = a.createOscillator(), g = a.createGain();
      o.type = 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0 + d); g.gain.exponentialRampToValueAtTime(0.6, t0 + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.45);
      o.connect(g); g.connect(a.destination); o.start(t0 + d); o.stop(t0 + d + 0.5);
    });
  } catch {}
};

export const beep = (n = getTone()) => {
  try {
    const a = new Audio(`${process.env.NEXT_PUBLIC_BASE_PATH || ''}/sounds/tone${n}.wav`);
    a.play().catch(chime);
  } catch { chime(); }
  try { navigator.vibrate?.([120, 60, 120]); } catch {}
};
