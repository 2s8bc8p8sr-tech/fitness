// Beeps from the Web Audio API and spoken cues from speechSynthesis (spec
// §13.4), no audio files. iOS only allows sound after a user gesture, so
// unlock() and unlockSpeech() run on the tap that starts a timer or a run.

let ctx = null;
let overMusic = false;

/**
 * iOS lets a web page either sound in silent mode (playback, which can stop
 * other apps' music) or mix with music (ambient, silent in silent mode).
 */
export function configure(settings) {
  overMusic = settings.overMusic;
}

export function unlock() {
  try {
    if (navigator.audioSession) navigator.audioSession.type = overMusic ? 'ambient' : 'playback';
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

/** iOS also uses the state "interrupted", after a call or another app's sound. */
function wake() {
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}

/** The beep: two short tones. */
export function beep(enabled = true) {
  if (!enabled || !ctx) return;
  wake();
  tone(0, 0.12, 0.25, 880);
  tone(0.18, 0.12, 0.25, 1175);
}

/** One short tone, for the last 3 seconds of an interval. */
export function tick(enabled = true) {
  if (!enabled || !ctx) return;
  wake();
  tone(0, 0.08, 0.2, 660);
}

const speech = () => ('speechSynthesis' in window && 'SpeechSynthesisUtterance' in window ? window.speechSynthesis : null);

function utter(text, volume) {
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-US';
  u.volume = volume;
  return u;
}

/** A silent word inside the tap, so later cues are allowed to speak. */
export function unlockSpeech() {
  try { speech()?.speak(utter('ok', 0)); } catch { /* not supported */ }
}

let speakTimer = null;

/** Say a cue, after the beep. A newer cue replaces one that's still waiting. */
export function speak(text, enabled = true, delay = 400) {
  const synth = speech();
  clearTimeout(speakTimer);
  if (!enabled || !synth) return;
  speakTimer = setTimeout(() => {
    synth.cancel();
    synth.speak(utter(text.replaceAll(' — ', ', '), 1));
  }, delay);
}
