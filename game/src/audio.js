// TOPPLEWORKS — sound: tiny WebAudio synth, no audio files.
// A thud when beams snap, a click when a part locks in, a chime on a goal.
let ctx = null;

function audioCtx() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq, dur, type, gain, when = 0) {
  const ac = audioCtx();
  if (!ac) return;
  try {
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, ac.currentTime + when);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + when + dur);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(ac.currentTime + when);
    osc.stop(ac.currentTime + when + dur);
  } catch {
    // Sound is garnish; a blocked AudioContext never stops the game.
  }
}

export function sfx(name) {
  if (name === 'snap') tone(340, 0.08, 'square', 0.05);
  else if (name === 'drop') tone(180, 0.12, 'sine', 0.08);
  else if (name === 'erase') tone(120, 0.1, 'sawtooth', 0.04);
  else if (name === 'break') tone(90, 0.25, 'triangle', 0.12);
  else if (name === 'win') {
    tone(523, 0.18, 'sine', 0.1);
    tone(659, 0.18, 'sine', 0.1, 0.12);
    tone(784, 0.3, 'sine', 0.1, 0.24);
  }
}

export function unlockAudio() {
  const ac = audioCtx();
  if (ac && ac.state === 'suspended') {
    ac.resume().catch(() => {});
  }
}
