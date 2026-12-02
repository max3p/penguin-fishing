import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type { AreaId } from '../game/config/areas'
import type { UpgradeCategory } from '../game/types'
import { resetProgress, tripCompleted } from './playerSlice'

/**
 * Which screen the React UI shows. 'fishing' means the Phaser fishing scene is running with the HUD
 * overlaid; every other screen is an opaque React page.
 */
export type Screen =
  'village' | 'shop' | 'workshop' | 'museum' | 'villagers' | 'wardrobe' | 'areaSelect' | 'fishing' | 'results'

/** A tab of the shop: one per upgrade category, plus the read-only market price board. */
export type ShopTab = UpgradeCategory | 'market'

export interface UiState {
  screen: Screen
  /** Area of the trip in progress (screen === 'fishing'). */
  fishingAreaId: AreaId | null
  shopTab: ShopTab
}

const initialState: UiState = {
  screen: 'village',
  fishingAreaId: null,
  shopTab: 'fishingRod',
}

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    /** Navigate between menu screens. Use startTrip / tripCompleted to enter or leave 'fishing'. */
    navigate(state, action: PayloadAction<Exclude<Screen, 'fishing' | 'results'>>) {
      state.screen = action.payload
      state.fishingAreaId = null
    },
    startTrip(state, action: PayloadAction<AreaId>) {
      state.screen = 'fishing'
      state.fishingAreaId = action.payload
    },
    setShopTab(state, action: PayloadAction<ShopTab>) {
      state.shopTab = action.payload
    },
    dismissResults(state) {
      state.screen = 'village'
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(tripCompleted, (state, action) => {
        state.fishingAreaId = null
        state.screen =
          action.payload.fish.length > 0 ||
          Object.keys(action.payload.loot).length > 0 ||
          action.payload.chests.length > 0 ||
          action.payload.lineBroken
            ? 'results'
            : 'village'
      })
      .addCase(resetProgress, () => initialState)
  },
})

export const { navigate, startTrip, setShopTab, dismissResults } = uiSlice.actions
export default uiSlice.reducer
