import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import type { TableEffectsQuality } from "@/theme/gameAppearance";

interface AppearanceStore {
  tableThemeId: string;
  cardFaceThemeId: string;
  cardBackThemeId: string;
  effectsQuality: TableEffectsQuality;
  setTableTheme: (id: string) => void;
  setCardFaceTheme: (id: string) => void;
  setCardBackTheme: (id: string) => void;
  setEffectsQuality: (quality: TableEffectsQuality) => void;
}

export const useAppearanceStore = create<AppearanceStore>()(
  persist(
    (set) => ({
      tableThemeId: "casino",
      cardFaceThemeId: "classic",
      cardBackThemeId: "emerald-bt",
      effectsQuality: "high",
      setTableTheme: (tableThemeId) => set({ tableThemeId }),
      setCardFaceTheme: (cardFaceThemeId) => set({ cardFaceThemeId }),
      setCardBackTheme: (cardBackThemeId) => set({ cardBackThemeId }),
      setEffectsQuality: (effectsQuality) => set({ effectsQuality })
    }),
    {
      name: "bhabhi-thulla-mobile-appearance-v1",
      storage: createJSONStorage(() => AsyncStorage)
    }
  )
);
