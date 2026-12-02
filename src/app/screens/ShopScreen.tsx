import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { SPECIES, SPECIES_BY_RARITY } from '../../game/config/species'
import {
  CATEGORY_INFO,
  describeTierBonus,
  MAX_UPGRADE_LEVEL,
  UPGRADE_CATEGORIES,
  UPGRADES,
  type UpgradeCategory,
  type UpgradeTier,
} from '../../game/config/shop'
import { useAppDispatch, useAppSelector } from '../../state/hooks'
import { purchaseUpgrade } from '../../state/playerSlice'
import { getPurchaseStatus, selectGold, selectShopTab, selectUpgrades } from '../../state/selectors'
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

function CategoryTabs({ active }: { active: ShopTab }) {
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
                  Lv {upgrades[category]}/{MAX_UPGRADE_LEVEL}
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
          aria-label={`Buy ${tier.name} for ${formatGold(tier.cost)}`}
        >
          Buy
        </button>
      )
    case 'tooExpensive':
      return (
        <button type="button" className="btn btn--block" disabled>
          Need {formatGold(tier.cost - gold)} more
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

function TierRow(props: TierRowProps) {
  const { category, tier, level } = props
  return (
    <li className="tier plank">
      <span className="tier__level" aria-label={`Level ${level}`}>
        {level}
      </span>
      <div className="tier__text">
        <h3 className="tier__name">{tier.name}</h3>
        <p className="tier__desc">{tier.description}</p>
        <p className="tier__bonus">{describeTierBonus(category, tier.value)}</p>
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

/** What Linus pays for each species. Read-only: fish are sold automatically when a trip ends. */
function MarketPanel() {
  return (
    <>
      <p className="shop-panel__summary">Linus buys your whole catch when you return. Rarer fish pay more.</p>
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

function UpgradePanel({ category }: { category: UpgradeCategory }) {
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const level = useAppSelector((s) => s.player.upgrades[category])
  const [toast, showToast] = usePurchaseToast()

  const buy = (cat: UpgradeCategory, tierLevel: number) => {
    dispatch(purchaseUpgrade({ category: cat }))
    // The reducer validates the purchase; only announce it if it actually went through.
    if (store.getState().player.upgrades[cat] === tierLevel) {
      showToast(`Purchased ${UPGRADES[cat][tierLevel - 1].name}`)
    }
  }

  return (
    <>
      <p className="shop-panel__summary">
        {CATEGORY_INFO[category].statLabel}: level {level} of {MAX_UPGRADE_LEVEL}
      </p>
      <ul className="tier-list">
        {UPGRADES[category].map((tier, i) => (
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

export function ShopScreen() {
  const tab = useAppSelector(selectShopTab)
  return (
    <section className="screen screen--menu" aria-labelledby="shop-title">
      <ScreenHeader id="shop-title" title="Shop" />
      <CategoryTabs active={tab} />
      <div className="shop-panel" id="shop-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === 'market' ? <MarketPanel /> : <UpgradePanel category={tab} />}
      </div>
    </section>
  )
}
