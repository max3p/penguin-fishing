import Phaser from 'phaser'

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t

export const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v)

/** Blend two 0xRRGGBB colours; t = 0 gives `a`, t = 1 gives `b`. */
export function mixColor(a: number, b: number, t: number): number {
  const ch = (shift: number) => Math.round(lerp((a >> shift) & 0xff, (b >> shift) & 0xff, t))
  return (ch(16) << 16) | (ch(8) << 8) | ch(0)
}

/**
 * Run `fn` when the scene shuts down (stop or restart). Phaser never calls scene methods named
 * shutdown/destroy, so per-trip cleanup must hang off this event. (game.destroy() emits DESTROY instead,
 * after which the whole game — input, display list, keyboard captures — is torn down anyway.)
 */
export function onSceneShutdown(scene: Phaser.Scene, fn: () => void): void {
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, fn)
}
