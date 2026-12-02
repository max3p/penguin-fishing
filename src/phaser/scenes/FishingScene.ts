import Phaser from 'phaser'
import { gameEvents, type StartFishingParams, type TripEnded } from '../../game/bridge'
import { BAITS } from '../../game/config/baits'
import { getArea, subZoneAt, type AreaDef } from '../../game/config/areas'
import { MATERIALS } from '../../game/config/materials'
import { SPECIES, type SpeciesDef } from '../../game/config/species'
import { TUNING } from '../../game/config/tuning'
import { effectiveDepthLimitM } from '../../game/loadout'
import { FishingSession } from '../../game/session'
import { findCatch } from '../../game/sim/collision'
import { Encounters, type Encounter } from '../../game/sim/encounters'
import { createFishPopulation } from '../../game/sim/fish'
import { FixedStepper } from '../../game/sim/fixedStepper'
import { createHook } from '../../game/sim/hook'
import type { FishModel, FishState, HookEvent, HookModel, WorldModel } from '../../game/sim/types'
import { createWorld } from '../../game/sim/world'
import { VIEW_HEIGHT, WATER_LEVEL_Y, toMeters, toPx } from '../../game/units'
import { FishingCamera } from '../camera/FishingCamera'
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
  private encounters!: Encounters
  private session!: FishingSession
  private stepper!: FixedStepper

  private simTimeS!: number
  private boatY!: number
  private prevBoatY!: number
  /** Fish currently on the hook (already removed from the population). */
  private hookedFish!: FishState[]
  /** Deepest the hook went this trip, whole m. */
  private deepestM!: number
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
    const { areaId, loadout } = this.params
    this.area = getArea(areaId)
    this.maxDepthM = effectiveDepthLimitM(areaId, loadout)
    this.ended = false
    this.deepestM = 0
    this.hookedFish = []

    // Simulation
    this.simTimeS = 0
    this.boatY = boatCentreY(surfaceYAt(BOAT_X, 0))
    this.prevBoatY = this.boatY
    this.world = createWorld(this.area, this.maxDepthM)
    this.hook = createHook(
      {
        castRangePx: toPx(loadout.castRangeM),
        sizePx: loadout.hookSizePx,
        fishCapacity: loadout.hookCapacity,
      },
      rodTipFor(this.boatY),
    )
    this.fish = createFishPopulation(this.area, (Math.random() * 0x100000000) >>> 0)
    this.session = new FishingSession(areaId, loadout.capacityKg, loadout.maxFishKg, loadout.lineStrength)
    this.encounters = new Encounters(this.area, (Math.random() * 0x100000000) >>> 0)
    this.stepper = new FixedStepper(TUNING.sim.stepHz, TUNING.sim.maxFrameMs)

    // Views (created in layer order for readability; depth comes from Layer)
    this.fishCamera = new FishingCamera(this.cameras.main, boatCentreY(WATER_LEVEL_Y))
    this.waterView = new WaterView(this, this.area.palette)
    this.terrainView = new TerrainView(this, this.world, this.area.palette)
    this.fishView = new FishView(this)
    this.encounterView = new EncounterView(this)
    this.fogView = new FogView(this, this.area, loadout.lightFraction)
    this.lineView = new LineView(this)
    this.hookView = new HookView(this, loadout.hookSizePx)
    this.boatView = new BoatView(this, this.boatY, this.params.look)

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
    const alpha = this.stepper.advance(delta, (dt) => {
      if (!this.session.lineBroken) this.step(dt)
    })
    if (this.session.lineBroken) {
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

    this.landHookedFish()
    this.reportHud()

    const result: TripEnded = {
      areaId: this.session.areaId,
      fish: [...this.session.fish],
      loot: this.session.loot,
      lineBroken: this.session.lineBroken,
      maxDepthM: this.deepestM,
    }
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

    this.session.tick(dt)
    const input = this.controls.read(this.hook.x, this.hook.y)
    const touched = this.hook.phase === 'falling' ? this.encounters.touching(this.hook) : []
    const pushX = touched
      .filter((e) => e.kind === 'current')
      .reduce((sum, e) => sum + e.dir * TUNING.encounters.currentPushPx, 0)
    for (const event of this.hook.step(dt, { ...input, pushX }, this.world)) this.handleHookEvent(event)

    const top = this.fishCamera.scrollY
    const hook = this.hook
    this.fish.update(
      dt,
      this.world,
      { top, bottom: top + VIEW_HEIGHT },
      hook.phase === 'ready'
        ? null
        : { x: hook.x, y: hook.y, attracting: hook.phase === 'falling', bait: this.params.loadout.bait },
    )

    this.encounters.update(dt, this.world, { top, bottom: top + VIEW_HEIGHT })

    this.checkEncounters()
    if (!this.session.lineBroken) this.checkCatch()
  }

  private handleHookEvent(event: HookEvent): void {
    switch (event.type) {
      case 'reelComplete':
        this.landHookedFish()
        break
      case 'depthLimitReached':
        this.notices.emit('depthLimit', this.depthLimitMessage())
        break
      case 'castLanded':
        break
    }
  }

  /** Put everything on the hook into the bucket. */
  private landHookedFish(): void {
    const hooked = this.hookedFish
    this.hookedFish = []
    for (const f of hooked)
      if (this.session.canFit(f.weightKg)) gameEvents.emit('fishCaught', this.session.add(f))
  }

  private checkEncounters(): void {
    const hook = this.hook
    if (hook.phase !== 'falling' && hook.phase !== 'reeling') return
    for (const e of this.encounters.touching(hook)) this.handleEncounter(e)
  }

  private handleEncounter(e: Encounter): void {
    switch (e.kind) {
      case 'chest':
        this.encounters.remove(e.id)
        if (e.material) {
          this.session.addLoot(e.material)
          this.notices.emit('loot', `You found a treasure chest: ${MATERIALS[e.material].name}!`)
        }
        break
      case 'current':
        // Reeling pulls straight through; only a drifting hook strains the line.
        if (this.hook.phase === 'falling')
          this.hurtLine(TUNING.encounters.damage.current, 'The current strains your line!')
        break
      case 'jellyfish':
        this.hurtLine(TUNING.encounters.damage.jellyfish, 'A jellyfish stung your line!')
        break
      case 'ice':
        this.hurtLine(TUNING.encounters.damage.ice, 'Ice scraped your line!')
        break
    }
  }

  /** Damage the line; if it snaps, whatever is on the hook is lost and the trip ends after this step. */
  private hurtLine(amount: number, message: string): void {
    if (!this.session.damageLine(amount)) return
    if (this.session.lineBroken) this.hookedFish = []
    else this.notices.emit('lineDamaged', message)
  }

  private checkCatch(): void {
    const hook = this.hook
    if (hook.phase !== 'falling' && hook.phase !== 'reeling') return
    if (hook.hookedFishIds.length >= hook.fishCapacity) return
    const { bait } = this.params.loadout
    const target = findCatch(hook, this.fish.fish.values(), bait)
    if (!target) {
      this.hintBait()
      return
    }

    const species = SPECIES[target.species]
    const weight = target.weightKg.toFixed(1)
    const hookedKg = this.hookedFish.reduce((sum, f) => sum + f.weightKg, 0)
    switch (this.session.verdict(target.weightKg, hookedKg)) {
      case 'ok':
        if (hook.attachFish(target.id)) this.hookedFish.push(this.fish.remove(target.id) ?? target)
        break
      case 'tooBig':
        // Too big for the rod: the fish snaps free and bolts. A charging one rams the line.
        if (species.behavior === 'aggressive')
          this.hurtLine(TUNING.encounters.ramDamage, `A ${species.name} rammed your line!`)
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
          `That ${species.name} (${weight} kg) is too heavy — only ${Math.max(0, this.session.remainingKg - hookedKg).toFixed(1)} kg left in your bucket.`,
        )
        break
    }
  }

  /** Touching a bait-only fish without its bait: say what it wants. */
  private hintBait(): void {
    for (const f of this.fish.fish.values()) {
      const { bait, baitOnly, name } = SPECIES[f.species] as SpeciesDef
      if (!baitOnly || !bait || bait === this.params.loadout.bait) continue
      if (findCatch(this.hook, [f], bait))
        this.notices.emit('needsBait', `The ${name} only bites on ${BAITS[bait].name}.`)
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
    this.fishView.update(this.fish.fish, alpha, { fish: hooked, x: hookX, y: hookY }, renderTimeS)

    this.encounterView.update(this.encounters.all(), alpha, renderTimeS)

    this.lineView.update(rodTip, this.hookView.eye, hook.phase, Math.hypot(hook.vx, hook.vy))
  }

  private reportHud(): void {
    const hook = this.hook
    const session = this.session
    const depthM = hook.phase === 'ready' ? 0 : Math.max(0, Math.floor(toMeters(hook.y - WATER_LEVEL_Y)))
    this.deepestM = Math.max(this.deepestM, Math.min(depthM, this.maxDepthM))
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
      lineHp: session.lineHp,
      lineStrength: session.lineStrength,
      hookedCount: this.hookedFish.length,
      hookCapacity: hook.fishCapacity,
    })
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
    this.hookedFish = []
  }
}
