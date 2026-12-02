import { CHEST_CLOSED, CHEST_COLORS, CHEST_OPEN } from '../../art/chestArt'
import { MATERIALS, type MaterialId } from '../../game/config/materials'
import { toCssColor } from '../format'
import { IconGem } from '../components/icons'
import { PixelArt } from '../components/PixelArt'

interface ChestRowProps {
  chests: readonly MaterialId[]
  /** How many are open, from the left. */
  opened: number
  /** The next one is rattling. */
  shaking: boolean
  onShaken: () => void
}

/** The trip's treasure chests: one after another they rattle, burst open and show what was inside. */
export function ChestRow({ chests, opened, shaking, onShaken }: ChestRowProps) {
  return (
    <ul className="chests" aria-label="Treasure chests">
      {chests.map((material, i) => {
        const open = i < opened
        const { name, color } = MATERIALS[material]
        return (
          <li key={i} className={`chest${shaking && i === opened ? ' chest--shaking' : ''}`}>
            <span
              className="chest__box"
              onAnimationEnd={(event) => event.animationName === 'chest-shake' && onShaken()}
            >
              {open && <span className="chest__burst" />}
              <PixelArt rows={open ? CHEST_OPEN : CHEST_CLOSED} colors={CHEST_COLORS} />
              {open && (
                <span className="chest__prize" style={{ color: toCssColor(color) }}>
                  <IconGem />
                </span>
              )}
            </span>
            <span className={open ? 'chest__label' : 'chest__label chest__label--hidden'} role="status">
              {open ? name : '???'}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
