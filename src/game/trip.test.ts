import { describe, expect, it, vi } from 'vitest'
import { AREAS, type AreaId, type HazardKind } from './config/areas'
import { TUNING } from './config/tuning'
import { DEFAULT_UPGRADES, deriveLoadout, type Loadout } from './loadout'
import type { Encounter } from './sim/encounters'
import type { FishState } from './sim/types'
import { FishingTrip, type TripEvent } from './trip'
import { VIEW_HEIGHT } from './units'

const DT = 1 / TUNING.sim.stepHz
const TIP = { x: 400, y: -30 }

/** A loadout that can do anything, so each test restricts only what it is about. */
const STRONG: Loadout = {
  ...deriveLoadout(DEFAULT_UPGRADES),
  maxFishKg: 100,
  lineDepthM: 2000,
  lineStrength: 1000,
  hookCapacity: 5,
  capacityKg: Infinity,
}

const start = (areaId: AreaId, seed: number, loadout: Partial<Loadout> = {}) =>
  new FishingTrip({ areaId, seed, loadout: { ...STRONG, ...loadout }, rodTip: TIP })

/** Step with the camera on the hook, steering toward `steerX`. */
function step(trip: FishingTrip, steerX: number | null = null, fastSink = false): TripEvent[] {
  const { hook } = trip
  const top = hook.y - VIEW_HEIGHT / 2
  const steer = steerX === null ? null : { x: steerX, y: Math.max(1, hook.y) }
  return trip.step(DT, { steer, fastSink }, TIP, { top, bottom: top + VIEW_HEIGHT })
}

type Target = { x: number; y: number }

/** Cast and chase whatever `pick` chooses until `done`; returns every event. Tries several seeds. */
function dive(
  make: (seed: number) => FishingTrip,
  pick: (trip: FishingTrip) => Target | undefined,
  done: (trip: FishingTrip, events: TripEvent[]) => boolean,
) {
  for (let seed = 1; seed <= 60; seed++) {
    const trip = make(seed)
    const events = trip.primary(400, 100)
    for (let i = 0; i < 4000; i++) {
      events.push(...step(trip, pick(trip)?.x ?? 400))
      if (done(trip, events)) return { trip, events }
      if (trip.hook.phase === 'ready' || trip.lineBroken) break
    }
  }
  throw new Error('never happened in any seed')
}

const below = <T extends Target>(trip: FishingTrip, items: Iterable<T>, ok: (item: T) => boolean) =>
  [...items].filter((i) => ok(i) && i.y > trip.hook.y - 20).sort((a, b) => a.y - b.y)[0]

const nextEncounter = (kind: Encounter['kind']) => (trip: FishingTrip) =>
  below(trip, trip.encounters.all(), (e) => e.kind === kind)

const nextFish = (ok: (f: FishState) => boolean) => (trip: FishingTrip) =>
  below(trip, trip.fish.fish.values(), ok)

const noticed = (events: TripEvent[], kind: string) =>
  events.some((e) => e.type === 'notice' && e.kind === kind)

describe('FishingTrip: catching', () => {
  it('reels in a hooked fish and puts it in the bucket once', () => {
    const { trip, events } = dive(
      (seed) => start('frostbite_bay', seed),
      nextFish(() => true),
      (t) => t.hookedFish.length > 0,
    )
    const id = trip.hookedFish[0].id
    expect(trip.fish.fish.has(id)).toBe(false)
    for (let i = 0; i < 1000 && trip.hook.phase !== 'ready'; i++) events.push(...step(trip))
    const caught = events.filter((e) => e.type === 'fishCaught')
    expect(caught).toHaveLength(trip.session.fish.length)
    expect(caught.length).toBeGreaterThan(0)
    expect(trip.hookedFish).toEqual([])
    expect(trip.finish().result.fish).toHaveLength(caught.length)
  })

  it('never holds more than the hook can, or more than the bucket has room for', () => {
    for (let seed = 1; seed <= 15; seed++) {
      const trip = start('deep_ocean', seed, { hookCapacity: 3, capacityKg: 6 })
      for (let cast = 0; cast < 4; cast++) {
        trip.primary(400, 200)
        for (let i = 0; i < 1500 && (i === 0 || trip.hook.phase !== 'ready'); i++) {
          step(trip, nextFish(() => true)(trip)?.x ?? 400, true)
          expect(trip.hookedFish.length).toBeLessThanOrEqual(3)
          const held = trip.hookedFish.reduce((s, f) => s + f.weightKg, trip.session.weightKg)
          expect(held).toBeLessThanOrEqual(6 + 1e-6)
          expect(trip.hookedFish.map((f) => f.id)).toEqual(trip.hook.hookedFishIds)
        }
      }
    }
  })

  it('a fish too big for the rod breaks free; an aggressive one hurts the line', () => {
    const { trip, events } = dive(
      (seed) => start('shattered_glacier', seed, { maxFishKg: 0.01 }),
      nextFish((f) => f.species === 'bass' || f.species === 'wolffish'),
      (_t, ev) => ev.some((e) => e.type === 'notice' && e.message.includes('rammed')),
    )
    expect(trip.hookedFish).toEqual([])
    expect(noticed(events, 'tooBig')).toBe(true)
    expect(trip.session.lineHp).toBeLessThan(STRONG.lineStrength)
  })

  it('says which bait a bait-only fish wants', () => {
    const { trip } = dive(
      (seed) => start('frostbite_bay', seed, { maxFishKg: 0.01 }),
      nextFish((f) => f.species === 'icefish'),
      (_t, ev) => noticed(ev, 'needsBait'),
    )
    expect(trip.hookedFish).toEqual([])
  })

  it('refuses to cast with a full bucket', () => {
    const trip = start('frostbite_bay', 1, { capacityKg: 0 })
    expect(noticed(trip.primary(400, 100), 'bucketFull')).toBe(true)
    expect(trip.hook.phase).toBe('ready')
  })
})

describe('FishingTrip: hazards and loot', () => {
  const hazards: [HazardKind, AreaId][] = [
    ['ice', 'shattered_glacier'],
    ['jellyfish', 'coral_shallows'],
    ['current', 'deep_ocean'],
  ]
  it.each(hazards)('%s damages the line by its configured amount', (kind, areaId) => {
    // A capacity of 0 fish keeps the hook diving.
    const { trip } = dive(
      (seed) => start(areaId, seed, { hookCapacity: 0 }),
      nextEncounter(kind),
      (t) => t.session.lineHp < STRONG.lineStrength,
    )
    const lost = STRONG.lineStrength - trip.session.lineHp
    expect(Object.values(TUNING.encounters.damage)).toContain(lost)
  })

  it('a snapped line loses the fish on the hook, keeps the bucket, and ends the trip', () => {
    const { trip } = dive(
      (seed) => start('shattered_glacier', seed, { lineStrength: 1 }),
      (t) => nextEncounter('ice')(t),
      (t) => t.lineBroken,
    )
    expect(trip.hookedFish).toEqual([])
    expect(trip.hud().lineHp).toBe(0)
    const before = trip.hook.y
    expect(step(trip)).toEqual([])
    expect(trip.hook.y).toBe(before)
    const { result, events } = trip.finish()
    expect(result.lineBroken).toBe(true)
    expect(events).toEqual([])
    expect(result.fish).toHaveLength(trip.session.fish.length)
  })

  it('losing the line mid-reel drops what was on the hook', () => {
    const { trip } = dive(
      (seed) => start('coral_shallows', seed),
      nextFish(() => true),
      (t) => t.hookedFish.length > 0,
    )
    trip.session.damageLine(1e9)
    expect(trip.lineBroken).toBe(true)
    expect(step(trip)).toEqual([])
    expect(trip.finish().result.fish).toEqual([])
  })

  const hookChest = () =>
    dive(
      (seed) => start('frostbite_bay', seed, { maxFishKg: 0.01, hookCapacity: 1, capacityKg: 0.1 }),
      nextEncounter('chest'),
      (t) => t.hookedChests.length > 0,
    )

  it('chests are reeled in like fish, weigh nothing, and stay shut until the trip ends', () => {
    const { trip, events } = hookChest()
    expect(noticed(events, 'loot')).toBe(true)
    expect(trip.hook.phase).toBe('reeling')
    expect(trip.hud().hookedCount).toBe(1)
    expect([...trip.encounters.all()]).not.toContain(trip.hookedChests[0])
    expect(trip.session.chests).toEqual([])
    for (let i = 0; i < 1000 && trip.hook.phase !== 'ready'; i++) step(trip)
    expect(trip.hookedChests).toEqual([])
    expect(trip.hud().bucketKg).toBe(0)
    expect(trip.finish().result).toMatchObject({ loot: {}, chests: ['driftwood'] })
  })

  it('a snapped line loses the chest on the hook', () => {
    const { trip } = hookChest()
    trip.session.damageLine(1e9)
    expect(trip.finish().result.chests).toEqual([])
  })

  it('a full hook leaves chests where they are', () => {
    const { trip } = hookChest()
    const chest = { ...trip.hookedChests[0], id: 5, x: trip.hook.x, y: trip.hook.y }
    vi.spyOn(trip.encounters, 'touching').mockReturnValue([chest])
    step(trip)
    expect(trip.hookedChests).toHaveLength(1)
  })
})

describe('FishingTrip: depth', () => {
  it('records the floor exactly, however often it is drawn', () => {
    const trip = start('frostbite_bay', 3, { hookCapacity: 0 })
    trip.primary(400, 200)
    while (trip.hook.phase !== 'resting') step(trip, null, true)
    for (let i = 0; i < 30; i++) step(trip)
    expect(trip.finish().result.maxDepthM).toBe(AREAS.frostbite_bay.depthLimitM)
  })

  it('rests safely at the bottom, steering sideways, until the player leaves', () => {
    const trip = start('coral_shallows', 3, { hookCapacity: 0, lineDepthM: 60 })
    trip.leaveBottom() // does nothing in the boat
    expect(trip.hook.phase).toBe('ready')
    trip.primary(400, 200)
    trip.leaveBottom() // nor in mid-air
    expect(trip.hook.phase).toBe('casting')
    for (let i = 0; i < 4000 && trip.hook.phase !== 'resting'; i++) step(trip, null, true)
    const { x, y } = trip.hook
    vi.spyOn(trip.encounters, 'touching').mockReturnValue([{ kind: 'ice' } as Encounter])
    const hp = trip.session.lineHp
    for (let i = 0; i < 1200; i++) step(trip, 100, true)
    expect([trip.hook.phase, trip.hook.y]).toEqual(['resting', y])
    expect(trip.hook.x).toBeLessThan(x - 50)
    expect(trip.session.lineHp).toBe(hp)
    trip.leaveBottom()
    expect(trip.hook.phase).toBe('reeling')
  })

  it('is 0 without a cast, and the same seed plays the same trip', () => {
    expect(start('frostbite_bay', 1).finish().result.maxDepthM).toBe(0)
    const run = () => {
      const trip = start('coral_shallows', 9)
      const events = trip.primary(400, 200)
      for (let i = 0; i < 900; i++) events.push(...step(trip, 300 + (i % 200), true))
      return { events, hud: trip.hud() }
    }
    expect(run()).toEqual(run())
  })
})
