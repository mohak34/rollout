import assert from "node:assert/strict"
import { flight, type Samples } from "./web/flight"
import { course, gates, gust, type Mode } from "./web/demo"

const binary = await Bun.file(Bun.argv[2] ?? "web/public/quad.wasm").arrayBuffer()
console.log("Wasm KiB", binary.byteLength / 1024)
const sim = await flight(binary)
assert(sim.aircraft.length > 0 && sim.aircraft.length % 21 === 0)
assert(sim.aircraft.every(Number.isFinite))
assert(sim.hubs.every(v => Number.isFinite(v) && Math.abs(v) > 0.1))
const scene = course(sim)
const s = sim.state
let clearance = Infinity
function advance(count: Samples) {
  const start = performance.now()
  sim.solve(count)
  const duration = performance.now() - start
  assert.equal(s[23], count * 32)
  for (let sub = 0; sub < 10; sub++) {
    sim.step()
    for (let i = 0; i < 17; i++) assert(Number.isFinite(s[i]))
    assert(s[1] > 0.32 && s[1] < 6)
    assert(Math.abs(Math.hypot(s[6],s[7],s[8],s[9])-1) < 1e-5)
    for (let i = 13; i < 17; i++) assert(s[i] >= 0 && s[i] <= 6.5)
    for (let i = 0; i < s[20]; i++) {
      const j = 32+i*8
      const dt = (sub+1)*0.004
      const distance = Math.hypot(s[0]-s[j]-dt*s[j+4],s[2]-s[j+2]-dt*s[j+6])-s[j+3]
      clearance = Math.min(clearance, distance)
      assert(distance > 0.32, "pillar clearance " + distance)
    }
  }
  return duration
}
function error() {
  return Math.hypot(s[0]-s[17],s[1]-s[18],s[2]-s[19])
}
s[20] = 1
s.set([3,2,0,0.65,0,0,0,2],32)
sim.target(6,1.5,0)
for (let i = 0; i < 125; i++) advance(256)
console.log("blocked waypoint", { clearance, error: error() })
assert(error() < 0.15)
sim.disturb(4,-2,3)
assert(s[3] > 3.9)
for (let i = 0; i < 125; i++) advance(256)
console.log("gust recovery", error())
assert(error() < 0.15 && Math.hypot(s[3],s[4],s[5]) < 0.15)

function benchmark(mode: Mode, count: Samples) {
  scene.reset(mode)
  clearance = Infinity
  let ms = 0
  const ticks = 750
  for (let tick = 0; tick < ticks; tick++) {
    scene.update()
    if (mode === "Slalom" && tick === 65) gust(sim)
    ms += advance(count)
    if (count === 512) {
      for (const aspect of [16/9, 390/756]) {
        const n = sim.frame(tick ? 0.04 : 0,aspect,(scene.passed+1)%gates.length,true)
        assert(n > 0 && n % 3 === 0 && n*4 <= sim.vertices.length)
        assert(sim.camera.every(Number.isFinite))
        const [x,y,z,yaw,pitch] = sim.camera
        const dx=s[0]-x, dz=s[2]-z
        const depth=(dx*Math.sin(yaw)+dz*Math.cos(yaw))*Math.cos(pitch)-(s[1]-y)*Math.sin(pitch)
        const vertical = (s[1]-y)*Math.cos(pitch)+(dx*Math.sin(yaw)+dz*Math.cos(yaw))*Math.sin(pitch)
        assert(2*Math.abs(vertical) < depth)
        assert(depth > 0 && Math.abs(2*(dz*Math.sin(yaw)-dx*Math.cos(yaw))) < aspect*depth)
      }
    }
  }
  ms /= ticks
  console.log(mode, { count, gates: scene.passed, clearance, ms, stepsPerSecond: Math.round(count*32000/ms) })
  assert(scene.passed >= gates.length)
  assert(sim.paths.every(Number.isFinite) && sim.optimal.every(Number.isFinite))
  assert(sim.costs.every(cost => cost >= 0 && cost <= 1))
}
benchmark("Slalom",128)
benchmark("Slalom",256)
benchmark("Slalom",512)
benchmark("Moving",256)

// Replay the default recording at 60 Hz, including fractional physics ticks.
scene.reset("Slalom")
let tick = 0, peakRate = 0, peakPan = 0, backward = 0
let previousYaw = 0
for (let frame = 0; frame < 15*60; frame++) {
  const time = 1 + frame*250/60
  while (tick < Math.floor(time)) {
    if (tick%10 === 0) {
      scene.update()
      sim.solve(512)
    }
    sim.step()
    peakRate = Math.max(peakRate,Math.hypot(s[10],s[11],s[12]))
    tick++
  }
  const alpha = time-Math.floor(time)
  sim.frame(frame ? 1/60 : 0,16/9,(scene.passed+1)%gates.length,true,alpha)
  const [x,y,z,vx,,vz,w,qx,qy,qz] = sim.pose
  assert(Math.abs(Math.hypot(w,qx,qy,qz)-1)<1e-5)
  for (const [axis,position] of [x,y,z].entries()) {
    const interpolated = s[axis]-(1-alpha)*0.004*s[axis+3]
    assert(Math.abs(position-interpolated)<1e-5)
  }
  const forwardSpeed = -2*(qx*qz+w*qy)*vx+(2*(qx*qx+qy*qy)-1)*vz
  if (Math.hypot(vx,vz)>1 && forwardSpeed<0) backward++
  const yaw = sim.camera[3]
  if (frame) peakPan = Math.max(peakPan,Math.abs(yaw-previousYaw))
  previousYaw = yaw
}
console.log("15s slalom", { gates: scene.passed, backward, degreesPerSecond: peakRate*180/Math.PI, degreesPerFrame: peakPan*180/Math.PI })
assert(scene.passed >= gates.length && backward === 0)
assert(peakRate < 4 && peakPan < 2*Math.PI/180)
