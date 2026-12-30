import type { AudioSettings, BeatTheme } from './types';

class TrapAudioEngine {
  private ctx: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private loopTimer: number | null = null;
  private ambienceTimer: number | null = null;
  private ambienceActive = false;
  private stepIndex = 0;
  private settings: AudioSettings = {
    beatTheme: 'trap',
    musicVolume: 0.35,
    sfxVolume: 0.55,
  };
  private unlocked = false;

  public configure(settings: AudioSettings) {
    const prevTheme = this.settings.beatTheme;
    this.settings = { ...settings };
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(
        settings.beatTheme === 'off' ? 0 : settings.musicVolume * 0.55,
        this.ctx.currentTime,
        0.04
      );
    }
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(settings.sfxVolume * 0.65, this.ctx.currentTime, 0.04);
    }
    if (prevTheme !== settings.beatTheme && this.unlocked) {
      this.restartBeat();
    }
  }

  public unlock() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain.gain.value = this.settings.beatTheme === 'off' ? 0 : this.settings.musicVolume * 0.55;
      this.sfxGain.gain.value = this.settings.sfxVolume * 0.65;
      this.musicGain.connect(this.ctx.destination);
      this.sfxGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.unlocked = true;
    this.restartBeat();
  }

  private restartBeat() {
    if (this.loopTimer !== null) {
      window.clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
    if (!this.unlocked || this.settings.beatTheme === 'off' || !this.ctx) return;
    this.stepIndex = 0;
    const bpmMap: Record<Exclude<BeatTheme, 'off'>, number> = {
      chill: 85,
      lofi_synth: 94,
      trap: 116,
      night: 132,
    };
    const bpm = bpmMap[this.settings.beatTheme];
    const sixteenthMs = (60 / bpm / 4) * 1000;
    this.loopTimer = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || this.settings.beatTheme === 'off') return;
      const cycle = this.settings.beatTheme === 'lofi_synth' ? 32 : 16;
      this.playBeatStep(this.settings.beatTheme, this.stepIndex % cycle);
      this.stepIndex += 1;
    }, sixteenthMs);
  }

  public stopBeat() {
    if (this.loopTimer !== null) {
      window.clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
  }

  public startHubAmbience() {
    this.ambienceActive = true;
    this.scheduleNextAmbience(1200);
  }

  public stopHubAmbience() {
    this.ambienceActive = false;
    if (this.ambienceTimer !== null) {
      window.clearTimeout(this.ambienceTimer);
      this.ambienceTimer = null;
    }
  }

  public triggerHubAmbienceSample() {
    this.unlock();
    if (this.ctx && this.ctx.state === 'running' && this.settings.sfxVolume > 0.02) {
      this.playRandomHubAmbience();
    }
  }

  private scheduleNextAmbience(delayMs?: number) {
    if (this.ambienceTimer !== null) {
      window.clearTimeout(this.ambienceTimer);
      this.ambienceTimer = null;
    }
    if (!this.ambienceActive || typeof window === 'undefined') return;
    const wait = delayMs ?? 4000 + Math.random() * 4500;
    this.ambienceTimer = window.setTimeout(() => {
      if (!this.ambienceActive) return;
      if (this.unlocked && this.ctx && this.ctx.state === 'running' && this.settings.sfxVolume > 0.02) {
        this.playRandomHubAmbience();
      }
      this.scheduleNextAmbience();
    }, wait);
  }

  private playRandomHubAmbience() {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const roll = Math.random();
    if (roll < 0.38) {
      // Metallic rattling shopping cart wheels + squeak on cobblestones
      for (let i = 0; i < 6; i++) {
        this.noiseBurst(t + i * 0.085, 0.06, 2100 + Math.random() * 900, 0.08);
      }
      this.tone(t + 0.14, 1480, 1780, 0.16, 'sine', 0.045);
      this.tone(t + 0.36, 1620, 1340, 0.14, 'sine', 0.035);
    } else if (roll < 0.72) {
      // Stray dog barking twice ("hau hau!") near the store entrance
      this.tone(t, 280, 440, 0.06, 'sawtooth', 0.09);
      this.tone(t + 0.055, 440, 180, 0.09, 'sawtooth', 0.08);
      this.noiseBurst(t + 0.02, 0.08, 950, 0.07);
      // Second bark
      this.tone(t + 0.24, 300, 465, 0.06, 'sawtooth', 0.085);
      this.tone(t + 0.295, 465, 190, 0.1, 'sawtooth', 0.07);
      this.noiseBurst(t + 0.26, 0.08, 980, 0.06);
    } else if (roll < 0.9) {
      // Discount store sliding door ding-dong chime
      this.tone(t, 880, 880, 0.22, 'sine', 0.065);
      this.tone(t + 0.18, 659.25, 659.25, 0.32, 'sine', 0.06);
    } else {
      // Quick street pigeon coo & wing flutter
      this.tone(t, 360, 410, 0.12, 'triangle', 0.045);
      this.tone(t + 0.14, 405, 335, 0.14, 'triangle', 0.04);
      this.noiseBurst(t + 0.08, 0.16, 1200, 0.04);
    }
  }

  private playBeatStep(theme: Exclude<BeatTheme, 'off'>, step: number) {
    if (!this.ctx || !this.musicGain) return;
    const t = this.ctx.currentTime;

    if (theme === 'chill') {
      // Lo-fi chill boom-bap
      if (step === 0 || step === 7 || step === 10) this.kick(t, 0.45, 95);
      if (step === 4 || step === 12) this.snare(t, 0.25);
      if (step % 2 === 0) this.hat(t, step % 4 === 2 ? 0.1 : 0.05);
      if (step === 0 || step === 8) {
        const note = step === 0 ? 110 : 98;
        this.synthBass(t, note, 0.55, 0.16);
      }
      if (step === 0 || step === 6 || step === 12) {
        const chords = [220, 261.6, 196];
        this.padNote(t, chords[(step / 6) % chords.length | 0], 0.35, 0.055);
      }
    } else if (theme === 'lofi_synth') {
      // Warm dusty Lo-fi Synthwave (94 BPM, 2-bar lush chord progression)
      const barStep = step % 16;
      const bar = step < 16 ? 0 : 1;

      // Laid-back dusty drums
      if (barStep === 0 || barStep === 7 || barStep === 10 || (bar === 1 && barStep === 14)) {
        this.kick(t, 0.42, 88);
      }
      if (barStep === 4 || barStep === 12) {
        this.snare(t, 0.22);
      }
      if (barStep % 2 === 0) {
        this.hat(t, barStep % 4 === 2 ? 0.075 : 0.038);
      }
      // Subtle vinyl crackle flick
      if (Math.random() < 0.22) {
        this.hat(t, 0.018);
      }

      // Lush Rhodes/analog synth chords every 8 steps (Am7 -> Fmaj7 -> Dm7 -> Em7)
      if (step === 0 || step === 8 || step === 16 || step === 24) {
        const chordBank: number[][] = [
          [220.0, 261.63, 329.63, 392.0], // Am7
          [174.61, 220.0, 261.63, 329.63], // Fmaj7
          [146.83, 174.61, 220.0, 261.63], // Dm7
          [164.81, 196.0, 246.94, 293.66], // Em7
        ];
        const bassBank = [55.0, 43.65, 36.71, 41.2];
        const idx = step / 8;
        this.synthBass(t, bassBank[idx], 0.95, 0.19);
        chordBank[idx].forEach((freq, i) => {
          this.warmChordNote(t + i * 0.022, freq, 1.12, 0.034);
        });
      }

      // Dreamy filtered synth arpeggio shimmer
      const arpNotes = [
        440, 523.25, 659.25, 587.33,
        523.25, 440, 392.0, 493.88,
      ];
      if (step % 4 === 2) {
        this.warmLead(t, arpNotes[(step / 4) | 0], 0.36, 0.042);
      }
    } else if (theme === 'trap') {
      // Trzepak Trap 808s & rolling hi-hats
      if (step === 0 || step === 6 || step === 10 || step === 14) {
        this.kick(t, 0.52, step === 0 ? 115 : 85);
      }
      if (step === 4 || step === 12) this.snare(t, 0.32);
      if (step % 2 === 0 || step === 11 || step === 13 || step === 15) {
        this.hat(t, step >= 11 ? 0.11 : 0.06);
      }
      const bassPattern: Record<number, number> = { 0: 55, 6: 65.4, 10: 49, 14: 61.7 };
      if (bassPattern[step]) {
        this.synthBass(t, bassPattern[step], 0.36, 0.22);
      }
      const leadPattern: Record<number, number> = { 2: 440, 5: 523.25, 9: 392, 13: 493.88 };
      if (leadPattern[step]) {
        this.pluck(t, leadPattern[step], 0.14, 0.05);
      }
    } else {
      // Night bass phonk-ish pulse
      if (step === 0 || step === 4 || step === 8 || step === 12 || step === 15) {
        this.kick(t, 0.55, 105);
      }
      if (step === 4 || step === 12) this.snare(t, 0.35);
      this.hat(t, step % 2 === 1 ? 0.09 : 0.04);
      const bassNotes = [49, 49, 55, 55, 43.65, 43.65, 58.27, 51.91];
      if (step % 2 === 0) {
        this.synthBass(t, bassNotes[(step / 2) % bassNotes.length], 0.2, 0.24);
      }
      if (step === 2 || step === 6 || step === 10 || step === 14) {
        const bellNotes = [392, 466.16, 349.23, 392];
        this.pluck(t, bellNotes[((step - 2) / 4) % bellNotes.length], 0.12, 0.06);
      }
    }
  }

  private kick(t: number, gainVal: number, startFreq: number) {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, t);
    osc.frequency.exponentialRampToValueAtTime(32, t + 0.14);
    g.gain.setValueAtTime(gainVal, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + 0.19);
  }

  private snare(t: number, gainVal: number) {
    if (!this.ctx || !this.musicGain) return;
    const bufferSize = this.ctx.sampleRate * 0.1;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1100;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainVal, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    noise.connect(filter);
    filter.connect(g);
    g.connect(this.musicGain);
    noise.start(t);
  }

  private hat(t: number, gainVal: number) {
    if (!this.ctx || !this.musicGain) return;
    const bufferSize = this.ctx.sampleRate * 0.035;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 5600;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainVal, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
    noise.connect(filter);
    filter.connect(g);
    g.connect(this.musicGain);
    noise.start(t);
  }

  private synthBass(t: number, freq: number, dur: number, gainVal: number) {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    filter.type = 'lowpass';
    filter.frequency.value = 280;
    g.gain.setValueAtTime(gainVal, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private padNote(t: number, freq: number, dur: number, gainVal: number) {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(gainVal, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private pluck(t: number, freq: number, dur: number, gainVal: number) {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, t);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1400;
    g.gain.setValueAtTime(gainVal, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private warmChordNote(t: number, freq: number, dur: number, gainVal: number) {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc2.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    osc2.frequency.setValueAtTime(freq * 1.004, t);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(920, t);
    filter.frequency.exponentialRampToValueAtTime(420, t + dur);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(gainVal, t + 0.06);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc2.start(t);
    osc.stop(t + dur + 0.04);
    osc2.stop(t + dur + 0.04);
  }

  private warmLead(t: number, freq: number, dur: number, gainVal: number) {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.992, t + dur);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1450, t);
    filter.frequency.exponentialRampToValueAtTime(500, t + dur);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(gainVal, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  public sfx(
    kind:
      | 'click'
      | 'hit'
      | 'heavy'
      | 'crit'
      | 'dual_hit'
      | 'dual_combo'
      | 'metal'
      | 'glass'
      | 'taser'
      | 'radio'
      | 'miss'
      | 'shout'
      | 'throw'
      | 'beast'
      | 'bite'
      | 'cash'
      | 'pawn_buy'
      | 'vending_buy'
      | 'level_up'
      | 'rest'
      | 'stun'
      | 'siren'
      | 'win'
      | 'lose'
  ) {
    if (this.settings.sfxVolume <= 0.01) return;
    if (!this.ctx || !this.sfxGain) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    const t = this.ctx.currentTime;

    switch (kind) {
      case 'click': {
        this.tone(t, 420, 560, 0.06, 'square', 0.14);
        break;
      }
      case 'hit': {
        this.tone(t, 190, 58, 0.11, 'sawtooth', 0.35);
        this.noiseBurst(t, 0.06, 900, 0.25);
        break;
      }
      case 'heavy': {
        this.tone(t, 150, 38, 0.22, 'sawtooth', 0.48);
        this.noiseBurst(t, 0.14, 650, 0.35);
        break;
      }
      case 'crit': {
        this.tone(t, 220, 42, 0.24, 'sawtooth', 0.52);
        this.tone(t, 920, 260, 0.14, 'square', 0.24);
        this.noiseBurst(t, 0.16, 1200, 0.42);
        this.tone(t + 0.04, 1320, 660, 0.12, 'triangle', 0.26);
        break;
      }
      case 'dual_hit': {
        this.tone(t, 320, 105, 0.08, 'sawtooth', 0.34);
        this.tone(t + 0.05, 520, 190, 0.09, 'square', 0.24);
        this.noiseBurst(t, 0.06, 1850, 0.28);
        break;
      }
      case 'dual_combo': {
        this.tone(t, 260, 95, 0.08, 'sawtooth', 0.36);
        this.tone(t + 0.07, 420, 110, 0.09, 'sawtooth', 0.4);
        this.tone(t + 0.14, 680, 180, 0.14, 'square', 0.3);
        this.noiseBurst(t + 0.04, 0.12, 2200, 0.34);
        break;
      }
      case 'metal': {
        this.tone(t, 640, 280, 0.15, 'square', 0.26);
        this.tone(t + 0.01, 1240, 740, 0.18, 'triangle', 0.22);
        this.noiseBurst(t, 0.08, 2400, 0.28);
        break;
      }
      case 'glass': {
        this.tone(t, 1650, 620, 0.09, 'triangle', 0.22);
        this.tone(t + 0.025, 2280, 920, 0.08, 'sine', 0.18);
        this.noiseBurst(t, 0.11, 3800, 0.32);
        break;
      }
      case 'taser': {
        this.tone(t, 180, 920, 0.06, 'sawtooth', 0.28);
        this.tone(t + 0.05, 960, 240, 0.07, 'square', 0.24);
        this.tone(t + 0.11, 210, 1120, 0.08, 'sawtooth', 0.26);
        this.noiseBurst(t, 0.18, 3100, 0.26);
        break;
      }
      case 'radio': {
        this.noiseBurst(t, 0.06, 2600, 0.22);
        this.tone(t + 0.05, 1180, 1180, 0.05, 'square', 0.18);
        this.tone(t + 0.12, 1480, 1480, 0.07, 'square', 0.18);
        this.noiseBurst(t + 0.2, 0.08, 2400, 0.18);
        break;
      }
      case 'miss': {
        this.noiseBurst(t, 0.13, 1900, 0.22);
        this.tone(t, 520, 210, 0.12, 'sine', 0.12);
        break;
      }
      case 'shout': {
        this.tone(t, 260, 620, 0.14, 'sawtooth', 0.24);
        this.tone(t + 0.08, 620, 310, 0.18, 'square', 0.2);
        break;
      }
      case 'throw': {
        this.tone(t, 760, 290, 0.14, 'triangle', 0.24);
        break;
      }
      case 'beast': {
        this.tone(t, 320, 740, 0.12, 'sawtooth', 0.26);
        this.tone(t + 0.1, 740, 960, 0.16, 'triangle', 0.22);
        break;
      }
      case 'bite': {
        this.tone(t, 420, 120, 0.09, 'sawtooth', 0.32);
        this.noiseBurst(t + 0.02, 0.06, 1400, 0.26);
        break;
      }
      case 'cash': {
        this.tone(t, 780, 780, 0.07, 'triangle', 0.28);
        this.tone(t + 0.07, 1175, 1175, 0.16, 'triangle', 0.28);
        break;
      }
      case 'pawn_buy': {
        // Mechanical Lombard cash register clink + brass bell ka-ching
        this.noiseBurst(t, 0.05, 2200, 0.24);
        this.tone(t + 0.01, 520, 460, 0.06, 'square', 0.16);
        this.tone(t + 0.07, 1318.5, 1318.5, 0.22, 'sine', 0.24);
        this.tone(t + 0.07, 1975.5, 1975.5, 0.18, 'triangle', 0.18);
        this.tone(t + 0.13, 1567.98, 1567.98, 0.28, 'sine', 0.22);
        break;
      }
      case 'vending_buy': {
        // Vending machine servo whirr + can drop thunk + fizzy pop
        this.tone(t, 160, 210, 0.11, 'sawtooth', 0.12);
        this.tone(t + 0.13, 155, 62, 0.09, 'triangle', 0.34);
        this.noiseBurst(t + 0.13, 0.07, 980, 0.24);
        this.tone(t + 0.23, 280, 120, 0.06, 'square', 0.14);
        this.noiseBurst(t + 0.29, 0.14, 4200, 0.16);
        break;
      }
      case 'level_up': {
        // Unique triumphant arcade level-up fanfare with sparkle chord
        const arp = [523.25, 659.25, 783.99, 1046.5, 1318.5];
        arp.forEach((n, idx) => {
          this.tone(t + idx * 0.075, n, n * 1.005, 0.18, 'triangle', 0.26);
          this.tone(t + idx * 0.075, n * 2, n * 2, 0.09, 'sine', 0.1);
        });
        const end = t + 0.38;
        this.tone(end, 523.25, 523.25, 0.42, 'triangle', 0.18);
        this.tone(end, 659.25, 659.25, 0.42, 'triangle', 0.16);
        this.tone(end, 1046.5, 1046.5, 0.46, 'sine', 0.22);
        this.tone(end, 1567.98, 1567.98, 0.48, 'sine', 0.16);
        break;
      }
      case 'rest': {
        this.tone(t, 280, 440, 0.16, 'sine', 0.2);
        this.tone(t + 0.14, 440, 587, 0.22, 'sine', 0.2);
        break;
      }
      case 'stun': {
        this.tone(t, 880, 440, 0.1, 'square', 0.22);
        this.tone(t + 0.11, 660, 330, 0.14, 'square', 0.2);
        break;
      }
      case 'siren': {
        this.tone(t, 640, 920, 0.22, 'sawtooth', 0.22);
        this.tone(t + 0.22, 920, 640, 0.22, 'sawtooth', 0.22);
        break;
      }
      case 'win': {
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((n, idx) => this.tone(t + idx * 0.09, n, n, 0.16, 'triangle', 0.28));
        break;
      }
      case 'lose': {
        const notes = [293.66, 261.63, 233.08, 196.0];
        notes.forEach((n, idx) => this.tone(t + idx * 0.14, n, n * 0.96, 0.2, 'sawtooth', 0.24));
        break;
      }
    }
  }

  private tone(
    t: number,
    f1: number,
    f2: number,
    dur: number,
    type: OscillatorType,
    gainVal: number
  ) {
    if (!this.ctx || !this.sfxGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f1, t);
    if (f1 !== f2) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
    }
    g.gain.setValueAtTime(gainVal, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private noiseBurst(t: number, dur: number, cutoff: number, gainVal: number) {
    if (!this.ctx || !this.sfxGain) return;
    const bufferSize = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = cutoff;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainVal, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    noise.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    noise.start(t);
  }
}

export const audioEngine = new TrapAudioEngine();
