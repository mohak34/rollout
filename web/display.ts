import { gates, type course } from "./demo"
import type { Flight } from "./flight"
import { vertex, fragment } from "./shaders"

export function display(canvas: HTMLCanvasElement, sim: Flight, scene: ReturnType<typeof course>) {
  const gl = canvas.getContext("webgl2",{antialias:true,alpha:false})
  if (!gl) throw new Error("WebGL 2 unavailable")
  const s = sim.state, camera = sim.camera
  const program = gl.createProgram()!
  for (const [type,code] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader,code)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader)!)
    gl.attachShader(program,shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program)!)
  gl.useProgram(program)
  const uniform = (name:string) => gl.getUniformLocation(program,name)
  const eye = uniform("eye"), drone = uniform("drone"), q = uniform("q")
  const lens = uniform("lens"), shadowPass = uniform("shadowPass")
  const chase = uniform("chase")
  gl.enable(gl.DEPTH_TEST)
  gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
  gl.clearColor(1,.93,.82,1)
  const dynamic = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER,dynamic)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0,4,gl.FLOAT,false,0,0)

  const rotors = uniform("rotors")
  const thrust = uniform("thrust")
  gl.uniform2fv(uniform("hubs[0]"),sim.hubs)
  const aircraft = gl.createVertexArray()
  gl.bindVertexArray(aircraft)
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER,sim.aircraft,gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0,4,gl.FLOAT,false,28,0)
  gl.enableVertexAttribArray(1)
  gl.vertexAttribPointer(1,3,gl.FLOAT,false,28,16)
  gl.bindVertexArray(null)
  gl.bindBuffer(gl.ARRAY_BUFFER,dynamic)
  const drawAircraft = () => {
    gl.bindVertexArray(aircraft)
    gl.drawArrays(gl.TRIANGLES,0,sim.aircraft.length/7)
    gl.bindVertexArray(null)
  }

  const size = 1536
  const depth = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D,depth)
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,size,size)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  const indices = new Uint16Array(129*31*2)
  for(let i=0;i<indices.length;i++) indices[i]=Math.floor(i/62)*32+Math.floor((i%62+1)/2)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW)
  const buffer = gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER,buffer)
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depth,0)
  gl.drawBuffers([gl.NONE])
  gl.readBuffer(gl.NONE)
  const stencil = document.createElement("canvas")
  stencil.width = stencil.height = 256
  const ctx = stencil.getContext("2d")!
  ctx.font = "900 210px sans-serif"
  ctx.fillStyle = "white"
  ctx.fillText("04",8,202)
  gl.activeTexture(gl.TEXTURE1)
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,stencil)
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.uniform1i(uniform("markings"),1)
  gl.activeTexture(gl.TEXTURE0)

  let follow=true, yaw=0, pitch=.55, distance=14, cx=0, cz=0
  let startX=0,startY=0,drag=-1,dx=0,dz=0,plane=0
  function cast(e:PointerEvent,height:number) {
    const x=(e.clientX-canvas.clientWidth/2)/canvas.clientHeight
    const y=.5-e.clientY/canvas.clientHeight
    const a=camera[3], b=camera[4]
    const t=(camera[1]-height)/(Math.sin(b)-y*Math.cos(b))
    if (t<=0 || !Number.isFinite(t)) return
    const f=Math.cos(b)+y*Math.sin(b)
    return [camera[0]+t*(f*Math.sin(a)-x*Math.cos(a)),camera[2]+t*(f*Math.cos(a)+x*Math.sin(a))]
  }
  const limit=(v:number)=>Math.max(-10,Math.min(10,v))
  canvas.onpointerdown=e=>{
    startX=e.clientX
    startY=e.clientY
    canvas.setPointerCapture(e.pointerId)
    if (scene.mode!=="Target") return
    let nearest=Infinity
    for (let j=32;j<32+s[20]*8;j+=8) {
      for(let h=0;h<=4.8;h+=.08) {
        const p=cast(e,h)
        if (!p || Math.hypot(p[0]-s[j],p[1]-s[j+2])>s[j+3]) continue
        const d=Math.hypot(camera[0]-p[0],camera[2]-p[1],camera[1]-h)
        if(d<nearest) {
          nearest=d
          drag=j
          dx=s[j]-p[0]
          dz=s[j+2]-p[1]
          plane=h
        }
      }
    }
  }
  canvas.onpointermove=e=>{
    if(!canvas.hasPointerCapture(e.pointerId)) return
    if(drag>=0) {
      const p=cast(e,plane)
      if(p) {s[drag]=limit(p[0]+dx); s[drag+2]=limit(p[1]+dz)}
    } else if(!follow) {
      yaw-=e.movementX*.006
      pitch=Math.max(.08,Math.min(1.5,pitch+e.movementY*.006))
    }
  }
  canvas.onpointerup=e=>{
    if(scene.mode==="Target" && drag<0 && Math.hypot(startX-e.clientX,startY-e.clientY)<5) {
      const p=cast(e,0)
      if(p) sim.target(limit(p[0]),1.5,limit(p[1]))
    }
  }
  canvas.onlostpointercapture=()=>{drag=-1}
  canvas.onwheel=e=>{
    if(!follow) distance=Math.max(2,Math.min(28,distance*Math.exp(e.deltaY*.001)))
  }
  let reset=true
  return {
    reset(){ reset=true; cx=cz=0 },
    toggle(){
      follow=!follow
      yaw=camera[3]
      if(scene.mode==="Target") {cx=s[0]; cz=s[2]}
      return follow
    },
    draw(dt:number, alpha:number) {
      const ratio=Math.min(devicePixelRatio,1.5)
      const w=Math.round(canvas.clientWidth*ratio),h=Math.round(canvas.clientHeight*ratio)
      if(canvas.width!==w || canvas.height!==h) {canvas.width=w;canvas.height=h}
      if(!follow) {
        camera[0]=cx-distance*Math.sin(yaw)*Math.cos(pitch)
        camera[1]=1.5+distance*Math.sin(pitch)
        camera[2]=cz-distance*Math.cos(yaw)*Math.cos(pitch)
        camera[3]=yaw
        camera[4]=pitch
      }
      const active=scene.mode==="Target"?-1:(scene.passed+1)%gates.length
      const count=sim.frame(reset?0:dt,w/h,active,follow && drag<0,alpha)
      reset=false
      gl.uniform1i(chase,Number(follow))
      gl.uniform3f(eye,camera[0],camera[1],camera[2])
      gl.uniform3f(lens,camera[3],camera[4],w/h)
      const pose = sim.pose
      gl.uniform3f(drone,pose[0],pose[1],pose[2])
      gl.uniform4f(q,pose[7],pose[8],pose[9],pose[6])
      gl.uniform4fv(rotors,sim.angles)
      gl.uniform4f(thrust,s[13],s[14],s[15],s[16])
      gl.bufferData(gl.ARRAY_BUFFER,sim.vertices,gl.DYNAMIC_DRAW,0,count*4)
      gl.bindTexture(gl.TEXTURE_2D,null)
      gl.bindFramebuffer(gl.FRAMEBUFFER,buffer)
      gl.viewport(0,0,size,size)
      gl.uniform1i(shadowPass,1)
      gl.clear(gl.DEPTH_BUFFER_BIT)
      gl.drawArrays(gl.TRIANGLES,0,count)
      drawAircraft()
      gl.bindFramebuffer(gl.FRAMEBUFFER,null)
      gl.bindTexture(gl.TEXTURE_2D,depth)
      gl.viewport(0,0,w,h)
      gl.uniform1i(shadowPass,0)
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
      gl.enable(gl.BLEND)
      gl.drawArrays(gl.TRIANGLES,0,count)
      drawAircraft()
      gl.bufferData(gl.ARRAY_BUFFER,sim.lines,gl.DYNAMIC_DRAW)
      gl.depthMask(false)
      gl.drawElements(gl.LINES,indices.length,gl.UNSIGNED_SHORT,0)
      gl.drawArrays(gl.LINE_STRIP,129*32,96)
      gl.depthMask(true)
      gl.disable(gl.BLEND)
    },
  }
}
