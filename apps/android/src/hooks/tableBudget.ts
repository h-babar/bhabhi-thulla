import {createContext,useContext} from "react";
import {useAppearanceStore} from "@/store/appearanceStore";
import type {TableEffectsQuality} from "@/theme/gameAppearance";
export const TableBudget=createContext<TableEffectsQuality|undefined>(undefined);
export function useBudget(){
 const requested=useAppearanceStore(s=>s.effectsQuality);
 return useContext(TableBudget)??requested;
}
