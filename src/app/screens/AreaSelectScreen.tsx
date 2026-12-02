import { AREAS } from '../../game/config/areas'
import { useAppDispatch, useAppSelector } from '../../state/hooks'
import { selectAreaOptions, type AreaOption } from '../../state/selectors'
import { startTrip } from '../../state/uiSlice'
import { IconLock } from '../components/icons'
import { ScreenHeader } from '../components/ScreenHeader'
import { formatDepth, formatInt } from '../format'
import { requiredBoatName } from '../gameText'

function AreaCard({ option }: { option: AreaOption }) {
  const dispatch = useAppDispatch()
  const area = AREAS[option.id]
  const titleId = `area-${option.id}`
  return (
    <li className={`area-card plank${option.unlocked ? '' : ' area-card--locked'}`} aria-labelledby={titleId}>
      <div className="area-card__text">
        <h2 id={titleId} className="area-card__name charcoal">
          {area.name}
        </h2>
        <p className="area-card__desc">{area.description}</p>
      </div>
      <div className="area-card__side">
        <p className="area-card__depth">
          Line reaches {formatInt(option.reachableDepthM)} m of {formatDepth(area.depthLimitM)}
        </p>
        <p className="area-card__zones">{area.subZones.length} depth zones</p>
        {option.unlocked ? (
          <button type="button" className="btn btn--primary" onClick={() => dispatch(startTrip(option.id))}>
            Start fishing
          </button>
        ) : (
          <p className="locked-note">
            <IconLock />
            <span>Requires the {requiredBoatName(option.id)}</span>
          </p>
        )}
      </div>
    </li>
  )
}

export function AreaSelectScreen() {
  const options = useAppSelector(selectAreaOptions)
  return (
    <section className="screen screen--menu" aria-labelledby="areas-title">
      <ScreenHeader id="areas-title" title="Fishing grounds" />
      <ul className="area-list">
        {options.map((option) => (
          <AreaCard key={option.id} option={option} />
        ))}
      </ul>
    </section>
  )
}
