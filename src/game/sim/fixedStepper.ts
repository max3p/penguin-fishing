/** Fixed-timestep accumulator. */
export class FixedStepper {
  /** Upper bound on steps per `advance` call; any further backlog is dropped (no death spiral). */
  static readonly MAX_STEPS_PER_ADVANCE = 8
  /**
   * Tolerance (ms) when comparing the accumulator against a step, so that e.g. 144 frames of
   * 1000/144 ms add up to exactly 60 steps despite floating-point rounding.
   */
  private static readonly EPSILON_MS = 1e-6

  readonly stepHz: number
  readonly maxFrameMs: number
  private accumulatorMs = 0

  constructor(stepHz: number, maxFrameMs: number) {
    this.stepHz = stepHz
    this.maxFrameMs = maxFrameMs
  }

  /** Length of one step, ms. */
  get stepMs(): number {
    return 1000 / this.stepHz
  }

  /**
   * Add a frame delta (ms, clamped to maxFrameMs) and call `step(dt)` zero or more times with
   * dt = 1 / stepHz seconds. Returns the interpolation alpha in [0, 1) for rendering.
   */
  advance(deltaMs: number, step: (dt: number) => void): number {
    const stepMs = this.stepMs
    const dt = 1 / this.stepHz
    const delta = Number.isFinite(deltaMs) ? Math.min(Math.max(0, deltaMs), this.maxFrameMs) : 0
    this.accumulatorMs += delta
    let steps = 0
    while (this.accumulatorMs >= stepMs - FixedStepper.EPSILON_MS) {
      if (steps >= FixedStepper.MAX_STEPS_PER_ADVANCE) {
        // Drop the whole-step backlog, keep the fractional part for smooth interpolation.
        const whole = Math.floor((this.accumulatorMs + FixedStepper.EPSILON_MS) / stepMs)
        this.accumulatorMs -= whole * stepMs
        break
      }
      step(dt)
      this.accumulatorMs -= stepMs
      steps++
    }
    if (this.accumulatorMs < 0) this.accumulatorMs = 0
    const alpha = this.accumulatorMs / stepMs
    return alpha < 1 ? alpha : 0
  }

  reset(): void {
    this.accumulatorMs = 0
  }
}
