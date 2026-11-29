/** Display formatting. Every number shown to the player goes through one of these. */

const intFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
const kgFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 1 })
const smallKgFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })

/** Whole number with thousands separators: 1234.6 -> "1,235". */
export function formatInt(n: number): string {
  return Number.isFinite(n) ? intFormat.format(Math.round(n)) : n > 0 ? '∞' : '–'
}

/** Gold amount: 1234 -> "1,234g". */
export function formatGold(n: number): string {
  return `${formatInt(n)}g`
}

/** Weight number without unit: 3.42 -> "3.4", 5 -> "5", Infinity -> "∞". */
export function formatKgValue(kg: number): string {
  if (Number.isNaN(kg)) return '–'
  if (kg === Infinity) return '∞'
  // Very light fish would otherwise round to "0".
  return kg > 0 && kg < 0.1 ? smallKgFormat.format(kg) : kgFormat.format(kg)
}

/** Weight with unit: 0.43 -> "0.4 kg", Infinity -> "∞ kg". */
export function formatKg(kg: number): string {
  return `${formatKgValue(kg)} kg`
}

/** Depth in whole metres: 1234.4 -> "1,234 m". */
export function formatDepth(m: number): string {
  return `${formatInt(m)} m`
}

/** Phaser-style 0xRRGGBB number -> CSS "#rrggbb". */
export function toCssColor(color: number): string {
  return `#${(color & 0xffffff).toString(16).padStart(6, '0')}`
}

/** "Herring" -> "a Herring", "Atlantic Cod" -> "an Atlantic Cod". */
export function withArticle(name: string): string {
  return /^[aeiou]/i.test(name) ? `an ${name}` : `a ${name}`
}
