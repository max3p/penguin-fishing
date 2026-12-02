import { useEffect, useState } from 'react'
import { SPECIES } from '../../game/config/species'
import { TUNING } from '../../game/config/tuning'
import type { TripResult } from '../../game/types'
import { useAppDispatch, useAppSelector } from '../../state/hooks'
import { selectLastTrip } from '../../state/selectors'
import { dismissResults } from '../../state/uiSlice'
import { summarizeCatch } from '../catchSummary'
import { formatMaterials } from '../gameText'
import { formatGold, formatInt, formatKg, toCssColor } from '../format'
import { ChestRow } from './ChestRow'

function SoldTable({ trip }: { trip: TripResult }) {
  return (
    <div className="results__table">
      <div className="results__row results__row--head" aria-hidden="true">
        <span />
        <span>Fish</span>
        <span className="num">Count</span>
        <span className="num">Weight</span>
        <span className="num">Value</span>
      </div>
      <ul className="results__list">
        {summarizeCatch(trip.fish).map((g) => (
          <li key={g.species} className="results__row">
            <span className="swatch" style={{ backgroundColor: toCssColor(SPECIES[g.species].color) }} />
            <span className="results__name">{SPECIES[g.species].name}</span>
            <span className="num" aria-label={`${g.count} caught`}>
              ×{formatInt(g.count)}
            </span>
            <span className="num">{formatKg(g.weightKg)}</span>
            <span className="num text-gold">{formatGold(g.value)}</span>
          </li>
        ))}
      </ul>
      <div className="results__row results__row--total">
        <span />
        <span>Total</span>
        <span className="num">×{formatInt(trip.fish.length)}</span>
        <span className="num">{formatKg(trip.totalWeightKg)}</span>
        <span className="num text-gold">{formatGold(trip.totalValue)}</span>
      </div>
    </div>
  )
}

/** Summary of the trip that just ended. Its gold and materials are already credited; chests only show theirs. */
export function ResultsScreen() {
  const dispatch = useAppDispatch()
  const trip = useAppSelector(selectLastTrip)
  const chestCount = trip?.chests.length ?? 0
  const [opened, setOpened] = useState(0)
  const [shaking, setShaking] = useState(false)
  const opening = opened < chestCount

  // Each chest waits its turn, rattles, then opens when the rattle ends (onShaken).
  useEffect(() => {
    if (!opening || shaking) return
    const timer = window.setTimeout(() => setShaking(true), TUNING.ui.chestPauseMs)
    return () => window.clearTimeout(timer)
  }, [opening, opened, shaking])

  const showOpened = (count: number) => {
    setShaking(false)
    setOpened(count)
  }

  const loot = trip ? formatMaterials(trip.loot) : ''

  return (
    <div className="screen screen--overlay">
      <section className="results panel" role="dialog" aria-modal="true" aria-labelledby="results-title">
        <h1 id="results-title" className="results__title charcoal">
          Trip complete
        </h1>
        {trip?.lineBroken && (
          <p className="results__snapped">Your line snapped! Anything on the hook was lost.</p>
        )}
        {trip && trip.fish.length > 0 && <SoldTable trip={trip} />}
        {loot && <p className="results__loot">Found {loot}</p>}
        {trip && trip.chests.length > 0 && (
          <ChestRow
            chests={trip.chests}
            opened={opened}
            shaking={shaking}
            onShaken={() => showOpened(opened + 1)}
          />
        )}
        <button
          type="button"
          className="btn btn--primary btn--wide results__next"
          autoFocus
          // A key still held from fishing (Space, Enter) must not skip this screen.
          onKeyDown={(event) => event.repeat && event.preventDefault()}
          onClick={() => (opening ? showOpened(chestCount) : dispatch(dismissResults()))}
        >
          {opening ? 'Skip' : 'Continue'}
        </button>
      </section>
    </div>
  )
}
