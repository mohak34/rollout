import type { Flight } from "./flight"

export type Mode = "Slalom" | "Moving" | "Target"
export const gates = [
  [-7, 1.6, 0], [-4, 3.1, -6], [4, 1.7, -6],
  [7, 2.8, 0], [4, 1.6, 6], [-4, 3.2, 6],
]

export function course(sim: Flight) {
  const s = sim.state
  gates.forEach(([x,y,z],i) => {
    const [px,,pz] = gates[(i+gates.length-1)%gates.length]
    s.set([x,y,z,Math.atan2(x-px,z-pz)],62940+4*i)
  })
  let mode: Mode = "Slalom", tick = 0, passed = 0
  function aim() {
    const [x,y,z] = gates[(passed+1) % gates.length]
    const [px,,pz] = gates[passed % gates.length]
    const length = Math.hypot(x-px,z-pz)
    s[25] = (x-px)/length
    s[26] = (z-pz)/length
    const [nx,,nz] = gates[(passed+2) % gates.length]
    const nextLength = Math.hypot(nx-x,nz-z)
    s[30] = (nx-x)/nextLength
    s[31] = (nz-z)/nextLength
    sim.target(x,y,z)
  }
  function pillars() {
    for (let i = 0; i < gates.length; i++) {
      const [x,,z] = gates[i]
      const [u,,v] = gates[(i+1)%gates.length]
      const length = Math.hypot(x-u,z-v)
      const phase = tick*0.04 + i*2
      const offset = mode === "Moving" ? 1.25*Math.sin(phase) : (i%2 ? -0.32 : 0.32)
      const speed = mode === "Moving" ? 1.25*Math.cos(phase) : 0
      const j = 32+i*8
      s[j] = (x+u)/2 + offset*(z-v)/length
      s[j+1] = 2.4
      s[j+2] = (z+v)/2 + offset*(u-x)/length
      s[j+3] = 0.58
      s[j+4] = speed*(z-v)/length
      s[j+6] = speed*(u-x)/length
      s[j+7] = 2.4
    }
  }
  function reset(next: Mode) {
    sim.reset()
    mode = next
    tick = passed = 0
    s[20] = gates.length
    pillars()
    if (mode === "Target") {
      s[32] = 0
      s[34] = 0
      s[0] = -5
      sim.target(5,1.5,0)
    } else {
      s.set(gates[0])
      aim()
      const yaw = Math.atan2(-s[25],-s[26])
      s[6] = Math.cos(yaw/2)
      s[8] = Math.sin(yaw/2)
    }
  }
  return {
    reset,
    get passed() { return passed },
    get mode() { return mode },
    update() {
      if (mode === "Target") return
      if (mode === "Moving") pillars()
      const [x,y,z] = gates[(passed+1) % gates.length]
      if ((s[0]-x)*s[25] + (s[2]-z)*s[26] >= 0 && Math.hypot(s[0]-x,s[1]-y,s[2]-z) < 0.85) {
        passed++
        aim()
      }
      tick++
    },
  }
}

// Push away from the nearest column so an impulse at the safety margin
// leaves the vehicle enough room to brake.
export function gust(sim: Flight) {
  const s = sim.state
  let dx = 1, dz = 0, nearest = Infinity
  for (let i = 0; i < s[20]; i++) {
    const j = 32 + 8*i
    const x = s[0]-s[j], z = s[2]-s[j+2]
    const distance = Math.hypot(x,z)
    if (distance > 0 && distance < nearest) {
      nearest = distance
      dx = x/distance
      dz = z/distance
    }
  }
  sim.disturb(3.8*dx,2.3,3.8*dz)
}
