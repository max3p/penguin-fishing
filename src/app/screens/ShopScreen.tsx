import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { MATERIAL_IDS, MATERIALS, type MaterialCounts } from '../../game/config/materials'
import { SPECIES, SPECIES_BY_RARITY } from '../../game/config/species'
import {
  CATEGORY_INFO,
  describeTierBonus,
  MAX_SHOP_LEVEL,
  maxLevel,
  UPGRADE_CATEGORIES,
  UPGRADES,
  type UpgradeCategory,
  type UpgradeTier,
} from '../../game/config/shop'
import { useAppDispatch, useAppSelector } from '../../state/hooks'
import { purchaseUpgrade } from '../../state/playerSlice'
import {
  getPurchaseStatus,
  selectGold,
  selectMaterials,
  selectShopTab,
  selectUpgrades,
} from '../../state/selectors'
import { setShopTab, type ShopTab } from '../../state/uiSlice'
import { IconCheck, IconLock } from '../components/icons'
import { RarityTag } from '../components/RarityTag'
import { ScreenHeader } from '../components/ScreenHeader'
import { formatGold, formatKg, toCssColor } from '../format'
import { useAppStore } from '../hooks'

const PURCHASE_TOAST_MS = 2500

interface PurchaseToast {
  id: number
  text: string
}

const SHOP_TABS: ShopTab[] = [...UPGRADE_CATEGORIES, 'market']

interface PlaceProps {
  /** The Smuggler's Workshop: everything the Shop sells, plus crafted gear. */
  workshop: boolean
}

function CategoryTabs({ active, workshop }: PlaceProps & { active: ShopTab }) {
  const dispatch = useAppDispatch()
  const upgrades = useAppSelector(selectUpgrades)
  const tabs = useRef(new Map<ShopTab, HTMLButtonElement>())

  // Arrow keys move between tabs (WAI-ARIA tabs pattern, automatic activation).
  const onKeyDown = (event: KeyboardEvent) => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    if (step === 0) return
    event.preventDefault()
    const n = SHOP_TABS.length
    const next = SHOP_TABS[(SHOP_TABS.indexOf(active) + step + n) % n]
    dispatch(setShopTab(next))
    tabs.current.get(next)?.focus()
  }

  return (
    <div className="tabs" role="tablist" aria-label="Shop sections" onKeyDown={onKeyDown}>
      {SHOP_TABS.map((category) => {
        const selected = category === active
        return (
          <button
            key={category}
            ref={(el) => {
              if (el) tabs.current.set(category, el)
              else tabs.current.delete(category)
            }}
            type="button"
            role="tab"
            id={`tab-${category}`}
            aria-selected={selected}
            aria-controls="shop-panel"
            tabIndex={selected ? 0 : -1}
            className="tab plank"
            onClick={() => dispatch(setShopTab(category))}
          >
            {category === 'market' ? (
              <>
                <span className="tab__label">Market</span>
                <span className="tab__level">Prices</span>
              </>
            ) : (
              <>
                <span className="tab__label">{CATEGORY_INFO[category].label}</span>
                <span className="tab__level">
                  Lv {upgrades[category]}/{workshop ? maxLevel(category) : MAX_SHOP_LEVEL}
                </span>
              </>
            )}
          </button>
        )
      })}
    </div>
  )
}

interface TierRowProps {
  category: UpgradeCategory
  tier: UpgradeTier
  level: number
  onBuy: (category: UpgradeCategory, level: number) => void
}

function TierStatus({ category, tier, level, onBuy }: TierRowProps) {
  const status = useAppSelector((s) => getPurchaseStatus(s, category, level))
  const gold = useAppSelector(selectGold)
  switch (status) {
    case 'owned':
      return (
        <span className="badge badge--owned">
          <IconCheck />
          Owned
        </span>
      )
    case 'available':
      return (
        <button
          type="button"
          className="btn btn--primary btn--block"
          onClick={() => onBuy(category, level)}
          aria-label={`${tier.materials ? 'Craft' : 'Buy'} ${tier.name} for ${formatGold(tier.cost)}`}
        >
          {tier.materials ? 'Craft' : 'Buy'}
        </button>
      )
    case 'tooExpensive':
      return (
        <button type="button" className="btn btn--block" disabled>
          Need {formatGold(tier.cost - gold)} more
        </button>
      )
    case 'needsMaterials':
      return (
        <button type="button" className="btn btn--block" disabled>
          Need materials
        </button>
      )
    case 'locked':
      return (
        <span className="locked-note locked-note--small">
          <IconLock />
          <span>Buy the previous tier first</span>
        </span>
      )
  }
}

/** "4 Glacier Ice (have 1), 2 Rig Scrap (have 5)" */
const describeNeeds = (needed: MaterialCounts, held: MaterialCounts): string =>
  MATERIAL_IDS.filter((id) => needed[id])
    .map((id) => `${needed[id]} ${MATERIALS[id].name} (have ${held[id] ?? 0})`)
    .join(', ')

function TierRow(props: TierRowProps) {
  const { category, tier, level } = props
  const held = useAppSelector(selectMaterials)
  return (
    <li className="tier plank">
      <span className="tier__level" aria-label={`Level ${level}`}>
        {level}
      </span>
      <div className="tier__text">
        <h3 className="tier__name">{tier.name}</h3>
        <p className="tier__desc">{tier.description}</p>
        <p className="tier__bonus">{describeTierBonus(category, tier)}</p>
        {tier.materials && <p className="tier__desc">Needs {describeNeeds(tier.materials, held)}</p>}
      </div>
      <p className="tier__cost">{tier.cost === 0 ? 'Free' : formatGold(tier.cost)}</p>
      <div className="tier__status">
        <TierStatus {...props} />
      </div>
    </li>
  )
}

function usePurchaseToast() {
  const [toast, setToast] = useState<PurchaseToast | null>(null)
  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), PURCHASE_TOAST_MS)
    return () => window.clearTimeout(timer)
  }, [toast])
  const show = (text: string) => setToast((prev) => ({ id: (prev?.id ?? 0) + 1, text }))
  return [toast, show] as const
}

/** What the buyer pays for each species. Read-only: fish are sold automatically when a trip ends. */
function MarketPanel({ workshop }: PlaceProps) {
  return (
    <>
      <p className="shop-panel__summary">
        {workshop ? 'Barnacle' : 'Linus'} buys your whole catch when you return. Rarer fish pay more.
      </p>
      <ul className="tier-list">
        {SPECIES_BY_RARITY.map((id) => {
          const species = SPECIES[id]
          return (
            <li key={id} className="market-row plank">
              <span className="swatch" style={{ backgroundColor: toCssColor(species.color) }} />
              <span className="market-row__name">{species.name}</span>
              <RarityTag rarity={species.rarity} />
              <span className="market-row__weight">up to {formatKg(species.maxWeightKg)}</span>
              <span className="market-row__price">{formatGold(species.valuePerKg)}/kg</span>
            </li>
          )
        })}
      </ul>
    </>
  )
}

function UpgradePanel({ category, workshop }: PlaceProps & { category: UpgradeCategory }) {
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const level = useAppSelector((s) => s.player.upgrades[category])
  const tiers = UPGRADES[category].filter((tier) => workshop || !tier.materials)
  const [toast, showToast] = usePurchaseToast()

  const buy = (cat: UpgradeCategory, tierLevel: number) => {
    dispatch(purchaseUpgrade({ category: cat }))
    // The reducer validates the purchase; only announce it if it actually went through.
    if (store.getState().player.upgrades[cat] === tierLevel) {
      const { name, materials } = UPGRADES[cat][tierLevel - 1]
      showToast(`${materials ? 'Crafted' : 'Purchased'} ${name}`)
    }
  }

  return (
    <>
      <p className="shop-panel__summary">
        {CATEGORY_INFO[category].statLabel}: level {level} of {tiers.length}
      </p>
      <ul className="tier-list">
        {tiers.map((tier, i) => (
          <TierRow key={tier.name} category={category} tier={tier} level={i + 1} onBuy={buy} />
        ))}
      </ul>
      <div className="shop-footer" role="status" aria-live="polite">
        {toast && (
          <p key={toast.id} className="toast plank toast--success">
            <IconCheck />
            <span>{toast.text}</span>
          </p>
        )}
      </div>
    </>
  )
}

export function ShopScreen({ workshop = false }: Partial<PlaceProps>) {
  const tab = useAppSelector(selectShopTab)
  return (
    <section className="screen screen--menu" aria-labelledby="shop-title">
      <ScreenHeader id="shop-title" title={workshop ? 'Workshop' : 'Shop'} />
      <CategoryTabs active={tab} workshop={workshop} />
      <div className="shop-panel" id="shop-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === 'market' ? (
          <MarketPanel workshop={workshop} />
        ) : (
          <UpgradePanel category={tab} workshop={workshop} />
        )}
      </div>
    </section>
  )
}
