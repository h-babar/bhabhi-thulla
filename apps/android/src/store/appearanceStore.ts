import { allowedEffect, type CardEffect } from "@/game/cardEffects";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import type { TableEffectsQuality } from "@/theme/gameAppearance";
import { DEFAULT_ATMOSPHERE, getSimpleAtmosphereId, getTableAtmosphere, normalizeAtmosphereId, type TableAtmosphereId } from "@/theme/tableAtmosphere";

export const LASERS = { Mint:"#00E6AE", Ice:"#0ED6FF", Gold:"#FFB400", Rose:"#FF306B", Violet:"#AB65FF", Lime:"#8DE819" } as const;
export type Laser = keyof typeof LASERS;
interface AppearanceStore {
  cardEffect: CardEffect;
  laser: Laser;
  setLaser: (color: Laser) => void;
  tableThemeId: string;
  cardFaceThemeId: string;
  playTaps: 1 | 2;
  setPlayTaps: (count: 1 | 2) => void;
  cardBackThemeId: string;
  entrance:"Crown"|"Glide"|"Still";
  effectsQuality: TableEffectsQuality;
  atmosphereId: TableAtmosphereId;
  setTableTheme: (id: string) => void;
  setCardFaceTheme: (id: string) => void;
  setCardBackTheme: (id: string) => void;
  setEffectsQuality: (quality: TableEffectsQuality) => void;
  setAtmosphere: (id: TableAtmosphereId) => void;
}

export const useAppearanceStore = create<AppearanceStore>()(
  persist(
    (set) => ({
      tableThemeId: "casino",
      cardFaceThemeId: "vintage",
      cardEffect:"Off",
      laser: "Mint",
      setLaser: laser => set({laser}),
      playTaps: 1,
      setPlayTaps: (playTaps) => set({ playTaps }),
      cardBackThemeId: "emerald-bt",
      entrance:"Crown",
      effectsQuality: "high",
      atmosphereId: DEFAULT_ATMOSPHERE,
      setTableTheme: (id) => {
        const atmosphereId = getSimpleAtmosphereId(id);
        set({ tableThemeId: getTableAtmosphere(atmosphereId).tableThemeId!, atmosphereId });
      },
      setCardFaceTheme: (cardFaceThemeId) => set({ cardFaceThemeId }),
      setCardBackTheme: (cardBackThemeId) => set({ cardBackThemeId }),
      setEffectsQuality: (effectsQuality) => set({ effectsQuality }),
      setAtmosphere: (id) => {
        const preset = getTableAtmosphere(id);
        set({ atmosphereId: preset.id, ...(preset.tableThemeId ? { tableThemeId: preset.tableThemeId } : {}) });
      }
    }),
    {
      name: "bhabhi-thulla-mobile-appearance-v1",
      storage: createJSONStorage(() => AsyncStorage),
      merge: (persisted, current) => {
        const saved = persisted && typeof persisted === "object" && !Array.isArray(persisted) ? persisted as Partial<AppearanceStore> : {};
        const legacyDefaults = saved.playTaps === undefined;
        const atmosphereId = legacyDefaults && saved.atmosphereId === "simple-casino" ? DEFAULT_ATMOSPHERE : saved.atmosphereId === undefined && typeof saved.tableThemeId === "string"
          ? getSimpleAtmosphereId(saved.tableThemeId)
          : normalizeAtmosphereId(saved.atmosphereId);
        const preset = getTableAtmosphere(atmosphereId);
        return {
          ...current,
          entrance:saved.entrance==="Glide"||saved.entrance==="Still"?saved.entrance:"Crown",
          cardEffect:allowedEffect(saved.cardEffect,true),
          laser: saved.laser && Object.prototype.hasOwnProperty.call(LASERS,saved.laser) ? saved.laser : "Mint",
          tableThemeId: preset.tableThemeId ?? (typeof saved.tableThemeId === "string" ? saved.tableThemeId : current.tableThemeId),
          playTaps: saved.playTaps === 2 ? 2 : 1,
          cardFaceThemeId: typeof saved.cardFaceThemeId === "string" && !(legacyDefaults && saved.cardFaceThemeId === "classic") ? saved.cardFaceThemeId : current.cardFaceThemeId,
          cardBackThemeId: typeof saved.cardBackThemeId === "string" ? saved.cardBackThemeId : current.cardBackThemeId,
          effectsQuality: ["off", "low", "high"].includes(saved.effectsQuality ?? "") ? saved.effectsQuality! : current.effectsQuality,
          atmosphereId
        };
      }
    }
  )
);
