import type { Screen } from '../state/uiSlice'
import { useAppSelector } from '../state/hooks'
import { selectScreen } from '../state/selectors'
import { DebugPanel } from './debug/DebugPanel'
import { FishingHud } from './fishing/FishingHud'
import { GameCanvas } from './game/GameCanvas'
import { AreaSelectScreen } from './screens/AreaSelectScreen'
import { ResultsScreen } from './screens/ResultsScreen'
import { ShopScreen } from './screens/ShopScreen'
import { VillageScreen } from './screens/VillageScreen'

function ActiveScreen({ screen }: { screen: Screen }) {
  switch (screen) {
    case 'village':
      return <VillageScreen />
    case 'areaSelect':
      return <AreaSelectScreen />
    case 'shop':
      return <ShopScreen />
    case 'fishing':
      return <FishingHud />
    case 'results':
      return <ResultsScreen />
  }
}

/**
 * The 4:3 stage: the Phaser canvas at the bottom, the active screen (or the fishing HUD) layered on
 * top. All UI is sized in container-query units of the stage, so it scales with the game.
 */
export function App() {
  const screen = useAppSelector(selectScreen)
  return (
    <div className="page">
      <main className="stage">
        <GameCanvas />
        <ActiveScreen key={screen} screen={screen} />
        {import.meta.env.DEV && <DebugPanel />}
      </main>
    </div>
  )
}
