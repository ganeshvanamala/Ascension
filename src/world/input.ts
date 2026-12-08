import type { MoveIntent } from './playerMotor.ts'

const gameplayKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight',
  'ShiftLeft', 'ShiftRight', 'KeyQ', 'KeyT', 'KeyR', 'KeyF'])

export function createWorldInput() {
  const held = new Set<string>()
  let stickX = 0, stickY = 0, lookX = 0, lookY = 0, sprint = false

  function key(code: string, pressed: boolean) {
    if (!gameplayKeys.has(code)) return false
    if (pressed) held.add(code)
    else held.delete(code)
    return true
  }

  function sample(dt: number) {
    const down = (...codes: string[]) => codes.some((code) => held.has(code))
    const right = Number(down('KeyD', 'ArrowRight')) - Number(down('KeyA', 'ArrowLeft'))
    const forward = Number(down('KeyW', 'ArrowUp')) - Number(down('KeyS', 'ArrowDown'))
    const move: MoveIntent = {
      right: right || forward ? right : stickX,
      forward: right || forward ? forward : stickY,
      sprint: sprint || down('ShiftLeft', 'ShiftRight'),
    }
    const horizontal = lookX + (Number(down('KeyQ')) - Number(down('KeyT'))) * dt * 1.55
    const vertical = lookY + (Number(down('KeyR')) - Number(down('KeyF'))) * dt * 1.12
    lookX = lookY = 0
    return { move, horizontal, vertical }
  }

  return {
    key,
    sample,
    stick: (x: number, y: number) => { stickX = x; stickY = y },
    look: (x: number, y: number) => { lookX += x; lookY += y },
    sprint: (active: boolean) => { sprint = active },
    reset: () => {
      held.clear()
      stickX = stickY = lookX = lookY = 0
      sprint = false
    },
  }
}

export type WorldInput = ReturnType<typeof createWorldInput>
