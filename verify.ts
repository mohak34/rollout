import { demoTarget } from "./web/demo"
import assert from "node:assert/strict"
import { flight, hz } from "./web/flight"

const sim = await flight(await Bun.file(Bun.argv[2] ?? "web/public/quad.wasm").arrayBuffer())
function settle(label: string) {
  let peak = 0
  for (let i = 0; i < 5 * hz; i++) {
    sim.step(1)
    const s = sim.state
    assert(Object.values(s).every(Number.isFinite))
    assert([s.left, s.right].every(n => n >= 0 && n <= 11))
    peak = Math.max(peak, Math.abs(s.angle))
  }
  const { x, y, vx, vy, angle, spin } = sim.state
  const error = Math.hypot(x - 4, y - 2)
  console.log(label, { error, peak })
  assert(peak > 0.2 && peak < 0.85)
  assert(error < 0.001 && Math.hypot(vx, vy, angle, spin) < 0.005)
}
sim.target(4, 2)
settle("waypoint")
sim.disturb(-5, 3, 4)
assert(sim.state.vx < -4.9)
settle("recovery")
sim.reset()
assert.equal(sim.state.x, 0)
assert.equal(sim.state.tx, 0)

for (let tick = 0; tick < 15 * hz; tick++) {
  demoTarget(sim, tick, { x: 8, y: 4 })
  sim.step(1)
  assert(Object.values(sim.state).every(Number.isFinite))
  assert(Math.abs(sim.state.angle) < 0.85)
}
const { x, y, vx, vy } = sim.state
console.log("demo finish", { x, y, vx, vy })
assert(Math.hypot(x, y, vx, vy) < 0.02)
