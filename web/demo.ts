import { hz, type flight } from "./flight"

type Flight = Awaited<ReturnType<typeof flight>>

export function demoTarget(sim: Flight, tick: number, bounds: { x: number, y: number }) {
  const x = Math.min(4.5, bounds.x * 0.62)
  const y = Math.min(2.3, bounds.y * 0.54)
  if (tick === 0) sim.target(-x, y)
  if (tick === 2 * hz) sim.target(x, -y)
  if (tick === 5 * hz) sim.disturb(-4, 3, -3)
  if (tick >= 7 * hz && tick < 12 * hz) {
    const phase = (tick / hz - 7) * Math.PI * 2 / 5
    sim.target(x * Math.sin(phase), y * Math.sin(2 * phase))
  }
  if (tick === 12 * hz) sim.target(0, 0)
}
