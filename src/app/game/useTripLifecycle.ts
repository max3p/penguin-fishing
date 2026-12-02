import { useEffect, useRef } from 'react'
import { gameEvents, type FishingController } from '../../game/bridge'
import type { AreaId } from '../../game/config/areas'
import { useAppDispatch, useAppSelector } from '../../state/hooks'
import { tripCompleted } from '../../state/playerSlice'
import { selectFishingAreaId, selectLoadout, selectScreen } from '../../state/selectors'
import { useAppStore } from '../hooks'

interface ActiveTrip {
  areaId: AreaId
  controller: FishingController
}

/**
 * Connects the Redux screen state to the Phaser game:
 *  - entering 'fishing' starts exactly one trip (deferred until the controller exists);
 *  - the scene's 'tripEnded' event credits the catch via tripCompleted;
 *  - leaving 'fishing' any other way (e.g. a progress reset) ends the orphaned trip without crediting it.
 */
export function useTripLifecycle(controller: FishingController | null): void {
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const screen = useAppSelector(selectScreen)
  const fishingAreaId = useAppSelector(selectFishingAreaId)
  // A ref, not state: it must survive StrictMode's effect re-runs without causing renders.
  const activeTrip = useRef<ActiveTrip | null>(null)

  useEffect(
    () =>
      gameEvents.on('tripEnded', ({ areaId, fish, loot, chests, lineBroken, maxDepthM }) => {
        // No trip of ours is running: it was abandoned (see below), so there is nothing to credit.
        if (activeTrip.current === null) return
        activeTrip.current = null
        gameEvents.reset()
        dispatch(tripCompleted(areaId, fish, { loot, chests, lineBroken, maxDepthM }))
      }),
    [dispatch],
  )

  useEffect(() => {
    const trip = activeTrip.current
    // The game that ran this trip was destroyed (HMR / remount): the trip died with it.
    if (trip && trip.controller !== controller) activeTrip.current = null

    if (screen === 'fishing' && fishingAreaId !== null) {
      if (activeTrip.current === null && controller) {
        activeTrip.current = { areaId: fishingAreaId, controller }
        gameEvents.reset() // no stale HUD snapshot from a previous trip
        const state = store.getState()
        controller.startFishing({
          areaId: fishingAreaId,
          loadout: selectLoadout(state),
          look: state.player.look,
        })
      }
    } else if (activeTrip.current !== null) {
      const orphan = activeTrip.current
      activeTrip.current = null
      orphan.controller.endTrip()
    }
  }, [screen, fishingAreaId, controller, store])
}
