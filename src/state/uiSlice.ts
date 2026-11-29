import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type { AreaId } from '../game/config/areas'
import type { UpgradeCategory } from '../game/types'
import { resetProgress, tripCompleted } from './playerSlice'

/**
 * Which screen the React UI shows. 'fishing' means the Phaser fishing scene is running with the HUD
 * overlaid; every other screen is an opaque React page.
 */
export type Screen = 'village' | 'shop' | 'areaSelect' | 'fishing' | 'results'

export interface UiState {
  screen: Screen
  /** Area of the trip in progress (screen === 'fishing'). */
  fishingAreaId: AreaId | null
  shopCategory: UpgradeCategory
}

const initialState: UiState = {
  screen: 'village',
  fishingAreaId: null,
  shopCategory: 'fishingRod',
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
    setShopCategory(state, action: PayloadAction<UpgradeCategory>) {
      state.shopCategory = action.payload
    },
    dismissResults(state) {
      state.screen = 'village'
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(tripCompleted, (state, action) => {
        state.fishingAreaId = null
        state.screen = action.payload.fish.length > 0 ? 'results' : 'village'
      })
      .addCase(resetProgress, () => initialState)
  },
})

export const { navigate, startTrip, setShopCategory, dismissResults } = uiSlice.actions
export default uiSlice.reducer
