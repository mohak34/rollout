export type Samples = 128 | 256 | 512
type Quad = WebAssembly.Exports & {
  memory: WebAssembly.Memory
  __wasm_call_ctors?: () => void
  blood_alloc(bytes: number, alignment: number): number
  reset(ptr: number, length: number): void
  set_target(ptr: number, length: number, x: number, y: number, z: number): void
  disturb(ptr: number, length: number, x: number, y: number, z: number): void
  solve(ptr: number, length: number, count: Samples): void
  aircraft(ptr: number, length: number): number
  frame(ptr: number, length: number, dt: number, aspect: number, active: number, follow: number, alpha: number): number
  step(ptr: number, length: number): void
}

export async function flight(binary: ArrayBuffer) {
  const { instance } = await WebAssembly.instantiate(binary)
  const api = instance.exports as Quad
  api.__wasm_call_ctors?.()
  const n = 160000
  const meshCapacity = 50000 * 7
  const ptr = api.blood_alloc((n + meshCapacity) * 4, 16) >>> 0
  if (!ptr) throw new Error("Cannot allocate flight state")
  const reset = () => api.reset(ptr, n)
  reset()
  const meshPtr = ptr + n * 4
  const vertexCount = api.aircraft(meshPtr, meshCapacity)
  const state = new Float32Array(api.memory.buffer, ptr, n)
  return {
    reset, state,
    hubs: new Float32Array(api.memory.buffer, meshPtr, 8),
    aircraft: new Float32Array(api.memory.buffer, meshPtr + 8 * 4, vertexCount * 7),
    angles: state.subarray(62924,62928),
    vertices: state.subarray(63100,140000),
    lines: state.subarray(140000,156896),
    pose: state.subarray(62980,62990),
    camera: state.subarray(62919,62924),
    frame: (dt: number, aspect: number, active: number, follow: boolean, alpha = 1) => api.frame(ptr,n,dt,aspect,active,Number(follow),alpha),
    optimal: state.subarray(224, 320),
    paths: state.subarray(320, 12608),
    costs: state.subarray(12608, 12736),
    target: (x: number, y: number, z: number) => api.set_target(ptr, n, x, y, z),
    disturb: (x: number, y: number, z: number) => api.disturb(ptr, n, x, y, z),
    solve: (count: Samples) => api.solve(ptr, n, count),
    step: () => api.step(ptr, n),
  }
}
export type Flight = Awaited<ReturnType<typeof flight>>
