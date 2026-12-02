import Phaser from 'phaser'
import { gameEvents, type StartFishingParams } from '../../game/bridge'
import { TUNING } from '../../game/config/tuning'
import { FixedStepper } from '../../game/sim/fixedStepper'
import { FishingTrip, type TripEvent } from '../../game/trip'
import { VIEW_HEIGHT, WATER_LEVEL_Y } from '../../game/units'
import { FishingCamera } from '../camera/FishingCamera'
import { hookedPose } from '../hookedPose'
import { HudReporter } from '../hud/HudReporter'
import { NoticeThrottle } from '../hud/NoticeThrottle'
import { InputController } from '../input/InputController'
import { SCENE_KEYS } from '../sceneKeys'
import { lerp, onSceneShutdown } from '../util'
import { BOAT_X, BoatView, boatCentreY, rodTipFor } from '../views/BoatView'
import { EncounterView } from '../views/EncounterView'
import { FishView } from '../views/FishView'
import { FogView } from '../views/FogView'
import { HookView } from '../views/HookView'
import { LineView } from '../views/LineView'
import { TerrainView } from '../views/TerrainView'
import { WaterView } from '../views/WaterView'
import { surfaceYAt } from '../waves'

/** While the hook waits at the rod, it dangles this far below the rod tip, px. */
const READY_DANGLE_PX = 6

/**
 * Draws one fishing trip and feeds it input; every rule lives in FishingTrip. All per-trip state is (re)built in
 * init()/create() — Phaser reuses the scene instance across starts, so nothing here relies on class-field
 * initialisers.
 *
 * Frame flow: FixedStepper runs step(dt) zero or more times, then renderFrame(alpha) interpolates every view
 * between the previous and current simulation state.
 */
export class FishingScene extends Phaser.Scene {
  private params!: StartFishingParams
  private trip!: FishingTrip
  private stepper!: FixedStepper

  private simTimeS!: number
  private boatY!: number
  private prevBoatY!: number
  private ended!: boolean

  private controls!: InputController
  private fishCamera!: FishingCamera
  private hud!: HudReporter
  private notices!: NoticeThrottle

  private waterView!: WaterView
  private terrainView!: TerrainView
  private fishView!: FishView
  private encounterView!: EncounterView
  private fogView!: FogView
  private lineView!: LineView
  private hookView!: HookView
  private boatView!: BoatView

  constructor() {
    super({ key: SCENE_KEYS.fishing })
  }

  init(data: StartFishingParams): void {
    this.params = data
  }

  create(): void {
    const { areaId, loadout, look } = this.params
    this.ended = false
    this.simTimeS = 0
    this.boatY = boatCentreY(surfaceYAt(BOAT_X, 0))
    this.prevBoatY = this.boatY
    this.trip = new FishingTrip({
      areaId,
      loadout,
      seed: (Math.random() * 0x100000000) >>> 0,
      rodTip: rodTipFor(this.boatY),
    })
    this.stepper = new FixedStepper(TUNING.sim.stepHz, TUNING.sim.maxFrameMs)
    const { area, world } = this.trip

    // Views (created in layer order for readability; depth comes from Layer)
    this.fishCamera = new FishingCamera(this.cameras.main, boatCentreY(WATER_LEVEL_Y))
    this.waterView = new WaterView(this, area.palette)
    this.terrainView = new TerrainView(this, world, area.palette)
    this.fishView = new FishView(this)
    this.encounterView = new EncounterView(this)
    this.fogView = new FogView(this, area, loadout.lightFraction)
    this.lineView = new LineView(this)
    this.hookView = new HookView(this, loadout.hookSizePx)
    this.boatView = new BoatView(this, this.boatY, look)

    // Bridge + input
    this.hud = new HudReporter()
    this.notices = new NoticeThrottle()
    this.controls = new InputController(
      this,
      (x, y) => {
        if (!this.ended) this.emit(this.trip.primary(x, y))
      },
      () => {
        if (!this.ended) this.trip.leaveBottom()
      },
    )

    onSceneShutdown(this, () => this.cleanup())

    this.renderFrame(0, 0)
    this.reportHud()
  }

  update(_time: number, delta: number): void {
    if (this.ended) return
    if (this.controls.consumeFinishRequest()) {
      this.finishTrip()
      return
    }
    const alpha = this.stepper.advance(delta, (dt) => this.step(dt))
    if (this.trip.lineBroken) {
      this.finishTrip()
      return
    }
    this.renderFrame(alpha, delta)
    this.reportHud()
  }

  /** True while a trip is in progress (used by the controller's endTrip()). */
  isTripRunning(): boolean {
    return this.sys.isActive() && !this.ended
  }

  /**
   * End the trip: keep hooked fish that fit, stop the scene, then emit `tripEnded` exactly once.
   * The scene is stopped *before* the event so a listener may immediately start the next trip.
   */
  finishTrip(): void {
    if (this.ended) return
    this.ended = true

    const { events, result } = this.trip.finish()
    this.emit(events)
    this.reportHud()
    // Immediate (not queued like this.scene.stop()), so a restart triggered by the event can't be undone.
    this.game.scene.stop(this.scene.key)
    gameEvents.emit('tripEnded', result)
  }

  private step(dt: number): void {
    this.simTimeS += dt
    this.prevBoatY = this.boatY
    this.boatY = boatCentreY(surfaceYAt(BOAT_X, this.simTimeS))
    const { hook } = this.trip
    const top = this.fishCamera.scrollY
    this.emit(
      this.trip.step(dt, this.controls.read(hook.x, hook.y), rodTipFor(this.boatY), {
        top,
        bottom: top + VIEW_HEIGHT,
      }),
    )
  }

  private emit(events: readonly TripEvent[]): void {
    for (const event of events) {
      if (event.type === 'fishCaught') gameEvents.emit('fishCaught', event.fish)
      else this.notices.emit(event.kind, event.message)
    }
  }

  // ---------------------------------------------------------------------------
  // Rendering
  // ---------------------------------------------------------------------------

  private renderFrame(alpha: number, deltaMs: number): void {
    const { hook, fish, encounters, hookedFish, hookedChests } = this.trip
    const hookX = lerp(hook.prevX, hook.x, alpha)
    const hookY = lerp(hook.prevY, hook.y, alpha)
    const renderTimeS = this.simTimeS - (1 - alpha) / TUNING.sim.stepHz

    this.fishCamera.update(deltaMs, hook, hookY)
    const scrollY = this.fishCamera.scrollY

    this.waterView.update(scrollY, renderTimeS)
    this.terrainView.update(scrollY)
    this.fogView.update(scrollY)

    this.boatView.update(lerp(this.prevBoatY, this.boatY, alpha))
    const rodTip = this.boatView.rodTip

    if (hook.phase === 'ready') {
      this.hookView.setEye(rodTip.x, rodTip.y + READY_DANGLE_PX)
    } else {
      this.hookView.setCentre(hookX, hookY)
    }
    this.hookView.setFog(this.fogView.alpha)

    this.fishView.update(
      fish.fish,
      alpha,
      {
        fish: hookedFish,
        total: hookedFish.length + hookedChests.length,
        x: hookX,
        y: hookY,
      },
      renderTimeS,
    )

    this.encounterView.update(encounters.all(), alpha, renderTimeS)
    hookedChests.forEach((chest, i) => {
      const pose = hookedPose(
        hookedFish.length + i,
        hookedFish.length + hookedChests.length,
        chest.h,
        renderTimeS,
      )
      this.encounterView.drawHooked(chest, hookX + pose.dx, hookY + pose.dy, pose.rotation - Math.PI / 2)
    })

    this.lineView.update(rodTip, this.hookView.eye, hook.phase, Math.hypot(hook.vx, hook.vy))
  }

  private reportHud(): void {
    this.hud.report(this.trip.hud())
  }

  private cleanup(): void {
    this.ended = true
    this.controls.destroy()
    this.waterView.destroy()
    this.terrainView.destroy()
    this.fishView.destroy()
    this.encounterView.destroy()
    this.fogView.destroy()
    this.lineView.destroy()
    this.hookView.destroy()
    this.boatView.destroy()
  }
}
