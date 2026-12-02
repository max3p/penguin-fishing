import { useEffect, useState } from 'react'
import { useAppDispatch, useAppSelector } from '../../state/hooks'
import { clearSave } from '../../state/persistence'
import { devAddGold, devOpenWorkshop, resetProgress } from '../../state/playerSlice'
import { selectGold, selectScreen, selectUpgrades } from '../../state/selectors'
import { formatGold } from '../format'
import { useHudSnapshot } from '../hooks'

const showInfinity = (_key: string, value: unknown) => (value === Infinity ? '∞' : value)

/** Development-only state inspector. Toggle with the backquote (`) key. */
export function DebugPanel() {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== 'Backquote' || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return
      if (event.target instanceof HTMLInputElement) return // typing a name
      event.preventDefault()
      setOpen((v) => !v)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return open ? <DebugContents onClose={() => setOpen(false)} /> : null
}

function DebugContents({ onClose }: { onClose: () => void }) {
  const dispatch = useAppDispatch()
  const screen = useAppSelector(selectScreen)
  const gold = useAppSelector(selectGold)
  const upgrades = useAppSelector(selectUpgrades)
  const hud = useHudSnapshot()

  const rows: [string, string][] = [
    ['screen', screen],
    ['gold', formatGold(gold)],
    ...Object.entries(upgrades).map(([category, level]): [string, string] => [category, `Lv ${level}`]),
  ]

  const reset = () => {
    dispatch(resetProgress())
    clearSave() // after the dispatch, so the auto-save of the fresh state is removed too
  }

  return (
    <aside className="debug" aria-label="Debug panel">
      <header className="debug__header">
        <h2>Debug</h2>
        <button type="button" className="btn btn--small" onClick={onClose}>
          Close
        </button>
      </header>
      <dl className="debug__grid">
        {rows.map(([label, value]) => (
          <div key={label} className="debug__pair">
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <h3>Latest HUD</h3>
      <pre className="debug__pre">{hud ? JSON.stringify(hud, showInfinity, 1) : 'none yet'}</pre>
      <div className="debug__actions">
        <button type="button" className="btn btn--small" onClick={() => dispatch(devAddGold(1000))}>
          +1000 gold
        </button>
        <button type="button" className="btn btn--small" onClick={() => dispatch(devOpenWorkshop())}>
          Open workshop
        </button>
        <button type="button" className="btn btn--small btn--danger" onClick={reset}>
          Reset progress
        </button>
      </div>
      <p className="debug__hint">Press ` to toggle</p>
    </aside>
  )
}
