let ctx = null;

function audio() {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === 'suspended') ctx.resume?.();
  return ctx;
}

function tone(freq, duration, type, gainValue) {
  const ac = audio();
  if (!ac) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.value = gainValue;
  gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + duration);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + duration);
}

export function playSfx(kind) {
  if (kind === 'fire') tone(220, 0.12, 'square', 0.04);
  else if (kind === 'explode') {
    tone(90, 0.28, 'sawtooth', 0.06);
    tone(48, 0.35, 'triangle', 0.05);
  } else if (kind === 'splash') tone(140, 0.2, 'sine', 0.04);
  else if (kind === 'pickup') tone(520, 0.12, 'triangle', 0.04);
  else if (kind === 'ui') tone(380, 0.06, 'square', 0.03);
}
