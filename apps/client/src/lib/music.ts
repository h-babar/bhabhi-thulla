export type MusicPhase = "early" | "mid" | "end" | "victory" | "defeat" | "idle";

interface MusicOptions {
  enabled: boolean;
  volume: number;
  phase: MusicPhase;
}

declare global {
  interface Window {
    __bhabhiMusicElement?: HTMLAudioElement;
  }
}

const MUSIC_SRC = "/audio/bhabhi-lounge-loop.wav";
const PHASE_SETTINGS: Record<MusicPhase, { rate: number; gain: number }> = {
  idle: { rate: 0.96, gain: 0.68 },
  early: { rate: 0.98, gain: 0.82 },
  mid: { rate: 1.02, gain: 0.9 },
  end: { rate: 1.06, gain: 1 },
  victory: { rate: 1.08, gain: 1 },
  defeat: { rate: 0.92, gain: 0.7 }
};

let currentOptions: MusicOptions | undefined;
let unlockArmed = false;
let duckFactor = 1;
let voiceActive = false;
let duckTimer: number | undefined;
let volumeFrame: number | undefined;

export function primeBackgroundMusic(volume?: number): void {
  if (volume !== undefined) {
    currentOptions = {
      enabled: true,
      volume: clamp(volume),
      phase: currentOptions?.phase ?? "idle"
    };
  }
  if (currentOptions?.enabled) {
    updateBackgroundMusic(currentOptions);
  }
}

export function installMusicUnlock(): void {
  if (unlockArmed || typeof window === "undefined") {
    return;
  }

  unlockArmed = true;
  const unlock = (): void => {
    primeBackgroundMusic();
    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("keydown", unlock);
    unlockArmed = false;
  };

  window.addEventListener("pointerdown", unlock, { once: true, passive: true });
  window.addEventListener("keydown", unlock, { once: true });
}

export function updateBackgroundMusic(options: MusicOptions): void {
  currentOptions = options;

  if (!options.enabled || options.volume <= 0) {
    stopBackgroundMusic();
    return;
  }

  const audio = ensureMusicElement();
  if (!audio) {
    return;
  }

  const phase = PHASE_SETTINGS[options.phase];
  audio.loop = true;
  audio.playbackRate = phase.rate;
  rampVolume(audio, targetVolume(options), 260);

  const play = audio.play();
  if (play) {
    play.catch(() => installMusicUnlock());
  }
}

export function stopBackgroundMusic(): void {
  const audio = getMusicElement();
  if (!audio) {
    return;
  }

  rampVolume(audio, 0, 180, () => audio.pause());
}

export function duckBackgroundMusic(factor = 0.3, duration = 1500): void {
  duckFactor = clamp(factor);
  if (duckTimer) window.clearTimeout(duckTimer);
  applyCurrentVolume(120);
  duckTimer = window.setTimeout(() => {
    duckFactor = 1;
    applyCurrentVolume(420);
  }, duration);
}

export function setMusicVoiceActivity(active: boolean): void {
  if (voiceActive === active) return;
  voiceActive = active;
  applyCurrentVolume(active ? 140 : 500);
}

function ensureMusicElement(): HTMLAudioElement | undefined {
  if (typeof window === "undefined") {
    return undefined;
  }

  const existing = getMusicElement();
  if (existing) {
    return existing;
  }

  const audio = new Audio(MUSIC_SRC);
  audio.loop = true;
  audio.preload = "auto";
  audio.volume = 0;
  window.__bhabhiMusicElement = audio;
  return audio;
}

function getMusicElement(): HTMLAudioElement | undefined {
  if (typeof window === "undefined") {
    return undefined;
  }

  const audio = window.__bhabhiMusicElement;
  if (!audio) {
    return undefined;
  }

  if (!audio.src.endsWith(MUSIC_SRC)) {
    audio.pause();
    window.__bhabhiMusicElement = undefined;
    return undefined;
  }

  return audio;
}

function clamp(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function targetVolume(options: MusicOptions): number {
  const phase = PHASE_SETTINGS[options.phase];
  return clamp(options.volume) * phase.gain * duckFactor * (voiceActive ? 0.38 : 1);
}

function applyCurrentVolume(duration: number): void {
  const audio = getMusicElement();
  if (!audio || !currentOptions?.enabled) return;
  rampVolume(audio, targetVolume(currentOptions), duration);
}

function rampVolume(audio: HTMLAudioElement, target: number, duration: number, onDone?: () => void): void {
  if (volumeFrame) window.cancelAnimationFrame(volumeFrame);
  const startedAt = performance.now();
  const start = audio.volume;
  const end = clamp(target);
  const tick = (now: number) => {
    const progress = clamp((now - startedAt) / Math.max(1, duration));
    const eased = 1 - Math.pow(1 - progress, 3);
    audio.volume = clamp(start + (end - start) * eased);
    if (progress < 1) {
      volumeFrame = window.requestAnimationFrame(tick);
    } else {
      volumeFrame = undefined;
      onDone?.();
    }
  };
  volumeFrame = window.requestAnimationFrame(tick);
}
