class SoundManager {
  private ctx: AudioContext | null = null;
  public muted = false;

  private getCtx(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainVal = 0.14,
    delay = 0,
    endFreq?: number
  ) {
    const ctx = this.getCtx();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playClick() {
    this.tone(520, 0.07, 'triangle', 0.1, 0, 740);
  }

  playZoomOut() {
    // Anime whoosh / power-up sweep
    this.tone(240, 0.18, 'sawtooth', 0.08, 0, 620);
    this.tone(480, 0.12, 'sine', 0.07, 0.04, 300);
  }

  playWrong() {
    // Punchy impact thud + buzz
    this.tone(160, 0.16, 'sawtooth', 0.14, 0, 75);
    this.tone(110, 0.22, 'square', 0.1, 0.05, 55);
  }

  playWin(attempt: 1 | 2 | 3) {
    if (attempt === 1) {
      // Heroic 4-note fanfare for 100 pts!
      this.tone(523.25, 0.12, 'triangle', 0.16, 0);
      this.tone(659.25, 0.12, 'triangle', 0.16, 0.09);
      this.tone(783.99, 0.14, 'triangle', 0.16, 0.18);
      this.tone(1046.5, 0.34, 'square', 0.14, 0.27);
    } else if (attempt === 2) {
      this.tone(440, 0.11, 'triangle', 0.14, 0);
      this.tone(554.37, 0.12, 'triangle', 0.14, 0.09);
      this.tone(659.25, 0.26, 'triangle', 0.15, 0.18);
    } else {
      this.tone(392, 0.12, 'triangle', 0.13, 0);
      this.tone(523.25, 0.24, 'triangle', 0.14, 0.1);
    }
  }

  playFail() {
    this.tone(300, 0.18, 'sawtooth', 0.11, 0, 210);
    this.tone(200, 0.28, 'sawtooth', 0.11, 0.14, 110);
  }

  playFinish() {
    const notes = [523.25, 587.33, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.tone(n, i === notes.length - 1 ? 0.38 : 0.11, 'triangle', 0.14, i * 0.08);
    });
  }
}

export const soundFx = new SoundManager();
