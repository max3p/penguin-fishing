import type { ReactNode } from 'react'
import { useAppDispatch, useAppSelector } from '../../state/hooks'
import { MATERIAL_IDS, MATERIALS } from '../../game/config/materials'
import {
  selectBoatName,
  selectMarketClosed,
  selectMaterials,
  selectQuests,
  selectStats,
} from '../../state/selectors'
import { navigate } from '../../state/uiSlice'
import { GoldBadge } from '../components/GoldBadge'
import { IconBag, IconBoat, IconHat, IconMuseum, IconQuest, IconWrench } from '../components/icons'
import { formatGold, formatInt } from '../format'

interface MenuItemProps {
  icon: ReactNode
  label: string
  /** Short status, only when there is something to say. */
  hint?: string
  onClick?: () => void
}

function MenuItem({ icon, label, hint, onClick }: MenuItemProps) {
  const disabled = !onClick
  return (
    <li>
      <button type="button" className="menu-item plank" onClick={onClick} disabled={disabled}>
        <span className="menu-item__icon">{icon}</span>
        <span className="menu-item__label">{label}</span>
        {hint && <span className="menu-item__hint">{hint}</span>}
      </button>
    </li>
  )
}

function StatsPanel() {
  const stats = useAppSelector(selectStats)
  const materials = useAppSelector(selectMaterials)
  const boatName = useAppSelector(selectBoatName).trim()
  return (
    <section className="panel stats" aria-labelledby="stats-title">
      <h2 id="stats-title" className="panel__title">
        Logbook
      </h2>
      <dl className="stats__list">
        {boatName && (
          <div>
            <dt>Boat</dt>
            <dd>{boatName}</dd>
          </div>
        )}
        <div>
          <dt>Trips</dt>
          <dd>{formatInt(stats.tripsCompleted)}</dd>
        </div>
        <div>
          <dt>Fish</dt>
          <dd>{formatInt(stats.fishCaught)}</dd>
        </div>
        <div>
          <dt>Earned</dt>
          <dd className="text-gold">{formatGold(stats.totalEarned)}</dd>
        </div>
        {MATERIAL_IDS.filter((id) => materials[id]).map((id) => (
          <div key={id}>
            <dt>{MATERIALS[id].name}</dt>
            <dd>{formatInt(materials[id] ?? 0)}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

export function VillageScreen() {
  const dispatch = useAppDispatch()
  const closed = useAppSelector(selectMarketClosed)
  const rewards = useAppSelector(selectQuests).filter((q) => q.status === 'ready').length
  return (
    <section className="screen screen--village" aria-labelledby="village-title">
      <header className="village__header">
        <div className="panel village__sign">
          <h1 id="village-title" className="village__title charcoal">
            Frostbite Bay
          </h1>
        </div>
        <GoldBadge />
      </header>
      <div className="village__body">
        <nav aria-label="Village">
          <ul className="menu">
            <MenuItem
              icon={<IconBoat />}
              label="Go Fishing"
              onClick={() => dispatch(navigate('areaSelect'))}
            />
            <MenuItem
              icon={<IconBag />}
              label="Shop"
              hint={closed ? 'Closed' : undefined}
              onClick={closed ? undefined : () => dispatch(navigate('shop'))}
            />
            <MenuItem
              icon={<IconWrench />}
              label="Workshop"
              onClick={closed ? () => dispatch(navigate('workshop')) : undefined}
            />
            <MenuItem
              icon={<IconMuseum />}
              label="Fish Museum"
              onClick={() => dispatch(navigate('museum'))}
            />
            <MenuItem
              icon={<IconQuest />}
              label="Villagers"
              hint={rewards > 0 ? `${rewards} ready!` : undefined}
              onClick={() => dispatch(navigate('villagers'))}
            />
            <MenuItem icon={<IconHat />} label="Wardrobe" onClick={() => dispatch(navigate('wardrobe'))} />
          </ul>
        </nav>
        <StatsPanel />
      </div>
    </section>
  )
}
