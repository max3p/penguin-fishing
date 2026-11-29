/**
 * Holds the FishingController of the running Phaser game so any component can reach it.
 * GameCanvas sets it when the game boots and clears it when the game is destroyed.
 */
import { useSyncExternalStore } from 'react'
import type { FishingController } from '../../game/bridge'

let current: FishingController | null = null
const listeners = new Set<() => void>()

export function setController(controller: FishingController | null): void {
  if (controller === current) return
  current = controller
  for (const listener of [...listeners]) listener()
}

export function getController(): FishingController | null {
  return current
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** The current controller, or null while the game is booting (or failed to boot). */
export function useGameController(): FishingController | null {
  return useSyncExternalStore(subscribe, getController)
}
