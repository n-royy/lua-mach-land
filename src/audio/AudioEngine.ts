import type { SanctuaryId, TaizeChant } from '../data/prayers';
import { getVietnamTimePhase, type VietnamTimePhase } from '../three/dayNightCycle';

/**
 * Procedural Web Audio API Church Music + Time-of-Day Outdoor Courtyard Nature Engine
 * - Outdoor Hub Courtyard Ambience (ngoài sảnh — tự động đổi theo thời gian thực):
 *   * Buổi sáng (morning): Tiếng chim líu lo trong trẻo + làn gió sớm nhẹ
 *   * Buổi trưa (noon): Tiếng gió thổi thoáng đãng + lá cây xào xạt nắng trưa
 *   * Buổi chiều (afternoon): Tiếng gió êm ả, dịu nhẹ, trầm ấm
 *   * Buổi tối (night): Gió đêm êm dịu + tiếng nước suối/hồ khẽ róc rách + chuông gió trầm ấm du dương
 * - Inside Church / Sanctuary Music (chỉ khi vô nhà thờ):
 *   1. Warm Cathedral Church Organ pad + algorithmic stereo reverb
 *   2. 4-part Formant Choir (SATB vowels) + optional sung lyric guide in Community Prayer
 *   3. Delicate harmonic sanctuary chimes
 * - Mobile-first iOS Safari & Android Chrome audio unlock:
 *   - navigator.audioSession.type = 'playback' + inline silent WAV unlock + suspended/interrupted recovery
 */

export type VocalLanguageMode = 'vi' | 'en' | 'off';
export type HubTimePhase = VietnamTimePhase['phase'];

// Minimal valid 44-byte silent 8kHz mono PCM WAV data URI to wake iOS WebKit playback session
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

const CHORD_PROGRESSIONS: Record<string, number[][]> = {
  dm: [
    [146.83, 220.0, 293.66, 329.63, 440.0, 523.25],
    [116.54, 174.61, 220.0, 293.66, 349.23, 440.0],
    [130.81, 196.0, 261.63, 329.63, 392.0, 523.25],
    [110.0, 164.81, 220.0, 261.63, 329.63, 440.0],
  ],
  f: [
    [174.61, 220.0, 261.63, 329.63, 392.0, 523.25],
    [146.83, 220.0, 261.63, 349.23, 440.0, 523.25],
    [116.54, 174.61, 233.08, 293.66, 349.23, 466.16],
    [130.81, 196.0, 246.94, 293.66, 392.0, 523.25],
  ],
  am: [
    [110.0, 164.81, 220.0, 261.63, 329.63, 440.0],
    [130.81, 196.0, 261.63, 329.63, 392.0, 523.25],
    [146.83, 220.0, 261.63, 329.63, 440.0, 523.25],
    [164.81, 246.94, 293.66, 329.63, 392.0, 493.88],
  ],
  gm: [
    [196.0, 233.08, 293.66, 349.23, 440.0, 587.33],
    [155.56, 196.0, 233.08, 293.66, 392.0, 466.16],
    [130.81, 196.0, 233.08, 293.66, 349.23, 523.25],
    [146.83, 220.0, 261.63, 293.66, 349.23, 440.0],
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

function isTouchMobileDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(pointer: coarse)').matches ||
    /iPhone|iPad|iPod|Android/i.test(navigator.userAgent)
  );
}

export class TaizeAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private padBus: GainNode | null = null;
  private choirBus: GainNode | null = null;
  private natureBus: GainNode | null = null;
  private hubAmbienceBus: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;

  private activePadOscs: { osc: OscillatorNode; gain: GainNode }[] = [];
  private natureSource: AudioBufferSourceNode | null = null;
  private natureFilter: BiquadFilterNode | null = null;

  // Outdoor Hub Courtyard Wind + Rustling Leaves + Evening Cicadas continuous nodes
  private hubWindSource: AudioBufferSourceNode | null = null;
  private hubWindFilter: BiquadFilterNode | null = null;
  private hubWindGain: GainNode | null = null;
  private hubWindFreqLfo: OscillatorNode | null = null;
  private hubWindFreqDepth: GainNode | null = null;
  private hubWindAmpLfo: OscillatorNode | null = null;
  private hubWindAmpDepth: GainNode | null = null;

  private hubLeavesSource: AudioBufferSourceNode | null = null;
  private hubLeavesFilter: BiquadFilterNode | null = null;
  private hubLeavesGain: GainNode | null = null;

  // Layer 3: Nighttime ultra-soothing tranquil water murmur (nước hồ khẽ róc rách êm dịu)
  private hubNightWaterSource: AudioBufferSourceNode | null = null;
  private hubNightWaterBus: GainNode | null = null;
  private hubLfoOscs: OscillatorNode[] = [];

  private htmlUnlockAudio: HTMLAudioElement | null = null;
  private htmlSessionUnlocked = false;
  private pendingPrayerChime = false;
  private needsChordRefresh = false;

  private chordTimer: number | null = null;
  private chimeTimer: number | null = null;
  private birdTimer: number | null = null;
  private nightChimeTimer: number | null = null;
  private phaseCheckTimer: number | null = null;
  private melodyTimers: number[] = [];

  private chordIndex = 0;
  private currentKey: 'dm' | 'f' | 'am' | 'gm' = 'dm';
  private hubTimePhase: HubTimePhase = getVietnamTimePhase().phase;
  private isInitialized = false;
  private isMusicPlaying = false;
  private isNatureEnabled = false;
  private isHubAmbienceActive = false;
  private instrumentalOnly = false;
  private vocalLang: VocalLanguageMode = 'vi';
  private volume = 0.78;

  private isContextBlocked(): boolean {
    if (!this.ctx) return true;
    const st = this.ctx.state as string;
    return st === 'suspended' || st === 'interrupted';
  }

  private configureIosPlaybackSession(): void {
    if (typeof navigator !== 'undefined') {
      const navWithSession = navigator as Navigator & {
        audioSession?: { type: string };
      };
      if (navWithSession.audioSession) {
        try {
          navWithSession.audioSession.type = 'playback';
        } catch {
          // ignore unsupported browser restrictions
        }
      }
    }

    if (!this.htmlSessionUnlocked && typeof window !== 'undefined') {
      try {
        if (!this.htmlUnlockAudio) {
          const el = new Audio(SILENT_WAV_DATA_URI);
          el.setAttribute('playsinline', '');
          el.setAttribute('webkit-playsinline', '');
          el.preload = 'auto';
          el.volume = 0.01;
          this.htmlUnlockAudio = el;
        }
        const p = this.htmlUnlockAudio.play();
        if (p && typeof p.then === 'function') {
          p.then(() => {
            this.htmlSessionUnlocked = true;
          }).catch(() => {
            // Retries automatically on next user gesture
          });
        } else {
          this.htmlSessionUnlocked = true;
        }
      } catch {
        // ignore
      }
    }
  }

  private playSilentWebAudioKick(ctx: AudioContext): void {
    try {
      const buf = ctx.createBuffer(1, 1, ctx.sampleRate);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(0);
    } catch {
      // ignore
    }
  }

  private handleContextRunning(): void {
    if (!this.ctx || this.isContextBlocked()) return;
    const now = this.ctx.currentTime;

    if (this.masterGain) {
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.volume, now, 0.06);
    }

    if (this.isMusicPlaying && this.padBus && this.choirBus) {
      this.padBus.gain.cancelScheduledValues(now);
      this.padBus.gain.setTargetAtTime(0.52, now, 0.45);
      this.choirBus.gain.cancelScheduledValues(now);
      this.choirBus.gain.setTargetAtTime(this.instrumentalOnly ? 0.0001 : 0.62, now, 0.45);

      if (this.needsChordRefresh || this.activePadOscs.length === 0) {
        this.needsChordRefresh = false;
        this.playChordStep();
      }
    }

    if (this.isNatureEnabled && this.natureBus) {
      this.natureBus.gain.cancelScheduledValues(now);
      this.natureBus.gain.setTargetAtTime(0.42, now, 0.5);
    }

    if (this.isHubAmbienceActive && this.hubAmbienceBus) {
      this.hubAmbienceBus.gain.cancelScheduledValues(now);
      this.hubAmbienceBus.gain.setTargetAtTime(0.95, now, 0.65);
      this.applyHubTimePhaseMix(0.8);
      if (this.hubTimePhase === 'morning' && this.birdTimer === null) {
        this.playGardenBirdChirp();
        this.scheduleNextBirdChirp();
      }
      if (this.hubTimePhase === 'night' && this.nightChimeTimer === null) {
        this.playEveningSereneChime();
        this.scheduleNextNightChime();
      }
    }

    if (this.pendingPrayerChime) {
      this.pendingPrayerChime = false;
      this.schedulePrayerChimeNodes();
    }
  }

  private ensureContextResumed(): void {
    if (!this.ctx) return;
    if (this.isContextBlocked()) {
      this.playSilentWebAudioKick(this.ctx);
      this.ctx
        .resume()
        .then(() => {
          this.handleContextRunning();
        })
        .catch(() => {
          // Will resume on next user touch/tap via global unlock listener
        });
    } else if (this.needsChordRefresh || this.pendingPrayerChime) {
      this.handleContextRunning();
    }
  }

  /** Returns true when Web Audio context is initialized and actively running (not autoplay-suspended). */
  public isAudioUnlocked(): boolean {
    return Boolean(this.ctx && !this.isContextBlocked());
  }

  /** Pre-builds procedural audio buffers & routing graph during the Game Loading Screen. */
  public prewarm(): void {
    this.init();
  }

  /**
   * Call synchronously inside ANY user gesture (touchstart/touchend/pointerdown/click)
   * to unlock mobile iOS Safari & Android Chrome audio reliably.
   */
  public unlock(): void {
    this.configureIosPlaybackSession();
    this.init();
    this.ensureContextResumed();
  }

  private createReverbImpulse(ctx: AudioContext, duration = 3.2, decay = 2.4): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * duration);
    const impulse = ctx.createBuffer(2, length, sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const t = i / length;
        const env = Math.pow(1 - t, decay);
        data[i] = (Math.random() * 2 - 1) * env * 0.5;
      }
    }
    return impulse;
  }

  private createPinkNoiseBuffer(ctx: AudioContext, seconds = 5): AudioBuffer {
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
        output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.052;
        b6 = white * 0.115926;
      }
    }
    return buffer;
  }

  /** Soft filtered airy white-noise buffer ideal for rustling tree leaves (tiếng lá xào xạt) */
  private createLeafRustleBuffer(ctx: AudioContext, seconds = 5): AudioBuffer {
    const length = ctx.sampleRate * seconds;
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const output = buffer.getChannelData(ch);
      let prev = 0;
      for (let i = 0; i < length; i++) {
        // Organic micro-burst amplitude modulation simulates individual leaves brushing together
        const t = i / ctx.sampleRate;
        const flutter =
          0.65 +
          0.22 * Math.sin(t * 7.3 + ch * 1.4) +
          0.13 * Math.sin(t * 17.9 + ch * 2.1);
        const white = Math.random() * 2 - 1;
        // High-pass tilt keeps the crisp airy rustle clean without muddy hiss
        const crisp = (white - prev * 0.62) * 0.24 * flutter;
        prev = white;
        output[i] = crisp;
      }
    }
    return buffer;
  }

  public init(): void {
    if (this.isInitialized && this.ctx) {
      if (this.isContextBlocked()) {
        this.ensureContextResumed();
      }
      return;
    }

    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    ctx.onstatechange = () => {
      if (ctx.state === 'running') {
        this.handleContextRunning();
      }
    };

    // Warm master compressor keeps sound lush and clearly audible on phone speakers without clipping
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-16, ctx.currentTime);
    compressor.knee.setValueAtTime(22, ctx.currentTime);
    compressor.ratio.setValueAtTime(3.2, ctx.currentTime);
    compressor.attack.setValueAtTime(0.012, ctx.currentTime);
    compressor.release.setValueAtTime(0.2, ctx.currentTime);
    compressor.connect(ctx.destination);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(this.volume, ctx.currentTime);
    masterGain.connect(compressor);
    this.masterGain = masterGain;

    const mobile = isTouchMobileDevice();
    const reverb = ctx.createConvolver();
    reverb.buffer = this.createReverbImpulse(ctx, mobile ? 2.1 : 3.4, 2.4);
    const wetGain = ctx.createGain();
    wetGain.gain.setValueAtTime(mobile ? 0.52 : 0.65, ctx.currentTime);
    reverb.connect(wetGain);
    wetGain.connect(masterGain);
    this.reverbNode = reverb;

    // Warm cathedral organ pad bus (only active inside Church / Sanctuary)
    const padBus = ctx.createGain();
    padBus.gain.setValueAtTime(0.0001, ctx.currentTime);
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.setValueAtTime(1450, ctx.currentTime);
    padFilter.Q.setValueAtTime(0.6, ctx.currentTime);
    padBus.connect(padFilter);
    padFilter.connect(masterGain);
    padFilter.connect(reverb);
    this.padBus = padBus;

    // Choral formant vocal bus (Community Prayer)
    const choirBus = ctx.createGain();
    choirBus.gain.setValueAtTime(0.0001, ctx.currentTime);
    choirBus.connect(masterGain);
    choirBus.connect(reverb);
    this.choirBus = choirBus;

    // Sanctuary optional nature atmosphere bus
    const natureBus = ctx.createGain();
    natureBus.gain.setValueAtTime(0.0001, ctx.currentTime);
    const natureFilter = ctx.createBiquadFilter();
    natureFilter.type = 'bandpass';
    natureFilter.frequency.setValueAtTime(640, ctx.currentTime);
    natureFilter.Q.setValueAtTime(0.55, ctx.currentTime);
    natureBus.connect(natureFilter);
    natureFilter.connect(masterGain);
    this.natureBus = natureBus;
    this.natureFilter = natureFilter;

    const sharedPinkBuffer = this.createPinkNoiseBuffer(ctx, mobile ? 4 : 6);
    const noiseSource = ctx.createBufferSource();
    noiseSource.buffer = sharedPinkBuffer;
    noiseSource.loop = true;
    noiseSource.connect(natureBus);
    noiseSource.start();
    this.natureSource = noiseSource;

    // =========================================================================
    // OUTDOOR COURTYARD NATURE BUS (Hub / Ngoài Sảnh: Wind + Rustling Leaves + Birds)
    // =========================================================================
    const hubAmbienceBus = ctx.createGain();
    hubAmbienceBus.gain.setValueAtTime(0.0001, ctx.currentTime);
    hubAmbienceBus.connect(masterGain);
    this.hubAmbienceBus = hubAmbienceBus;

    // Layer 1: Tiếng gió (Midday breeze / Gentle serene afternoon breeze)
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.setValueAtTime(420, ctx.currentTime);
    windFilter.Q.setValueAtTime(1.15, ctx.currentTime);
    this.hubWindFilter = windFilter;

    const windGain = ctx.createGain();
    windGain.gain.setValueAtTime(0.28, ctx.currentTime);
    this.hubWindGain = windGain;

    const windFreqLfo = ctx.createOscillator();
    const windFreqDepth = ctx.createGain();
    windFreqLfo.type = 'sine';
    windFreqLfo.frequency.setValueAtTime(0.13, ctx.currentTime);
    windFreqDepth.gain.setValueAtTime(160, ctx.currentTime);
    windFreqLfo.connect(windFreqDepth);
    windFreqDepth.connect(windFilter.frequency);
    this.hubWindFreqLfo = windFreqLfo;
    this.hubWindFreqDepth = windFreqDepth;

    const windAmpLfo = ctx.createOscillator();
    const windAmpDepth = ctx.createGain();
    windAmpLfo.type = 'sine';
    windAmpLfo.frequency.setValueAtTime(0.11, ctx.currentTime);
    windAmpDepth.gain.setValueAtTime(0.14, ctx.currentTime);
    windAmpLfo.connect(windAmpDepth);
    windAmpDepth.connect(windGain.gain);
    this.hubWindAmpLfo = windAmpLfo;
    this.hubWindAmpDepth = windAmpDepth;

    const hubWindSource = ctx.createBufferSource();
    hubWindSource.buffer = sharedPinkBuffer;
    hubWindSource.loop = true;
    hubWindSource.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(hubAmbienceBus);
    hubWindSource.start();
    windFreqLfo.start();
    windAmpLfo.start();
    this.hubWindSource = hubWindSource;

    // Layer 2: Tiếng cây cối xào xạt (Airy rustling leaves in the wind)
    const leavesFilter = ctx.createBiquadFilter();
    leavesFilter.type = 'bandpass';
    leavesFilter.frequency.setValueAtTime(2450, ctx.currentTime);
    leavesFilter.Q.setValueAtTime(0.78, ctx.currentTime);
    this.hubLeavesFilter = leavesFilter;

    const leavesSmoothLp = ctx.createBiquadFilter();
    leavesSmoothLp.type = 'lowpass';
    leavesSmoothLp.frequency.setValueAtTime(4600, ctx.currentTime);

    const leavesGain = ctx.createGain();
    leavesGain.gain.setValueAtTime(0.16, ctx.currentTime);
    this.hubLeavesGain = leavesGain;

    const leavesSwellLfo = ctx.createOscillator();
    const leavesSwellDepth = ctx.createGain();
    leavesSwellLfo.type = 'sine';
    leavesSwellLfo.frequency.setValueAtTime(0.16, ctx.currentTime);
    leavesSwellDepth.gain.setValueAtTime(0.08, ctx.currentTime);
    leavesSwellLfo.connect(leavesSwellDepth);
    leavesSwellDepth.connect(leavesGain.gain);

    const leavesFreqLfo = ctx.createOscillator();
    const leavesFreqDepth = ctx.createGain();
    leavesFreqLfo.type = 'sine';
    leavesFreqLfo.frequency.setValueAtTime(0.28, ctx.currentTime);
    leavesFreqDepth.gain.setValueAtTime(520, ctx.currentTime);
    leavesFreqLfo.connect(leavesFreqDepth);
    leavesFreqDepth.connect(leavesFilter.frequency);

    const leafBuffer = this.createLeafRustleBuffer(ctx, mobile ? 4 : 5);
    const hubLeavesSource = ctx.createBufferSource();
    hubLeavesSource.buffer = leafBuffer;
    hubLeavesSource.loop = true;
    hubLeavesSource.connect(leavesFilter);
    leavesFilter.connect(leavesSmoothLp);
    leavesSmoothLp.connect(leavesGain);
    leavesGain.connect(hubAmbienceBus);
    hubLeavesSource.start();
    leavesSwellLfo.start();
    leavesFreqLfo.start();
    this.hubLeavesSource = hubLeavesSource;

    // Layer 3: Âm thanh đêm dịu êm (Tranquil koi-pond water murmur + soft velvety night air)
    const nightWaterBus = ctx.createGain();
    nightWaterBus.gain.setValueAtTime(0.0001, ctx.currentTime);
    nightWaterBus.connect(hubAmbienceBus);
    this.hubNightWaterBus = nightWaterBus;

    const waterBp = ctx.createBiquadFilter();
    waterBp.type = 'bandpass';
    waterBp.frequency.setValueAtTime(520, ctx.currentTime);
    waterBp.Q.setValueAtTime(1.15, ctx.currentTime);

    const waterWarmLp = ctx.createBiquadFilter();
    waterWarmLp.type = 'lowpass';
    waterWarmLp.frequency.setValueAtTime(1050, ctx.currentTime);

    const waterRippleGain = ctx.createGain();
    waterRippleGain.gain.setValueAtTime(0.42, ctx.currentTime);

    // Slow gentle water ripple modulation (0.11 Hz & 0.19 Hz) — zero harsh high frequencies
    const waterFreqLfo = ctx.createOscillator();
    const waterFreqDepth = ctx.createGain();
    waterFreqLfo.type = 'sine';
    waterFreqLfo.frequency.setValueAtTime(0.11, ctx.currentTime);
    waterFreqDepth.gain.setValueAtTime(140, ctx.currentTime);
    waterFreqLfo.connect(waterFreqDepth);
    waterFreqDepth.connect(waterBp.frequency);

    const waterSwellLfo = ctx.createOscillator();
    const waterSwellDepth = ctx.createGain();
    waterSwellLfo.type = 'sine';
    waterSwellLfo.frequency.setValueAtTime(0.08, ctx.currentTime);
    waterSwellDepth.gain.setValueAtTime(0.12, ctx.currentTime);
    waterSwellLfo.connect(waterSwellDepth);
    waterSwellDepth.connect(waterRippleGain.gain);

    const hubNightWaterSource = ctx.createBufferSource();
    hubNightWaterSource.buffer = sharedPinkBuffer;
    hubNightWaterSource.loop = true;
    hubNightWaterSource.connect(waterBp);
    waterBp.connect(waterWarmLp);
    waterWarmLp.connect(waterRippleGain);
    waterRippleGain.connect(nightWaterBus);
    hubNightWaterSource.start();
    waterFreqLfo.start();
    waterSwellLfo.start();
    this.hubNightWaterSource = hubNightWaterSource;

    this.hubLfoOscs = [
      windFreqLfo,
      windAmpLfo,
      leavesSwellLfo,
      leavesFreqLfo,
      waterFreqLfo,
      waterSwellLfo,
    ];
    this.isInitialized = true;
    this.applyHubTimePhaseMix(0.15);
  }

  /**
   * Smoothly crossfades outdoor Hub nature layers for the active Vietnam time phase:
   * - morning: Tiếng chim líu lo trong trẻo
   * - noon: Tiếng gió thổi thoáng đãng + lá xào xạt
   * - afternoon: Tiếng gió êm ả dịu nhẹ
   * - night: Gió đêm êm ả + nước hồ róc rách khẽ + chuông gió ấm áp du dương
   */
  public setHubTimePhase(phase: HubTimePhase): void {
    const changed = this.hubTimePhase !== phase;
    this.hubTimePhase = phase;
    if (!this.isInitialized || !this.ctx) return;

    this.applyHubTimePhaseMix(changed ? 1.1 : 0.45);
    if (this.isHubAmbienceActive) {
      this.syncHubPhaseTimers();
    }
  }

  private applyHubTimePhaseMix(timeConstant = 0.9): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const p = this.hubTimePhase;

    // Wind & foliage tuning per time of day
    const windTargetGain =
      p === 'noon' ? 0.68 : p === 'afternoon' ? 0.36 : p === 'morning' ? 0.14 : 0.22;
    const windTargetFreq =
      p === 'noon' ? 540 : p === 'afternoon' ? 305 : p === 'morning' ? 380 : 210;
    const windTargetQ = p === 'noon' ? 0.95 : p === 'afternoon' ? 1.35 : p === 'night' ? 1.45 : 1.15;
    const windLfoRate = p === 'noon' ? 0.19 : p === 'afternoon' ? 0.075 : p === 'night' ? 0.055 : 0.11;
    const windFreqMod = p === 'noon' ? 245 : p === 'afternoon' ? 95 : p === 'night' ? 55 : 110;
    const windAmpMod = p === 'noon' ? 0.24 : p === 'afternoon' ? 0.10 : p === 'night' ? 0.045 : 0.05;

    const leavesTargetGain =
      p === 'noon' ? 0.34 : p === 'afternoon' ? 0.15 : p === 'morning' ? 0.09 : 0.015;
    const leavesTargetFreq = p === 'noon' ? 2750 : p === 'afternoon' ? 1850 : 1450;

    // Gentle tranquil koi-pond water murmur active ONLY at night
    const nightWaterTargetGain = p === 'night' ? 0.48 : 0.0001;

    if (this.hubWindGain) {
      this.hubWindGain.gain.cancelScheduledValues(now);
      this.hubWindGain.gain.setTargetAtTime(windTargetGain, now, timeConstant);
    }
    if (this.hubWindFilter) {
      this.hubWindFilter.frequency.setTargetAtTime(windTargetFreq, now, timeConstant);
      this.hubWindFilter.Q.setTargetAtTime(windTargetQ, now, timeConstant);
    }
    if (this.hubWindFreqLfo) {
      this.hubWindFreqLfo.frequency.setTargetAtTime(windLfoRate, now, timeConstant);
    }
    if (this.hubWindFreqDepth) {
      this.hubWindFreqDepth.gain.setTargetAtTime(windFreqMod, now, timeConstant);
    }
    if (this.hubWindAmpLfo) {
      this.hubWindAmpLfo.frequency.setTargetAtTime(windLfoRate * 0.85, now, timeConstant);
    }
    if (this.hubWindAmpDepth) {
      this.hubWindAmpDepth.gain.setTargetAtTime(windAmpMod, now, timeConstant);
    }
    if (this.hubLeavesGain) {
      this.hubLeavesGain.gain.cancelScheduledValues(now);
      this.hubLeavesGain.gain.setTargetAtTime(leavesTargetGain, now, timeConstant);
    }
    if (this.hubLeavesFilter) {
      this.hubLeavesFilter.frequency.setTargetAtTime(leavesTargetFreq, now, timeConstant);
    }
    if (this.hubNightWaterBus) {
      this.hubNightWaterBus.gain.cancelScheduledValues(now);
      this.hubNightWaterBus.gain.setTargetAtTime(nightWaterTargetGain, now, timeConstant);
    }
  }

  private syncHubPhaseTimers(): void {
    // Morning -> birds ON, night chimes OFF
    if (this.hubTimePhase === 'morning') {
      if (this.nightChimeTimer !== null) {
        clearTimeout(this.nightChimeTimer);
        this.nightChimeTimer = null;
      }
      if (this.birdTimer === null) {
        if (!this.isContextBlocked()) {
          window.setTimeout(() => {
            if (this.isHubAmbienceActive && this.hubTimePhase === 'morning' && !this.isContextBlocked()) {
              this.playGardenBirdChirp();
            }
          }, 320);
        }
        this.scheduleNextBirdChirp();
      }
      return;
    }

    // Night -> serene distant warm wind-chime lullaby ON, birds OFF
    if (this.hubTimePhase === 'night') {
      if (this.birdTimer !== null) {
        clearTimeout(this.birdTimer);
        this.birdTimer = null;
      }
      if (this.nightChimeTimer === null) {
        if (!this.isContextBlocked()) {
          window.setTimeout(() => {
            if (this.isHubAmbienceActive && this.hubTimePhase === 'night' && !this.isContextBlocked()) {
              this.playEveningSereneChime();
            }
          }, 550);
        }
        this.scheduleNextNightChime();
      }
      return;
    }

    // Noon & Afternoon -> pure wind / gentle serene breeze (no birds or night chimes)
    if (this.birdTimer !== null) {
      clearTimeout(this.birdTimer);
      this.birdTimer = null;
    }
    if (this.nightChimeTimer !== null) {
      clearTimeout(this.nightChimeTimer);
      this.nightChimeTimer = null;
    }
  }

  /**
   * Starts the time-aware Outdoor Courtyard nature soundscape (Hub / ngoài sảnh):
   * morning birds · noon wind · afternoon serene breeze · evening soft cicadas.
   */
  public startHubAmbience(phase?: HubTimePhase): void {
    this.configureIosPlaybackSession();
    this.hubTimePhase = phase ?? getVietnamTimePhase().phase;
    this.init();
    if (!this.ctx || !this.hubAmbienceBus) return;

    this.isHubAmbienceActive = true;

    if (this.isContextBlocked()) {
      this.ensureContextResumed();
    }

    const now = this.ctx.currentTime;
    this.hubAmbienceBus.gain.cancelScheduledValues(now);
    this.hubAmbienceBus.gain.setTargetAtTime(0.95, now, 0.7);
    this.applyHubTimePhaseMix(0.6);
    this.syncHubPhaseTimers();

    if (this.phaseCheckTimer === null) {
      this.phaseCheckTimer = window.setInterval(() => {
        if (!this.isHubAmbienceActive) return;
        const latestPhase = getVietnamTimePhase().phase;
        if (latestPhase !== this.hubTimePhase) {
          this.setHubTimePhase(latestPhase);
        }
      }, 30000);
    }
  }

  /** Smoothly fades out outdoor courtyard nature ambience (when entering Church / Lounge). */
  public stopHubAmbience(): void {
    this.isHubAmbienceActive = false;
    if (this.birdTimer !== null) {
      clearTimeout(this.birdTimer);
      this.birdTimer = null;
    }
    if (this.nightChimeTimer !== null) {
      clearTimeout(this.nightChimeTimer);
      this.nightChimeTimer = null;
    }
    if (this.phaseCheckTimer !== null) {
      clearInterval(this.phaseCheckTimer);
      this.phaseCheckTimer = null;
    }
    if (this.ctx && this.hubAmbienceBus) {
      const now = this.ctx.currentTime;
      this.hubAmbienceBus.gain.cancelScheduledValues(now);
      this.hubAmbienceBus.gain.setTargetAtTime(0.0001, now, 0.45);
    }
  }

  private scheduleNextBirdChirp(): void {
    if (!this.isHubAmbienceActive || this.hubTimePhase !== 'morning') return;
    if (this.birdTimer !== null) {
      clearTimeout(this.birdTimer);
    }
    // Natural cheerful morning songbird spacing (1.1s to 2.8s)
    const delayMs = 1100 + Math.random() * 1700;
    this.birdTimer = window.setTimeout(() => {
      if (!this.isHubAmbienceActive || this.hubTimePhase !== 'morning') {
        this.birdTimer = null;
        return;
      }
      if (!this.isContextBlocked()) {
        this.playGardenBirdChirp();
      }
      this.scheduleNextBirdChirp();
    }, delayMs);
  }

  private scheduleNextNightChime(): void {
    if (!this.isHubAmbienceActive || this.hubTimePhase !== 'night') return;
    if (this.nightChimeTimer !== null) {
      clearTimeout(this.nightChimeTimer);
    }
    // Calm, peaceful nighttime lullaby wind-chimes spaced gently every 4.0s to 7.4s
    const delayMs = 4000 + Math.random() * 3400;
    this.nightChimeTimer = window.setTimeout(() => {
      if (!this.isHubAmbienceActive || this.hubTimePhase !== 'night') {
        this.nightChimeTimer = null;
        return;
      }
      if (!this.isContextBlocked()) {
        this.playEveningSereneChime();
      }
      this.scheduleNextNightChime();
    }, delayMs);
  }

  /**
   * Deeply soothing, warm nighttime garden lullaby harmonics (chuông gió trầm ấm du dương).
   * Uses soft low-mid pentatonic sine tones routed through gentle stereo reverb — zero sharp or buzzing highs.
   */
  private playEveningSereneChime(): void {
    if (!this.ctx || !this.hubAmbienceBus || this.isContextBlocked()) return;
    const ctx = this.ctx;
    const now = ctx.currentTime + 0.04;

    // Warm, mellow pentatonic notes (C4, D4, E4, G4, A4, C5)
    const warmScale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];
    const noteCount = Math.random() < 0.55 ? 2 : 1;

    for (let i = 0; i < noteCount; i++) {
      const startAt = now + i * (0.95 + Math.random() * 0.45);
      const freq = warmScale[Math.floor(Math.random() * warmScale.length)];
      const dur = 4.2 + Math.random() * 1.4;

      let dest: AudioNode = this.hubAmbienceBus;
      if (typeof ctx.createStereoPanner === 'function') {
        const panner = ctx.createStereoPanner();
        panner.pan.setValueAtTime((Math.random() * 2 - 1) * 0.55, startAt);
        panner.connect(this.hubAmbienceBus);
        if (this.reverbNode) {
          panner.connect(this.reverbNode);
        }
        dest = panner;
      } else if (this.reverbNode) {
        dest = this.reverbNode;
      }

      // Warm velvety fundamental + whisper-soft octave shimmer
      const oscFund = ctx.createOscillator();
      oscFund.type = 'sine';
      oscFund.frequency.setValueAtTime(freq, startAt);

      const oscHarm = ctx.createOscillator();
      oscHarm.type = 'sine';
      oscHarm.frequency.setValueAtTime(freq * 2, startAt);
      const harmGain = ctx.createGain();
      harmGain.gain.setValueAtTime(0.16, startAt);

      const warmLp = ctx.createBiquadFilter();
      warmLp.type = 'lowpass';
      warmLp.frequency.setValueAtTime(1150, startAt);

      const env = ctx.createGain();
      const peak = 0.052 + Math.random() * 0.018;
      env.gain.setValueAtTime(0.0001, startAt);
      env.gain.linearRampToValueAtTime(peak, startAt + 0.28);
      env.gain.exponentialRampToValueAtTime(0.0001, startAt + dur);

      oscFund.connect(warmLp);
      oscHarm.connect(harmGain);
      harmGain.connect(warmLp);
      warmLp.connect(env);
      env.connect(dest);

      oscFund.start(startAt);
      oscHarm.start(startAt);
      oscFund.stop(startAt + dur + 0.12);
      oscHarm.stop(startAt + dur + 0.12);
    }
  }

  /**
   * Procedural realistic Vietnamese garden songbirds (chim líu lo):
   * 4 natural melodic patterns with subtle stereo panning & organic FM throat warble.
   */
  private playGardenBirdChirp(): void {
    if (!this.ctx || !this.hubAmbienceBus || this.isContextBlocked()) return;
    const ctx = this.ctx;
    const now = ctx.currentTime + 0.02;

    // Subtle stereo placement left/right across the courtyard trees
    let dest: AudioNode = this.hubAmbienceBus;
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime((Math.random() * 2 - 1) * 0.72, now);
      panner.connect(this.hubAmbienceBus);
      dest = panner;
    }

    const pattern = Math.floor(Math.random() * 4);
    const pitchJitter = 0.92 + Math.random() * 0.18;

    const triggerSyllable = (
      startOffset: number,
      dur: number,
      fStart: number,
      fMid: number,
      fEnd: number,
      peakAmp: number,
      warbleHz = 0
    ) => {
      const t0 = now + startOffset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(fStart * pitchJitter, t0);
      osc.frequency.exponentialRampToValueAtTime(Math.max(400, fMid * pitchJitter), t0 + dur * 0.48);
      osc.frequency.exponentialRampToValueAtTime(Math.max(400, fEnd * pitchJitter), t0 + dur);

      // Optional bright overtone for natural songbird timbre
      const overtone = ctx.createOscillator();
      const overGain = ctx.createGain();
      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(fStart * pitchJitter * 2, t0);
      overtone.frequency.exponentialRampToValueAtTime(
        Math.max(800, fMid * pitchJitter * 2),
        t0 + dur * 0.48
      );
      overtone.frequency.exponentialRampToValueAtTime(
        Math.max(800, fEnd * pitchJitter * 2),
        t0 + dur
      );
      overGain.gain.setValueAtTime(0.14, t0);

      let lfo: OscillatorNode | null = null;
      if (warbleHz > 0) {
        lfo = ctx.createOscillator();
        const lfoDepth = ctx.createGain();
        lfo.frequency.setValueAtTime(warbleHz, t0);
        lfoDepth.gain.setValueAtTime(135, t0);
        lfo.connect(lfoDepth);
        lfoDepth.connect(osc.frequency);
        lfo.start(t0);
        lfo.stop(t0 + dur + 0.04);
      }

      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(peakAmp, t0 + Math.min(0.022, dur * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      osc.connect(gain);
      overtone.connect(overGain);
      overGain.connect(gain);
      gain.connect(dest);

      osc.start(t0);
      overtone.start(t0);
      osc.stop(t0 + dur + 0.03);
      overtone.stop(t0 + dur + 0.03);
    };

    if (pattern === 0) {
      // Bright cheerful two-note garden songbird ("chiu-chíu!")
      triggerSyllable(0, 0.11, 2700, 3950, 3400, 0.13);
      triggerSyllable(0.14, 0.14, 3100, 4450, 3900, 0.14, 24);
    } else if (pattern === 1) {
      // Melodic 4-note líu lo warble (like Chào Mào / Họa Mi singing in trees)
      triggerSyllable(0, 0.095, 2450, 3350, 2950, 0.12);
      triggerSyllable(0.11, 0.105, 3150, 4150, 3550, 0.135, 28);
      triggerSyllable(0.24, 0.09, 2750, 3600, 3200, 0.11);
      triggerSyllable(0.35, 0.15, 3300, 4550, 3850, 0.14, 30);
    } else if (pattern === 2) {
      // Cute rapid triple sparrow chirp ("chíp-chíp-chíp")
      triggerSyllable(0, 0.07, 3200, 3950, 3350, 0.115);
      triggerSyllable(0.1, 0.07, 3350, 4100, 3450, 0.125);
      triggerSyllable(0.2, 0.085, 3250, 4200, 3500, 0.11);
    } else {
      // Soft distant airy songbird trill in the ancient banyan tree
      triggerSyllable(0, 0.22, 2350, 2900, 2600, 0.085, 34);
      triggerSyllable(0.28, 0.18, 2550, 3400, 3050, 0.09, 26);
    }
  }

  public startMusic(): void {
    this.configureIosPlaybackSession();
    this.init();
    if (!this.ctx || !this.padBus || !this.choirBus) return;

    const wasAlreadyPlaying = this.isMusicPlaying;
    this.isMusicPlaying = true;

    if (this.isContextBlocked()) {
      this.needsChordRefresh = true;
      this.ensureContextResumed();
    }

    if (wasAlreadyPlaying) {
      if (!this.isContextBlocked() && this.activePadOscs.length === 0) {
        this.playChordStep();
      }
      return;
    }

    const now = this.ctx.currentTime;
    this.padBus.gain.cancelScheduledValues(now);
    this.padBus.gain.setTargetAtTime(0.52, now, 0.75);
    this.choirBus.gain.cancelScheduledValues(now);
    this.choirBus.gain.setTargetAtTime(this.instrumentalOnly ? 0.0001 : 0.62, now, 0.7);

    if (!this.isContextBlocked()) {
      this.needsChordRefresh = false;
      this.playChordStep();
    } else {
      this.needsChordRefresh = true;
    }

    if (this.chordTimer !== null) clearInterval(this.chordTimer);
    this.chordTimer = window.setInterval(() => {
      if (this.isMusicPlaying && !this.isContextBlocked()) {
        this.playChordStep();
      }
    }, 9200);

    this.scheduleNextChime();
  }

  public stopMusic(): void {
    this.isMusicPlaying = false;
    this.needsChordRefresh = false;
    this.cancelSpokenVocals();
    this.clearMelodyTimers();

    if (this.ctx && this.padBus && this.choirBus) {
      const now = this.ctx.currentTime;
      this.padBus.gain.cancelScheduledValues(now);
      this.padBus.gain.setTargetAtTime(0.0001, now, 0.55);
      this.choirBus.gain.cancelScheduledValues(now);
      this.choirBus.gain.setTargetAtTime(0.0001, now, 0.45);
    }

    if (this.chordTimer !== null) {
      clearInterval(this.chordTimer);
      this.chordTimer = null;
    }
    if (this.chimeTimer !== null) {
      clearTimeout(this.chimeTimer);
      this.chimeTimer = null;
    }

    this.fadeOutActivePadVoices(1.0);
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
      this.choirBus.gain.setTargetAtTime(enabled ? 0.0001 : 0.62, now, 0.55);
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
    if (this.isMusicPlaying && !this.isContextBlocked()) {
      this.playChordStep();
    } else if (this.isMusicPlaying) {
      this.needsChordRefresh = true;
    }
  }

  /**
   * Sings the active Taize chant phrase using our 4-part Formant Choir synthesizer
   * AND optionally gently intones the Vietnamese or English sung lyric line.
   * Completely silent when instrumentalOnly is enabled (Solo Church / Hub).
   */
  public singChantPhrase(chant: TaizeChant, lineIndex: number): void {
    if (!this.isMusicPlaying || this.instrumentalOnly) return;
    this.init();
    if (!this.ctx || !this.choirBus) return;
    if (this.isContextBlocked()) {
      this.ensureContextResumed();
    }

    const line = chant.lines[lineIndex % chant.lines.length];
    this.clearMelodyTimers();

    const noteCount = line.melody.length;
    const stepMs = Math.floor(6200 / Math.max(1, noteCount));

    line.melody.forEach((freq, idx) => {
      const vowel = line.vowels[idx % line.vowels.length];
      const timerId = window.setTimeout(() => {
        if (!this.isMusicPlaying || this.isContextBlocked()) return;
        this.triggerFormantChoirNote(freq, vowel, stepMs / 1000);
      }, idx * stepMs);
      this.melodyTimers.push(timerId);
    });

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
    if (!this.ctx || !this.choirBus || this.isContextBlocked()) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const dur = Math.max(0.75, durationSec * 1.15);
    const formants = VOWEL_FORMANTS[vowel];

    const voices = [
      { hz: fundamentalHz, gain: 0.2, detune: 0 },
      { hz: fundamentalHz * 1.003, gain: 0.12, detune: 4 },
      { hz: fundamentalHz * 0.5, gain: 0.14, detune: -3 },
    ];

    voices.forEach((v) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(v.hz, now);
      osc.detune.setValueAtTime(v.detune, now);

      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.setValueAtTime(5.1 + Math.random() * 0.5, now);
      lfoGain.gain.setValueAtTime(2.2, now);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(v.gain, now + dur * 0.3);
      env.gain.setValueAtTime(v.gain * 0.9, now + dur * 0.72);
      env.gain.exponentialRampToValueAtTime(0.0001, now + dur + 0.35);

      formants.forEach((fFreq, fi) => {
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(fFreq, now);
        bp.Q.setValueAtTime(fi === 0 ? 5.0 : fi === 1 ? 7.5 : 9.5, now);

        const fg = ctx.createGain();
        fg.gain.setValueAtTime(fi === 0 ? 0.95 : fi === 1 ? 0.62 : 0.3, now);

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
      utter.volume = Math.min(0.75, this.volume * 0.85);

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
    this.configureIosPlaybackSession();
    this.init();
    this.isNatureEnabled = enabled;
    if (!this.ctx || !this.natureBus || !this.natureFilter) return;

    if (enabled && this.isContextBlocked()) {
      this.ensureContextResumed();
    }

    this.applySanctuaryFilter(sanctuary);
    const now = this.ctx.currentTime;
    this.natureBus.gain.cancelScheduledValues(now);
    this.natureBus.gain.setTargetAtTime(enabled ? 0.42 : 0.0001, now, 0.75);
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
        ? 680
        : sanctuary === 'rio'
          ? 420
          : sanctuary === 'notredame'
            ? 540
            : 880;
    const q = sanctuary === 'rio' ? 0.85 : 0.5;
    this.natureFilter.frequency.setTargetAtTime(freq, now, 0.85);
    this.natureFilter.Q.setTargetAtTime(q, now, 0.85);
  }

  public setVolume(value: number): void {
    this.volume = Math.max(0, Math.min(1, value));
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.1);
    }
  }

  private fadeOutActivePadVoices(fadeSec = 2.8): void {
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
    this.fadeOutActivePadVoices(2.8);

    const newVoices: { osc: OscillatorNode; gain: GainNode }[] = [];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.padBus) return;
      const osc1 = this.ctx.createOscillator();
      osc1.type = idx === 0 ? 'sine' : 'triangle';
      osc1.frequency.setValueAtTime(freq, now);
      if (idx > 0) {
        osc1.detune.setValueAtTime((idx % 2 === 0 ? 1 : -1) * 3.5, now);
      }

      const g1 = this.ctx.createGain();
      const targetAmp = idx === 0 ? 0.22 : idx >= notes.length - 1 ? 0.095 : 0.13;
      g1.gain.setValueAtTime(0.0001, now);
      g1.gain.linearRampToValueAtTime(targetAmp, now + 1.45);

      osc1.connect(g1);
      g1.connect(this.padBus);
      osc1.start(now);
      newVoices.push({ osc: osc1, gain: g1 });
    });

    this.activePadOscs = newVoices;
  }

  private scheduleNextChime(): void {
    if (!this.isMusicPlaying) return;
    if (this.chimeTimer !== null) {
      clearTimeout(this.chimeTimer);
    }
    const delayMs = this.instrumentalOnly
      ? 3000 + Math.random() * 2200
      : 5200 + Math.random() * 4800;
    this.chimeTimer = window.setTimeout(() => {
      if (!this.isMusicPlaying) return;
      if (!this.isContextBlocked()) {
        this.playSoftHarmonicChime();
      }
      this.scheduleNextChime();
    }, delayMs);
  }

  private playSoftHarmonicChime(): void {
    if (!this.ctx || !this.reverbNode || !this.masterGain || this.isContextBlocked()) return;
    const now = this.ctx.currentTime;

    const count = this.instrumentalOnly ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const startAt = now + i * 0.68;
      const freq = CHIME_NOTES[Math.floor(Math.random() * CHIME_NOTES.length)];

      const osc = this.ctx.createOscillator();
      osc.type = i === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, startAt);

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2600, startAt);

      const env = this.ctx.createGain();
      const peak = this.instrumentalOnly ? 0.115 : 0.095;
      env.gain.setValueAtTime(0.0001, startAt);
      env.gain.linearRampToValueAtTime(peak, startAt + 0.06);
      env.gain.exponentialRampToValueAtTime(0.0001, startAt + 3.8);

      osc.connect(lp);
      lp.connect(env);
      env.connect(this.reverbNode);
      env.connect(this.masterGain);
      osc.start(startAt);
      osc.stop(startAt + 4.0);
    }
  }

  private schedulePrayerChimeNodes(): void {
    if (!this.ctx || !this.reverbNode || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const partials = [
      { freq: 440.0, amp: 0.24, decay: 4.2 },
      { freq: 659.25, amp: 0.15, decay: 3.6 },
      { freq: 880.0, amp: 0.11, decay: 3.0 },
      { freq: 1318.5, amp: 0.055, decay: 2.2 },
    ];
    partials.forEach((p, i) => {
      if (!this.ctx || !this.reverbNode || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(p.freq, now + i * 0.025);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now + i * 0.025);
      gain.gain.linearRampToValueAtTime(p.amp, now + i * 0.025 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.025 + p.decay);
      osc.connect(gain);
      gain.connect(this.reverbNode);
      gain.connect(this.masterGain);
      osc.start(now + i * 0.025);
      osc.stop(now + i * 0.025 + p.decay + 0.1);
    });
  }

  public playPrayerChime(): void {
    this.configureIosPlaybackSession();
    this.init();
    if (!this.ctx || !this.reverbNode || !this.masterGain) return;
    if (this.isContextBlocked()) {
      this.pendingPrayerChime = true;
      this.ensureContextResumed();
      return;
    }
    this.schedulePrayerChimeNodes();
  }

  public playPetSound(species: 'dog' | 'cat'): void {
    this.configureIosPlaybackSession();
    this.init();
    if (!this.ctx || !this.masterGain) return;
    if (this.isContextBlocked()) {
      this.ensureContextResumed();
      return;
    }
    const ctx = this.ctx;
    const now = ctx.currentTime;

    if (species === 'dog') {
      [0, 0.19].forEach((offset, idx) => {
        const osc = ctx.createOscillator();
        const lp = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const baseF = idx === 0 ? 410 : 475;
        osc.frequency.setValueAtTime(baseF, now + offset);
        osc.frequency.exponentialRampToValueAtTime(baseF * 1.48, now + offset + 0.055);
        osc.frequency.exponentialRampToValueAtTime(baseF * 0.82, now + offset + 0.13);

        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(1800, now + offset);

        gain.gain.setValueAtTime(0.0001, now + offset);
        gain.gain.linearRampToValueAtTime(0.2, now + offset + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.145);

        osc.connect(lp);
        lp.connect(gain);
        gain.connect(this.masterGain!);
        osc.start(now + offset);
        osc.stop(now + offset + 0.16);
      });
    } else {
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(580, now);
      osc.frequency.exponentialRampToValueAtTime(810, now + 0.12);
      osc.frequency.exponentialRampToValueAtTime(540, now + 0.34);

      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2000, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.05);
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
    this.stopHubAmbience();
    const stopNode = (node: AudioScheduledSourceNode | null) => {
      if (!node) return;
      try {
        node.stop();
        node.disconnect();
      } catch {
        // ignore
      }
    };
    stopNode(this.natureSource);
    this.natureSource = null;
    stopNode(this.hubWindSource);
    this.hubWindSource = null;
    stopNode(this.hubLeavesSource);
    this.hubLeavesSource = null;
    stopNode(this.hubNightWaterSource);
    this.hubNightWaterSource = null;
    this.hubLfoOscs.forEach((osc) => stopNode(osc));
    this.hubLfoOscs = [];

    if (this.ctx) {
      this.ctx.onstatechange = null;
      void this.ctx.close();
      this.ctx = null;
    }
    if (this.htmlUnlockAudio) {
      try {
        this.htmlUnlockAudio.pause();
      } catch {
        // ignore
      }
      this.htmlUnlockAudio = null;
    }
    this.isInitialized = false;
  }
}
