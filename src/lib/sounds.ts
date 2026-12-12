let audioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioContextClass =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextClass) return null;
  audioContext ??= new AudioContextClass();
  return audioContext;
}

function playNote(context: AudioContext, frequency: number, startAt: number, duration: number, peakGain: number) {
  const oscillator = context.createOscillator();
  const gain = context.createGain();

  oscillator.type = 'sine';
  oscillator.frequency.setValueAtTime(frequency, startAt);

  // Fast attack and a soft exponential tail, like a small bell.
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.exponentialRampToValueAtTime(peakGain, startAt + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);

  oscillator.connect(gain).connect(context.destination);
  oscillator.start(startAt);
  oscillator.stop(startAt + duration + 0.05);
}

/** Plays a short, soft two-note chime (A5 then E6). Fails silently. */
export async function playTimeUpChime() {
  try {
    const context = getAudioContext();
    if (!context) return;
    if (context.state === 'suspended') await context.resume();

    const now = context.currentTime + 0.02;
    playNote(context, 880, now, 0.45, 0.12);
    playNote(context, 1318.51, now + 0.13, 0.6, 0.1);
  } catch {
    // Audio is a nice-to-have; ignore autoplay or device errors.
  }
}
