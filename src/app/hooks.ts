import { useSyncExternalStore } from 'react'
import { useStore } from 'react-redux'
import { gameEvents, type HudSnapshot } from '../game/bridge'
import type { AppStore } from '../state/store'

/** Typed access to the store itself (for reading state inside effects without subscribing). */
export const useAppStore = useStore.withTypes<AppStore>()

const subscribeHud = (onChange: () => void) => gameEvents.on('hud', onChange)
const getHud = () => gameEvents.last('hud')

/** The latest HUD snapshot emitted by the fishing scene (undefined until the first one). */
export function useHudSnapshot(): HudSnapshot | undefined {
  return useSyncExternalStore(subscribeHud, getHud)
}
