export type SoundEffect = 'pop' | 'link' | 'unlink' | 'win' | 'bad' | 'unlock';

type ToneStep = readonly [freq: number, duration: number, type: OscillatorType];

const TONES: Record<SoundEffect, readonly ToneStep[]> = {
  pop: [[520, 0.07, 'sine']],
  link: [
    [660, 0.05, 'triangle'],
    [880, 0.06, 'triangle'],
  ],
  unlink: [[340, 0.06, 'triangle']],
  win: [
    [523, 0.1, 'sine'],
    [659, 0.1, 'sine'],
    [784, 0.1, 'sine'],
    [1047, 0.25, 'sine'],
  ],
  bad: [[160, 0.35, 'sawtooth']],
  unlock: [
    [440, 0.08, 'sine'],
    [660, 0.12, 'sine'],
  ],
};

class AudioController {
  private ctx: AudioContext | null = null;
  private armed = false;
  muted = false;

  arm(): void {
    this.armed = true;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  play(effect: SoundEffect): void {
    if (this.muted || !this.armed) return;
    try {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return;
      this.ctx = this.ctx ?? new AudioCtor();
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }

      const now = this.ctx.currentTime;
      let offset = 0;
      for (const [freq, duration, wave] of TONES[effect]) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = wave;
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.07, now + offset + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + duration);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + duration + 0.02);
        offset += duration * 0.8;
      }
    } catch {
      // Ignore audio errors on restricted devices
    }
  }
}

export const audio = new AudioController();
