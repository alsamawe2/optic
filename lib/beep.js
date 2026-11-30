export const beep = () => { try {
  const a = new (window.AudioContext || window.webkitAudioContext)(), o = a.createOscillator(), g = a.createGain();
  o.connect(g); g.connect(a.destination); o.frequency.value = 880; g.gain.setValueAtTime(0.15, a.currentTime); o.start(); o.stop(a.currentTime + 0.25);
  setTimeout(() => a.close(), 600); } catch {} };
