import { useAppSelector } from '../../state/hooks'
import { selectGold } from '../../state/selectors'
import { formatGold } from '../format'
import { IconCoin } from './icons'

/** The player's purse. */
export function GoldBadge() {
  const gold = useAppSelector(selectGold)
  return (
    <p className="gold-badge plank" aria-label={`Gold: ${formatGold(gold)}`}>
      <IconCoin />
      <span>{formatGold(gold)}</span>
    </p>
  )
}
