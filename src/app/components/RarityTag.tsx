import { RARITY_LABEL, type Rarity } from '../../game/config/species'

/** A species' rarity as coloured text (colours are the `.rarity--*` classes in styles.css). */
export function RarityTag({ rarity }: { rarity: Rarity }) {
  return <span className={`rarity rarity--${rarity}`}>{RARITY_LABEL[rarity]}</span>
}
