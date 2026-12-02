import { describe, expect, it } from 'vitest'
import { hookedPose } from './hookedPose'

describe('hookedPose', () => {
  it.each([1, 2, 3, 5, 7])('%i fish: all hang by the mouth, at clearly different angles', (count) => {
    for (let t = 0; t < 2; t += 0.05) {
      const poses = Array.from({ length: count }, (_, i) => hookedPose(i, count, 40, t))
      for (const p of poses) {
        // The mouth (half a body to the left, rotated) is on, or right by, the hook.
        const mouth = Math.hypot(p.dx - Math.cos(p.rotation) * 20, p.dy - Math.sin(p.rotation) * 20)
        expect(mouth).toBeLessThan(count === 1 ? 1e-9 : 10)
        expect(p.dy).toBeGreaterThan(0) // below the hook
      }
      poses.slice(1).forEach((p, i) => expect(p.rotation - poses[i].rotation).toBeGreaterThan(0.05))
    }
  })
})
