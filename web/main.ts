import { demoTarget } from "./demo"
import { display } from "./display"
import { flight, hz } from "./flight"

const element = (id: string) => document.getElementById(id)!
const hint = element("hint")
const demo = element("demo")
const canvas = document.querySelector("canvas")!
const help = "Click or drag to aim · Right-click or Space for a gust"

async function start() {
  const response = await fetch("./quad.wasm")
  if (!response.ok) throw new Error("Flight module unavailable")
  const sim = await flight(await response.arrayBuffer())
  const view = display(canvas)
  let demoTick: number | null = null
  let tick = 0
  let previous = performance.now(), pending = 0, elapsed = 0, samples = 0
  const left = document.querySelector<HTMLMeterElement>("#left")!
  const right = document.querySelector<HTMLMeterElement>("#right")!

  function mode(active: boolean) {
    demoTick = active ? 0 : null
    demo.setAttribute("aria-pressed", String(active))
    demo.textContent = active ? "Stop demo" : "15s demo"
    hint.textContent = active ? "Waypoint tracking" : help
  }
  function reset() {
    mode(false)
    sim.reset()
    view.clear()
  }
  function gust() {
    const { x, y } = sim.state
    sim.disturb(x > 0 ? -4 : 4, y > 0 ? -2.5 : 2.5, 3)
  }
  function aim(x: number, y: number) {
    mode(false)
    const bounds = view.bounds
    const limit = (n: number, max: number) => Math.max(-max, Math.min(n, max))
    sim.target(limit(x, bounds.x * 0.88), limit(y, bounds.y * 0.82))
  }
  function point(event: PointerEvent) {
    const { x, y } = view.pointer(event)
    aim(x, y)
  }
  canvas.onpointerdown = event => {
    if (event.button !== 0) return
    canvas.setPointerCapture(event.pointerId)
    point(event)
  }
  canvas.onpointermove = event => {
    if (canvas.hasPointerCapture(event.pointerId)) point(event)
  }
  canvas.oncontextmenu = event => {
    event.preventDefault()
    gust()
  }
  window.onkeydown = event => {
    if (event.code === "Space" && !(event.target instanceof HTMLButtonElement)) {
      event.preventDefault()
      if (!event.repeat) gust()
    }
    if (event.key.startsWith("Arrow")) {
      event.preventDefault()
      const { tx, ty } = sim.state
      aim(tx + (event.key === "ArrowRight" ? 0.5 : event.key === "ArrowLeft" ? -0.5 : 0),
        ty + (event.key === "ArrowUp" ? 0.5 : event.key === "ArrowDown" ? -0.5 : 0))
    }
  }
  element("gust").onclick = gust
  element("reset").onclick = reset
  demo.onclick = () => {
    if (demoTick !== null) {
      mode(false)
      sim.target(sim.state.x, sim.state.y)
    } else {
      reset()
      mode(true)
    }
    canvas.focus()
  }

  function frame(now: number) {
    pending += Math.min(0.1, Math.max(0, now - previous) / 1000) * hz
    previous = now
    while (pending >= 1) {
      if (demoTick !== null) {
        if (demoTick === hz * 5) hint.textContent = "Gust · Recovering"
        if (demoTick === hz * 7) hint.textContent = "Figure eight"
        if (demoTick === hz * 12) hint.textContent = "Returning to hover"
        demoTarget(sim, demoTick++, view.bounds)
        if (demoTick === hz * 15) mode(false)
      }
      const before = performance.now()
      sim.step(1)
      elapsed += performance.now() - before
      samples++
      pending--
      if (++tick % 4 === 0) view.sample(sim.state)
    }
    const s = sim.state
    view.draw(s, now)
    element("position").textContent = s.x.toFixed(2) + ", " + s.y.toFixed(2)
    element("tilt").textContent = (s.angle * 180 / Math.PI).toFixed(1) + "°"
    left.value = s.left
    right.value = s.right
    element("l").textContent = s.left.toFixed(1) + " N"
    element("r").textContent = s.right.toFixed(1) + " N"
    if (samples >= hz) {
      element("cost").textContent = (elapsed * 1000 / samples).toFixed(1) + " µs"
      elapsed = samples = 0
    }
    requestAnimationFrame(frame)
  }
  reset()
  requestAnimationFrame(frame)
}

start().catch(error => {
  hint.textContent = "Flight controller failed to load. Reload to retry."
  console.error(error)
})
