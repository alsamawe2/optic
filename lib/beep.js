// صوت التنبيه: AudioContext واحد يتفعّل من أول لمسة (المتصفح يمنع الصوت قبل أي لمسة)،
// ونغمة واضحة من ثلاث نوتات + اهتزاز خفيف بالموبايل
let ctx = null;
const audio = () => {
  try {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  } catch {}
  return ctx;
};
if (typeof window !== 'undefined') ['pointerdown', 'touchstart', 'keydown'].forEach((e) => window.addEventListener(e, audio, { once: true, passive: true, capture: true }));

export const beep = () => {
  const a = audio(); if (!a) return;
  try {
    const t0 = a.currentTime + 0.03;
    [[880, 0], [1175, 0.17], [1568, 0.34]].forEach(([f, d]) => {
      const o = a.createOscillator(), g = a.createGain();
      o.type = 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0 + d);
      g.gain.exponentialRampToValueAtTime(0.6, t0 + d + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.45);
      o.connect(g); g.connect(a.destination); o.start(t0 + d); o.stop(t0 + d + 0.5);
    });
    navigator.vibrate?.([120, 60, 120]);
  } catch {}
};
