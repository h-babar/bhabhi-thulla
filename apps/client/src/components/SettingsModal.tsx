import {
  Check,
  Cloud,
  CloudRain,
  Flame,
  Gamepad2,
  Mic2,
  Moon,
  Music,
  Save,
  Share2,
  Snowflake,
  Sparkles,
  Sun,
  UserRound,
  Vibrate,
  Volume2,
  X
} from "lucide-react";
import { useEffect, useState } from "react";
import {
  useGameStore,
  type CardStyle,
  type TableLayout,
  type TableTheme,
  type WeatherTheme
} from "../store/gameStore.js";
import { Modal } from "./Modal.js";
import { useAuthStore } from "../store/authStore.js";

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
}

const CARD_STYLE_OPTIONS: Array<{ id: CardStyle; label: string; accent: string }> = [
  { id: "classic", label: "Classic", accent: "bg-white" },
  { id: "royal", label: "Royal", accent: "bg-indigo-500" },
  { id: "midnight", label: "Midnight", accent: "bg-slate-950" },
  { id: "neon", label: "Neon", accent: "bg-cyan-400" },
  { id: "minimal", label: "Minimal", accent: "bg-stone-100" },
  { id: "heritage", label: "Heritage", accent: "bg-amber-100" },
  { id: "carbon", label: "Carbon", accent: "bg-zinc-800" },
  { id: "championship", label: "Championship", accent: "bg-emerald-950" }
];

const TABLE_THEME_OPTIONS: Array<{ id: TableTheme; label: string; accent: string }> = [
  { id: "casino", label: "Casino", accent: "bg-emerald-700" },
  { id: "emerald", label: "Emerald", accent: "bg-teal-500" },
  { id: "midnight", label: "Midnight", accent: "bg-slate-950" },
  { id: "royal", label: "Royal", accent: "bg-indigo-700" },
  { id: "neon", label: "Neon", accent: "bg-cyan-400" },
  { id: "mahogany", label: "Mahogany", accent: "bg-amber-900" },
  { id: "velvet", label: "Velvet", accent: "bg-rose-800" },
  { id: "ice", label: "Ice", accent: "bg-sky-200" },
  { id: "obsidian", label: "Obsidian", accent: "bg-zinc-950" },
  { id: "sapphire", label: "Sapphire", accent: "bg-blue-700" },
  { id: "crimson", label: "Crimson", accent: "bg-red-700" },
  { id: "platinum", label: "Platinum", accent: "bg-slate-200" },
  { id: "jungle", label: "Jungle", accent: "bg-lime-800" },
  { id: "aurora", label: "Aurora", accent: "bg-fuchsia-500" },
  { id: "monaco", label: "Monaco", accent: "bg-emerald-950" },
  { id: "blackGold", label: "Black Gold", accent: "bg-neutral-950" },
  { id: "oxford", label: "Oxford", accent: "bg-blue-950" },
  { id: "amethyst", label: "Amethyst", accent: "bg-purple-900" },
  { id: "championship", label: "Championship", accent: "bg-green-950" },
  { id: "bordeaux", label: "Bordeaux", accent: "bg-red-950" },
  { id: "carbon", label: "Carbon Club", accent: "bg-zinc-800" },
  { id: "pearl", label: "Pearl Room", accent: "bg-slate-300" }
];

const TABLE_LAYOUT_OPTIONS: Array<{ id: TableLayout; label: string; description: string }> = [
  { id: "grand", label: "Grand Oval", description: "Wide premium table" },
  { id: "stadium", label: "Stadium", description: "Long clear lanes" },
  { id: "classic", label: "Classic Club", description: "Traditional oval" },
  { id: "compact", label: "Compact", description: "Closer social play" },
  { id: "lounge", label: "Lounge", description: "Intimate round table" },
  { id: "arena", label: "Pro Arena", description: "Card-first competition" }
];

const WEATHER_OPTIONS: Array<{ id: WeatherTheme; label: string; icon: typeof Sun }> = [
  { id: "sunny", label: "Sunny", icon: Sun },
  { id: "night", label: "Night", icon: Moon },
  { id: "rain", label: "Rain", icon: CloudRain },
  { id: "winter", label: "Winter", icon: Snowflake },
  { id: "festival", label: "Festival", icon: Sparkles },
  { id: "mist", label: "Mist", icon: Cloud },
  { id: "embers", label: "Embers", icon: Flame }
];

export function SettingsModal({ open, onClose }: SettingsModalProps) {
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const theme = useGameStore((store) => store.theme);
  const muted = useGameStore((store) => store.muted);
  const masterVolume = useGameStore((store) => store.masterVolume);
  const musicEnabled = useGameStore((store) => store.musicEnabled);
  const musicVolume = useGameStore((store) => store.musicVolume);
  const gameplaySoundsEnabled = useGameStore((store) => store.gameplaySoundsEnabled);
  const gameplaySoundsVolume = useGameStore((store) => store.gameplaySoundsVolume);
  const uiSoundsEnabled = useGameStore((store) => store.uiSoundsEnabled);
  const uiSoundsVolume = useGameStore((store) => store.uiSoundsVolume);
  const voiceEnabled = useGameStore((store) => store.voiceEnabled);
  const voiceVolume = useGameStore((store) => store.voiceVolume);
  const hapticsEnabled = useGameStore((store) => store.hapticsEnabled);
  const cardStyle = useGameStore((store) => store.cardStyle);
  const tableTheme = useGameStore((store) => store.tableTheme);
  const tableLayout = useGameStore((store) => store.tableLayout);
  const weatherTheme = useGameStore((store) => store.weatherTheme);
  const openProfile = useAuthStore((store) => store.openProfile);
  const guestProfile = useAuthStore((store) => store.guest);
  const registeredProfile = useAuthStore((store) => store.profile);
  const updateGuest = useAuthStore((store) => store.updateGuest);
  const updateRegistered = useAuthStore((store) => store.updateRegistered);
  const activePreferences = registeredProfile?.preferences ?? guestProfile?.preferences;
  const [shareAvatarInResults, setShareAvatarInResults] = useState(
    activePreferences?.shareAvatarInResults ?? true
  );
  const [shareUsernameInResults, setShareUsernameInResults] = useState(
    activePreferences?.shareUsernameInResults ?? true
  );
  const setTheme = useGameStore((store) => store.setTheme);
  const setMuted = useGameStore((store) => store.setMuted);
  const setMasterVolume = useGameStore((store) => store.setMasterVolume);
  const setMusicEnabled = useGameStore((store) => store.setMusicEnabled);
  const setMusicVolume = useGameStore((store) => store.setMusicVolume);
  const setGameplaySoundsEnabled = useGameStore((store) => store.setGameplaySoundsEnabled);
  const setGameplaySoundsVolume = useGameStore((store) => store.setGameplaySoundsVolume);
  const setUiSoundsEnabled = useGameStore((store) => store.setUiSoundsEnabled);
  const setUiSoundsVolume = useGameStore((store) => store.setUiSoundsVolume);
  const setVoiceEnabled = useGameStore((store) => store.setVoiceEnabled);
  const setVoiceVolume = useGameStore((store) => store.setVoiceVolume);
  const setHapticsEnabled = useGameStore((store) => store.setHapticsEnabled);
  const setCardStyle = useGameStore((store) => store.setCardStyle);
  const setTableTheme = useGameStore((store) => store.setTableTheme);
  const setTableLayout = useGameStore((store) => store.setTableLayout);
  const setWeatherTheme = useGameStore((store) => store.setWeatherTheme);
  useEffect(() => {
    if (!open) return;
    setSaved(false);
    setShareAvatarInResults(activePreferences?.shareAvatarInResults ?? true);
    setShareUsernameInResults(activePreferences?.shareUsernameInResults ?? true);
  }, [activePreferences?.shareAvatarInResults, activePreferences?.shareUsernameInResults, open]);

  const saveSettings = async () => {
    const preferences = {
      cardBack: cardStyle,
      tableTheme,
      soundEnabled: !muted,
      masterVolume,
      musicEnabled,
      musicVolume,
      gameplaySoundsEnabled,
      gameplaySoundsVolume,
      uiSoundsEnabled,
      uiSoundsVolume,
      voiceEnabled,
      voiceVolume,
      vibrationEnabled: hapticsEnabled,
      shareAvatarInResults,
      shareUsernameInResults
    };

    setSaving(true);
    const didSave = registeredProfile ? await updateRegistered({ preferences }) : true;
    if (guestProfile && !registeredProfile) {
      updateGuest({ preferences });
    }
    setSaving(false);
    if (!didSave) return;
    setSaved(true);
    window.setTimeout(onClose, 450);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Settings"
      eyebrow="Game preferences"
      wide
      className="settings-modal"
      footer={
        <div className="settings-modal-actions">
          <button type="button" className="settings-close-action" onClick={onClose}>
            <X size={17} />
            Close
          </button>
          <button type="button" className="settings-save-action" onClick={saveSettings} disabled={saving || saved}>
            {saved ? <Check size={18} /> : <Save size={18} />}
            {saving ? "Saving..." : saved ? "Saved" : "Save Settings"}
          </button>
        </div>
      }
    >
      <div className="settings-modal-content grid gap-5">
        <button className="secondary-button settings-profile-action justify-center" onClick={openProfile}>
          Manage player profile
        </button>

        <div className="settings-section">
          <p className="settings-section-title mb-2 text-sm font-black text-slate-900 dark:text-white">Card Style</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {CARD_STYLE_OPTIONS.map((option) => (
              <button
                key={option.id}
                className={`settings-choice grid justify-items-center gap-2 rounded-2xl border px-3 py-3 text-xs font-black transition ${
                  cardStyle === option.id
                    ? "border-teal-400 bg-teal-300/25 text-teal-950 shadow-glow dark:text-teal-100"
                    : "border-slate-300 bg-white/70 text-slate-700 dark:border-white/10 dark:bg-white/10 dark:text-slate-200"
                }`}
                onClick={() => setCardStyle(option.id)}
              >
                <span className={`h-10 w-7 rounded-md border border-white/60 shadow-sm ${option.accent}`} />
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div className="settings-section">
          <p className="settings-section-title mb-2 text-sm font-black text-slate-900 dark:text-white">Table Layout</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {TABLE_LAYOUT_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                className={`table-layout-option ${
                  tableLayout === option.id ? "table-layout-option-active" : ""
                }`}
                onClick={() => setTableLayout(option.id)}
              >
                <span className={`table-layout-preview table-layout-preview-${option.id}`} />
                <strong>{option.label}</strong>
                <small>{option.description}</small>
              </button>
            ))}
          </div>
        </div>

        <div className="settings-section">
          <p className="settings-section-title mb-2 text-sm font-black text-slate-900 dark:text-white">Table Theme</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-5">
            {TABLE_THEME_OPTIONS.map((option) => (
              <button
                key={option.id}
                className={`settings-choice grid justify-items-center gap-2 rounded-2xl border px-3 py-3 text-xs font-black transition ${
                  tableTheme === option.id
                    ? "border-amber-300 bg-amber-200/25 text-amber-950 shadow-glow dark:text-amber-100"
                    : "border-slate-300 bg-white/70 text-slate-700 dark:border-white/10 dark:bg-white/10 dark:text-slate-200"
                }`}
                onClick={() => setTableTheme(option.id)}
              >
                <span className={`h-8 w-14 rounded-full border border-white/60 shadow-sm ${option.accent}`} />
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div className="settings-section">
          <p className="settings-section-title mb-2 text-sm font-black text-slate-900 dark:text-white">Weather Theme</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {WEATHER_OPTIONS.map((option) => {
              const Icon = option.icon;
              return (
                <button
                  key={option.id}
                  className={`settings-choice grid justify-items-center gap-2 rounded-2xl border px-3 py-3 text-xs font-black transition ${
                    weatherTheme === option.id
                      ? "border-teal-400 bg-teal-300/25 text-teal-950 shadow-glow dark:text-teal-100"
                      : "border-slate-300 bg-white/70 text-slate-700 dark:border-white/10 dark:bg-white/10 dark:text-slate-200"
                  }`}
                  onClick={() => setWeatherTheme(option.id)}
                >
                  <Icon size={18} />
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="settings-section settings-sound-section">
          <div className="appearance-toggle" role="group" aria-label="Page appearance">
            <button
              type="button"
              className={theme === "light" ? "is-active" : ""}
              aria-pressed={theme === "light"}
              onClick={() => setTheme("light")}
            >
              <Sun size={17} />
              Light
            </button>
            <button
              type="button"
              className={theme === "dark" ? "is-active" : ""}
              aria-pressed={theme === "dark"}
              onClick={() => setTheme("dark")}
            >
              <Moon size={17} />
              Dark
            </button>
          </div>
        </div>

        <div className="settings-audio-panel grid gap-3 rounded-2xl border border-slate-300/70 bg-white/60 p-3 dark:border-white/10 dark:bg-white/10">
          <AudioChannelControl
            icon={Volume2}
            label="Master output"
            detail="Overall game audio"
            enabled={!muted}
            volume={masterVolume}
            onToggle={() => setMuted(!muted)}
            onVolume={setMasterVolume}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <AudioChannelControl
              icon={Music}
              label="Match music"
              detail="Calm background layer"
              enabled={musicEnabled}
              volume={musicVolume}
              onToggle={() => setMusicEnabled(!musicEnabled)}
              onVolume={setMusicVolume}
            />
            <AudioChannelControl
              icon={Gamepad2}
              label="Game sounds"
              detail="Cards, Thulla and results"
              enabled={gameplaySoundsEnabled}
              volume={gameplaySoundsVolume}
              onToggle={() => setGameplaySoundsEnabled(!gameplaySoundsEnabled)}
              onVolume={setGameplaySoundsVolume}
            />
            <AudioChannelControl
              icon={Sparkles}
              label="Interface sounds"
              detail="Buttons and confirmations"
              enabled={uiSoundsEnabled}
              volume={uiSoundsVolume}
              onToggle={() => setUiSoundsEnabled(!uiSoundsEnabled)}
              onVolume={setUiSoundsVolume}
            />
            <AudioChannelControl
              icon={Mic2}
              label="Voice chat"
              detail="Other players at the table"
              enabled={voiceEnabled}
              volume={voiceVolume}
              onToggle={() => setVoiceEnabled(!voiceEnabled)}
              onVolume={setVoiceVolume}
            />
          </div>
          <button
            type="button"
            className="settings-privacy-toggle"
            aria-pressed={hapticsEnabled}
            onClick={() => setHapticsEnabled(!hapticsEnabled)}
          >
            <Vibrate size={18} />
            <span><strong>Touch feedback</strong><small>Short mobile vibration for important table events.</small></span>
            <b>{hapticsEnabled ? "On" : "Off"}</b>
          </button>
        </div>

        <div className="settings-share-privacy settings-section">
          <div className="settings-share-privacy-heading">
            <Share2 size={18} />
            <div>
              <p className="settings-section-title">Shared result privacy</p>
              <small>Choose what appears on the match card you share.</small>
            </div>
          </div>
          <button
            type="button"
            className="settings-privacy-toggle"
            aria-pressed={shareAvatarInResults}
            onClick={() => setShareAvatarInResults((current) => !current)}
          >
            <UserRound size={18} />
            <span>
              <strong>Include my profile avatar</strong>
              <small>Uses initials automatically if the image cannot load.</small>
            </span>
            <b>{shareAvatarInResults ? "On" : "Off"}</b>
          </button>
          <button
            type="button"
            className="settings-privacy-toggle"
            aria-pressed={shareUsernameInResults}
            onClick={() => setShareUsernameInResults((current) => !current)}
          >
            <UserRound size={18} />
            <span>
              <strong>Allow my username in shared results</strong>
              <small>When off, only your in-game display name is used.</small>
            </span>
            <b>{shareUsernameInResults ? "On" : "Off"}</b>
          </button>
        </div>
      </div>
    </Modal>
  );
}

function AudioChannelControl({
  icon: Icon,
  label,
  detail,
  enabled,
  volume,
  onToggle,
  onVolume
}: {
  icon: typeof Volume2;
  label: string;
  detail: string;
  enabled: boolean;
  volume: number;
  onToggle: () => void;
  onVolume: (volume: number) => void;
}) {
  return (
    <div className="rounded-xl border border-slate-300/70 bg-white/55 p-3 dark:border-white/10 dark:bg-slate-950/25">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2 text-slate-900 dark:text-white">
          <Icon size={18} />
          <span className="min-w-0"><strong className="block text-sm">{label}</strong><small className="block truncate text-slate-500 dark:text-slate-400">{detail}</small></span>
        </div>
        <button type="button" className="secondary-button px-3 py-2" onClick={onToggle} aria-pressed={enabled}>
          {enabled ? "On" : "Off"}
        </button>
      </div>
      <label className="grid grid-cols-[1fr_auto] items-center gap-3 text-xs font-black text-slate-500 dark:text-slate-300">
        <input type="range" min={0} max={1} step={0.01} value={volume} disabled={!enabled} onChange={(event) => onVolume(Number(event.target.value))} />
        <span className="w-10 text-right">{Math.round(volume * 100)}%</span>
      </label>
    </div>
  );
}
