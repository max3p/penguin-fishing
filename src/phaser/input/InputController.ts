import Phaser from 'phaser'
import type { HookInput } from '../../game/sim/types'

export const INPUT = {
  /** Keyboard steering pulls the hook toward a point this far to its side, px. */
  keyboardSteerPx: 200,
  /** A touch shorter / smaller than this counts as a tap (cast or reel) rather than a steering drag. */
  tapMaxMs: 250,
  /** Measured in canvas (art) pixels, where Phaser reports pointer positions. */
  tapMaxMovePx: 6,
} as const

const KeyCodes = Phaser.Input.Keyboard.KeyCodes
const LEFT_KEYS = [KeyCodes.LEFT, KeyCodes.A]
const RIGHT_KEYS = [KeyCodes.RIGHT, KeyCodes.D]
const FAST_SINK_KEYS = [KeyCodes.SPACE, KeyCodes.SHIFT, KeyCodes.DOWN, KeyCodes.S]
const FINISH_KEY = KeyCodes.ESC
const FINISH_EVENT = 'keydown-ESC'

interface TouchState {
  pointer: Phaser.Input.Pointer
  startMs: number
  startX: number
  startY: number
  maxMovePx: number
}

/**
 * Turns mouse, touch and keyboard into the simulation's HookInput plus three commands:
 *  - `onPrimary(worldX, worldY)`: a mouse click or a short tap (cast when ready, reel otherwise).
 *  - `onSpace()`: Space was freshly pressed (leave the bottom).
 *  - `consumeFinishRequest()`: Esc was pressed (polled by the scene so the trip ends outside input dispatch).
 *
 * Steering priority: held arrow / A-D keys, then an active touch, then the mouse while it is over the canvas.
 * Create one per trip; listeners and key captures are removed in destroy().
 */
export class InputController {
  private readonly scene: Phaser.Scene
  private readonly onPrimary: (worldX: number, worldY: number) => void
  private readonly onSpace: () => void
  private readonly keyboard: Phaser.Input.Keyboard.KeyboardPlugin | null
  private readonly left: Phaser.Input.Keyboard.Key[] = []
  private readonly right: Phaser.Input.Keyboard.Key[] = []
  private readonly fastSink: Phaser.Input.Keyboard.Key[] = []
  private readonly capturedCodes: number[] = []
  private readonly worldPoint = new Phaser.Math.Vector2()

  private mousePointer: Phaser.Input.Pointer | null = null
  private mouseOverCanvas = false
  private touch: TouchState | null = null
  private finishRequested = false

  constructor(scene: Phaser.Scene, onPrimary: (worldX: number, worldY: number) => void, onSpace: () => void) {
    this.scene = scene
    this.onPrimary = onPrimary
    this.onSpace = onSpace
    const keyboard = scene.input.keyboard
    this.keyboard = keyboard

    if (keyboard) {
      const add = (codes: number[], into: Phaser.Input.Keyboard.Key[]) => {
        for (const code of codes) {
          into.push(keyboard.addKey(code, true))
          this.capturedCodes.push(code)
        }
      }
      add(LEFT_KEYS, this.left)
      add(RIGHT_KEYS, this.right)
      add(FAST_SINK_KEYS, this.fastSink)
      // 'down' fires once per press, so a Space still held from sinking does not count.
      this.fastSink[FAST_SINK_KEYS.indexOf(KeyCodes.SPACE)].on('down', this.onSpace)
      keyboard.addCapture(FINISH_KEY)
      this.capturedCodes.push(FINISH_KEY)
      keyboard.on(FINISH_EVENT, this.handleEsc)
    }

    const input = scene.input
    input.on(Phaser.Input.Events.POINTER_DOWN, this.handleDown)
    input.on(Phaser.Input.Events.POINTER_MOVE, this.handleMove)
    input.on(Phaser.Input.Events.POINTER_UP, this.handleUp)
    input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.handleUp)
    input.on(Phaser.Input.Events.GAME_OUT, this.handleGameOut)
    input.on(Phaser.Input.Events.GAME_OVER, this.handleGameOver)
  }

  /** Input for one simulation step. `hookX/hookY` anchor keyboard steering. */
  read(hookX: number, hookY: number): HookInput {
    const fastSink = this.fastSink.some((k) => k.isDown)

    const leftHeld = this.left.some((k) => k.isDown)
    const rightHeld = this.right.some((k) => k.isDown)
    if (leftHeld !== rightHeld) {
      const dir = rightHeld ? 1 : -1
      return { steer: { x: hookX + dir * INPUT.keyboardSteerPx, y: hookY }, fastSink }
    }

    const pointer = this.touch?.pointer ?? (this.mouseOverCanvas ? this.mousePointer : null)
    if (!pointer) return { steer: null, fastSink }
    const p = this.toWorld(pointer)
    return { steer: { x: p.x, y: p.y }, fastSink }
  }

  /** True once after Esc was pressed. */
  consumeFinishRequest(): boolean {
    const requested = this.finishRequested
    this.finishRequested = false
    return requested
  }

  destroy(): void {
    const input = this.scene.input
    input.off(Phaser.Input.Events.POINTER_DOWN, this.handleDown)
    input.off(Phaser.Input.Events.POINTER_MOVE, this.handleMove)
    input.off(Phaser.Input.Events.POINTER_UP, this.handleUp)
    input.off(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.handleUp)
    input.off(Phaser.Input.Events.GAME_OUT, this.handleGameOut)
    input.off(Phaser.Input.Events.GAME_OVER, this.handleGameOver)
    if (this.keyboard) {
      this.keyboard.off(FINISH_EVENT, this.handleEsc)
      for (const key of [...this.left, ...this.right, ...this.fastSink]) this.keyboard.removeKey(key, true)
      // Captures live on the global KeyboardManager; release them so the React UI gets Space/arrows back.
      this.keyboard.removeCapture(this.capturedCodes)
    }
    this.left.length = 0
    this.right.length = 0
    this.fastSink.length = 0
    this.mousePointer = null
    this.touch = null
  }

  private toWorld(pointer: Phaser.Input.Pointer): Phaser.Math.Vector2 {
    return this.scene.cameras.main.getWorldPoint(pointer.x, pointer.y, this.worldPoint)
  }

  private firePrimary(pointer: Phaser.Input.Pointer): void {
    const p = this.toWorld(pointer)
    this.onPrimary(p.x, p.y)
  }

  private readonly handleDown = (pointer: Phaser.Input.Pointer): void => {
    if (pointer.wasTouch) {
      if (this.touch) return // only the first finger steers
      this.touch = {
        pointer,
        startMs: performance.now(),
        startX: pointer.x,
        startY: pointer.y,
        maxMovePx: 0,
      }
      return
    }
    this.mousePointer = pointer
    this.mouseOverCanvas = true
    if (pointer.button === 0) this.firePrimary(pointer)
  }

  private readonly handleMove = (pointer: Phaser.Input.Pointer): void => {
    if (pointer.wasTouch) {
      const touch = this.touch
      if (touch?.pointer === pointer) {
        touch.maxMovePx = Math.max(
          touch.maxMovePx,
          Math.hypot(pointer.x - touch.startX, pointer.y - touch.startY),
        )
      }
      return
    }
    this.mousePointer = pointer
    this.mouseOverCanvas = true
  }

  private readonly handleUp = (pointer: Phaser.Input.Pointer): void => {
    const touch = this.touch
    if (!pointer.wasTouch || touch?.pointer !== pointer) return
    this.touch = null
    const isTap = performance.now() - touch.startMs < INPUT.tapMaxMs && touch.maxMovePx < INPUT.tapMaxMovePx
    if (isTap) this.firePrimary(pointer)
  }

  private readonly handleGameOut = (): void => {
    this.mouseOverCanvas = false
  }

  private readonly handleGameOver = (): void => {
    this.mouseOverCanvas = true
  }

  private readonly handleEsc = (): void => {
    this.finishRequested = true
  }
}
