import { useAppDispatch } from '../../state/hooks'
import { navigate } from '../../state/uiSlice'
import { GoldBadge } from './GoldBadge'
import { IconBack } from './icons'

/** Back-to-village button, screen title and purse. */
export function ScreenHeader({ title, id }: { title: string; id: string }) {
  const dispatch = useAppDispatch()
  return (
    <header className="screen-header">
      <button type="button" className="btn btn--ghost" onClick={() => dispatch(navigate('village'))}>
        <IconBack />
        <span>Back</span>
      </button>
      <h1 id={id} className="screen-title">
        {title}
      </h1>
      <GoldBadge />
    </header>
  )
}
