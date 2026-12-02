import { describe, expect, it } from 'vitest'
import { COSMETICS } from '../game/config/cosmetics'
import { countTowardGoal, QUEST_IDS, QUESTS, type QuestDef } from '../game/config/quests'
import { AREAS } from '../game/config/areas'
import { isMarketClosed, MARKET_CLOSES_AT } from '../game/config/story'
import { MAX_SHOP_LEVEL, UPGRADES } from '../game/config/shop'
import type { CaughtFish, SpeciesId } from '../game/types'
import { migrateSave, SAVE_VERSION } from './persistence'
import {
  buyCosmetic,
  claimQuest,
  createInitialPlayerState,
  devAddGold,
  devOpenWorkshop,
  purchaseUpgrade,
  renameBoat,
  tripCompleted,
  wearCosmetic,
} from './playerSlice'
import { getPurchaseStatus, selectMarketClosed, selectQuests } from './selectors'
import { createAppStore } from './store'

const fish = (species: SpeciesId, weightKg = 0.3, value = 0): CaughtFish => ({
  id: `${species}-${weightKg}`,
  species,
  weightKg,
  value,
})

describe('market closure', () => {
  it('happens at the depth of the rigs in the Deep Ocean, and stays', () => {
    const store = createAppStore()
    const dive = (maxDepthM: number) => store.dispatch(tripCompleted('deep_ocean', [], { maxDepthM }))
    dive(MARKET_CLOSES_AT.depthM - 1)
    expect(selectMarketClosed(store.getState())).toBe(false)
    dive(MARKET_CLOSES_AT.depthM)
    dive(10)
    expect(selectMarketClosed(store.getState())).toBe(true)
    expect(isMarketClosed({ moonlit_abyss: 2000 })).toBe(false)
  })
})

describe('crafting', () => {
  const ready = (open: boolean) => {
    const store = createAppStore({
      ...createInitialPlayerState(),
      gold: 100_000,
      upgrades: { ...createInitialPlayerState().upgrades, hook: MAX_SHOP_LEVEL },
    })
    if (open) store.dispatch(devOpenWorkshop())
    return store
  }

  it('is refused while the workshop is closed or materials are missing', () => {
    const store = ready(false)
    store.dispatch(purchaseUpgrade({ category: 'hook' }))
    expect(store.getState().player.upgrades.hook).toBe(MAX_SHOP_LEVEL)
    expect(getPurchaseStatus(store.getState(), 'hook', MAX_SHOP_LEVEL + 1)).toBe('needsMaterials')
  })

  it('costs gold and materials', () => {
    const store = ready(true)
    const tier = UPGRADES.hook[MAX_SHOP_LEVEL]
    store.dispatch(purchaseUpgrade({ category: 'hook' }))
    store.dispatch(purchaseUpgrade({ category: 'hook' }))
    const { player } = store.getState()
    expect(player.upgrades.hook).toBe(MAX_SHOP_LEVEL + 1)
    expect(player.gold).toBe(100_000 - tier.cost)
    expect(player.materials.coral_shard).toBe(10 - (tier.materials?.coral_shard ?? 0))
  })
})

describe('quests', () => {
  it('count matching fish, cap at the goal, and pay once', () => {
    const store = createAppStore()
    const trip = (n: number) =>
      store.dispatch(
        tripCompleted(
          'frostbite_bay',
          Array.from({ length: n }, () => fish('herring')),
        ),
      )
    trip(4)
    store.dispatch(claimQuest('supper'))
    expect(store.getState().player.gold).toBe(0)
    trip(4)
    expect(store.getState().player.quests.supper).toEqual({ progress: 6, claimed: false })
    expect(selectQuests(store.getState())[0]).toMatchObject({ id: 'supper', status: 'ready' })
    store.dispatch(claimQuest('supper'))
    store.dispatch(claimQuest('supper'))
    expect(store.getState().player.gold).toBe(QUESTS.supper.reward.gold)
  })

  it('are only offered, and only progress, once the boat reaches their area', () => {
    const store = createAppStore()
    store.dispatch(tripCompleted('shattered_glacier', [fish('wolffish', 5)]))
    expect(store.getState().player.quests.wolf_hunt).toBeUndefined()
    expect(selectQuests(store.getState()).some((q) => q.id === 'wolf_hunt')).toBe(false)
  })

  it('check weight, rarity and area', () => {
    const caught = [fish('atlantic_cod', 3.9), fish('atlantic_cod', 4), fish('tuna', 20)]
    expect(countTowardGoal({ species: 'atlantic_cod', minKg: 4, count: 1 }, 'deep_ocean', caught)).toBe(1)
    expect(countTowardGoal({ rarity: 'epic', count: 1 }, 'deep_ocean', caught)).toBe(1)
    expect(countTowardGoal({ areaId: 'frostbite_bay', count: 1 }, 'deep_ocean', caught)).toBe(0)
  })

  it('ask for fish that live in an area reachable by then, and every reward-only cosmetic is given', () => {
    const given = new Set<string>()
    for (const id of QUEST_IDS) {
      const quest: QuestDef = QUESTS[id]
      if (quest.reward.cosmetic) given.add(quest.reward.cosmetic)
      if (!quest.goal.species) continue
      const { species } = quest.goal
      expect(
        AREAS[quest.areaId].fish.spawns.some((r) => r.species === species),
        id,
      ).toBe(true)
    }
    for (const [id, c] of Object.entries(COSMETICS)) if (c.cost === null) expect(given.has(id), id).toBe(true)
  })
})

describe('wardrobe', () => {
  it('buys, wears and removes; never wears the unowned or the wrong kind', () => {
    const store = createAppStore()
    store.dispatch(devAddGold(200))
    store.dispatch(wearCosmetic({ kind: 'hat', id: 'beanie' }))
    expect(store.getState().player.look.hat).toBeNull()
    store.dispatch(buyCosmetic('beanie'))
    store.dispatch(buyCosmetic('beanie'))
    store.dispatch(buyCosmetic('souwester')) // reward only
    store.dispatch(wearCosmetic({ kind: 'paint', id: 'beanie' }))
    store.dispatch(wearCosmetic({ kind: 'hat', id: 'beanie' }))
    const { player } = store.getState()
    expect(player.gold).toBe(200 - COSMETICS.beanie.cost)
    expect(player.cosmetics).toEqual(['beanie'])
    expect(player.look).toEqual({ hat: 'beanie', paint: null })
    store.dispatch(wearCosmetic({ kind: 'hat', id: null }))
    expect(store.getState().player.look.hat).toBeNull()
  })

  it('limits the boat name', () => {
    const store = createAppStore()
    store.dispatch(renameBoat('A name that is far too long'))
    expect(store.getState().player.boatName).toBe('A name that is f')
  })
})

describe('save v3', () => {
  it('migrates a v2 save with defaults', () => {
    const { quests: _q, cosmetics: _c, look: _l, boatName: _b, ...v2 } = createInitialPlayerState()
    const player = migrateSave({ version: 2, player: { ...v2, gold: 5, materials: { driftwood: 1 } } })
    expect(player).toEqual({ ...createInitialPlayerState(), gold: 5, materials: { driftwood: 1 } })
  })

  it('round-trips, and drops unknown or unowned things', () => {
    const base = {
      ...createInitialPlayerState(),
      quests: { supper: { progress: 3, claimed: false } },
      cosmetics: ['beanie' as const],
      look: { hat: 'beanie' as const, paint: null },
      boatName: 'Puffin',
    }
    expect(migrateSave({ version: SAVE_VERSION, player: base })).toEqual(base)
    const bad = migrateSave({
      version: SAVE_VERSION,
      player: { ...base, cosmetics: ['fez'], quests: { supper: { progress: 99 }, nope: { progress: 1 } } },
    })
    expect(bad?.cosmetics).toEqual([])
    expect(bad?.look.hat).toBeNull()
    expect(bad?.quests).toEqual({ supper: { progress: 6, claimed: false } })
  })
})
