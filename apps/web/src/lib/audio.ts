/**
 * Offline Web Audio API horn & countdown cues for field PA speakers.
 * Zero external audio assets required.
 */
let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playBeep(freq = 880, durationMs = 120, volume = 0.18): void {
  const ctx = getCtx();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(volume, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationMs / 1000);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + durationMs / 1000);
}

/** Bold dual-oscillator airhorn cue for inning start / end / flag pull. */
export function playAirhorn(durationMs = 450, volume = 0.25): void {
  const ctx = getCtx();
  if (!ctx) return;
  const freqs = [245, 312, 490];
  freqs.forEach((f, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = f;
    const perOsc = volume / (idx === 2 ? 2.8 : 2.1);
    gain.gain.setValueAtTime(perOsc, ctx.currentTime);
    gain.gain.setValueAtTime(perOsc, ctx.currentTime + durationMs / 1000 - 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationMs / 1000);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + durationMs / 1000);
  });
}

export function playGoalChime(): void {
  playBeep(660, 120, 0.2);
  setTimeout(() => playBeep(990, 220, 0.22), 110);
}

export function playFoulBuzz(): void {
  playBeep(175, 220, 0.24);
  setTimeout(() => playBeep(145, 260, 0.24), 210);
}
