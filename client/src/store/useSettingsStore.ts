import { create } from 'zustand';
import { WOBBLE_COLORS } from '@wobble-wars/shared';

export type QualityPreset = 'auto' | 'low' | 'medium' | 'high';
export type ResolvedQuality = 'low' | 'medium' | 'high';

interface SettingsState {
  playerName: string;
  preferredColorIndex: number;
  musicEnabled: boolean;
  sfxEnabled: boolean;
  volume: number; // 0 to 1
  quality: QualityPreset;
  resolvedQuality: ResolvedQuality;
  setPlayerName: (name: string) => void;
  setPreferredColorIndex: (idx: number) => void;
  setMusicEnabled: (enabled: boolean) => void;
  setSfxEnabled: (enabled: boolean) => void;
  setVolume: (volume: number) => void;
  setQuality: (quality: QualityPreset) => void;
  setResolvedQuality: (quality: ResolvedQuality) => void;
}

const STORAGE_KEY = 'wobble_wars_settings_v1';

function loadInitialSettings(): Partial<SettingsState> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<SettingsState>;
  } catch {
    return {};
  }
}

function saveSettings(state: SettingsState): void {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        playerName: state.playerName,
        preferredColorIndex: state.preferredColorIndex,
        musicEnabled: state.musicEnabled,
        sfxEnabled: state.sfxEnabled,
        volume: state.volume,
        quality: state.quality,
      })
    );
  } catch {
    // Ignore storage quota errors
  }
}

const initial = loadInitialSettings();

export const useSettingsStore = create<SettingsState>((set, get) => ({
  playerName: typeof initial.playerName === 'string' ? initial.playerName : '',
  preferredColorIndex:
    typeof initial.preferredColorIndex === 'number' &&
    initial.preferredColorIndex >= 0 &&
    initial.preferredColorIndex < WOBBLE_COLORS.length
      ? initial.preferredColorIndex
      : 0,
  musicEnabled: typeof initial.musicEnabled === 'boolean' ? initial.musicEnabled : true,
  sfxEnabled: typeof initial.sfxEnabled === 'boolean' ? initial.sfxEnabled : true,
  volume: typeof initial.volume === 'number' ? Math.max(0, Math.min(1, initial.volume)) : 0.7,
  quality:
    initial.quality === 'low' ||
    initial.quality === 'medium' ||
    initial.quality === 'high' ||
    initial.quality === 'auto'
      ? initial.quality
      : 'auto',
  resolvedQuality: 'high',

  setPlayerName: (playerName) => {
    set({ playerName });
    saveSettings(get());
  },
  setPreferredColorIndex: (preferredColorIndex) => {
    const safe = Math.max(0, Math.min(WOBBLE_COLORS.length - 1, preferredColorIndex));
    set({ preferredColorIndex: safe });
    saveSettings(get());
  },
  setMusicEnabled: (musicEnabled) => {
    set({ musicEnabled });
    saveSettings(get());
  },
  setSfxEnabled: (sfxEnabled) => {
    set({ sfxEnabled });
    saveSettings(get());
  },
  setVolume: (volume) => {
    set({ volume: Math.max(0, Math.min(1, volume)) });
    saveSettings(get());
  },
  setQuality: (quality) => {
    set({ quality });
    saveSettings(get());
  },
  setResolvedQuality: (resolvedQuality) => {
    set({ resolvedQuality });
  },
}));
