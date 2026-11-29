import { describe, expect, it } from 'vitest'
import {
  formatDepth,
  formatGold,
  formatInt,
  formatKg,
  formatKgValue,
  toCssColor,
  withArticle,
} from './format'

describe('format', () => {
  it('formats gold with separators and rounding', () => {
    expect(formatGold(0)).toBe('0g')
    expect(formatGold(1234)).toBe('1,234g')
    expect(formatGold(999.6)).toBe('1,000g')
  })

  it('formats integers, including infinity', () => {
    expect(formatInt(1234567)).toBe('1,234,567')
    expect(formatInt(Infinity)).toBe('∞')
  })

  it('formats kilograms', () => {
    expect(formatKg(3.42)).toBe('3.4 kg')
    expect(formatKg(5)).toBe('5 kg')
    expect(formatKg(0.05)).toBe('0.05 kg')
    expect(formatKg(Infinity)).toBe('∞ kg')
    expect(formatKgValue(Infinity)).toBe('∞')
    expect(formatKgValue(0)).toBe('0')
  })

  it('formats depth in whole metres', () => {
    expect(formatDepth(123.4)).toBe('123 m')
    expect(formatDepth(2000)).toBe('2,000 m')
  })

  it('converts numeric colours to CSS', () => {
    expect(toCssColor(0xd8dde3)).toBe('#d8dde3')
    expect(toCssColor(0x00ff)).toBe('#0000ff')
  })

  it('picks the right article', () => {
    expect(withArticle('Herring')).toBe('a Herring')
    expect(withArticle('Atlantic Cod')).toBe('an Atlantic Cod')
  })
})
