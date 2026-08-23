import { DEFAULT_PLAYER_AUDIO_PREFERENCES } from "@getaway-cards/shared";
import { duckBackgroundMusic, setMusicVoiceActivity } from "./music.js";

export type SoundKind =
  | "deal"
  | "play"
  | "draw"
  | "clear"
  | "turn"
  | "escape"
  | "escape-self"
  | "win"
  | "lose"
  | "bhabhi"
  | "thulla"
  | "thulla-given"
  | "thulla-received"
  | "click"
  | "confirm"
  | "error";

export interface GameAudioPreferences {
  muted: boolean;
  masterVolume: number;
  gameplayEnabled: boolean;
  gameplayVolume: number;
  uiEnabled: boolean;
  uiVolume: number;
  hapticsEnabled: boolean;
}

interface PlayOptions {
  eventId?: string;
  muted?: boolean;
  haptic?: "light" | "medium" | "success" | "warning";
}

export const DEFAULT_GAME_AUDIO_PREFERENCES: GameAudioPreferences = {
  muted: !DEFAULT_PLAYER_AUDIO_PREFERENCES.soundEnabled,
  masterVolume: DEFAULT_PLAYER_AUDIO_PREFERENCES.masterVolume,
  gameplayEnabled: DEFAULT_PLAYER_AUDIO_PREFERENCES.gameplaySoundsEnabled,
  gameplayVolume: DEFAULT_PLAYER_AUDIO_PREFERENCES.gameplaySoundsVolume,
  uiEnabled: DEFAULT_PLAYER_AUDIO_PREFERENCES.uiSoundsEnabled,
  uiVolume: DEFAULT_PLAYER_AUDIO_PREFERENCES.uiSoundsVolume,
  hapticsEnabled: DEFAULT_PLAYER_AUDIO_PREFERENCES.vibrationEnabled
};

class GameAudioManager {
  private context?: AudioContext;
  private masterGain?: GainNode;
  private gameplayGain?: GainNode;
  private uiGain?: GainNode;
  private preferences = { ...DEFAULT_GAME_AUDIO_PREFERENCES };
  private readonly playedEvents = new Map<string, number>();

  configure(next: Partial<GameAudioPreferences>): void {
    this.preferences = {
      ...this.preferences,
      ...next,
      masterVolume: clamp(next.masterVolume ?? this.preferences.masterVolume),
      gameplayVolume: clamp(next.gameplayVolume ?? this.preferences.gameplayVolume),
      uiVolume: clamp(next.uiVolume ?? this.preferences.uiVolume)
    };
    this.applyChannelLevels();
  }

  prime(): void {
    const context = this.ensureContext();
    if (context?.state === "suspended") void context.resume().catch(() => undefined);
  }

  play(kind: SoundKind, options: PlayOptions = {}): void {
    const channel = isUiSound(kind) ? "ui" : "gameplay";
    if (
      options.muted ||
      this.preferences.muted ||
      (channel === "ui" ? !this.preferences.uiEnabled : !this.preferences.gameplayEnabled) ||
      !this.claimEvent(options.eventId)
    ) {
      return;
    }

    const context = this.ensureContext();
    if (!context) return;
    const render = () => {
      const destination = channel === "ui" ? this.uiGain : this.gameplayGain;
      if (!destination) return;
      renderSound(context, destination, kind);
      this.vibrate(options.haptic ?? defaultHaptic(kind));
    };
    if (context.state === "suspended") {
      void context.resume().then(render).catch(() => undefined);
    } else {
      render();
    }
  }

  duckForMajorEvent(duration = 1500): void {
    duckBackgroundMusic(0.28, duration);
  }

  setVoiceSpeaking(active: boolean): void {
    setMusicVoiceActivity(active);
  }

  private ensureContext(): AudioContext | undefined {
    if (typeof window === "undefined") return undefined;
    const AudioCtor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return undefined;

    if (!this.context) {
      this.context = new AudioCtor();
      this.masterGain = this.context.createGain();
      this.gameplayGain = this.context.createGain();
      this.uiGain = this.context.createGain();
      this.gameplayGain.connect(this.masterGain);
      this.uiGain.connect(this.masterGain);
      this.masterGain.connect(this.context.destination);
      this.applyChannelLevels();
    }
    return this.context;
  }

  private applyChannelLevels(): void {
    const now = this.context?.currentTime ?? 0;
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(
        this.preferences.muted ? 0 : this.preferences.masterVolume,
        now,
        0.025
      );
    }
    this.gameplayGain?.gain.setTargetAtTime(this.preferences.gameplayVolume, now, 0.025);
    this.uiGain?.gain.setTargetAtTime(this.preferences.uiVolume, now, 0.025);
  }

  private claimEvent(eventId?: string): boolean {
    if (!eventId) return true;
    const now = Date.now();
    if (this.playedEvents.has(eventId)) return false;
    this.playedEvents.set(eventId, now);
    if (this.playedEvents.size > 120) {
      for (const [id, playedAt] of this.playedEvents) {
        if (now - playedAt > 30_000) this.playedEvents.delete(id);
      }
    }
    return true;
  }

  private vibrate(pattern?: "light" | "medium" | "success" | "warning"): void {
    if (!pattern || !this.preferences.hapticsEnabled || typeof navigator === "undefined" || !navigator.vibrate) return;
    const patterns: Record<NonNullable<PlayOptions["haptic"]>, number | number[]> = {
      light: 12,
      medium: 24,
      success: [18, 35, 22],
      warning: [32, 28, 48]
    };
    navigator.vibrate(patterns[pattern]);
  }
}

export const gameAudio = new GameAudioManager();

export function configureGameAudio(preferences: Partial<GameAudioPreferences>): void {
  gameAudio.configure(preferences);
}

export function primeGameAudio(): void {
  gameAudio.prime();
}

export function playSound(kind: SoundKind, muted = false, eventId?: string): void {
  gameAudio.play(kind, { muted, eventId });
}

function isUiSound(kind: SoundKind): boolean {
  return kind === "click" || kind === "confirm" || kind === "error";
}

function defaultHaptic(kind: SoundKind): PlayOptions["haptic"] {
  if (kind === "thulla-received" || kind === "bhabhi" || kind === "error") return "warning";
  if (kind === "thulla-given" || kind === "escape-self" || kind === "win" || kind === "confirm") return "success";
  if (kind === "play" || kind === "draw" || kind === "clear") return "light";
  return undefined;
}

function renderSound(context: AudioContext, destination: AudioNode, kind: SoundKind): void {
  const output = context.createGain();
  const outputLevel = outputLevelFor(kind);
  output.gain.setValueAtTime(outputLevel, context.currentTime);
  output.connect(destination);
  const now = context.currentTime;

  switch (kind) {
    case "deal":
      cardFlick(context, output, now, 0.32, 980);
      break;
    case "play": {
      const variation = Math.floor(Math.random() * 4);
      const durations = [0.07, 0.085, 0.095, 0.075];
      const tones = [108, 122, 94, 136];
      paperSlide(context, output, now, durations[variation]!, 0.76, 980 + variation * 110);
      feltTap(context, output, now + 0.048, 0.16 + variation * 0.012);
      softThud(context, output, now + 0.055, tones[variation]!, 0.09);
      break;
    }
    case "draw":
      paperSlide(context, output, now, 0.16, 0.44, 1160);
      softThud(context, output, now + 0.11, 92, 0.07);
      break;
    case "clear":
      paperSlide(context, output, now, 0.31, 0.58, 820);
      feltTap(context, output, now + 0.23, 0.12);
      softThud(context, output, now + 0.27, 76, 0.1);
      break;
    case "turn":
      bell(context, output, now, 659.25, 0.16, 0.022);
      bell(context, output, now + 0.09, 880, 0.19, 0.018);
      break;
    case "escape":
      bell(context, output, now, 523.25, 0.2, 0.016);
      bell(context, output, now + 0.08, 659.25, 0.22, 0.014);
      break;
    case "escape-self":
      [523.25, 659.25, 783.99].forEach((frequency, index) =>
        bell(context, output, now + index * 0.075, frequency, 0.28, 0.02)
      );
      break;
    case "thulla":
    case "thulla-received":
      woodBlock(context, output, now, 310, 0.14);
      woodBlock(context, output, now + 0.13, 225, 0.17);
      softThud(context, output, now + 0.24, 58, 0.18);
      break;
    case "thulla-given":
      woodBlock(context, output, now, 510, 0.09);
      [659.25, 783.99, 987.77].forEach((frequency, index) =>
        bell(context, output, now + 0.05 + index * 0.065, frequency, 0.24, 0.018)
      );
      break;
    case "win":
      [523.25, 659.25, 783.99, 1046.5].forEach((frequency, index) =>
        bell(context, output, now + index * 0.075, frequency, 0.34, 0.02)
      );
      softThud(context, output, now + 0.04, 96, 0.09);
      break;
    case "lose":
    case "bhabhi":
      [392, 329.63, 261.63].forEach((frequency, index) =>
        bell(context, output, now + index * 0.12, frequency, 0.34, 0.017)
      );
      softThud(context, output, now + 0.24, 54, 0.15);
      break;
    case "confirm":
      bell(context, output, now, 620, 0.1, 0.014);
      bell(context, output, now + 0.055, 830, 0.14, 0.012);
      break;
    case "error":
      woodBlock(context, output, now, 210, 0.12);
      woodBlock(context, output, now + 0.09, 170, 0.13);
      break;
    case "click":
    default:
      cardFlick(context, output, now, 0.22, 1350);
      break;
  }

  output.gain.exponentialRampToValueAtTime(0.0001, now + 1.25);
  window.setTimeout(() => output.disconnect(), 1350);
}

function outputLevelFor(kind: SoundKind): number {
  if (kind === "play") return 0.52;
  if (kind === "thulla" || kind.startsWith("thulla-")) return 0.5;
  if (kind === "win" || kind === "bhabhi" || kind === "lose") return 0.46;
  if (kind === "deal") return 0.24;
  if (isUiSound(kind)) return 0.25;
  return 0.36;
}

function cardFlick(context: AudioContext, output: AudioNode, start: number, intensity: number, frequency: number): void {
  paperSlide(context, output, start, 0.05, intensity, frequency);
  softThud(context, output, start + 0.018, 175, 0.016 * intensity);
}

function feltTap(context: AudioContext, output: AudioNode, start: number, intensity: number): void {
  const source = context.createBufferSource();
  source.buffer = noiseBuffer(context, 0.04, 9);
  const filter = context.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(900, start);
  filter.frequency.exponentialRampToValueAtTime(250, start + 0.038);
  const gain = envelope(context, start, 0.006, 0.052, intensity);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(output);
  source.start(start);
  source.stop(start + 0.06);
}

function paperSlide(context: AudioContext, output: AudioNode, start: number, duration: number, intensity: number, frequency: number): void {
  const source = context.createBufferSource();
  source.buffer = noiseBuffer(context, duration, 1.8);
  const filter = context.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(frequency, start);
  filter.frequency.exponentialRampToValueAtTime(Math.max(360, frequency * 0.45), start + duration);
  filter.Q.value = 0.82;
  const gain = envelope(context, start, 0.01, duration, 0.07 * intensity);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(output);
  source.start(start);
  source.stop(start + duration + 0.01);
}

function noiseBuffer(context: AudioContext, duration: number, decay: number): AudioBuffer {
  const buffer = context.createBuffer(1, Math.max(1, Math.floor(context.sampleRate * duration)), context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let index = 0; index < data.length; index += 1) {
    const progress = index / data.length;
    data[index] = (Math.random() * 2 - 1) * Math.exp(-progress * decay);
  }
  return buffer;
}

function envelope(context: AudioContext, start: number, attack: number, duration: number, peak: number): GainNode {
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(peak, start + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  return gain;
}

function softThud(context: AudioContext, output: AudioNode, start: number, frequency: number, gainValue: number): void {
  const oscillator = context.createOscillator();
  const gain = envelope(context, start, 0.012, 0.2, gainValue);
  oscillator.type = "triangle";
  oscillator.frequency.setValueAtTime(frequency, start);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(36, frequency * 0.55), start + 0.16);
  oscillator.connect(gain);
  gain.connect(output);
  oscillator.start(start);
  oscillator.stop(start + 0.23);
}

function woodBlock(context: AudioContext, output: AudioNode, start: number, frequency: number, gainValue: number): void {
  const oscillator = context.createOscillator();
  const filter = context.createBiquadFilter();
  const gain = envelope(context, start, 0.004, 0.12, gainValue);
  oscillator.type = "square";
  oscillator.frequency.setValueAtTime(frequency, start);
  filter.type = "bandpass";
  filter.frequency.value = frequency * 2.4;
  filter.Q.value = 3.2;
  oscillator.connect(filter);
  filter.connect(gain);
  gain.connect(output);
  oscillator.start(start);
  oscillator.stop(start + 0.14);
}

function bell(context: AudioContext, output: AudioNode, start: number, frequency: number, duration: number, gainValue: number): void {
  const oscillator = context.createOscillator();
  const gain = envelope(context, start, 0.012, duration, gainValue);
  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(frequency, start);
  oscillator.connect(gain);
  gain.connect(output);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.03);
}

function clamp(value: number): number {
  return Math.max(0, Math.min(1, value));
}
