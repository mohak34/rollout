import { course, gust, type Mode } from "./demo"
import { display } from "./display"
import { flight, type Samples } from "./flight"

const element = (id: string) => document.getElementById(id)!
const hint = element("hint")
const canvas = document.querySelector("canvas")!
const select = document.querySelector("select")!
const modes = document.querySelectorAll<HTMLButtonElement>("#modes button")

async function start() {
  const response = await fetch("./quad.wasm")
  if (!response.ok) throw new Error("Flight module unavailable")
  const binary = await response.arrayBuffer()
  const sim = await flight(binary)
  const s = sim.state
  const scene = course(sim)
  const view = display(canvas,sim,scene)
  element("size").textContent = (binary.byteLength/1024).toFixed(1) + " KiB"
  let count: Samples = 512
  let tick = 0, elapsed = 0, solves = 0, pending = 0
  function reset(mode: Mode) {
    scene.reset(mode)
    view.reset()
    tick = elapsed = solves = 0
    pending = 0.004
    for (const button of modes) button.setAttribute("aria-pressed",String(button.textContent === mode))
    hint.textContent = mode === "Target" ? "Click the floor to aim · Drag a pillar to reroute" : ""
  }
  for (const button of modes) button.onclick = () => reset(button.textContent as Mode)
  element("reset").onclick = () => reset(scene.mode)
  element("gust").onclick = () => gust(sim)
  element("camera").onclick = () => {
    const follow = view.toggle()
    element("camera").textContent = follow ? "Camera · Follow" : "Camera · Orbit"
  }
  select.onchange = () => {
    count = select.value === "128" ? 128 : select.value === "256" ? 256 : 512
    solves = elapsed = 0
  }
  window.onkeydown = event => {
    if (event.code !== "Space" || event.target === select) return
    if (event.target instanceof HTMLButtonElement && event.target.matches(":focus-visible")) return
    event.preventDefault()
    if (!event.repeat) gust(sim)
  }
  reset("Slalom")
  let previous = performance.now()
  function frame(now: number) {
    const dt = Math.max(0,Math.min(0.1,(now-previous)/1000))
    previous = now
    pending += dt
    while (pending >= 0.004) {
      const solve = tick%10 === 0
      if (solve) {
        scene.update()
        const start = performance.now()
        sim.solve(count)
        elapsed += performance.now()-start
        if (++solves >= 6 || tick === 0) {
          const ms = elapsed/solves
          element("plan").textContent = count + " × 32 steps"
          element("time").textContent = ms.toFixed(2) + " ms"
          element("rate").textContent = ms > 0 ? (s[23]/ms/1000).toFixed(1) + " M steps/s" : "—"
          element("speed").textContent = Math.hypot(s[3],s[4],s[5]).toFixed(1) + " m/s"
          elapsed = solves = 0
        }
      }
      sim.step()
      if (tick%5 === 0) view.sample(solve)
      tick++
      pending -= 0.004
    }
    view.draw(dt)
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}

start().catch(error => {
  hint.textContent = "Unable to start flight. Check WebGL 2 support and reload."
  console.error(error)
})
