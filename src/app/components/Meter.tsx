export type MeterTone = 'ice' | 'warning' | 'danger'

interface MeterProps {
  /** 0..1 (clamped). */
  fraction: number
  tone?: MeterTone
  label: string
}

/** Thin horizontal progress bar. */
export function Meter({ fraction, tone = 'ice', label }: MeterProps) {
  const pct = Number.isFinite(fraction) ? Math.min(1, Math.max(0, fraction)) * 100 : 0
  return (
    <div
      className={`meter meter--${tone}`}
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
    >
      <div className="meter__fill" style={{ width: `${pct}%` }} />
    </div>
  )
}
