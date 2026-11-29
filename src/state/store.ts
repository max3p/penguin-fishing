import { configureStore } from '@reduxjs/toolkit'
import { loadPlayer, savePlayer } from './persistence'
import playerReducer, { createInitialPlayerState, type PlayerState } from './playerSlice'
import uiReducer from './uiSlice'

export function createAppStore(preloadedPlayer?: PlayerState) {
  const store = configureStore({
    reducer: { player: playerReducer, ui: uiReducer },
    preloadedState: { player: preloadedPlayer ?? createInitialPlayerState() },
  })
  return store
}

export type AppStore = ReturnType<typeof createAppStore>
export type RootState = ReturnType<AppStore['getState']>
export type AppDispatch = AppStore['dispatch']

/** The app's store: loads the save on startup and writes it whenever player state changes. */
export const store = createAppStore(loadPlayer())

let lastSaved = store.getState().player
store.subscribe(() => {
  const player = store.getState().player
  if (player !== lastSaved) {
    lastSaved = player
    savePlayer(player)
  }
})
