type Quad = WebAssembly.Exports & {
  memory: WebAssembly.Memory
  __wasm_call_ctors?: () => void
  blood_alloc(bytes: number, alignment: number): number
  reset(ptr: number, length: number): void
  set_target(ptr: number, length: number, x: number, y: number): void
  disturb(ptr: number, length: number, vx: number, vy: number, spin: number): void
  step(ptr: number, length: number, count: number): void
}

export const hz = 240

export async function flight(binary: ArrayBuffer) {
  const { instance } = await WebAssembly.instantiate(binary)
  const api = instance.exports as Quad
  api.__wasm_call_ctors?.()
  const length = 10
  const ptr = api.blood_alloc(length * Float64Array.BYTES_PER_ELEMENT, 16) >>> 0
  if (!ptr) throw new Error("Cannot allocate flight state")
  const reset = () => api.reset(ptr, length)
  reset()
  return {
    reset,
    target: (x: number, y: number) => api.set_target(ptr, length, x, y),
    disturb: (vx: number, vy: number, spin: number) => api.disturb(ptr, length, vx, vy, spin),
    step: (count: number) => api.step(ptr, length, count),
    get state() {
      const [x, y, vx, vy, angle, spin, left, right, tx, ty] =
        new Float64Array(api.memory.buffer, ptr, length)
      return { x, y, vx, vy, angle, spin, left, right, tx, ty }
    },
  }
}
