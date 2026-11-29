import { useEffect, useRef } from 'react'
import type { GameHandle } from '../../game/bridge'
import { createGame } from '../../phaser/createGame'
import { setController, useGameController } from './controller'
import { useTripLifecycle } from './useTripLifecycle'

/** Hosts the Phaser canvas (fills the stage) and wires the game to the store. */
export function GameCanvas() {
  const hostRef = useRef<HTMLDivElement>(null)
  const controller = useGameController()
  useTripLifecycle(controller)

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    let handle: GameHandle | null = null
    // Deferred so StrictMode's dev mount -> unmount -> mount cancels the first attempt
    // instead of booting two games into the same element.
    const timer = window.setTimeout(() => {
      try {
        handle = createGame(host)
        setController(handle.controller)
      } catch (error) {
        console.error('[game] failed to start', error)
      }
    }, 0)
    return () => {
      window.clearTimeout(timer)
      if (handle) {
        setController(null)
        handle.destroy()
        handle = null
      }
    }
  }, [])

  return <div ref={hostRef} className="game-canvas" />
}
