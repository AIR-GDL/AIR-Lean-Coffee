/**
 * A small generated soundtrack for Wrapped: warm chords, a soft arpeggio and
 * a lo-fi beat at 88 BPM, built with the Web Audio API so no audio files or
 * licenses are involved. It can also feed a MediaStream for video export.
 */

const BPM = 88;
const BEAT = 60 / BPM;
const BAR = BEAT * 4;
const LOOKAHEAD_MS = 50;
const SCHEDULE_AHEAD = 0.25;
const MASTER_VOLUME = 0.32;

// Fmaj9 → Em7 → Dm9 → Cmaj7, as MIDI notes.
const CHORDS = [
  [53, 57, 60, 64, 67],
  [52, 55, 59, 62, 67],
  [50, 53, 57, 60, 64],
  [48, 52, 55, 59, 64],
];
const BASS = [41, 40, 38, 36];
const ARPEGGIO = [0, 2, 4, 3, 1, 3, 4, 2];
const STEPS_PER_BAR = 8;
const STEPS_PER_LOOP = STEPS_PER_BAR * CHORDS.length;

const midiToHz = (note: number) => 440 * 2 ** ((note - 69) / 12);

export class WrappedMusic {
  private readonly context: AudioContext;
  private readonly master: GainNode;
  private readonly filter: BiquadFilterNode;
  private readonly noise: AudioBuffer;
  private streamDestination: MediaStreamAudioDestinationNode | null = null;
  private timer: number | null = null;
  private nextStepTime = 0;
  private step = 0;
  private isMuted = false;

  /** `isSilent` keeps the music off the speakers, for recording only. */
  constructor({ isSilent = false }: { isSilent?: boolean } = {}) {
    const AudioContextClass =
      window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.context = new AudioContextClass();
    this.filter = this.context.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 2600;
    this.master = this.context.createGain();
    this.master.gain.value = 0;
    this.filter.connect(this.master);
    if (!isSilent) this.master.connect(this.context.destination);
    this.noise = this.createNoise();
  }

  /** A stream with the soundtrack, for MediaRecorder. */
  getStream(): MediaStream {
    if (!this.streamDestination) {
      this.streamDestination = this.context.createMediaStreamDestination();
      this.master.connect(this.streamDestination);
    }
    return this.streamDestination.stream;
  }

  async start() {
    if (this.context.state === 'suspended') await this.context.resume();
    if (this.timer !== null) return;
    this.step = 0;
    this.nextStepTime = this.context.currentTime + 0.05;
    this.fadeTo(this.isMuted ? 0 : MASTER_VOLUME, 1.2);
    this.timer = window.setInterval(() => this.schedule(), LOOKAHEAD_MS);
  }

  stop(fadeSeconds = 0.6) {
    this.fadeTo(0, fadeSeconds);
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }

  setMuted(isMuted: boolean) {
    this.isMuted = isMuted;
    if (this.timer !== null) this.fadeTo(isMuted ? 0 : MASTER_VOLUME, 0.3);
  }

  async close() {
    this.stop(0.2);
    await new Promise((resolve) => setTimeout(resolve, 250));
    await this.context.close().catch(() => undefined);
  }

  private fadeTo(value: number, seconds: number) {
    const now = this.context.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(this.master.gain.value, now);
    this.master.gain.linearRampToValueAtTime(value, now + seconds);
  }

  private schedule() {
    while (this.nextStepTime < this.context.currentTime + SCHEDULE_AHEAD) {
      this.playStep(this.step, this.nextStepTime);
      this.nextStepTime += BEAT / 2;
      this.step = (this.step + 1) % STEPS_PER_LOOP;
    }
  }

  /** One eighth note. 8 steps per bar, 4 bars per loop. */
  private playStep(step: number, time: number) {
    const bar = Math.floor(step / STEPS_PER_BAR) % CHORDS.length;
    const eighth = step % STEPS_PER_BAR;
    const chord = CHORDS[bar];

    if (eighth === 0) {
      chord.forEach((note) => this.pad(midiToHz(note), time, BAR * 0.98));
      this.bass(midiToHz(BASS[bar]), time, BEAT * 1.6);
    }
    if (eighth === 5) this.bass(midiToHz(BASS[bar] + 7), time, BEAT * 0.6);

    this.pluck(midiToHz(chord[ARPEGGIO[eighth]] + 12), time);

    if (eighth === 0 || eighth === 3 || eighth === 5) this.kick(time);
    if (eighth === 2 || eighth === 6) this.snare(time);
    this.hat(time, eighth % 2 === 1 ? 0.05 : 0.025);
  }

  private envelope(gain: GainNode, time: number, peak: number, attack: number, release: number) {
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(peak, time + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + attack + release);
  }

  private pad(frequency: number, time: number, duration: number) {
    [-6, 6].forEach((detune) => {
      const osc = this.context.createOscillator();
      const gain = this.context.createGain();
      osc.type = 'triangle';
      osc.frequency.value = frequency;
      osc.detune.value = detune;
      this.envelope(gain, time, 0.035, 0.6, duration - 0.6);
      osc.connect(gain).connect(this.filter);
      osc.start(time);
      osc.stop(time + duration + 0.1);
    });
  }

  private pluck(frequency: number, time: number) {
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = 'sine';
    osc.frequency.value = frequency;
    this.envelope(gain, time, 0.06, 0.01, 0.35);
    osc.connect(gain).connect(this.filter);
    osc.start(time);
    osc.stop(time + 0.4);
  }

  private bass(frequency: number, time: number, duration: number) {
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = 'sine';
    osc.frequency.value = frequency;
    this.envelope(gain, time, 0.22, 0.02, duration);
    osc.connect(gain).connect(this.master);
    osc.start(time);
    osc.stop(time + duration + 0.05);
  }

  private kick(time: number) {
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.frequency.setValueAtTime(140, time);
    osc.frequency.exponentialRampToValueAtTime(45, time + 0.18);
    this.envelope(gain, time, 0.5, 0.005, 0.22);
    osc.connect(gain).connect(this.master);
    osc.start(time);
    osc.stop(time + 0.3);
  }

  private snare(time: number) {
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const gain = this.context.createGain();
    source.buffer = this.noise;
    filter.type = 'bandpass';
    filter.frequency.value = 1800;
    this.envelope(gain, time, 0.12, 0.004, 0.16);
    source.connect(filter).connect(gain).connect(this.master);
    source.start(time);
    source.stop(time + 0.2);
  }

  private hat(time: number, peak: number) {
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const gain = this.context.createGain();
    source.buffer = this.noise;
    filter.type = 'highpass';
    filter.frequency.value = 7000;
    this.envelope(gain, time, peak, 0.002, 0.05);
    source.connect(filter).connect(gain).connect(this.master);
    source.start(time);
    source.stop(time + 0.08);
  }

  private createNoise() {
    const buffer = this.context.createBuffer(1, this.context.sampleRate * 0.5, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    return buffer;
  }
}
