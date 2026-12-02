import { AREAS } from '../../game/config/areas'
import { MATERIAL_IDS, MATERIALS } from '../../game/config/materials'
import { SPECIES } from '../../game/config/species'
import { useAppDispatch, useAppSelector } from '../../state/hooks'
import { selectGold, selectLastTrip } from '../../state/selectors'
import { dismissResults } from '../../state/uiSlice'
import { RarityTag } from '../components/RarityTag'
import { summarizeCatch } from '../catchSummary'
import { formatGold, formatInt, formatKg, toCssColor } from '../format'

/** Full-stage modal summarising the trip that just ended. Its gold is already in the purse. */
export function ResultsScreen() {
  const dispatch = useAppDispatch()
  const trip = useAppSelector(selectLastTrip)
  const gold = useAppSelector(selectGold)
  const groups = trip ? summarizeCatch(trip.fish) : []

  return (
    <div className="screen screen--overlay">
      <section className="results panel" role="dialog" aria-modal="true" aria-labelledby="results-title">
        <h1 id="results-title" className="results__title charcoal">
          Trip complete
        </h1>
        {trip && <p className="results__area">{AREAS[trip.areaId].name}</p>}

        {trip?.lineBroken && (
          <p className="results__snapped">Your line snapped! You lost what was on the hook.</p>
        )}

        <div className="results__table">
          <div className="results__row results__row--head" aria-hidden="true">
            <span />
            <span>Fish</span>
            <span className="num">Count</span>
            <span className="num">Weight</span>
            <span className="num">Value</span>
          </div>
          <ul className="results__list">
            {groups.map((g) => (
              <li key={g.species} className="results__row">
                <span className="swatch" style={{ backgroundColor: toCssColor(SPECIES[g.species].color) }} />
                <span className="results__name">
                  {SPECIES[g.species].name}
                  <RarityTag rarity={SPECIES[g.species].rarity} />
                </span>
                <span className="num" aria-label={`${g.count} caught`}>
                  ×{formatInt(g.count)}
                </span>
                <span className="num">{formatKg(g.weightKg)}</span>
                <span className="num text-gold">{formatGold(g.value)}</span>
              </li>
            ))}
          </ul>
          {trip && (
            <div className="results__row results__row--total">
              <span />
              <span>Total</span>
              <span className="num">×{formatInt(trip.fish.length)}</span>
              <span className="num">{formatKg(trip.totalWeightKg)}</span>
              <span className="num text-gold">{formatGold(trip.totalValue)}</span>
            </div>
          )}
        </div>

        {trip && MATERIAL_IDS.some((id) => trip.loot[id]) && (
          <p className="results__loot">
            Found{' '}
            {MATERIAL_IDS.filter((id) => trip.loot[id])
              .map((id) => `${MATERIALS[id].name} ×${trip.loot[id]}`)
              .join(', ')}
          </p>
        )}

        <p className="results__purse">
          {trip ? (
            <>
              <strong className="text-gold">{formatGold(trip.totalValue)}</strong> has already been added to
              your purse. You now have <strong className="text-gold">{formatGold(gold)}</strong>.
            </>
          ) : (
            'No catch to show.'
          )}
        </p>

        <button
          type="button"
          className="btn btn--primary btn--wide"
          autoFocus
          onClick={() => dispatch(dismissResults())}
        >
          Continue
        </button>
      </section>
    </div>
  )
}
