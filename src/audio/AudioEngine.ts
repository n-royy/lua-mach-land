import type { SanctuaryId, TaizeChant } from '../data/prayers';

/**
 * Procedural Web Audio API Choral Vocal + Organ Engine
 * - 4-part Formant Choir (SATB vowels Ah/Eh/Ee/Oh/Oo) singing the real melody of each Taize chant
 * - Warm Cathedral Church Organ pad + algorithmic stereo reverb
 * - Optional gentle Vietnamese / English sung-cadence vocal lyric guide (Web Speech API)
 * - Tailored nature ambience (rain, mountain wind, distant bells, night stream)
 */

export type VocalLanguageMode = 'vi' | 'en' | 'off';

const CHORD_PROGRESSIONS: Record<string, number[][]> = {
  dm: [
    [146.83, 220.0, 261.63, 329.63, 440.0],
    [116.54, 174.61, 220.0, 293.66, 349.23],
    [130.81, 196.0, 261.63, 329.63, 392.0],
    [110.0, 164.81, 220.0, 261.63, 329.63],
  ],
  f: [
    [174.61, 220.0, 261.63, 329.63, 392.0],
    [146.83, 220.0, 261.63, 349.23, 440.0],
    [116.54, 174.61, 233.08, 293.66, 349.23],
    [130.81, 196.0, 246.94, 293.66, 392.0],
  ],
  am: [
    [110.0, 164.81, 220.0, 261.63, 329.63],
    [130.81, 196.0, 261.63, 329.63, 392.0],
    [146.83, 220.0, 261.63, 329.63, 440.0],
    [164.81, 246.94, 293.66, 329.63, 392.0],
  ],
  gm: [
    [196.0, 233.08, 293.66, 349.23, 440.0],
    [155.56, 196.0, 233.08, 293.66, 392.0],
    [130.81, 196.0, 233.08, 293.66, 349.23],
    [146.83, 220.0, 261.63, 293.66, 349.23],
  ],
};

// Human sung vowel formant frequencies [F1, F2, F3] in Hz
const VOWEL_FORMANTS: Record<'a' | 'e' | 'i' | 'o' | 'u', [number, number, number]> = {
  a: [730, 1090, 2440], // Ah
  e: [530, 1840, 2480], // Eh
  i: [270, 2290, 3010], // Ee
  o: [570, 840, 2410], // Oh
  u: [300, 870, 2240], // Oo
};

const CHIME_NOTES = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

export class TaizeAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private padBus: GainNode | null = null;
  private choirBus: GainNode | null = null;
  private natureBus: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;

  private activePadOscs: { osc: OscillatorNode; gain: GainNode }[] = [];
  private natureSource: AudioBufferSourceNode | null = null;
  private natureFilter: BiquadFilterNode | null = null;

  private chordTimer: number | null = null;
  private chimeTimer: number | null = null;
  private melodyTimers: number[] = [];

  private chordIndex = 0;
  private currentKey: 'dm' | 'f' | 'am' | 'gm' = 'dm';
  private isInitialized = false;
  private isMusicPlaying = false;
  private isNatureEnabled = false;
  private instrumentalOnly = false;
  private vocalLang: VocalLanguageMode = 'vi';
  private volume = 0.58;

  private createReverbImpulse(ctx: AudioContext, duration = 4.6, decay = 2.5): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * duration);
    const impulse = ctx.createBuffer(2, length, sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const t = i / length;
        const env = Math.pow(1 - t, decay);
        data[i] = (Math.random() * 2 - 1) * env * 0.52;
      }
    }
    return impulse;
  }

  private createPinkNoiseBuffer(ctx: AudioContext, seconds = 6): AudioBuffer {
    const length = ctx.sampleRate * seconds;
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const output = buffer.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.04;
        b6 = white * 0.115926;
      }
    }
    return buffer;
  }

  public init(): void {
    if (this.isInitialized && this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(this.volume, ctx.currentTime);
    masterGain.connect(ctx.destination);
    this.masterGain = masterGain;

    const reverb = ctx.createConvolver();
    reverb.buffer = this.createReverbImpulse(ctx, 4.6, 2.5);
    const wetGain = ctx.createGain();
    wetGain.gain.setValueAtTime(0.72, ctx.currentTime);
    reverb.connect(wetGain);
    wetGain.connect(masterGain);
    this.reverbNode = reverb;

    // Organ pad bus
    const padBus = ctx.createGain();
    padBus.gain.setValueAtTime(0.0001, ctx.currentTime);
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.setValueAtTime(620, ctx.currentTime);
    padBus.connect(padFilter);
    padFilter.connect(masterGain);
    padFilter.connect(reverb);
    this.padBus = padBus;

    // Choral formant vocal bus
    const choirBus = ctx.createGain();
    choirBus.gain.setValueAtTime(0.0001, ctx.currentTime);
    choirBus.connect(masterGain);
    choirBus.connect(reverb);
    this.choirBus = choirBus;

    // Nature atmosphere bus
    const natureBus = ctx.createGain();
    natureBus.gain.setValueAtTime(0.0001, ctx.currentTime);
    const natureFilter = ctx.createBiquadFilter();
    natureFilter.type = 'bandpass';
    natureFilter.frequency.setValueAtTime(520, ctx.currentTime);
    natureFilter.Q.setValueAtTime(0.5, ctx.currentTime);
    natureBus.connect(natureFilter);
    natureFilter.connect(masterGain);
    this.natureBus = natureBus;
    this.natureFilter = natureFilter;

    const noiseSource = ctx.createBufferSource();
    noiseSource.buffer = this.createPinkNoiseBuffer(ctx, 7);
    noiseSource.loop = true;
    noiseSource.connect(natureBus);
    noiseSource.start();
    this.natureSource = noiseSource;

    this.isInitialized = true;
  }

  public startMusic(): void {
    this.init();
    if (!this.ctx || !this.padBus || !this.choirBus) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (this.isMusicPlaying) return;
    this.isMusicPlaying = true;

    const now = this.ctx.currentTime;
    this.padBus.gain.cancelScheduledValues(now);
    this.padBus.gain.setTargetAtTime(0.28, now, 1.3);
    this.choirBus.gain.cancelScheduledValues(now);
    this.choirBus.gain.setTargetAtTime(this.instrumentalOnly ? 0.0001 : 0.42, now, 0.9);

    this.playChordStep();
    this.chordTimer = window.setInterval(() => {
      if (this.isMusicPlaying) this.playChordStep();
    }, 9800);

    this.scheduleNextChime();
  }

  public stopMusic(): void {
    this.isMusicPlaying = false;
    this.cancelSpokenVocals();
    this.clearMelodyTimers();

    if (this.ctx && this.padBus && this.choirBus) {
      const now = this.ctx.currentTime;
      this.padBus.gain.cancelScheduledValues(now);
      this.padBus.gain.setTargetAtTime(0.0001, now, 0.65);
      this.choirBus.gain.cancelScheduledValues(now);
      this.choirBus.gain.setTargetAtTime(0.0001, now, 0.5);
    }

    if (this.chordTimer !== null) {
      clearInterval(this.chordTimer);
      this.chordTimer = null;
    }
    if (this.chimeTimer !== null) {
      clearTimeout(this.chimeTimer);
      this.chimeTimer = null;
    }

    this.fadeOutActivePadVoices(1.1);
  }

  public setInstrumentalOnly(enabled: boolean): void {
    this.instrumentalOnly = enabled;
    if (enabled) {
      this.cancelSpokenVocals();
      this.clearMelodyTimers();
    }
    if (this.ctx && this.choirBus && this.isMusicPlaying) {
      const now = this.ctx.currentTime;
      this.choirBus.gain.cancelScheduledValues(now);
      this.choirBus.gain.setTargetAtTime(enabled ? 0.0001 : 0.42, now, 0.6);
    }
  }

  public setVocalLanguage(mode: VocalLanguageMode): void {
    this.vocalLang = mode;
    if (mode === 'off') {
      this.cancelSpokenVocals();
    }
  }

  public setChordKey(key: 'dm' | 'f' | 'am' | 'gm'): void {
    if (this.currentKey === key) return;
    this.currentKey = key;
    this.chordIndex = 0;
    if (this.isMusicPlaying) {
      this.playChordStep();
    }
  }

  /**
   * Sings the active Taize chant phrase using our 4-part Formant Choir synthesizer
   * AND optionally gently intones the Vietnamese or English sung lyric line.
   * Completely silent when instrumentalOnly is enabled (Solo Church).
   */
  public singChantPhrase(chant: TaizeChant, lineIndex: number): void {
    if (!this.isMusicPlaying || this.instrumentalOnly) return;
    this.init();
    if (!this.ctx || !this.choirBus) return;

    const line = chant.lines[lineIndex % chant.lines.length];
    this.clearMelodyTimers();

    // Schedule each sung choir note across ~6.4 seconds
    const noteCount = line.melody.length;
    const stepMs = Math.floor(6200 / Math.max(1, noteCount));

    line.melody.forEach((freq, idx) => {
      const vowel = line.vowels[idx % line.vowels.length];
      const timerId = window.setTimeout(() => {
        if (!this.isMusicPlaying) return;
        this.triggerFormantChoirNote(freq, vowel, stepMs / 1000);
      }, idx * stepMs);
      this.melodyTimers.push(timerId);
    });

    // Gentle sung-cadence spoken/intoned lyric guide (Vietnamese or English only)
    if (this.vocalLang !== 'off' && this.volume > 0.04) {
      const lyricText = this.vocalLang === 'vi' ? line.vietnamese : line.english;
      this.speakGentleChantLine(lyricText, this.vocalLang);
    }
  }

  private triggerFormantChoirNote(
    fundamentalHz: number,
    vowel: 'a' | 'e' | 'i' | 'o' | 'u',
    durationSec: number
  ): void {
    if (!this.ctx || !this.choirBus) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const dur = Math.max(0.75, durationSec * 1.15);
    const formants = VOWEL_FORMANTS[vowel];

    // 3 choral voices: Soprano (lead melody), Alto (soft third/fifth below), Tenor (octave below)
    const voices = [
      { hz: fundamentalHz, gain: 0.14, detune: 0 },
      { hz: fundamentalHz * 1.003, gain: 0.08, detune: 4 },
      { hz: fundamentalHz * 0.5, gain: 0.11, detune: -3 },
    ];

    voices.forEach((v) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(v.hz, now);
      osc.detune.setValueAtTime(v.detune, now);

      // Gentle human choral vibrato LFO
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.setValueAtTime(5.1 + Math.random() * 0.5, now);
      lfoGain.gain.setValueAtTime(2.2, now);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      // Envelope with smooth choral swell
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(v.gain, now + dur * 0.32);
      env.gain.setValueAtTime(v.gain * 0.9, now + dur * 0.72);
      env.gain.exponentialRampToValueAtTime(0.0001, now + dur + 0.35);

      // 3 parallel vowel formant filters (F1, F2, F3)
      formants.forEach((fFreq, fi) => {
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(fFreq, now);
        bp.Q.setValueAtTime(fi === 0 ? 5.5 : fi === 1 ? 8.0 : 10.0, now);

        const fg = ctx.createGain();
        fg.gain.setValueAtTime(fi === 0 ? 0.9 : fi === 1 ? 0.55 : 0.25, now);

        osc.connect(bp);
        bp.connect(fg);
        fg.connect(env);
      });

      env.connect(this.choirBus!);
      osc.start(now);
      lfo.start(now);
      osc.stop(now + dur + 0.45);
      lfo.stop(now + dur + 0.45);
    });
  }

  private speakGentleChantLine(text: string, lang: 'vi' | 'en'): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      const targetPrefix = lang === 'vi' ? 'vi' : 'en';
      utter.lang = lang === 'vi' ? 'vi-VN' : 'en-US';
      utter.rate = lang === 'vi' ? 0.82 : 0.78;
      utter.pitch = 0.96;
      utter.volume = Math.min(0.65, this.volume * 0.75);

      const voices = window.speechSynthesis.getVoices();
      const match = voices.find((v) => v.lang.toLowerCase().startsWith(targetPrefix));
      if (match) utter.voice = match;

      window.speechSynthesis.speak(utter);
    } catch {
      // Speech synthesis may be unavailable in headless environments
    }
  }

  private cancelSpokenVocals(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  private clearMelodyTimers(): void {
    this.melodyTimers.forEach((id) => clearTimeout(id));
    this.melodyTimers = [];
  }

  public setNatureAtmosphere(enabled: boolean, sanctuary: SanctuaryId): void {
    this.init();
    this.isNatureEnabled = enabled;
    if (!this.ctx || !this.natureBus || !this.natureFilter) return;

    this.applySanctuaryFilter(sanctuary);
    const now = this.ctx.currentTime;
    this.natureBus.gain.cancelScheduledValues(now);
    this.natureBus.gain.setTargetAtTime(enabled ? 0.32 : 0.0001, now, 0.9);
  }

  public updateSanctuaryNatureProfile(sanctuary: SanctuaryId): void {
    if (!this.ctx || !this.natureFilter || !this.isNatureEnabled) return;
    this.applySanctuaryFilter(sanctuary);
  }

  private applySanctuaryFilter(sanctuary: SanctuaryId): void {
    if (!this.ctx || !this.natureFilter) return;
    const now = this.ctx.currentTime;
    const freq =
      sanctuary === 'taize'
        ? 560
        : sanctuary === 'rio'
          ? 310
          : sanctuary === 'notredame'
            ? 420
            : 760;
    const q = sanctuary === 'rio' ? 0.95 : 0.48;
    this.natureFilter.frequency.setTargetAtTime(freq, now, 1.0);
    this.natureFilter.Q.setTargetAtTime(q, now, 1.0);
  }

  public setVolume(value: number): void {
    this.volume = Math.max(0, Math.min(1, value));
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.12);
    }
  }

  private fadeOutActivePadVoices(fadeSec = 3.6): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const prev = this.activePadOscs;
    this.activePadOscs = [];
    for (const v of prev) {
      try {
        v.gain.gain.cancelScheduledValues(now);
        v.gain.gain.setValueAtTime(Math.max(v.gain.gain.value, 0.0001), now);
        v.gain.gain.exponentialRampToValueAtTime(0.0001, now + fadeSec);
        v.osc.stop(now + fadeSec + 0.15);
      } catch {
        // ignore
      }
    }
  }

  private playChordStep(): void {
    if (!this.ctx || !this.padBus) return;
    const progression = CHORD_PROGRESSIONS[this.currentKey] || CHORD_PROGRESSIONS.dm;
    const notes = progression[this.chordIndex % progression.length];
    this.chordIndex = (this.chordIndex + 1) % progression.length;

    const now = this.ctx.currentTime;
    this.fadeOutActivePadVoices(3.6);

    const newVoices: { osc: OscillatorNode; gain: GainNode }[] = [];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.padBus) return;
      const osc1 = this.ctx.createOscillator();
      osc1.type = idx === 0 ? 'sine' : 'triangle';
      osc1.frequency.setValueAtTime(freq, now);

      const g1 = this.ctx.createGain();
      const targetAmp = idx === 0 ? 0.15 : 0.075;
      g1.gain.setValueAtTime(0.0001, now);
      g1.gain.linearRampToValueAtTime(targetAmp, now + 3.2);

      osc1.connect(g1);
      g1.connect(this.padBus);
      osc1.start(now);
      newVoices.push({ osc: osc1, gain: g1 });
    });

    this.activePadOscs = newVoices;
  }

  private scheduleNextChime(): void {
    if (!this.isMusicPlaying) return;
    const delayMs = this.instrumentalOnly
      ? 3200 + Math.random() * 2400
      : 5600 + Math.random() * 5400;
    this.chimeTimer = window.setTimeout(() => {
      if (!this.isMusicPlaying) return;
      this.playSoftHarmonicChime();
      this.scheduleNextChime();
    }, delayMs);
  }

  private playSoftHarmonicChime(): void {
    if (!this.ctx || !this.reverbNode || !this.masterGain) return;
    const now = this.ctx.currentTime;

    // In Solo Church instrumental-only mode, play a gentle 2-note harp/bell phrase
    const count = this.instrumentalOnly ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const startAt = now + i * 0.72;
      const freq = CHIME_NOTES[Math.floor(Math.random() * CHIME_NOTES.length)];

      const osc = this.ctx.createOscillator();
      osc.type = i === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, startAt);

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1400, startAt);

      const env = this.ctx.createGain();
      const peak = this.instrumentalOnly ? 0.042 : 0.036;
      env.gain.setValueAtTime(0.0001, startAt);
      env.gain.linearRampToValueAtTime(peak, startAt + 0.12);
      env.gain.exponentialRampToValueAtTime(0.0001, startAt + 4.4);

      osc.connect(lp);
      lp.connect(env);
      env.connect(this.reverbNode);
      env.connect(this.masterGain);
      osc.start(startAt);
      osc.stop(startAt + 4.6);
    }
  }

  public playPrayerChime(): void {
    this.init();
    if (!this.ctx || !this.reverbNode || !this.masterGain) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    const now = this.ctx.currentTime;
    const partials = [
      { freq: 440.0, amp: 0.13, decay: 4.8 },
      { freq: 659.25, amp: 0.07, decay: 4.0 },
      { freq: 880.0, amp: 0.05, decay: 3.2 },
    ];
    partials.forEach((p, i) => {
      if (!this.ctx || !this.reverbNode || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(p.freq, now + i * 0.03);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now + i * 0.03);
      gain.gain.linearRampToValueAtTime(p.amp, now + i * 0.03 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.03 + p.decay);
      osc.connect(gain);
      gain.connect(this.reverbNode);
      gain.connect(this.masterGain);
      osc.start(now + i * 0.03);
      osc.stop(now + i * 0.03 + p.decay + 0.1);
    });
  }

  public playPetSound(species: 'dog' | 'cat'): void {
    this.init();
    if (!this.ctx || !this.masterGain) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    const ctx = this.ctx;
    const now = ctx.currentTime;

    if (species === 'dog') {
      // Two cheerful, soft playful puppy yips
      [0, 0.19].forEach((offset, idx) => {
        const osc = ctx.createOscillator();
        const lp = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const baseF = idx === 0 ? 390 : 450;
        osc.frequency.setValueAtTime(baseF, now + offset);
        osc.frequency.exponentialRampToValueAtTime(baseF * 1.48, now + offset + 0.055);
        osc.frequency.exponentialRampToValueAtTime(baseF * 0.82, now + offset + 0.13);

        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(1400, now + offset);

        gain.gain.setValueAtTime(0.0001, now + offset);
        gain.gain.linearRampToValueAtTime(0.12, now + offset + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.145);

        osc.connect(lp);
        lp.connect(gain);
        gain.connect(this.masterGain!);
        osc.start(now + offset);
        osc.stop(now + offset + 0.16);
      });
    } else {
      // Gentle melodic kitten meow / trill
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(560, now);
      osc.frequency.exponentialRampToValueAtTime(790, now + 0.12);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.34);

      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1600, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.095, now + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);

      osc.connect(lp);
      lp.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.38);
    }
  }

  public dispose(): void {
    this.stopMusic();
    if (this.natureSource) {
      try {
        this.natureSource.stop();
        this.natureSource.disconnect();
      } catch {
        // ignore
      }
      this.natureSource = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.isInitialized = false;
  }
}
