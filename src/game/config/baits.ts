export type BaitId = 'shrimp' | 'squid' | 'glow_worm' | 'moon_moth'

/** In unlock order: bait level n owns the first n - 1 entries. */
export const BAIT_IDS: readonly BaitId[] = ['shrimp', 'squid', 'glow_worm', 'moon_moth']

export const BAITS: Record<BaitId, { name: string }> = {
  shrimp: { name: 'Shrimp' },
  squid: { name: 'Squid' },
  glow_worm: { name: 'Glow Worm' },
  moon_moth: { name: 'Moon Moth' },
}
