import { describe, expect, it } from 'vitest'
import { AREA_ORDER, AREAS } from '../config/areas'
import { TUNING } from '../config/tuning'
import { WATER_LEVEL_Y } from '../units'
import { FixedStepper } from './fixedStepper'
import { createHook, reelDurationMs } from './hook'
import { mulberry32 } from './rng'
import type { HookEvent, HookInput, HookModel, WorldModel } from './types'
import { createWorld } from './world'

const DT = 1 / TUNING.sim.stepHz
const TIP = { x: 400, y: WATER_LEVEL_Y - 30 }
const IDLE: HookInput = { steer: null, fastSink: false }

const shallow = () => createWorld(AREAS.frostbite_bay, 150)

function stepN(hook: HookModel, world: WorldModel, n: number, input: HookInput = IDLE): HookEvent[] {
  const events: HookEvent[] = []
  for (let i = 0; i < n; i++) events.push(...hook.step(DT, input, world))
  return events
}

/** Step until `pred` holds (or give up after maxSteps); returns the events and the step count. */
function stepUntil(
  hook: HookModel,
  world: WorldModel,
  pred: () => boolean,
  input: HookInput = IDLE,
  maxSteps = 100000,
): { events: HookEvent[]; steps: number } {
  const events: HookEvent[] = []
  let steps = 0
  while (!pred() && steps < maxSteps) {
    events.push(...hook.step(DT, input, world))
    steps++
  }
  return { events, steps }
}

describe('hook: ready', () => {
  it('sits at the rod tip and follows it', () => {
    const world = shallow()
    const hook = createHook({ castRangePx: 200, sizePx: 10 }, TIP)
    expect(hook.phase).toBe('ready')
    expect([hook.x, hook.y]).toEqual([TIP.x, TIP.y])
    hook.setRodTip(410, -25)
    hook.step(DT, IDLE, world)
    expect([hook.x, hook.y]).toEqual([410, -25])
    expect([hook.prevX, hook.prevY]).toEqual([TIP.x, TIP.y])
  })

  it('reel and attachFish are no-ops in ready', () => {
    const hook = createHook({ castRangePx: 200, sizePx: 10 }, TIP)
    hook.reel()
    expect(hook.phase).toBe('ready')
    expect(hook.attachFish(1)).toBe(false)
    expect(hook.hookedFishIds).toEqual([])
  })
})

describe('hook: cast', () => {
  it('clamps to the cast range and lands in falling', () => {
    const world = shallow()
    const hook = createHook({ castRangePx: 200, sizePx: 10 }, TIP)
    expect(hook.cast(450, 5000, world)).toBe(true)
    expect(hook.phase).toBe('casting')
    expect(hook.cast(450, 100, world)).toBe(false)
    const { events, steps } = stepUntil(hook, world, () => hook.phase !== 'casting')
    expect(events).toEqual([{ type: 'castLanded' }])
    expect(steps).toBe(Math.ceil(TUNING.hook.castDurationMs / (1000 * DT) - 1e-9))
    expect(hook.phase).toBe('falling')
    expect(hook.y).toBe(WATER_LEVEL_Y + 200)
    expect(hook.x).toBe(450)
    expect([hook.vx, hook.vy]).toEqual([0, 0])
  })

  it('clamps to the minimum cast depth', () => {
    const world = shallow()
    const hook = createHook({ castRangePx: 200, sizePx: 10 }, TIP)
    hook.cast(400, WATER_LEVEL_Y - 100, world)
    stepUntil(hook, world, () => hook.phase === 'falling')
    expect(hook.y).toBe(WATER_LEVEL_Y + TUNING.hook.minCastDepthPx)
  })

  it('clamps the target x into open water', () => {
    const world = createWorld(AREAS.deep_ocean, 900)
    const hook = createHook({ castRangePx: 1000, sizePx: 20 }, TIP)
    hook.cast(-500, 900, world)
    stepUntil(hook, world, () => hook.phase === 'falling')
    expect(hook.x).toBeCloseTo(world.wallsAt(hook.y).left + 10, 9)
  })

  it('arcs above the straight line, with eased progress', () => {
    const world = shallow()
    const hook = createHook({ castRangePx: 400, sizePx: 10 }, TIP)
    hook.cast(700, 400, world)
    const xs: number[] = []
    let arcedAbove = false
    while (hook.phase === 'casting') {
      hook.step(DT, IDLE, world)
      xs.push(hook.x)
      const t = (hook.x - TIP.x) / (700 - TIP.x)
      const lineY = TIP.y + (400 - TIP.y) * t
      if (hook.phase === 'casting' && hook.y < lineY - 1) arcedAbove = true
    }
    expect(arcedAbove).toBe(true)
    // easeInOut: slow start, fast middle.
    const firstStep = xs[0] - TIP.x
    const midStep = xs[Math.floor(xs.length / 2)] - xs[Math.floor(xs.length / 2) - 1]
    expect(midStep).toBeGreaterThan(firstStep * 5)
  })
})

describe('hook: falling physics', () => {
  /** Cast, then steer, sampling the hook after `ms` of real time at `fps`. */
  function runAtFps(fps: number, ms: number) {
    const world = createWorld(AREAS.shattered_glacier, 250)
    const hook = createHook({ castRangePx: 300, sizePx: 10 }, TIP)
    const stepper = new FixedStepper(TUNING.sim.stepHz, TUNING.sim.maxFrameMs)
    hook.cast(300, 250, world)
    const frames = Math.round((ms / 1000) * fps)
    const input: HookInput = { steer: { x: 550, y: 900 }, fastSink: false }
    for (let i = 0; i < frames; i++) stepper.advance(1000 / fps, (dt) => hook.step(dt, input, world))
    return hook
  }

  it('is frame-rate independent (30 / 60 / 144 fps give the same result after 2 s)', () => {
    const a = runAtFps(30, 2000)
    const b = runAtFps(60, 2000)
    const c = runAtFps(144, 2000)
    expect(b.phase).toBe('falling')
    // Sanity: it actually moved under steering and gravity.
    expect(b.y).toBeGreaterThan(300)
    expect(b.x).toBeGreaterThan(350)
    for (const h of [a, c]) {
      expect(h.phase).toBe('falling')
      expect(Math.abs(h.x - b.x)).toBeLessThan(1)
      expect(Math.abs(h.y - b.y)).toBeLessThan(1)
    }
  })

  it('damping is per unit time: raw 120 Hz and 60 Hz stepping roughly agree', () => {
    const world = createWorld(AREAS.shattered_glacier, 250)
    const run = (hz: number) => {
      const hook = createHook({ castRangePx: 300, sizePx: 10 }, TIP)
      hook.cast(300, 250, world)
      while (hook.phase === 'casting') hook.step(DT, IDLE, world)
      const input: HookInput = { steer: { x: 550, y: 900 }, fastSink: false }
      for (let i = 0; i < hz; i++) hook.step(1 / hz, input, world)
      return hook
    }
    const a = run(60)
    const b = run(120)
    // The old per-frame damping gave ~2x differences between rates; integration error is far smaller.
    expect(Math.abs(a.x - b.x)).toBeLessThan(15)
    expect(Math.abs(a.y - b.y) / (a.y - 250)).toBeLessThan(0.15)
  })

  it('sinks under gravity with no input, faster with fastSink', () => {
    const world = shallow()
    const sink = (fastSink: boolean) => {
      const hook = createHook({ castRangePx: 100, sizePx: 10 }, TIP)
      hook.cast(400, 100, world)
      stepUntil(hook, world, () => hook.phase === 'falling')
      stepN(hook, world, 60, { steer: null, fastSink })
      return hook.y - 100
    }
    const slow = sink(false)
    const fast = sink(true)
    expect(slow).toBeGreaterThan(10)
    expect(fast).toBeGreaterThan(slow * 2)
  })

  it('never rises above the minimum fall depth', () => {
    const world = shallow()
    const hook = createHook({ castRangePx: 100, sizePx: 10 }, TIP)
    hook.cast(400, 60, world)
    stepUntil(hook, world, () => hook.phase === 'falling')
    for (let i = 0; i < 300; i++) {
      hook.step(DT, { steer: { x: 400, y: WATER_LEVEL_Y + 1 }, fastSink: false }, world)
      expect(hook.y).toBeGreaterThanOrEqual(WATER_LEVEL_Y + TUNING.hook.minFallDepthPx)
    }
  })

  it.each(AREA_ORDER)('%s: the hook never enters the walls', (id) => {
    const world = createWorld(AREAS[id], AREAS[id].depthLimitM)
    const size = 26
    const hook = createHook({ castRangePx: 600, sizePx: size }, TIP)
    const rng = mulberry32(9)
    hook.cast(400, 600, world)
    for (let i = 0; i < 4000 && hook.phase !== 'ready'; i++) {
      const side = Math.floor(i / 40) % 2 === 0 ? -400 : 1200
      const input: HookInput = {
        steer: { x: side, y: hook.y + (rng() - 0.3) * 600 },
        fastSink: rng() < 0.5,
      }
      hook.step(DT, input, world)
      const { left, right } = world.wallsAt(hook.y)
      expect(hook.x - size / 2).toBeGreaterThanOrEqual(left - 1e-6)
      expect(hook.x + size / 2).toBeLessThanOrEqual(right + 1e-6)
    }
  })
})

describe('hook: depth limit and reel', () => {
  it('rests at the depth limit until reeled in, then ends ready at the rod tip', () => {
    const world = createWorld(AREAS.frostbite_bay, 40)
    const hook = createHook({ castRangePx: 200, sizePx: 10 }, TIP)
    hook.cast(400, 200, world)
    const all = stepUntil(hook, world, () => hook.phase === 'resting', { steer: null, fastSink: true }).events
    expect(all).toEqual([{ type: 'castLanded' }, { type: 'depthLimitReached' }])
    expect(hook.y).toBe(WATER_LEVEL_Y + world.depthLimitPx)
    expect(stepN(hook, world, 300, { steer: { x: 0, y: 50 }, fastSink: true })).toEqual([])
    expect(hook.y).toBe(WATER_LEVEL_Y + world.depthLimitPx)
    const { left } = world.wallsAt(hook.y)
    expect(hook.x - 5).toBeCloseTo(left, 0) // steered into the left wall
    hook.reel()
    // The boat bobs during the reel: the hook must end at the *current* rod tip.
    hook.setRodTip(405, TIP.y + 4)
    const rest = stepUntil(hook, world, () => hook.phase === 'ready').events
    expect(rest).toEqual([{ type: 'reelComplete', fishIds: [] }])
    expect([hook.x, hook.y]).toEqual([405, TIP.y + 4])
  })

  it('can catch while resting at the depth limit', () => {
    const world = createWorld(AREAS.frostbite_bay, 40)
    const hook = createHook({ castRangePx: 200, sizePx: 10 }, TIP)
    hook.cast(400, 200, world)
    stepUntil(hook, world, () => hook.phase === 'resting')
    expect(hook.attachFish(1)).toBe(true)
    expect(hook.phase).toBe('reeling')
  })

  it('casts are clamped to the depth limit', () => {
    const world = createWorld(AREAS.frostbite_bay, 15)
    const hook = createHook({ castRangePx: 1000, sizePx: 10 }, TIP)
    hook.cast(400, 1000, world)
    stepUntil(hook, world, () => hook.phase === 'falling')
    expect(hook.y - WATER_LEVEL_Y).toBeLessThan(world.depthLimitPx)
  })

  it('attachFish starts the reel and reports the fish on completion', () => {
    const world = shallow()
    const hook = createHook({ castRangePx: 200, sizePx: 10 }, TIP)
    hook.cast(400, 200, world)
    expect(hook.attachFish(7)).toBe(false) // casting
    stepUntil(hook, world, () => hook.phase === 'falling')
    expect(hook.attachFish(7)).toBe(true)
    expect(hook.phase).toBe('reeling')
    expect(hook.hookedFishIds).toEqual([7])
    expect(hook.attachFish(8)).toBe(false)
    const { events } = stepUntil(hook, world, () => hook.phase === 'ready')
    expect(events).toEqual([{ type: 'reelComplete', fishIds: [7] }])
    expect(hook.hookedFishIds).toEqual([])
  })

  it('reel() works from casting and falling', () => {
    const world = shallow()
    const hook = createHook({ castRangePx: 200, sizePx: 10 }, TIP)
    hook.cast(400, 200, world)
    stepN(hook, world, 10)
    hook.reel()
    expect(hook.phase).toBe('reeling')
    const { events } = stepUntil(hook, world, () => hook.phase === 'ready')
    expect(events).toEqual([{ type: 'reelComplete', fishIds: [] }])
  })

  it('reel duration scales with distance and respects min / max', () => {
    const { reelMinMs, reelMaxMs, reelSpeedPxPerSec } = TUNING.hook
    expect(reelDurationMs(10)).toBe(reelMinMs)
    expect(reelDurationMs(1e6)).toBe(reelMaxMs)
    expect(reelDurationMs(2400)).toBeCloseTo((2400 / reelSpeedPxPerSec) * 1000, 9)

    const measure = (depthPx: number) => {
      const world = createWorld(AREAS.moonlit_abyss, 2000)
      const hook = createHook({ castRangePx: depthPx, sizePx: 10 }, { x: 400, y: WATER_LEVEL_Y })
      hook.cast(400, depthPx, world)
      stepUntil(hook, world, () => hook.phase === 'falling')
      hook.reel()
      const dist = Math.hypot(hook.x - 400, hook.y - WATER_LEVEL_Y)
      const { steps } = stepUntil(hook, world, () => hook.phase === 'ready')
      return { dist, ms: steps * DT * 1000 }
    }
    const short = measure(60)
    const mid = measure(2400)
    const long = measure(15000)
    const stepMs = DT * 1000
    expect(short.ms).toBeGreaterThanOrEqual(reelMinMs)
    expect(short.ms).toBeLessThanOrEqual(reelMinMs + stepMs)
    expect(Math.abs(mid.ms - reelDurationMs(mid.dist))).toBeLessThanOrEqual(stepMs)
    expect(mid.ms).toBeGreaterThan(reelMinMs + 100)
    expect(long.ms).toBeGreaterThanOrEqual(reelMaxMs)
    expect(long.ms).toBeLessThanOrEqual(reelMaxMs + stepMs)
  })

  it('holds several fish, attaching more while reeling, up to its capacity', () => {
    const world = shallow()
    const hook = createHook({ castRangePx: 200, sizePx: 10, fishCapacity: 2 }, TIP)
    hook.cast(400, 200, world)
    stepUntil(hook, world, () => hook.phase === 'falling')
    expect(hook.attachFish(1)).toBe(true)
    stepN(hook, world, 2)
    expect(hook.attachFish(2)).toBe(true)
    expect(hook.attachFish(3)).toBe(false)
    const { events } = stepUntil(hook, world, () => hook.phase === 'ready')
    expect(events).toEqual([{ type: 'reelComplete', fishIds: [1, 2] }])
    expect([hook.x, hook.y]).toEqual([TIP.x, TIP.y])
  })

  it('can be steered sideways while reeling', () => {
    const xAfter = (steerX: number) => {
      const world = shallow()
      const hook = createHook({ castRangePx: 1000, sizePx: 10 }, TIP)
      hook.cast(400, 1000, world)
      stepUntil(hook, world, () => hook.phase === 'falling')
      hook.reel()
      stepN(hook, world, 20, { steer: { x: steerX, y: 0 }, fastSink: false })
      return hook.x
    }
    expect(xAfter(600)).toBeGreaterThan(xAfter(200) + 50)
  })

  it('a heavier weight scales the click depth up to the cast range', () => {
    const world = createWorld(AREAS.moonlit_abyss, 2000)
    const hook = createHook({ castRangePx: TUNING.hook.castRangePx * 5, sizePx: 10 }, TIP)
    hook.cast(400, TUNING.hook.castRangePx, world)
    stepUntil(hook, world, () => hook.phase === 'falling')
    expect(hook.y).toBe(TUNING.hook.castRangePx * 5)
  })

  it('a current pushes the falling hook', () => {
    const world = shallow()
    const hook = createHook({ castRangePx: 200, sizePx: 10 }, TIP)
    hook.cast(400, 200, world)
    stepUntil(hook, world, () => hook.phase === 'falling')
    stepN(hook, world, 30, { ...IDLE, pushX: 1800 })
    expect(hook.x).toBeGreaterThan(430)
  })

  it('a heavy weight in shallow water still leaves room to fish', () => {
    const world = shallow()
    const hook = createHook({ castRangePx: 5000, sizePx: 10 }, TIP)
    hook.cast(400, 5000, world)
    stepUntil(hook, world, () => hook.phase === 'falling')
    expect(hook.y).toBeCloseTo(world.depthLimitPx * TUNING.hook.maxCastFraction, 6)
    stepN(hook, world, 60)
    expect(hook.phase).toBe('falling')
  })

  it('steering against a wall while reeling does not wind up', () => {
    // Straight walls, so only the steering moves the hook sideways.
    const world: WorldModel = {
      area: AREAS.moonlit_abyss,
      depthLimitPx: 20000,
      wallsAt: () => ({ left: 100, right: 700 }),
      clampX: (x, _y, padding = 0) => Math.min(700 - padding, Math.max(100 + padding, x)),
    }
    const hook = createHook({ castRangePx: 10000, sizePx: 10 }, TIP) // a long reel, so the pull home is slow
    hook.cast(690, 10000, world)
    stepUntil(hook, world, () => hook.phase === 'falling')
    hook.reel()
    stepN(hook, world, 60, { steer: { x: 5000, y: 0 }, fastSink: false })
    expect(hook.x).toBe(695)
    stepN(hook, world, 6, { steer: { x: -5000, y: 0 }, fastSink: false })
    expect(hook.x).toBeLessThan(680)
  })
})
