import type { CSSProperties } from 'react'
import type { Screen } from '../state/uiSlice'
import { useAppSelector } from '../state/hooks'
import { selectScreen } from '../state/selectors'
import { DebugPanel } from './debug/DebugPanel'
import { FishingHud } from './fishing/FishingHud'
import { GameCanvas } from './game/GameCanvas'
import { useStageLayout } from './pixelStage'
import { AreaSelectScreen } from './screens/AreaSelectScreen'
import { ResultsScreen } from './screens/ResultsScreen'
import { ShopScreen } from './screens/ShopScreen'
import { MuseumScreen } from './screens/MuseumScreen'
import { VillagersScreen } from './screens/VillagersScreen'
import { WardrobeScreen } from './screens/WardrobeScreen'
import { VillageScreen } from './screens/VillageScreen'

function ActiveScreen({ screen }: { screen: Screen }) {
  switch (screen) {
    case 'village':
      return <VillageScreen />
    case 'areaSelect':
      return <AreaSelectScreen />
    case 'shop':
      return <ShopScreen />
    case 'workshop':
      return <ShopScreen workshop />
    case 'museum':
      return <MuseumScreen />
    case 'villagers':
      return <VillagersScreen />
    case 'wardrobe':
      return <WardrobeScreen />
    case 'fishing':
      return <FishingHud />
    case 'results':
      return <ResultsScreen />
  }
}

/**
 * The stage: the Phaser canvas at the bottom, the active screen (or the fishing HUD) layered on top.
 * It is exactly ART_WIDTH x ART_HEIGHT art pixels, scaled by a whole number of device pixels; every UI size
 * is written in `--px` (one art pixel), so the menus share the game's pixel grid.
 */
export function App() {
  const screen = useAppSelector(selectScreen)
  const layout = useStageLayout()
  const stageStyle = {
    '--px': `${layout.px}px`,
    left: `${layout.left}px`,
    top: `${layout.top}px`,
  } as CSSProperties
  return (
    <div className="page">
      <main className="stage" style={stageStyle}>
        <GameCanvas />
        <ActiveScreen key={screen} screen={screen} />
        {import.meta.env.DEV && <DebugPanel />}
      </main>
    </div>
  )
}
