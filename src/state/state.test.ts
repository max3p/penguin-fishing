import { describe, expect, it } from 'vitest'
import { UPGRADES } from '../game/config/shop'
import type { CaughtFish } from '../game/types'
import { migrateSave, parsePlayer, SAVE_VERSION } from './persistence'
import {
  createInitialPlayerState,
  devAddGold,
  equipBait,
  purchaseUpgrade,
  tripCompleted,
} from './playerSlice'
import { getPurchaseStatus, selectLoadout } from './selectors'
import { createAppStore } from './store'
import { dismissResults, setShopTab, startTrip } from './uiSlice'

const fish = (species: CaughtFish['species'], weightKg: number, value: number): CaughtFish => ({
  id: `${species}-${weightKg}`,
  species,
  weightKg,
  value,
})

describe('tripCompleted', () => {
  it('credits gold immediately and records the trip', () => {
    const store = createAppStore()
    store.dispatch(startTrip('frostbite_bay'))
    store.dispatch(
      tripCompleted('frostbite_bay', [fish('herring', 0.4, 4), fish('atlantic_cod', 3.2, 41)], {
        endedAt: 123,
      }),
    )

    const { player, ui } = store.getState()
    expect(player.gold).toBe(45)
    expect(player.lastTrip).toEqual({
      areaId: 'frostbite_bay',
      fish: expect.any(Array) as unknown,
      totalValue: 45,
      totalWeightKg: 3.6,
      endedAt: 123,
      loot: {},
      lineBroken: false,
      maxDepthM: 0,
    })
    expect(player.stats).toMatchObject({ tripsCompleted: 1, fishCaught: 2, totalEarned: 45 })
    expect(player.stats.bestCatchKg.atlantic_cod).toBe(3.2)
    expect(ui.screen).toBe('results')
    expect(ui.fishingAreaId).toBeNull()

    // Dismissing the results never changes gold (it was already credited).
    store.dispatch(dismissResults())
    expect(store.getState().player.gold).toBe(45)
    expect(store.getState().ui.screen).toBe('village')
  })

  it('returns straight to the village after an empty trip', () => {
    const store = createAppStore()
    store.dispatch(startTrip('frostbite_bay'))
    store.dispatch(tripCompleted('frostbite_bay', []))
    expect(store.getState().ui.screen).toBe('village')
    expect(store.getState().player.gold).toBe(0)
  })
})

describe('purchaseUpgrade', () => {
  it('buys the next tier at the configured cost', () => {
    const store = createAppStore()
    store.dispatch(devAddGold(1000))
    store.dispatch(purchaseUpgrade({ category: 'bucket' }))
    const { player } = store.getState()
    expect(player.upgrades.bucket).toBe(2)
    expect(player.gold).toBe(1000 - UPGRADES.bucket[1].cost)
    expect(selectLoadout(store.getState()).capacityKg).toBe(UPGRADES.bucket[1].value)
  })

  it('ignores purchases the player cannot afford', () => {
    const store = createAppStore()
    store.dispatch(purchaseUpgrade({ category: 'boat' }))
    expect(store.getState().player.upgrades.boat).toBe(1)
    expect(store.getState().player.gold).toBe(0)
  })

  it('never goes past the max level', () => {
    const store = createAppStore()
    store.dispatch(devAddGold(1_000_000))
    for (let i = 0; i < 10; i++) store.dispatch(purchaseUpgrade({ category: 'hook' }))
    expect(store.getState().player.upgrades.hook).toBe(5)
  })

  it('reports purchase status per tier', () => {
    const store = createAppStore()
    store.dispatch(devAddGold(60))
    const s = store.getState()
    expect(getPurchaseStatus(s, 'hook', 1)).toBe('owned')
    expect(getPurchaseStatus(s, 'hook', 2)).toBe('available')
    expect(getPurchaseStatus(s, 'hook', 3)).toBe('locked')
    expect(getPurchaseStatus(s, 'boat', 2)).toBe('tooExpensive')
  })
})

describe('persistence', () => {
  it('round-trips a valid save', () => {
    const player = { ...createInitialPlayerState(), gold: 250 }
    expect(migrateSave({ version: SAVE_VERSION, player })).toEqual(player)
  })

  it('rejects unknown versions and malformed data', () => {
    expect(migrateSave({ version: 99, player: createInitialPlayerState() })).toBeUndefined()
    expect(migrateSave('nope')).toBeUndefined()
    expect(parsePlayer({ gold: -5, upgrades: createInitialPlayerState().upgrades })).toBeUndefined()
    expect(parsePlayer({ gold: 5, upgrades: { fishingRod: 9 } })).toBeUndefined()
  })

  it('drops unknown species from stats', () => {
    const parsed = parsePlayer({
      ...createInitialPlayerState(),
      stats: { tripsCompleted: 1, fishCaught: 1, totalEarned: 1, bestCatchKg: { herring: 0.5, kraken: 900 } },
    })
    expect(parsed?.stats.bestCatchKg).toEqual({ herring: 0.5 })
  })

  it('ignores a last trip from an area that no longer exists (renamed zones)', () => {
    const parsed = parsePlayer({
      ...createInitialPlayerState(),
      lastTrip: { areaId: 'shallow_waters', fish: [], totalValue: 0, totalWeightKg: 0, endedAt: 1 },
    })
    expect(parsed).toBeDefined()
    expect(parsed?.lastTrip).toBeNull()
  })
})

describe('phase 2 state', () => {
  it('migrates a v1 save: keeps progress, fills in the new gear', () => {
    const v1 = {
      gold: 70,
      upgrades: { fishingRod: 2, fishingLine: 3, hook: 1, bucket: 1, boat: 2 },
      stats: { tripsCompleted: 4, fishCaught: 9, totalEarned: 90, bestCatchKg: {} },
      lastTrip: { areaId: 'frostbite_bay', fish: [], totalValue: 0, totalWeightKg: 0, endedAt: 1 },
    }
    const player = migrateSave({ version: 1, player: v1 })
    expect(player?.gold).toBe(70)
    expect(player?.upgrades).toEqual({ ...v1.upgrades, weight: 1, lantern: 1, bait: 1 })
    expect(player?.materials).toEqual({})
    expect(player?.equippedBait).toBeNull()
    expect(player?.lastTrip).toMatchObject({ loot: {}, lineBroken: false })
  })

  it('drops bad materials and unowned bait from a save', () => {
    const player = migrateSave({
      version: SAVE_VERSION,
      player: {
        ...createInitialPlayerState(),
        materials: { driftwood: 2, gold: 9, rig_scrap: -1 },
        equippedBait: 'squid',
      },
    })
    expect(player?.materials).toEqual({ driftwood: 2 })
    expect(player?.equippedBait).toBeNull()
  })

  it('collects loot, and shows results when the line snapped with an empty bucket', () => {
    const store = createAppStore()
    store.dispatch(tripCompleted('frostbite_bay', [], { loot: { driftwood: 2 }, lineBroken: true }))
    store.dispatch(tripCompleted('frostbite_bay', [], { loot: { driftwood: 1 } }))
    expect(store.getState().player.materials).toEqual({ driftwood: 3 })
    expect(store.getState().ui.screen).toBe('results')
  })

  it('only equips owned bait', () => {
    const store = createAppStore()
    store.dispatch(equipBait('shrimp'))
    expect(selectLoadout(store.getState()).bait).toBeNull()
    store.dispatch(devAddGold(1000))
    store.dispatch(purchaseUpgrade({ category: 'bait' }))
    store.dispatch(equipBait('shrimp'))
    expect(selectLoadout(store.getState()).bait).toBe('shrimp')
  })
})

describe('shop tabs', () => {
  it('opens on the rods tab and can switch to the market', () => {
    const store = createAppStore()
    expect(store.getState().ui.shopTab).toBe('fishingRod')
    store.dispatch(setShopTab('market'))
    expect(store.getState().ui.shopTab).toBe('market')
  })
})
