import { createContext, useContext, useMemo, type PropsWithChildren } from "react";
import { getSceneControlTheme } from "@/theme/tableAtmosphere";

type SceneControls = ReturnType<typeof getSceneControlTheme>;
const SceneControlsContext = createContext<SceneControls | null>(null);

/** A match owns its visual materials; account/Home controls keep their own finish. */
export function SceneControlsProvider({ id, children }: PropsWithChildren<{ id: string }>) {
  const value = useMemo(() => getSceneControlTheme(id), [id]);
  return <SceneControlsContext.Provider value={value}>{children}</SceneControlsContext.Provider>;
}

export function useSceneControls() { return useContext(SceneControlsContext); }
