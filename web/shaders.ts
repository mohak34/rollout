const sun = `
const vec3 lightDir = normalize(vec3(0.68,1.0,-0.34));
vec3 sunlight(vec3 p) {
  return vec3(p.xz - p.y*vec2(.68,-.34), -dot(p,lightDir)) / 24.;
}`

export const vertex = `#version 300 es
layout(location=0) in vec4 point;
uniform vec3 eye, drone;
layout(location=1) in vec3 normal;
out vec3 surfaceNormal;
uniform vec4 q, rotors, thrust;
uniform vec2 hubs[4];
uniform vec3 lens;
uniform bool shadowPass;
out vec3 world;
flat out float mat;
${sun}
void main() {
  mat=point.w;
  world=point.xyz;
  surfaceNormal=normal;
  if(mat>=11.) {
    if(mat>=30.) {
      int i=int(mod(mat,10.));
      float a=rotors[i];
      if(mat>=50.) world.y=world.y*thrust[i]*.046-.02;
      world.xz=hubs[i]+mat2(cos(a),sin(a),-sin(a),cos(a))*world.xz;
    }
    world=drone+world+2.*cross(q.xyz,cross(q.xyz,world)+q.w*world);
    surfaceNormal=normal+2.*cross(q.xyz,cross(q.xyz,normal)+q.w*normal);
  }
  if(shadowPass) {
    gl_Position=vec4(sunlight(world),1.);
    return;
  }
  vec3 v=world-eye;
  vec3 right=vec3(-cos(lens.x),0.,sin(lens.x));
  vec3 forward=vec3(sin(lens.x)*cos(lens.y),-sin(lens.y),cos(lens.x)*cos(lens.y));
  float z=dot(v,forward);
  gl_Position=vec4(dot(right,v)*2./lens.z,dot(cross(right,forward),v)*2.,1.001*z-.08,z);
}`

export const fragment = `#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 world, surfaceNormal;
flat in float mat;
uniform sampler2DShadow shadows;
uniform sampler2D markings;
uniform vec3 eye,drone;
out vec4 pixel;
uniform bool chase;
uniform bool shadowPass;
${sun}
float grain(vec2 p) {
  vec3 a=fract(p.xyx*.1031);
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
float noise(vec2 uv) {
  vec2 p=floor(uv), f=smoothstep(vec2(0),vec2(1),fract(uv));
  return mix(mix(grain(p),grain(p+vec2(1,0)),f.x),mix(grain(p+vec2(0,1)),grain(p+1.),f.x),f.y);
}
void main() {
  if(shadowPass) {if(mat>=40.) discard;pixel=vec4(1.);return;}
  if(mat>=50.) {pixel=vec4(.8,.89,1.,.045);return;}
  if(eye.y>8. && mat==8.) discard;
  if(!chase && (mat==2. || mat==3.) && dot(world.xz,eye.xz)>220.) discard;
  if(mat==4. && chase) {
    vec3 axis=drone-eye;
    float depth=dot(world-eye,normalize(axis));
    float fade=smoothstep(-.25,.32,depth-length(axis));
    if(fade<1. && grain(gl_FragCoord.xy)>fade) discard;
  }
  if(mat<0.) {
    if(mat < -2.5) {pixel=vec4(.48,.78,1.,(-mat-3.)*.56);return;}
    pixel=mat < -1.5 ? vec4(.93,1.,1.,1.) : mat < -1.16 ? vec4(1.,.27,.12,.16) : vec4(.29,.78,1.,mix(.50,.045,smoothstep(.19,1.07,-mat)));
    return;
  }
  if(mat>=11.) {
    vec3 n=normalize(surfaceNormal);
    vec3 v=normalize(eye-world);
    if(dot(n,v)<0.) n=-n;
    vec3 key=normalize(vec3(-.63,.88,.29));
    float edge=pow(1.-clamp(dot(n,v),0.,1.),3.);
    vec3 base=vec3(.075,.087,.105);
    if(mat==20. || mat==21.) base=vec3(.31,.36,.42);
    if(mat==14.) base=vec3(1.,.33,.055);
    if(mat==18.) base=vec3(.38,.4,.43);
    vec3 color=base*(.53+.22*n.y+.44*max(dot(n,key),0.))+vec3(.85,.91,1.)*edge*.19;
    float highlight=pow(max(dot(n,normalize(key+v)),0.),mat==18.?32.:20.);
    color+=vec3(1.,.91,.73)*highlight*(mat==18.?.55:.125);
    if(mat==13.) color=vec3(1.,.105,.04);
    pixel=vec4(color,mat>=40.?.16:mat>=30.?.63:1.);
    return;
  }
  vec3 p=world;
  vec3 n=normalize(cross(dFdx(p),dFdy(p)));
  vec3 view=normalize(eye-p);
  vec2 uv=abs(n.y)>.7?p.xz:vec2(abs(n.x)>.7?p.z:p.x,p.y);
  vec3 orange=vec3(.98,.29,.055);
  vec3 base=vec3(.59,.525,.47);
  float shine=.11;
  float grit=noise(uv*2.)*.08+noise(uv*16.)*.07+grain(floor(uv*380.))*.045-.095;
  if(mat==1. || mat==2. || mat==3. || mat==8.) {
    vec2 seam=abs(fract(uv/vec2(2.,1.5)+.5)-.5);
    base-=.12*(1.-smoothstep(.001,.005,min(seam.x,seam.y)));
    if(mat==1.) {
      base*=.75;
      shine=.28;
    } else {
      float bolt=length(abs(fract(uv/vec2(1.,.75))-.5)-.31);
      base-=.23*(1.-smoothstep(.012,.023,bolt));
      if(mat==3. && fract(uv.x-uv.y*.48)<.38) base=orange;
      vec2 label=vec2((uv.x+2.)/4.,(6.-uv.y)/3.8);
      if(mat==2. && abs(uv.x)<1.98 && max(abs(p.x),abs(p.z))>15.6 && label.y>0. && label.y<1.)
        base=mix(base,vec3(.96,.9,.82),texture(markings,label).a*.86);
    }
  } else if(mat==4.) {
    base=abs(abs(p.y-2.4)-1.45)<.21 ? orange : vec3(.115,.107,.105);
    if(p.y<.16 || p.y>4.72) base*=.6;
  } else if(mat==5. || mat==6.) {
    base=orange*(mat==5.?1.:.68);
    shine=.34;
  } else {
    base=orange;
  }
  vec3 sc=sunlight(p+n*.012)*.5+.5;
  float sun=texture(shadows,sc);
  float diffuse=max(dot(n,lightDir),0.);
  float spec=pow(max(dot(n,normalize(lightDir+view)),0.),32.);
  float rim=pow(1.-max(dot(n,view),0.),3.);
  vec3 color=(base+grit)*(.52+.13*n.y+sun*diffuse*vec3(1.08,.83,.59));
  color+=shine*(sun*spec+rim*.52);
  if(mat==1.) {
    color*=1.-.48*exp(-dot(p.xz-drone.xz,p.xz-drone.xz)*6.);
    color+=vec3(.24,.145,.07)*rim*sun;
  }
  if(mat==7.) color=vec3(1.,.43,.08);
  float haze=1.-exp(-.023*max(0.,length(eye-p)-3.));
  pixel=vec4(mix(color,vec3(.91,.78,.65),haze),1.);
}`
