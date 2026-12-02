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
  hint: string
  onClick?: () => void
  primary?: boolean
  autoFocus?: boolean
}

function MenuItem({ icon, label, hint, onClick, primary, autoFocus }: MenuItemProps) {
  const disabled = !onClick
  return (
    <li>
      <button
        type="button"
        className={`menu-item plank${primary ? ' menu-item--primary' : ''}`}
        onClick={onClick}
        disabled={disabled}
        autoFocus={autoFocus}
      >
        <span className="menu-item__icon">{icon}</span>
        <span className="menu-item__label">{label}</span>
        <span className={disabled ? 'tag' : 'menu-item__hint'}>{hint}</span>
      </button>
    </li>
  )
}

function StatsPanel() {
  const stats = useAppSelector(selectStats)
  const materials = useAppSelector(selectMaterials)
  return (
    <section className="panel stats" aria-labelledby="stats-title">
      <h2 id="stats-title" className="panel__title">
        Logbook
      </h2>
      <dl className="stats__list">
        <div>
          <dt>Trips</dt>
          <dd>{formatInt(stats.tripsCompleted)}</dd>
        </div>
        <div>
          <dt>Fish caught</dt>
          <dd>{formatInt(stats.fishCaught)}</dd>
        </div>
        <div>
          <dt>Total earned</dt>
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
  const boatName = useAppSelector(selectBoatName).trim()
  const rewards = useAppSelector(selectQuests).filter((q) => q.status === 'ready').length
  return (
    <section className="screen screen--village" aria-labelledby="village-title">
      <header className="village__header">
        <div className="panel village__sign">
          <h1 id="village-title" className="village__title charcoal">
            Frostbite Bay
          </h1>
          <p className="village__tagline">
            {closed
              ? "Market's closed. Try the hulk at the edge of the bay."
              : 'A small fishing village at the edge of the ice.'}
          </p>
        </div>
        <GoldBadge />
      </header>
      <div className="village__body">
        <nav aria-label="Village">
          <ul className="menu">
            <MenuItem
              icon={<IconBoat />}
              label="Go Fishing"
              hint={boatName ? `Aboard the ${boatName}` : 'Pick a fishing ground'}
              primary
              autoFocus
              onClick={() => dispatch(navigate('areaSelect'))}
            />
            <MenuItem
              icon={<IconBag />}
              label="Shop"
              hint={closed ? 'Closed for business' : 'Upgrade your gear'}
              onClick={closed ? undefined : () => dispatch(navigate('shop'))}
            />
            <MenuItem
              icon={<IconWrench />}
              label="Workshop"
              hint={closed ? 'Buy and craft gear' : 'Nobody answers'}
              onClick={closed ? () => dispatch(navigate('workshop')) : undefined}
            />
            <MenuItem
              icon={<IconMuseum />}
              label="Fish Museum"
              hint="Your trophies"
              onClick={() => dispatch(navigate('museum'))}
            />
            <MenuItem
              icon={<IconQuest />}
              label="Villagers"
              hint={rewards > 0 ? `${rewards} reward${rewards > 1 ? 's' : ''} ready!` : 'Side quests'}
              onClick={() => dispatch(navigate('villagers'))}
            />
            <MenuItem
              icon={<IconHat />}
              label="Wardrobe"
              hint="Hats, paint and name"
              onClick={() => dispatch(navigate('wardrobe'))}
            />
          </ul>
        </nav>
        <StatsPanel />
      </div>
    </section>
  )
}
