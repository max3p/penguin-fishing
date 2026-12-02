import type { HudSnapshot, NoticeKind, TripEnded } from './bridge'
import { getArea, subZoneAt, type AreaDef, type AreaId } from './config/areas'
import { BAITS } from './config/baits'
import { getSpecies } from './config/species'
import { TUNING } from './config/tuning'
import { effectiveDepthLimitM, type Loadout } from './loadout'
import { FishingSession } from './session'
import { findCatch } from './sim/collision'
import { Encounters, type Encounter } from './sim/encounters'
import { createFishPopulation } from './sim/fish'
import { createHook } from './sim/hook'
import type {
  FishModel,
  FishState,
  HookEvent,
  HookInput,
  HookModel,
  ViewRange,
  WorldModel,
} from './sim/types'
import { createWorld } from './sim/world'
import type { CaughtFish } from './types'
import { toMeters, toPx, WATER_LEVEL_Y } from './units'

export type TripEvent =
  { type: 'fishCaught'; fish: CaughtFish } | { type: 'notice'; kind: NoticeKind; message: string }

export interface TripOptions {
  areaId: AreaId
  loadout: Loadout
  /** Seeds the fish, hazards and chests. */
  seed: number
  rodTip: { x: number; y: number }
}

/**
 * One fishing trip: the whole simulation and every rule about what happens in it, with no engine code.
 * Step it at a fixed rate; each call returns what happened so the caller can show it.
 */
export class FishingTrip {
  readonly area: AreaDef
  /** Effective depth limit (area floor or line, whichever is shallower), m. */
  readonly maxDepthM: number
  readonly world: WorldModel
  readonly hook: HookModel
  readonly fish: FishModel
  readonly encounters: Encounters
  readonly session: FishingSession

  private readonly loadout: Loadout
  private onHook: FishState[] = []
  private chestsOnHook: Encounter[] = []
  private deepestPx = 0
  private events: TripEvent[] = []

  constructor({ areaId, loadout, seed, rodTip }: TripOptions) {
    this.loadout = loadout
    this.area = getArea(areaId)
    this.maxDepthM = effectiveDepthLimitM(areaId, loadout)
    this.world = createWorld(this.area, this.maxDepthM)
    this.hook = createHook(
      {
        castRangePx: toPx(loadout.castRangeM),
        sizePx: loadout.hookSizePx,
        fishCapacity: loadout.hookCapacity,
      },
      rodTip,
    )
    this.fish = createFishPopulation(this.area, seed)
    this.encounters = new Encounters(this.area, seed)
    this.session = new FishingSession(areaId, loadout.capacityKg, loadout.maxFishKg, loadout.lineStrength)
  }

  /** Fish currently on the hook (already removed from the population). */
  get hookedFish(): readonly FishState[] {
    return this.onHook
  }

  /** Chests being dragged up (already removed from the encounters). They weigh nothing but fill a place on the hook. */
  get hookedChests(): readonly Encounter[] {
    return this.chestsOnHook
  }

  /** The line has snapped: the trip is over and must be finished. */
  get lineBroken(): boolean {
    return this.session.lineBroken
  }

  /** Advance by dt seconds. Does nothing once the line has snapped. */
  step(dt: number, input: HookInput, rodTip: { x: number; y: number }, view: ViewRange): TripEvent[] {
    if (this.lineBroken) return []
    const { hook } = this
    this.session.tick(dt)
    hook.setRodTip(rodTip.x, rodTip.y)
    for (const event of hook.step(dt, { ...input, pushX: this.currentPush() }, this.world))
      this.handleHookEvent(event)
    if (hook.phase !== 'ready')
      this.deepestPx = Math.max(this.deepestPx, Math.min(hook.y - WATER_LEVEL_Y, this.world.depthLimitPx))

    this.fish.update(
      dt,
      this.world,
      view,
      hook.phase === 'ready'
        ? null
        : {
            x: hook.x,
            y: hook.y,
            attracting: hook.phase === 'falling' || hook.phase === 'resting',
            bait: this.loadout.bait,
          },
    )
    this.encounters.update(dt, this.world, view)

    if (hook.phase === 'falling' || hook.phase === 'resting' || hook.phase === 'reeling') {
      this.checkEncounters()
      this.checkCatches()
    }
    return this.takeEvents()
  }

  /** The player's one action: cast when the hook is ready, otherwise reel in. */
  primary(worldX: number, worldY: number): TripEvent[] {
    if (this.hook.phase !== 'ready') this.hook.reel()
    else if (this.session.isFull)
      this.notice('bucketFull', 'Your bucket is full! Head back to the village to sell your catch.')
    else this.hook.cast(worldX, worldY, this.world)
    return this.takeEvents()
  }

  /** The player is ready to leave the bottom: reel in. Does nothing while the hook is not resting there. */
  leaveBottom(): void {
    if (this.hook.phase === 'resting') this.hook.reel()
  }

  /** Bring in whatever is still on the hook (nothing, if the line snapped). Call once, when the trip ends. */
  finish(): { events: TripEvent[]; result: TripEnded } {
    this.landHookedFish()
    return {
      events: this.takeEvents(),
      result: {
        areaId: this.session.areaId,
        fish: [...this.session.fish],
        loot: this.session.loot,
        chests: [...this.session.chests],
        lineBroken: this.lineBroken,
        maxDepthM: Math.floor(toMeters(this.deepestPx)),
      },
    }
  }

  hud(): HudSnapshot {
    const { hook, session } = this
    const depthM = hook.phase === 'ready' ? 0 : Math.max(0, Math.floor(toMeters(hook.y - WATER_LEVEL_Y)))
    return {
      areaId: session.areaId,
      subZone: subZoneAt(this.area, depthM).name,
      depthM,
      lineDepthM: this.loadout.lineDepthM,
      bucketKg: session.weightKg,
      capacityKg: session.capacityKg,
      fishCount: session.fish.length,
      bucketValue: session.value,
      phase: hook.phase,
      bucketFull: session.isFull,
      lineHp: session.lineHp,
      lineStrength: session.lineStrength,
      hookedCount: hook.hookedFishIds.length,
      hookCapacity: hook.fishCapacity,
    }
  }

  // -------------------------------------------------------------------------

  private takeEvents(): TripEvent[] {
    const events = this.events
    this.events = []
    return events
  }

  private notice(kind: NoticeKind, message: string): void {
    this.events.push({ type: 'notice', kind, message })
  }

  private handleHookEvent(event: HookEvent): void {
    switch (event.type) {
      case 'reelComplete':
        this.landHookedFish()
        break
      case 'depthLimitReached':
        this.notice(
          'depthLimit',
          this.loadout.lineDepthM < this.area.depthLimitM
            ? `Your line only reaches ${this.maxDepthM} m. Buy a longer line to fish deeper.`
            : `You've hit the bottom of ${this.area.name} (${this.maxDepthM} m).`,
        )
        break
      case 'castLanded':
        break
    }
  }

  /** Put everything on the hook into the bucket. A snapped line brings in nothing. */
  private landHookedFish(): void {
    const hooked = this.onHook
    const chests = this.chestsOnHook
    this.onHook = []
    this.chestsOnHook = []
    if (this.lineBroken) return
    for (const { material } of chests) if (material) this.session.addChest(material)
    for (const f of hooked)
      if (this.session.canFit(f.weightKg)) this.events.push({ type: 'fishCaught', fish: this.session.add(f) })
  }

  /** Sideways acceleration from the currents around a falling hook (reeling pulls straight through them). */
  private currentPush(): number {
    if (this.hook.phase !== 'falling') return 0
    return this.encounters
      .touching(this.hook)
      .reduce((sum, e) => (e.kind === 'current' ? sum + e.dir * TUNING.encounters.currentPushPx : sum), 0)
  }

  private checkEncounters(): void {
    for (const e of this.encounters.touching(this.hook)) {
      this.handleEncounter(e)
      if (this.lineBroken) return
    }
  }

  private handleEncounter(e: Encounter): void {
    const { damage } = TUNING.encounters
    switch (e.kind) {
      case 'chest':
        // Negative ids keep chests apart from fish.
        if (this.hook.attachFish(-1 - e.id)) {
          this.encounters.remove(e.id)
          this.chestsOnHook.push(e)
          this.notice('loot', 'You hooked a treasure chest!')
        }
        break
      case 'current':
        if (this.hook.phase === 'falling') this.hurtLine(damage.current, 'The current strains your line!')
        break
      case 'jellyfish':
        this.hurtLine(damage.jellyfish, 'A jellyfish stung your line!')
        break
      case 'ice':
        this.hurtLine(damage.ice, 'Ice scraped your line!')
        break
    }
  }

  /** Damage the line (never while resting at the bottom). If it snaps, whatever is on the hook is lost. */
  private hurtLine(amount: number, message: string): void {
    if (this.hook.phase === 'resting' || !this.session.damageLine(amount)) return
    if (this.lineBroken) {
      this.onHook = []
      this.chestsOnHook = []
    } else this.notice('lineDamaged', message)
  }

  /** Handle every fish the hook touches this step, until it is full. */
  private checkCatches(): void {
    const { hook } = this
    const { bait } = this.loadout
    let touched = false
    while (!this.lineBroken && hook.hookedFishIds.length < hook.fishCapacity) {
      const target = findCatch(hook, this.fish.fish.values(), bait)
      if (!target) break
      touched = true
      this.handleTouch(target) // hooks it or scares it, so it is never found again this step
    }
    if (!touched && hook.hookedFishIds.length < hook.fishCapacity) this.hintBait()
  }

  private handleTouch(target: FishState): void {
    const { hook, session } = this
    const species = getSpecies(target.species)
    const weight = target.weightKg.toFixed(1)
    const hookedKg = this.onHook.reduce((sum, f) => sum + f.weightKg, 0)
    switch (session.verdict(target.weightKg, hookedKg)) {
      case 'ok':
        hook.attachFish(target.id)
        this.onHook.push(this.fish.remove(target.id) ?? target)
        break
      case 'tooBig':
        this.fish.scare(target.id, hook.x)
        // An aggressive fish rams the line on its way.
        if (species.behavior === 'aggressive')
          this.hurtLine(TUNING.encounters.ramDamage, `A ${species.name} rammed your line!`)
        if (!this.lineBroken)
          this.notice(
            'tooBig',
            `That ${species.name} (${weight} kg) broke free! Your rod only lands fish up to ${session.maxFishKg} kg.`,
          )
        break
      case 'noRoom':
        this.fish.scare(target.id, hook.x)
        this.notice(
          'tooHeavy',
          `That ${species.name} (${weight} kg) is too heavy — only ${Math.max(0, session.remainingKg - hookedKg).toFixed(1)} kg left in your bucket.`,
        )
        break
    }
  }

  /** Touching a bait-only fish without its bait: say what it wants. */
  private hintBait(): void {
    for (const f of this.fish.fish.values()) {
      const { bait, baitOnly, name } = getSpecies(f.species)
      if (!baitOnly || !bait || bait === this.loadout.bait) continue
      if (findCatch(this.hook, [f], bait))
        this.notice('needsBait', `The ${name} only bites on ${BAITS[bait].name}.`)
    }
  }
}
