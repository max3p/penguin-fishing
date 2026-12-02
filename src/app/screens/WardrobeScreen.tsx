import { useEffect, useRef } from 'react'
import { dressBoatSheet } from '../../art/boatArt'
import boatUrl from '../../assets/sprites/penguin-boat.png'
import {
  BOAT_NAME_MAX,
  COSMETIC_IDS,
  getCosmetic,
  type CosmeticId,
  type CosmeticKind,
  type Look,
} from '../../game/config/cosmetics'
import { useAppDispatch, useAppSelector } from '../../state/hooks'
import { buyCosmetic, renameBoat, wearCosmetic } from '../../state/playerSlice'
import { selectBoatName, selectCosmetics, selectGold, selectLook } from '../../state/selectors'
import { ScreenHeader } from '../components/ScreenHeader'
import { formatGold } from '../format'

const FRAME = 128

/** Max in the boat, dressed (first frame of the sheet). */
function Preview({ look }: { look: Look }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let stale = false
    const image = new Image()
    image.onload = () => {
      const target = ref.current?.getContext('2d')
      const sheet = document.createElement('canvas')
      sheet.width = image.width
      sheet.height = image.height
      const ctx = sheet.getContext('2d')
      if (stale || !target || !ctx) return
      ctx.drawImage(image, 0, 0)
      const pixels = ctx.getImageData(0, 0, image.width, image.height)
      pixels.data.set(dressBoatSheet(pixels.data, image.width, look))
      ctx.putImageData(pixels, 0, 0)
      target.clearRect(0, 0, FRAME, FRAME)
      target.drawImage(sheet, 0, 0, FRAME, FRAME, 0, 0, FRAME, FRAME)
    }
    image.src = boatUrl
    return () => {
      stale = true
    }
  }, [look])
  return (
    <div className="wardrobe__preview">
      <canvas ref={ref} width={FRAME} height={FRAME} role="img" aria-label="Max in the boat" />
    </div>
  )
}

function CosmeticAction({ id, kind }: { id: CosmeticId; kind: CosmeticKind }) {
  const dispatch = useAppDispatch()
  const owned = useAppSelector(selectCosmetics).includes(id)
  const worn = useAppSelector(selectLook)[kind] === id
  const gold = useAppSelector(selectGold)
  const { cost } = getCosmetic(id)
  if (owned)
    return (
      <button
        type="button"
        className="btn"
        aria-pressed={worn}
        onClick={() => dispatch(wearCosmetic({ kind, id: worn ? null : id }))}
      >
        {worn ? 'Remove' : 'Use'}
      </button>
    )
  if (cost === null) return <span className="list-row__note">Quest reward</span>
  return (
    <button type="button" className="btn" disabled={gold < cost} onClick={() => dispatch(buyCosmetic(id))}>
      Buy {formatGold(cost)}
    </button>
  )
}

export function WardrobeScreen() {
  const dispatch = useAppDispatch()
  const look = useAppSelector(selectLook)
  const boatName = useAppSelector(selectBoatName)
  return (
    <section className="screen screen--menu" aria-labelledby="wardrobe-title">
      <ScreenHeader id="wardrobe-title" title="Wardrobe" />
      <div className="wardrobe">
        <div className="wardrobe__side">
          <Preview look={look} />
          <label className="wardrobe__name plank">
            Boat name
            <input
              type="text"
              value={boatName}
              maxLength={BOAT_NAME_MAX}
              onChange={(event) => dispatch(renameBoat(event.target.value))}
            />
          </label>
        </div>
        <ul className="tier-list">
          {COSMETIC_IDS.map((id) => {
            const { kind, name } = getCosmetic(id)
            return (
              <li key={id} className="list-row plank">
                <span>
                  {name} <span className="list-row__note">({kind === 'hat' ? 'Hat' : 'Paint'})</span>
                </span>
                <CosmeticAction id={id} kind={kind} />
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
