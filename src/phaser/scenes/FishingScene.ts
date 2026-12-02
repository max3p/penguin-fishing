import Phaser from 'phaser'
import { gameEvents, type StartFishingParams, type TripEnded } from '../../game/bridge'
import { getArea, subZoneAt, type AreaDef } from '../../game/config/areas'
import { SPECIES } from '../../game/config/species'
import { TUNING } from '../../game/config/tuning'
import { effectiveDepthLimitM } from '../../game/loadout'
import { FishingSession } from '../../game/session'
import { findCatch } from '../../game/sim/collision'
import { createFishPopulation } from '../../game/sim/fish'
import { FixedStepper } from '../../game/sim/fixedStepper'
import { createHook } from '../../game/sim/hook'
import type { FishModel, FishState, HookEvent, HookModel, WorldModel } from '../../game/sim/types'
import { createWorld } from '../../game/sim/world'
import { VIEW_HEIGHT, WATER_LEVEL_Y, toMeters } from '../../game/units'
import { FishingCamera } from '../camera/FishingCamera'
import { HudReporter } from '../hud/HudReporter'
import { NoticeThrottle } from '../hud/NoticeThrottle'
import { InputController } from '../input/InputController'
import { SCENE_KEYS } from '../sceneKeys'
import { lerp, onSceneShutdown } from '../util'
import { BOAT_X, BoatView, boatCentreY, rodTipFor } from '../views/BoatView'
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
 * One fishing trip. All per-trip state is (re)built in init()/create() — Phaser reuses the scene instance
 * across starts, so nothing here relies on class-field initialisers.
 *
 * Frame flow: FixedStepper runs step(dt) zero or more times (boat bob -> rod tip -> hook -> fish -> catch),
 * then renderFrame(alpha) interpolates every view between the previous and current simulation state.
 */
export class FishingScene extends Phaser.Scene {
  private params!: StartFishingParams
  private area!: AreaDef
  private maxDepthM!: number

  private world!: WorldModel
  private hook!: HookModel
  private fish!: FishModel
  private session!: FishingSession
  private stepper!: FixedStepper

  private simTimeS!: number
  private boatY!: number
  private prevBoatY!: number
  /** Fish currently on the hook (already removed from the population). */
  private hookedFish!: FishState | null
  private ended!: boolean

  private controls!: InputController
  private fishCamera!: FishingCamera
  private hud!: HudReporter
  private notices!: NoticeThrottle

  private waterView!: WaterView
  private terrainView!: TerrainView
  private fishView!: FishView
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
    const { areaId, loadout } = this.params
    this.area = getArea(areaId)
    this.maxDepthM = effectiveDepthLimitM(areaId, loadout)
    this.ended = false
    this.hookedFish = null

    // Simulation
    this.simTimeS = 0
    this.boatY = boatCentreY(surfaceYAt(BOAT_X, 0))
    this.prevBoatY = this.boatY
    this.world = createWorld(this.area, this.maxDepthM)
    this.hook = createHook(
      { castRangePx: TUNING.hook.castRangePx, sizePx: loadout.hookSizePx },
      rodTipFor(this.boatY),
    )
    this.fish = createFishPopulation(this.area, (Math.random() * 0x100000000) >>> 0)
    this.session = new FishingSession(areaId, loadout.capacityKg, loadout.maxFishKg)
    this.stepper = new FixedStepper(TUNING.sim.stepHz, TUNING.sim.maxFrameMs)

    // Views (created in layer order for readability; depth comes from Layer)
    this.fishCamera = new FishingCamera(this.cameras.main, boatCentreY(WATER_LEVEL_Y))
    this.waterView = new WaterView(this, this.area.palette)
    this.terrainView = new TerrainView(this, this.world, this.area.palette)
    this.fishView = new FishView(this)
    this.fogView = new FogView(this, this.area)
    this.lineView = new LineView(this)
    this.hookView = new HookView(this, loadout.hookSizePx)
    this.boatView = new BoatView(this, this.boatY)

    // Bridge + input
    this.hud = new HudReporter()
    this.notices = new NoticeThrottle()
    this.controls = new InputController(this, (x, y) => this.handlePrimary(x, y))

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
    this.renderFrame(alpha, delta)
    this.reportHud()
  }

  /** True while a trip is in progress (used by the controller's endTrip()). */
  isTripRunning(): boolean {
    return this.sys.isActive() && !this.ended
  }

  /**
   * End the trip: keep a hooked fish if it fits, stop the scene, then emit `tripEnded` exactly once.
   * The scene is stopped *before* the event so a listener may immediately start the next trip.
   */
  finishTrip(): void {
    if (this.ended) return
    this.ended = true

    const hooked = this.hookedFish
    this.hookedFish = null
    if (hooked && this.session.canFit(hooked.weightKg)) {
      gameEvents.emit('fishCaught', this.session.add(hooked))
    }
    this.reportHud()

    const result: TripEnded = { areaId: this.session.areaId, fish: [...this.session.fish] }
    // Immediate (not queued like this.scene.stop()), so a restart triggered by the event can't be undone.
    this.game.scene.stop(this.scene.key)
    gameEvents.emit('tripEnded', result)
  }

  // ---------------------------------------------------------------------------
  // Simulation step
  // ---------------------------------------------------------------------------

  private step(dt: number): void {
    this.simTimeS += dt
    this.prevBoatY = this.boatY
    this.boatY = boatCentreY(surfaceYAt(BOAT_X, this.simTimeS))
    const rodTip = rodTipFor(this.boatY)
    this.hook.setRodTip(rodTip.x, rodTip.y)

    const input = this.controls.read(this.hook.x, this.hook.y)
    for (const event of this.hook.step(dt, input, this.world)) this.handleHookEvent(event)

    const top = this.fishCamera.scrollY
    const hook = this.hook
    this.fish.update(
      dt,
      this.world,
      { top, bottom: top + VIEW_HEIGHT },
      hook.phase === 'ready'
        ? null
        : { x: hook.x, y: hook.y, attracting: hook.phase === 'falling' && hook.hookedFishId === null },
    )

    this.checkCatch()
  }

  private handleHookEvent(event: HookEvent): void {
    switch (event.type) {
      case 'reelComplete': {
        const caught = this.hookedFish
        this.hookedFish = null
        if (caught && caught.id === event.fishId && this.session.canFit(caught.weightKg)) {
          gameEvents.emit('fishCaught', this.session.add(caught))
        }
        break
      }
      case 'depthLimitReached':
        this.notices.emit('depthLimit', this.depthLimitMessage())
        break
      case 'castLanded':
        break
    }
  }

  private checkCatch(): void {
    const hook = this.hook
    if (hook.phase !== 'falling' || hook.hookedFishId !== null || this.hookedFish) return
    const target = findCatch(hook, this.fish.fish.values())
    if (!target) return

    const species = SPECIES[target.species]
    const weight = target.weightKg.toFixed(1)
    switch (this.session.verdict(target.weightKg)) {
      case 'ok':
        if (hook.attachFish(target.id)) this.hookedFish = this.fish.remove(target.id) ?? target
        break
      case 'tooBig':
        // Too big for the rod: the fish snaps free and bolts.
        this.fish.scare(target.id, hook.x, hook.y)
        this.notices.emit(
          'tooBig',
          `That ${species.name} (${weight} kg) broke free! Your rod only lands fish up to ${this.session.maxFishKg} kg.`,
        )
        break
      case 'noRoom':
        this.fish.scare(target.id, hook.x, hook.y)
        this.notices.emit(
          'tooHeavy',
          `That ${species.name} (${weight} kg) is too heavy — only ${this.session.remainingKg.toFixed(1)} kg left in your bucket.`,
        )
        break
    }
  }

  private handlePrimary(worldX: number, worldY: number): void {
    if (this.ended) return
    const hook = this.hook
    if (hook.phase === 'ready') {
      if (this.session.isFull) {
        this.notices.emit('bucketFull', 'Your bucket is full! Head back to the village to sell your catch.')
      } else {
        hook.cast(worldX, worldY, this.world)
      }
    } else if (hook.phase === 'casting' || hook.phase === 'falling') {
      hook.reel()
    }
  }

  private depthLimitMessage(): string {
    const { loadout } = this.params
    return loadout.lineDepthM < this.area.depthLimitM
      ? `Your line only reaches ${this.maxDepthM} m. Buy a longer line at the shop to fish deeper.`
      : `You've hit the bottom of ${this.area.name} (${this.maxDepthM} m).`
  }

  // ---------------------------------------------------------------------------
  // Rendering
  // ---------------------------------------------------------------------------

  private renderFrame(alpha: number, deltaMs: number): void {
    const hook = this.hook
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

    const hooked = this.hookedFish
    this.fishView.update(
      this.fish.fish,
      alpha,
      hooked ? { fish: hooked, x: hookX, y: hookY } : null,
      renderTimeS,
    )

    this.lineView.update(rodTip, this.hookView.eye, hook.phase, Math.hypot(hook.vx, hook.vy))
  }

  private reportHud(): void {
    const hook = this.hook
    const session = this.session
    const depthM = hook.phase === 'ready' ? 0 : Math.max(0, Math.floor(toMeters(hook.y - WATER_LEVEL_Y)))
    this.hud.report({
      areaId: session.areaId,
      subZone: subZoneAt(this.area, depthM).name,
      depthM,
      maxDepthM: this.maxDepthM,
      bucketKg: session.weightKg,
      capacityKg: session.capacityKg,
      fishCount: session.fish.length,
      bucketValue: session.value,
      phase: hook.phase,
      bucketFull: session.isFull,
    })
  }

  private cleanup(): void {
    this.ended = true
    this.controls.destroy()
    this.waterView.destroy()
    this.terrainView.destroy()
    this.fishView.destroy()
    this.fogView.destroy()
    this.lineView.destroy()
    this.hookView.destroy()
    this.boatView.destroy()
    this.hookedFish = null
  }
}
