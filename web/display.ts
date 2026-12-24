import * as T from "three"
import { OrbitControls } from "three/addons/controls/OrbitControls.js"
import { gates, type course } from "./demo"
import type { Flight } from "./flight"

const cyan = 0x48f4ea
const amber = 0xffad52
const light = (color: number, opacity = 1) => new T.MeshBasicMaterial({
  color, opacity, transparent: opacity < 1, depthWrite: opacity === 1, side: T.DoubleSide,
})
function ring(radius: number, thickness: number, material: T.MeshBasicMaterial) {
  return new T.Mesh(new T.TorusGeometry(radius,thickness,8,72),material)
}

function vehicle() {
  const body = new T.Group()
  const carbon = new T.MeshStandardMaterial({ color: 0x28394b, metalness: 0.45, roughness: 0.45 })
  const shell = new T.MeshStandardMaterial({ color: 0xdae6ef })
  const led = light(cyan)
  const fuselage = new T.Mesh(new T.BoxGeometry(0.19,0.085,0.31),carbon)
  const battery = new T.Mesh(new T.BoxGeometry(0.145,0.052,0.23),shell)
  battery.position.y = 0.06
  const front = new T.Mesh(new T.BoxGeometry(0.17,0.034,0.02),led)
  front.position.z = -0.16
  body.add(fuselage,battery,front)
  for (const angle of [-Math.PI/4,Math.PI/4]) {
    const arm = new T.Mesh(new T.BoxGeometry(0.53,0.038,0.048),carbon)
    arm.rotation.y = angle
    body.add(arm)
  }
  const rotors = []
  for (const [x,z] of [[1,1],[-1,1],[-1,-1],[1,-1]]) {
    const motor = new T.Mesh(new T.CylinderGeometry(0.041,0.041,0.09,16),carbon)
    motor.position.set(x*0.18,0,z*0.18)
    const disc = new T.Mesh(new T.CircleGeometry(0.14,36),light(0xbbfaff,0.24))
    disc.rotation.x = -Math.PI/2
    disc.position.y = 0.052
    const rim = ring(0.14,0.004,light(z < 0 ? cyan : 0xff684c,0.9))
    const blade = new T.Mesh(new T.BoxGeometry(0.27,0.022,0.004),light(0xe6ffff,0.6))
    disc.add(blade,rim)
    const plume = new T.Mesh(new T.ConeGeometry(0.095,1,18,1,true),light(cyan,0.16))
    plume.geometry.rotateX(Math.PI)
    plume.geometry.translate(0,-0.5,0)
    plume.material.blending = T.AdditiveBlending
    motor.add(disc,plume)
    body.add(motor)
    rotors.push({ disc, plume })
  }
  return { body, rotors }
}

function trajectories(scene: T.Scene, sim: Flight) {
  const geometry = new T.BufferGeometry()
  const positions = new T.BufferAttribute(sim.paths,3).setUsage(T.DynamicDrawUsage)
  const colors = new T.BufferAttribute(new Float32Array(sim.paths.length),3).setUsage(T.DynamicDrawUsage)
  const indices = []
  for (let i = 0; i < 128*32; i++) if (i%32 !== 31) indices.push(i,i+1)
  geometry.setIndex(indices)
  geometry.setAttribute("position",positions)
  geometry.setAttribute("color",colors)
  const cloud = new T.LineSegments(geometry,new T.LineBasicMaterial({
    vertexColors: true, transparent: true, opacity: 0.29, depthWrite: false,
  }))
  const best = new T.BufferGeometry()
  const plan = new T.BufferAttribute(sim.optimal,3).setUsage(T.DynamicDrawUsage)
  best.setAttribute("position",plan)
  const line = new T.Line(best,new T.LineBasicMaterial({ color: 0xf0ffff, transparent: true }))
  line.renderOrder = 2
  const dots = new T.Points(best,new T.PointsMaterial({ color: 0xd5fffc, size: 0.037 }))
  cloud.frustumCulled = line.frustumCulled = dots.frustumCulled = false
  scene.add(cloud,line,dots)
  const color = new T.Color()
  const warm = new T.Color(amber)
  return () => {
    for (let i = 0; i < 128; i++) {
      const cost = sim.costs[i]
      if (cost === 1) color.setHex(0xff405a)
      else color.setHex(0x12edef).lerp(warm,cost*cost)
      for (let j = 0; j < 32; j++) colors.setXYZ(i*32+j,color.r,color.g,color.b)
    }
    positions.needsUpdate = colors.needsUpdate = plan.needsUpdate = true
  }
}

export function display(canvas: HTMLCanvasElement, sim: Flight, courseState: ReturnType<typeof course>) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true })
  const scene = new T.Scene()
  scene.background = new T.Color(0x080b10)
  scene.fog = new T.FogExp2(0x080b10,0.043)
  const camera = new T.PerspectiveCamera(53,1,0.04,100)
  const orbit = new OrbitControls(camera,canvas)
  orbit.enabled = false
  orbit.enableDamping = true
  orbit.minDistance = 2
  orbit.maxDistance = 34
  orbit.maxPolarAngle = Math.PI*0.48
  const resize = () => {
    renderer.setPixelRatio(Math.min(devicePixelRatio,2))
    renderer.setSize(canvas.clientWidth,canvas.clientHeight,false)
    camera.aspect = canvas.clientWidth / canvas.clientHeight
    camera.updateProjectionMatrix()
  }
  resize()
  window.addEventListener("resize",resize)
  const sun = new T.DirectionalLight(0xd2eaff,3.5)
  sun.position.set(5,8,4)
  scene.add(sun,new T.HemisphereLight(0xe1f2ff,0x637ba8,2))
  const floor = new T.Mesh(new T.PlaneGeometry(120,120),new T.MeshBasicMaterial({ color: 0x0e1722 }))
  floor.rotation.x = -Math.PI/2
  floor.position.y = -0.01
  scene.add(floor,new T.GridHelper(72,72,0x354863,0x233348))
  const { body, rotors } = vehicle()
  const shadow = ring(0.33,0.016,light(cyan,0.7))
  shadow.rotation.x = -Math.PI/2
  const drop = new T.Mesh(new T.CylinderGeometry(0.006,0.006,1,6),light(cyan,0.52))
  const goal = new T.Mesh(new T.OctahedronGeometry(0.2),light(amber))
  goal.add(ring(0.36,0.012,light(amber)))
  scene.add(body,drop,shadow,goal)
  const rings = gates.map(([x,y,z],i) => {
    const [px,,pz] = gates[(i+gates.length-1)%gates.length]
    const gate = ring(1.22,0.035,light(cyan))
    gate.add(ring(1.22,0.095,light(cyan,0.13)),ring(1.34,0.009,light(cyan,0.45)))
    gate.position.set(x,y,z)
    gate.rotation.y = Math.atan2(x-px,z-pz)
    scene.add(gate)
    return gate
  })
  const pillars = gates.map(() => {
    const column = new T.Mesh(new T.CylinderGeometry(1,1,2,40),new T.MeshStandardMaterial({
      color: 0x422834, transparent: true, opacity: 0.74, depthWrite: false,
    }))
    for (const y of [-0.99,-0.94,0.94,0.99]) {
      const band = ring(1,0.012,light(0xff6756))
      band.rotation.x = Math.PI/2
      band.position.y = y
      column.add(band)
    }
    for (let i = 0; i < 8; i++) {
      const edge = new T.Mesh(new T.BoxGeometry(0.014,1.85,0.014),light(0xff6b54,0.48))
      edge.position.set(Math.sin(i*Math.PI/4),0,Math.cos(i*Math.PI/4))
      column.add(edge)
    }
    scene.add(column)
    return column
  })
  const updateCloud = trajectories(scene,sim)
  const s = sim.state
  const trailGeometry = new T.BufferGeometry()
  const trail = new T.BufferAttribute(new Float32Array(150*3),3).setUsage(T.DynamicDrawUsage)
  const fade = new T.BufferAttribute(new Float32Array(150*4),4)
  for (let i = 0; i < 150; i++) fade.setXYZW(i,0.15,0.95,0.9,i/150)
  trailGeometry.setAttribute("position",trail)
  trailGeometry.setAttribute("color",fade)
  const trace = new T.Line(trailGeometry,new T.LineBasicMaterial({ vertexColors: true, transparent: true }))
  trace.frustumCulled = false
  scene.add(trace)

  const ray = new T.Raycaster()
  const pointer = new T.Vector2()
  const ground = new T.Plane(new T.Vector3(0,1,0),0)
  const hit = new T.Vector3()
  const start = new T.Vector2()
  const offset = new T.Vector3()
  let dragging = -1
  function cast(e: PointerEvent) {
    pointer.set(e.clientX/canvas.clientWidth*2-1,1-e.clientY/canvas.clientHeight*2)
    ray.setFromCamera(pointer,camera)
    return ray.ray.intersectPlane(ground,hit)
  }
  canvas.addEventListener("pointerdown", e => {
    if (courseState.mode !== "Target" || e.button !== 0) return
    start.set(e.clientX,e.clientY)
    ground.constant = 0
    cast(e)
    const picked = ray.intersectObjects(pillars,false)[0]
    if (picked) {
      dragging = pillars.indexOf(picked.object as typeof pillars[number])
      ground.constant = -picked.point.y
      offset.subVectors(picked.object.position,picked.point)
      orbit.enabled = false
      e.stopImmediatePropagation()
    }
    canvas.setPointerCapture(e.pointerId)
  },true)
  canvas.addEventListener("pointermove", e => {
    if (dragging < 0 || !cast(e)) return
    hit.add(offset)
    const j = 32+8*dragging
    s[j] = T.MathUtils.clamp(hit.x,-10,10)
    s[j+2] = T.MathUtils.clamp(hit.z,-10,10)
  })
  let follow = true
  canvas.addEventListener("pointerup", e => {
    if (courseState.mode === "Target" && e.button === 0 && dragging < 0 && Math.hypot(e.clientX-start.x,e.clientY-start.y)<5 && cast(e)) {
      sim.target(T.MathUtils.clamp(hit.x,-10,10),1.5,T.MathUtils.clamp(hit.z,-10,10))
    }
  })
  canvas.addEventListener("lostpointercapture",() => {
    dragging = -1
    orbit.enabled = !follow
  })
  const heading = new T.Vector3()
  const direction = new T.Vector3()
  const dest = new T.Vector3()
  const focus = new T.Vector3()
  const look = new T.Vector3()
  function reset() {
    for (let i = 0; i < trail.count; i++) trail.setXYZ(i,s[0],s[1],s[2])
    heading.set(s[17]-s[0],0,s[19]-s[2]).normalize()
    look.set(s[0],s[1],s[2])
    camera.position.set(s[0]-heading.x*5-heading.z*3,s[1]+3,s[2]-heading.z*5+heading.x*3)
    orbit.target.copy(look)
  }
  return {
    reset,
    toggle() {
      follow = !follow
      orbit.enabled = !follow
      orbit.target.copy(look)
      return follow
    },
    sample(solved: boolean) {
      trail.array.copyWithin(0,3)
      trail.setXYZ(trail.count-1,s[0],s[1],s[2])
      trail.needsUpdate = true
      if (solved) updateCloud()
    },
    draw(dt: number) {
      body.position.fromArray(s)
      body.quaternion.set(s[7],s[8],s[9],s[6])
      for (let i = 0; i < 4; i++) {
        const { disc,plume } = rotors[i]
        disc.rotation.z += dt*(i%2 ? -1 : 1)*s[13+i]*16
        plume.scale.y = s[13+i]*0.14
      }
      shadow.position.set(s[0],0.02,s[2])
      drop.position.set(s[0],s[1]/2,s[2])
      drop.scale.y = s[1]
      goal.visible = courseState.mode === "Target"
      goal.position.fromArray(s,17)
      goal.rotation.y += dt
      for (let i = 0; i < pillars.length; i++) {
        const j = 32+i*8
        pillars[i].position.fromArray(s,j)
        pillars[i].scale.set(s[j+3],s[j+7],s[j+3])
        rings[i].visible = !goal.visible
        rings[i].material.color.setHex(i === (courseState.passed+1)%gates.length ? amber : cyan)
      }
      if (follow && dragging < 0) {
        direction.set(s[17]-s[0],0,s[19]-s[2])
        if (direction.lengthSq() > 0.3) {
          const turn = Math.atan2(heading.x*direction.z-heading.z*direction.x,heading.dot(direction))
          const angle = Math.atan2(heading.z,heading.x) + turn*(1-Math.exp(-dt*3))
          heading.set(Math.cos(angle),0,Math.sin(angle))
        }
        const zoom = camera.aspect < 1 ? 1.45 : 1
        dest.set(-heading.x*4.1-heading.z*3.4,2.65,-heading.z*4.1+heading.x*3.4)
        dest.multiplyScalar(zoom).add(body.position)
        camera.position.lerp(dest,1-Math.exp(-dt*5))
        focus.copy(body.position).addScaledVector(heading,1.65)
        look.lerp(focus,1-Math.exp(-dt*9))
        camera.lookAt(look)
      } else if (orbit.enabled) orbit.update()
      renderer.render(scene,camera)
    },
  }
}
