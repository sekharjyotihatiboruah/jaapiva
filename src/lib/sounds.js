const preferenceKey = "jaapiva-sounds";
const sounds = {
  notification: [[784, 0, 0.15], [988, 0.12, 0.16]],
  ride_posted: [[523, 0, 0.13], [659, 0.11, 0.14], [784, 0.22, 0.22]],
  request_sent: [[587, 0, 0.09], [784, 0.08, 0.13]],
  request_accepted: [[660, 0, 0.14], [880, 0.1, 0.19], [1047, 0.2, 0.2]],
  ride_started: [[392, 0, 0.13], [523, 0.09, 0.13], [698, 0.18, 0.17]],
  ride_finished: [[784, 0, 0.12], [659, 0.11, 0.13], [523, 0.21, 0.22]],
  ride_completed: [[523, 0, 0.15], [659, 0.13, 0.16], [784, 0.26, 0.18], [1047, 0.4, 0.32], [784, 0.4, 0.28]],
};
let enabled = true;
let audio;

try { enabled = localStorage.getItem(preferenceKey) !== "off"; }
catch { /* The preference is still available for this session. */ }

export function soundsEnabled() {
  return enabled;
}

export function setSoundsEnabled(value) {
  enabled = value;
  try { localStorage.setItem(preferenceKey, value ? "on" : "off"); }
  catch { /* Storage may be disabled. */ }
}

export function unlockSounds() {
  if (!enabled) return;
  try {
    const AudioContext = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioContext) return;
    audio ??= new AudioContext();
    if (audio.state !== "running") audio.resume().catch(() => {});
  } catch { /* The app continues silently when audio is unavailable. */ }
}

export function playSound(name) {
  if (!enabled || audio?.state !== "running" || document.visibilityState !== "visible") return;
  const start = audio.currentTime + 0.015;
  for (const [frequency, delay, duration] of sounds[name] ?? sounds.notification) {
    const at = start + delay;
    const tone = audio.createOscillator();
    const gain = audio.createGain();
    tone.frequency.value = frequency;
    gain.gain.setValueAtTime(0.001, at);
    gain.gain.exponentialRampToValueAtTime(0.085, at + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.001, at + duration);
    tone.connect(gain).connect(audio.destination);
    tone.start(at);
    tone.stop(at + duration);
  }
}
