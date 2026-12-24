import type { flight } from "./flight"

type State = Awaited<ReturnType<typeof flight>>["state"]
type Point = { x: number, y: number }
const ice = "#6bf2e2"
const amber = "#ffb368"

export function display(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d")!
  let width = 0, height = 0, scale = 1
  const trail: Point[] = []

  function resize() {
    width = canvas.clientWidth
    height = canvas.clientHeight
    const ratio = window.devicePixelRatio
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
    ctx.setTransform(ratio, 0, 0, ratio, width * ratio / 2, height * ratio / 2)
    scale = Math.max(1, Math.min(width / 12, height / 8))
  }
  resize()
  new ResizeObserver(resize).observe(canvas)

  function line(x: number, y: number, u: number, v: number, color: string, size = 1) {
    ctx.strokeStyle = color
    ctx.lineWidth = size
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(u, v)
    ctx.stroke()
  }

  function grid() {
    for (let x = 0; x <= width / 2; x += scale / 2) {
      const color = x === 0 ? "#32475d" : "#ffffff0c"
      line(x, -height / 2, x, height / 2, color)
      if (x) line(-x, -height / 2, -x, height / 2, color)
    }
    for (let y = 0; y <= height / 2; y += scale / 2) {
      const color = y === 0 ? "#32475d" : "#ffffff0c"
      line(-width / 2, y, width / 2, y, color)
      if (y) line(-width / 2, -y, width / 2, -y, color)
    }
    ctx.fillStyle = "#7992aa"
    ctx.font = "11px monospace"
    for (let i = 1; i * scale < width / 2; i++) {
      for (const x of [-i, i]) {
        line(x * scale, -3, x * scale, 3, "#60778f")
        if (i % 2 === 0) ctx.fillText(String(x), x * scale + 5, 15)
      }
    }
    for (let i = 1; i * scale < height / 2; i++) {
      for (const y of [-i, i]) {
        line(-3, y * scale, 3, y * scale, "#60778f")
        ctx.fillText(String(y), 8, -y * scale + 4)
      }
    }
  }

  function drone(s: State, time: number) {
    ctx.save()
    ctx.translate(s.x * scale, -s.y * scale)
    ctx.rotate(-s.angle)
    const zoom = Math.min(1.45, Math.max(0.57, scale / 78))
    ctx.scale(zoom, zoom)
    for (const side of [-1, 1]) {
      const x = side * 42
      const thrust = side < 0 ? s.left : s.right
      const length = 8 * thrust
      if (length > 0) {
        const plume = ctx.createLinearGradient(0, -6, 0, length)
        plume.addColorStop(0, "#6bf2e2aa")
        plume.addColorStop(1, "#6bf2e200")
        ctx.fillStyle = plume
        ctx.beginPath()
        ctx.moveTo(x - 16, -6)
        ctx.lineTo(x + 16, -6)
        ctx.lineTo(x + 8, length)
        ctx.lineTo(x - 8, length)
        ctx.fill()
      }
      line(0, 2, x, -4, "#b6d3df", 5)
      line(side * 8, 4, side * 15, 15, "#88a7bc", 3)
      line(side * 10, 15, side * 21, 15, "#88a7bc", 3)
      ctx.fillStyle = "#e7f6ff"
      ctx.fillRect(x - 6, -11, 12, 10)
      ctx.shadowColor = ice
      ctx.shadowBlur = 12
      line(x - 22, -13, x + 22, -13, ice, 3)
      const blade = 21 * Math.sin(time * 0.044 + side)
      line(x - blade, -13, x + blade, -13, "#ffffff", 3)
      ctx.shadowBlur = 0
    }
    ctx.fillStyle = "#ecf6ff"
    ctx.beginPath()
    ctx.roundRect(-19, -8, 38, 16, 6)
    ctx.fill()
    ctx.fillStyle = "#0c2334"
    ctx.fillRect(-12, -5, 24, 10)
    ctx.fillStyle = ice
    ctx.fillRect(-7, -2, 14, 4)
    ctx.restore()
  }

  function draw(s: State, time: number) {
    ctx.clearRect(-width / 2, -height / 2, width, height)
    grid()
    ctx.lineCap = "round"
    for (let i = 1; i < trail.length; i++) {
      const a = trail[i - 1], b = trail[i]
      ctx.globalAlpha = i / trail.length * 0.8
      line(a.x * scale, -a.y * scale, b.x * scale, -b.y * scale, ice, 2.5)
    }
    ctx.globalAlpha = 1
    ctx.save()
    ctx.translate(s.tx * scale, -s.ty * scale)
    ctx.strokeStyle = amber
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.arc(0, 0, 21, 0, Math.PI * 2)
    ctx.stroke()
    for (let i = 0; i < 4; i++) {
      line(14, 0, 28, 0, amber, 2)
      ctx.rotate(Math.PI / 2)
    }
    ctx.fillStyle = amber
    ctx.fillRect(-2, -2, 4, 4)
    ctx.restore()
    drone(s, time)
  }

  return {
    draw,
    clear: () => { trail.length = 0 },
    sample(point: Point) {
      trail.push(point)
      if (trail.length > 210) trail.shift()
    },
    get bounds() {
      return { x: width / (2 * scale), y: height / (2 * scale) }
    },
    pointer(event: PointerEvent) {
      const rect = canvas.getBoundingClientRect()
      return {
        x: (event.clientX - rect.left - width / 2) / scale,
        y: (height / 2 - event.clientY + rect.top) / scale,
      }
    },
  }
}
