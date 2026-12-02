import { useState } from 'react'
import { AREAS } from '../../game/config/areas'
import { SPECIES, SPECIES_BY_RARITY } from '../../game/config/species'
import { LEVIATHANS } from '../../game/config/story'
import { useAppSelector } from '../../state/hooks'
import { selectStats } from '../../state/selectors'
import { RarityTag } from '../components/RarityTag'
import { ScreenHeader } from '../components/ScreenHeader'
import { formatKg, toCssColor } from '../format'

const HALLS = ['Fish', 'Leviathans', 'Memories'] as const
type Hall = (typeof HALLS)[number]

/** One trophy per species with the record catch; species never caught stay a mystery. */
function FishHall() {
  const { bestCatchKg } = useAppSelector(selectStats)
  const found = SPECIES_BY_RARITY.filter((id) => bestCatchKg[id] !== undefined).length
  return (
    <>
      <p className="shop-panel__summary">
        {found} of {SPECIES_BY_RARITY.length} trophies
      </p>
      <ul className="tier-list">
        {SPECIES_BY_RARITY.map((id) => {
          const best = bestCatchKg[id]
          const species = SPECIES[id]
          return (
            <li key={id} className={`list-row plank${best === undefined ? ' list-row--dim' : ''}`}>
              <span className="trophy">
                <span
                  className="swatch"
                  style={best === undefined ? undefined : { backgroundColor: toCssColor(species.color) }}
                />
                <span>{best === undefined ? '???' : species.name}</span>
                <RarityTag rarity={species.rarity} />
              </span>
              <span>{best === undefined ? 'Not caught yet' : `Record ${formatKg(best)}`}</span>
            </li>
          )
        })}
      </ul>
    </>
  )
}

/** The pedestals are empty until the boss fights exist. */
function LeviathanHall() {
  return (
    <ul className="tier-list">
      {LEVIATHANS.map(({ name, areaId }) => (
        <li key={name} className="list-row list-row--dim plank">
          <span>???</span>
          <span>Something stirs in the {AREAS[areaId].name}</span>
        </li>
      ))}
    </ul>
  )
}

function Memories() {
  return <p className="shop-panel__summary">No memories yet. Scenes you have seen will be kept here.</p>
}

export function MuseumScreen() {
  const [hall, setHall] = useState<Hall>('Fish')
  return (
    <section className="screen screen--menu" aria-labelledby="museum-title">
      <ScreenHeader id="museum-title" title="Fish Museum" />
      <div className="mini-tabs">
        {HALLS.map((h) => (
          <button key={h} type="button" className="btn" aria-pressed={h === hall} onClick={() => setHall(h)}>
            {h === hall ? `· ${h} ·` : h}
          </button>
        ))}
      </div>
      <div className="shop-panel">
        {hall === 'Fish' && <FishHall />}
        {hall === 'Leviathans' && <LeviathanHall />}
        {hall === 'Memories' && <Memories />}
      </div>
    </section>
  )
}
