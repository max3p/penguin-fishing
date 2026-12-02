import Phaser from 'phaser'
import { gameEvents, type GameHandle, type StartFishingParams } from '../game/bridge'
import { ART_HEIGHT, ART_WIDTH } from '../game/units'
import { BOOT_COMPLETE_EVENT, SCENE_KEYS } from './sceneKeys'
import { BootScene } from './scenes/BootScene'
import { FishingScene } from './scenes/FishingScene'

/**
 * Create the Phaser game inside `parent` (which React sizes to a whole-number multiple of the art resolution).
 * The canvas is only ART_WIDTH x ART_HEIGHT pixels; Scale.FIT stretches it over `parent` and `pixelArt`
 * makes the browser upscale it with nearest-neighbour filtering, so every sprite, line and polygon ends up
 * on the same chunky pixel grid.
 */
export function createGame(parent: HTMLElement): GameHandle {
  let booted = false
  let destroyed = false
  /** A trip requested before BootScene finished. */
  let pending: StartFishingParams | null = null

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: ART_WIDTH,
    height: ART_HEIGHT,
    backgroundColor: '#000000',
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    // Nearest-neighbour textures, no antialiasing, and texture-based objects drawn at whole pixels.
    pixelArt: true,
    roundPixels: true,
    banner: false,
    scene: [BootScene, FishingScene],
  })

  const startTrip = (params: StartFishingParams) => {
    game.scene.start(SCENE_KEYS.fishing, params)
  }

  const onBootComplete = () => {
    booted = true
    const queued = pending
    pending = null
    if (queued && !destroyed) startTrip(queued)
  }
  game.events.once(BOOT_COMPLETE_EVENT, onBootComplete)

  const runningScene = (): FishingScene | null => {
    if (!booted || destroyed) return null
    const scene = game.scene.getScene<FishingScene>(SCENE_KEYS.fishing)
    return scene instanceof FishingScene && scene.isTripRunning() ? scene : null
  }

  return {
    controller: {
      startFishing(params) {
        if (destroyed) return
        if (!booted) {
          pending = params
          return
        }
        startTrip(params)
      },
      endTrip() {
        if (destroyed) return
        if (pending) {
          // The trip was requested but never got to start (still booting): end it with an empty bucket.
          const { areaId } = pending
          pending = null
          gameEvents.emit('tripEnded', {
            areaId,
            fish: [],
            loot: {},
            chests: [],
            lineBroken: false,
            maxDepthM: 0,
          })
          return
        }
        runningScene()?.finishTrip()
      },
    },
    destroy() {
      if (destroyed) return
      destroyed = true
      pending = null
      game.events.off(BOOT_COMPLETE_EVENT, onBootComplete)
      game.destroy(true)
    },
  }
}
