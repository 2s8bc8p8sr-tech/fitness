// Beeps from the Web Audio API (spec §13.4): two short tones, no audio files.
// iOS only allows sound after a user gesture, so unlock() runs on the tap that
// starts a timer. Voice cues arrive with runs (milestone 5).

let ctx = null;

export function unlock() {
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
  } catch { /* not supported */ }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx ??= new AC();
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  // A silent tick inside the gesture fully unlocks output on iOS.
  tone(0, 0.001, 0);
}

function tone(at, length, gain = 0.25, freq = 880) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.frequency.value = freq;
  osc.type = 'sine';
  const t = ctx.currentTime + at;
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(gain, t + 0.01);
  amp.gain.linearRampToValueAtTime(0, t + length);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + length + 0.02);
}

/** The beep: two short tones. */
export function beep(enabled = true) {
  if (!enabled || !ctx) return;
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  tone(0, 0.12, 0.25, 880);
  tone(0.18, 0.12, 0.25, 1175);
}
