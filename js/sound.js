let audioCtx = null;
let muted = false;

function getContext() {
  if (muted) return null;
  if (!audioCtx && typeof window !== 'undefined') {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone({ freq, endFreq = freq, duration = 0.09, type = 'triangle', gain = 0.12, delay = 0 }) {
  const ctx = getContext();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== freq) {
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
  }

  amp.gain.setValueAtTime(0.001, now);
  amp.gain.linearRampToValueAtTime(gain, now + 0.01);
  amp.gain.exponentialRampToValueAtTime(0.001, now + duration);

  osc.connect(amp);
  amp.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function playMoveSound() {
  playTone({ freq: 240, endFreq: 160, duration: 0.08, type: 'triangle', gain: 0.12 });
}

export function playCaptureSound() {
  playTone({ freq: 340, endFreq: 140, duration: 0.12, type: 'sawtooth', gain: 0.1 });
  playTone({ freq: 520, endFreq: 280, duration: 0.09, type: 'triangle', gain: 0.09, delay: 0.05 });
}

export function playKingSound() {
  playTone({ freq: 440, duration: 0.1, type: 'sine', gain: 0.11, delay: 0 });
  playTone({ freq: 554, duration: 0.1, type: 'sine', gain: 0.11, delay: 0.09 });
  playTone({ freq: 659, duration: 0.18, type: 'sine', gain: 0.12, delay: 0.18 });
}

export function playWinSound() {
  const notes = [523, 659, 784, 1046];
  notes.forEach((freq, i) => {
    playTone({ freq, duration: 0.18, type: 'triangle', gain: 0.12, delay: i * 0.1 });
  });
}
