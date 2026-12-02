import type { KeyboardEvent } from 'react'
import type { HudSnapshot } from '../../game/bridge'
import { AREAS } from '../../game/config/areas'
import { useAppDispatch, useAppSelector } from '../../state/hooks'
import { selectFishingAreaId } from '../../state/selectors'
import { navigate } from '../../state/uiSlice'
import { IconHome } from '../components/icons'
import { Meter, type MeterTone } from '../components/Meter'
import { formatDepth, formatGold, formatInt, formatKg, formatKgValue } from '../format'
import { instructionFor } from '../gameText'
import { useGameController } from '../game/controller'
import { useHudSnapshot } from '../hooks'
import { FishingToasts } from './FishingToasts'

/** Space is the "sink faster" key: never let it activate a focused HUD button by accident. */
const ignoreSpace = (event: KeyboardEvent) => {
  if (event.key === ' ') event.preventDefault()
}

function ReturnButton({ prominent = false }: { prominent?: boolean }) {
  const controller = useGameController()
  const dispatch = useAppDispatch()
  // Without a running game (it failed to boot) there is no trip to end: just go home.
  const onClick = () => (controller ? controller.endTrip() : dispatch(navigate('village')))
  return (
    <button
      type="button"
      className={`btn hud__interactive${prominent ? ' btn--primary' : ' btn--hud'}`}
      aria-label="Return to village"
      onClick={onClick}
      onKeyDown={ignoreSpace}
      onKeyUp={ignoreSpace}
    >
      <IconHome />
      <span>Village</span>
    </button>
  )
}

function DepthPanel({ hud }: { hud: HudSnapshot }) {
  return (
    <div className="hud-panel plank">
      <p className="hud-panel__label">{AREAS[hud.areaId].name}</p>
      <p className="hud-panel__value">
        {formatInt(hud.depthM)} / {formatDepth(hud.lineDepthM)}
      </p>
      <Meter fraction={hud.lineDepthM > 0 ? hud.depthM / hud.lineDepthM : 0} label="Depth" />
      <p className="hud-panel__meta">{hud.subZone}</p>
      <p className={`hud-panel__meta${hud.lineHp <= 1 ? ' hud-panel__meta--danger' : ''}`}>
        Line {hud.lineHp}/{hud.lineStrength} · Hook {hud.hookedCount}/{hud.hookCapacity}
      </p>
    </div>
  )
}

function BucketPanel({ hud }: { hud: HudSnapshot }) {
  const fill = Number.isFinite(hud.capacityKg) && hud.capacityKg > 0 ? hud.bucketKg / hud.capacityKg : 0
  const tone: MeterTone = hud.bucketFull ? 'danger' : fill >= 0.8 ? 'warning' : 'ice'
  return (
    <div className="hud-panel plank">
      <p className="hud-panel__label">Bucket</p>
      <p className="hud-panel__value">
        {formatKgValue(hud.bucketKg)} / {formatKg(hud.capacityKg)}
      </p>
      <Meter fraction={fill} tone={tone} label="Bucket fill" />
      <p className="hud-panel__meta">
        {formatInt(hud.fishCount)} fish · <span className="text-gold">{formatGold(hud.bucketValue)}</span>
      </p>
    </div>
  )
}

/** Overlay shown while fishing. Transparent to the pointer except for its buttons. */
export function FishingHud() {
  const areaId = useAppSelector(selectFishingAreaId)
  const latest = useHudSnapshot()
  const hud = latest && latest.areaId === areaId ? latest : undefined

  return (
    <div className="hud">
      <div className="hud__top">
        {hud && <DepthPanel hud={hud} />}
        <div className="hud__right">
          {hud && <BucketPanel hud={hud} />}
          <ReturnButton />
        </div>
      </div>
      <div className="hud__bottom">
        <FishingToasts />
        {hud &&
          (hud.phase === 'resting' ? (
            <p className="hud-prompt hud-prompt--rest plank" role="alert">
              {instructionFor(hud)}
            </p>
          ) : hud.bucketFull ? (
            <div className="hud-prompt plank" role="alert">
              <p className="hud-prompt__text">Bucket full!</p>
              <ReturnButton prominent />
            </div>
          ) : (
            <p className="hud-instruction plank">{instructionFor(hud)}</p>
          ))}
      </div>
    </div>
  )
}
