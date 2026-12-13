import * as T from 'three'
import { basicVertex, light, shader } from './common'
import { makeKeris } from './keris'
import { wau } from './textiles'

const ribbonVertex = /* glsl */ `
  varying vec2 vUv;
  varying float vId;
  varying float vTurn;
  attribute float band;
  void main(){
    vUv=uv;
    vId=band;
    vTurn=1.;
    float t=uv.x, s=uv.y*2.-1.;
    float a, r;
    vec3 pos;
    if(uSpell==0){
      float w=pow(max(.0,sin(t*PI)),.71);
      a=12.6*t-uFlow*1.29+band*.40;
      r=38.+w*(157.+20.*sin(a*1.52+band+uFlow*.33))+band*5.;
      float x=r*cos(a);
      float y=mix(-182.,186.,t)+x*.29+14.*sin(a*1.6+uFlow*.78)+7.*band;
      float width=band<.5?75.:band<2.5?30.:9.;
      float f=width*s*(.27+w*.8)*(.15+.85*abs(sin(a)));
      vTurn=.22+.78*smoothstep(.0,.47,abs(sin(a)));
      pos=vec3(x+f*.14*cos(a),y+f+sin(a)*r*.12, r*sin(a)*.81);
      // Thin out the portion crossing in front of the focal point.
      vTurn*=mix(.29,1.,smoothstep(8.,82.,abs(x)));
    }else if(uSpell==4){
      float offset=band*2.094;
      a=t*3.9-uFlow*2.45+offset;
      r=186.+17.*cos(3.*a+uFlow)+s*34.*sin(PI*t);
      pos=vec3(r*cos(a),r*sin(a)*.49,111.*sin(a));
      pos.xy=spin(offset+sin(uFlow*.76)*.61)*pos.xy;
    }else{
      a=t*TAU-uFlow*1.4+band*.6;
      r=150.+band*18.+s*20.+sin(a*2.-uFlow*2.3)*9.;
      pos=vec3(cos(a)*r,sin(a)*r*.165,sin(a)*r);
      pos.xy=spin(.22+.084*band)*pos.xy;
    }
    gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
  }
`
const ribbonFragment = /* glsl */ `
  varying vec2 vUv;
  varying float vId;
  varying float vTurn;
  void main(){
    float t=vUv.x;
    float s=vUv.y*2.-1.;
    float f=uFlow;
    float b=vId;
    vec2 p=vec2(t*3.68-f*.56,s*.27+b*.275);
    float turb=noiseAt(p*.47+vec2(f*.13,0.));
    float dust=noiseAt(p+vec2(turb*.22,turb*.31));
    float ridge=noiseAt(p*vec2(2.2,1.5)+dust*.26);
    float m=dust*.58+ridge*.42;
    float d=s+(turb-.5)*.64+(m-.5)*.52+.12*sin(t*45.-f*1.7);
    float l=exp(-abs(d)*15.);
    float flame=sat((m*1.97-abs(s)*1.26-.35)*1.6);
    float edge=exp(-abs(s+.27*sin(t*26.-f)+.18+ridge*.12)*82.);
    float shape=sin(t*PI);
    float amp=smoothstep(.0,.47,shape)*(.36+.94*turb);
    vec3 col;
    if(uSpell==0){
      vec3 ember=vec3(1.,.009,.001);
      vec3 fire=vec3(1.,.125,.003);
      vec3 core=vec3(1.,.45,.025);
      col=(ember*flame*(.55+m)+fire*pow(flame,4.)*1.1+core*l*(1.22+1.4*m)+fire*edge*2.);
      float wisps=noiseAt(p*vec2(1.7,5.2)+vec2(-f*.64,dust*.43));
      float thread=exp(-abs(d+.28+.13*wisps)*39.);
      col*=.48+.68*wisps;
      col+=fire*thread*2.1+ember*pow(sat(wisps*1.7-abs(s)*.91),3.)*.91;
      col+=ember*(1.-abs(s))*.083;
      if(b>0.5)col*=vec3(.85,.32,.17);
      if(b<2.5)col*=vTurn;
      if(b>2.5)col=vec3(1.,.42,.03)*(l*2.3+flame*.34);
    }else if(uSpell==4){
      d=s+sin(t*15.+f*1.58)*.133+.21;
      col=uGold*(exp(-abs(d)*19.)*2.+flame*.65+edge)+uEdge*sat(.95-abs(s))*.21;
      col+=vec3(.8,.96,1.)*exp(-abs(s+.85)*22.)*1.5;
      amp*=t*2.;
    }else{
      col=uEdge*flame*.67+uGold*(m+l*2.+edge)*sat(1.-abs(s));
      amp=1.;
    }
    gl_FragColor=vec4(col*smoothstep(.0,.26,1.-abs(s))*amp*(uSpell==0?.59:1.)*(1.+uCharge*.32),1.);
  }
`

function instances(count: number, segments = 1, ribbons = false) {
  const plane = new T.PlaneGeometry(1, 1, segments, ribbons ? 14 : 1)
  const g = new T.InstancedBufferGeometry()
  g.index = plane.index
  g.attributes = plane.attributes
  g.instanceCount = count
  const randoms = Float32Array.from({ length: count * 4 }, () => Math.random())
  g.setAttribute('seed', new T.InstancedBufferAttribute(randoms, 4))
  g.setAttribute(
    'band',
    new T.InstancedBufferAttribute(
      Float32Array.from({ length: count }, (_, i) => i),
      1,
    ),
  )
  return g
}

// Soft turbulent plumes, narrowing into upward trails.
const flameFrag = /* glsl */ `
  varying vec2 vUv;
  varying float heat;
  void main(){
    float y=vUv.y;
    vec2 p=vec2(vUv.x,(y-uFlow*1.5))*.36;
    float wiggle=noiseAt(p*.77+heat);
    p.x+=(wiggle-.5)*.24;
    float n=noiseAt(p*vec2(1.9,1.2)+heat*.27);
    float m=noiseAt(p*vec2(3.,1.4)+n*.28);
    float x=abs(vUv.x-.5+(wiggle-.5)*.48*y);
    float h=sat(1.-x*2.88-y*.82+(n+m-1.)*.83)*smoothstep(.0,.17,y);
    vec3 col=vec3(1.12,.017,.0001)*sq(h)*.42+vec3(1.,.52,.01)*pow(h,5.)*.84;
    gl_FragColor=vec4(col*smoothstep(.0,.19,.5-abs(vUv.x-.5))*(1.-y),1.);
  }
`
function flames() {
  return new T.Mesh(
    instances(15),
    shader(
      `
    attribute vec4 seed;
    varying vec2 vUv;
    varying float heat;
    void main(){
      heat=seed.x;
      vUv=uv;
      float t=uFlow;
      float a=seed.x*TAU+t;
      vec3 p=vec3(51.*cos(a)*seed.w, -142.+seed.z*302.,-34.+24.*sin(a));
      p.x+=(uv.x-.5)*(82.+seed.z*65.)+uv.y*cos(a)*42.;
      p.y+=(uv.y-.2)*(96.+62.*seed.x);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }
  `,
      flameFrag,
      light,
    ),
  )
}

const sparkVertex = /* glsl */ `
  attribute vec4 seed;
  varying vec2 vUv;
  varying vec3 tint;
  void main(){
    vUv=uv;
    float f=uFlow;
    float t=fract(seed.x+f*(.12+seed.z*.39));
    float a=seed.y*TAU;
    float rad=seed.w;
    vec2 halfSize=vec2(.44+sq(rad)*1.46,.68+sq(rad)*3.4);
    float angle=a;
    vec3 center;
    float vis=sin(t*PI);
    vec3 c=mix(uGold,uEdge,seed.z);
    if(uSpell==0){
      a+=f*(.48+seed.z*.91);
      float r=(45.+192.*seed.z)*(.55+sin(t*PI)*.6)+38.*sin(f+a*2.);
      center=vec3(cos(a)*r,(t-.49)*506.+sin(a*3.)*28.,sin(a)*r*.74);
      angle=sin(a)*.91+.21;
      c=mix(vec3(1.,.055,.001),vec3(1.,.62,.05),rad);
    }else{
      a+=f*(.48+seed.z*1.46);
      float r=52.+214.*seed.z;
      if(uSpell==5)r=126.+(1.-t)*(170.*seed.z);
      if(uSpell==3)r=170.+t*t*145.*seed.z+10.*sin(a*9.+f);
      center=vec3(cos(a)*r,sin(a)*r,64.*sin(seed.w*34.));
      angle=a;
      if(uSpell==4){
        center.y*=.82;
        if(seed.y<.12){
          center.y=(t-.5)*495.;
          c=vec3(1.,.38,.04);
          halfSize.x*=1.65;
          angle=sin(a)*.48;
        }
      }
      if(uSpell==5)angle=a+.55;
    }
    if(seed.w>.961)halfSize.y*=2.32;
    center.xy*=1.-uCharge*.23+uFlash*.34;
    halfSize*=.87+.32*uCharge;
    tint=c*(1.1+rad*2.25)*vis*(.36+.64*sq(sin(seed.w*61.+f*5.)));
    center.xy+=spin(angle)*(position.xy*halfSize*2.);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(center,1.);
  }
`
const sparkFrag = /* glsl */ `
  varying vec2 vUv;
  varying vec3 tint;
  void main(){
    vec2 p=2.*vUv-1.;
    gl_FragColor=vec4(tint*sq(max(0.,1.-dot(p,p))),1.);
  }
`

function mandala() {
  const m = new T.Group()
  m.add(
    new T.Mesh(
      new T.PlaneGeometry(445, 445),
      shader(
        basicVertex,
        `
    varying vec2 vUv;
    void main(){
      vec2 p=(vUv-.5)*2.;
      float r=length(p);
      float d=texture2D(uWeave,spin(-uFlow*.25)*p*.5+.5).r;
      float outer=texture2D(uWeave,spin(-uFlow*.28)*p*.45+.5).r;
      float angle=atan(p.y,p.x);
      vec3 c=uGold*(d*(.82+.45*sin(angle*8.-uFlow*2.))+outer*.095);
      gl_FragColor=vec4(c,1.);
    }`,
        light,
      ),
    ),
  )
  const g = instances(9600)
  m.add(
    new T.Mesh(
      g,
      shader(
        `
    attribute vec4 seed;
    attribute float band;
    varying vec2 vUv;
    varying vec3 tint;
    void main(){
      vUv=uv;
      float lane=mod(band,10.);
      float a=seed.x*TAU+uFlow*.18;
      float fold=abs(fract(a*8./TAU)-.5)*2.;
      float weave=sin(a*8.+uFlow*.87);
      float r;
      if(lane<4.) {
        // Eight interlaced petals following the diamonds of the woven ground.
        r=39.+(1.-fold)*(127.-lane*11.)+lane*5.;
      }else if(lane<7.) {
        r=52.+fold*(81.+(lane-4.)*12.);
      }else {
        r=lane*21.+weave*9.;
      }
      r+=(seed.y-.5)*(3.+6.*sq(sin(a*8.)));
      a+=uFlow*.25;
      vec3 p=vec3(r*cos(a),r*sin(a),weave*14.);
      p.xy+=spin(a+uFlow)*(position.xy*vec2(1.75,4.1))*(.43+seed.w);
      float b=sq(.54+.45*sin(a*8.+lane*.42-uFlow*3.));
      tint=mix(uEdge,uGold,seed.y)*(.32+1.38*b)+vec3(1.,.91,.46)*pow(b,10.);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }
  `,
        `
    varying vec2 vUv;
    varying vec3 tint;
    void main(){
      vec2 q=abs(vUv-.5);
      gl_FragColor=vec4(tint*step(q.x+q.y,.5),1.);
    }
  `,
        light,
      ),
    ),
  )
  return { group: m, particles: g }
}

function lightning() {
  return new T.Mesh(
    instances(60, 128),
    shader(
      `
    attribute float band;
    attribute vec4 seed;
    varying vec2 vUv;
    varying vec3 tint;
    float hash(float v){return fract(sin(v*143.27)*1128.781)-.5;}
    float crack(float t,float count,float id){
      float i=floor(t*count);
      return mix(hash(i+id),hash(i+id+1.),fract(t*count));
    }
    vec2 path(float t,float id){
      float dis=crack(t,5.,id)*.48+crack(t,15.,id)*.18+crack(t,51.,id)*.079+crack(t,123.,id)*.035;
      return vec2(t,dis*sqrt(t));
    }
    void main(){
      vUv=uv;
      float arc=floor(band/6.);
      float branch=mod(band,6.);
      float id=arc*7.+floor(uFlow*9.)*11.;
      float a=arc*TAU*.1+.29*sin(id*3.)+uFlow*.43;
      float r=202.+hash(id)*153.;
      float t=uv.x;
      vec2 p;
      if(branch<.5)p=path(t,id);
      else{
        float root=.2+seed.y*.58;
        p=path(root,id)+spin((.36+seed.w*.74)*sign(seed.x-.5))*path(t,id+band)*(.56-root*.45);
      }
      float w=branch<.5?10.:4.;
      w*=1.+.28*uCharge+.55*uFlash;
      p=spin(a)*(p*r+vec2(0.,(uv.y-.5)*w*(1.-t*.75)));
      tint=mix(uGold,uEdge,step(.43,hash(arc*73.)+.5))*(branch<.5?3.:1.7)*(.71+hash(id+band));
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,0.,1.);
    }
  `,
      `
    varying vec2 vUv;
    varying vec3 tint;
    void main(){
      float d=abs(vUv.y-.5)*2.;
      vec3 c=tint*(2.4*exp(-d*5.)+.23*(1.-d))+vec3(1.)*exp(-d*18.);
      gl_FragColor=vec4(c,1.);
    }
  `,
      light,
    ),
  )
}

function portal() {
  return new T.Mesh(
    new T.PlaneGeometry(540, 540),
    shader(
      basicVertex,
      `
    varying vec2 vUv;
    void main(){
      vec2 p=(vUv-.5)*2.;
      float d=length(p);
      float a=atan(p.y,p.x);
      float inner=texture2D(uWeave,spin(uFlow*.21)*p*.63+.5).r;
      float outer=texture2D(uWeave,spin(-uFlow*.19)*p*.53+.5).r;
      float swirl=noiseAt(spin(1.8*d-uFlow*.75)*p*.52);
      float gate=exp(-abs(d-.645)*31.);
      vec3 col=vec3(.44,.049,1.)*gate*(1.62+swirl*2.)+uEdge*exp(-abs(d-.644)*142.)*2.;
      col+=uGold*(inner*.94+outer*swirl)*smoothstep(.62,.65,d);
      col+=vec3(1.,.73,.24)*outer*smoothstep(.7,.84,d)*(.69+.5*sin(a*8.+uFlow*2.));
      col+=vec3(.86,.93,1.)*exp(-abs(d-.65)*291.)*2.;
      gl_FragColor=vec4(col,1.);
    }
  `,
      light,
    ),
  )
}
function burst() {
  const group = new T.Group()
  group.add(
    new T.Mesh(
      instances(1350),
      shader(
        `
    attribute vec4 seed;
    varying vec2 vUv;
    varying vec3 tint;
    void main(){
      vUv=uv;
      float a=seed.x*TAU;
      float t=min(1.,uAge*(.75+seed.w*.88));
      float d=(1.-pow(1.-t,3.))*(136.+seed.z*336.);
      vec3 p=vec3(d*cos(a),d*sin(a)-t*t*113.,d*(seed.y-.5)*1.56);
      p.xy+=spin(a)*(position.xy*vec2((7.+seed.w*62.)*sq(1.-t),1.6+3.*seed.w));
      tint=mix(uGold,uEdge,seed.z)*(1.-t)*4.;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }
  `,
        sparkFrag,
        light,
      ),
    ),
  )
  group.add(
    new T.Mesh(
      new T.PlaneGeometry(1140, 1140),
      shader(
        basicVertex,
        `
    varying vec2 vUv;
    void main(){
      vec2 p=(vUv-.5)*1140.;
      float r=length(p);
      float d=r-518.*sqrt(uAge);
      float wave=exp(-abs(d)*.29)*2.+exp(-abs(d)*.056)*.48;
      float aftershock=exp(-abs(d+32.)*.51)*uPower;
      vec3 c=uGold*(wave+aftershock)*sq(sat(1.-uAge));
      gl_FragColor=vec4(c,1.);
    }`,
        light,
      ),
    ),
  )
  return group
}

// A slowly turning border behind the fire. For every element the outside
// thread traces the actual charge time, completing a full turn at max power.
function seal() {
  const mesh = new T.Mesh(new T.PlaneGeometry(554, 554), shader(
    basicVertex,
    `
    varying vec2 vUv;
    void main(){
      vec2 p=(vUv-.5)*554.;
      float r=length(p);
      float a=atan(p.x,p.y);
      float aa=max(.8,fwidth(r));
      float edge=abs(r-243.);
      float loop=1.-smoothstep(.3,.3+aa,edge);
      float track=(1.-smoothstep(.25,.25+aa,abs(r-228.)));
      float sector=abs(fract((a+uTime*.058)*8./TAU+.5)-.5);
      float lozenge=abs(r-243.)+sector*138.;
      float star=1.-smoothstep(1.,1.+aa,abs(lozenge-11.));
      star+=1.-smoothstep(4.,4.+aa,lozenge);
      float progress=fract(a/TAU+1.);
      float full=step(1.,uProgress);
      float charged=step(progress,uProgress)*smoothstep(0.,.055,uProgress);
      float rim=exp(-edge*.23);
      vec3 col=vec3(0.);
      if(uSpell==0){
        float filigree=texture2D(uWeave,spin(uTime*.058)*p/504.+.5).r;
        float sheen=.54+.36*cos(4.*a-uTime*.47);
        col=vec3(1.,.46,.095)*((loop*.38+track*.17+filigree*.34*smoothstep(127.,236.,r))*sheen+star*.72);
        col+=uEdge*rim*.09;
      }
      col+=uGold*(loop*1.8+rim*.49+star*1.1)*(charged+.28*full);
      col+=uGold*track*.25*smoothstep(.04,.16,uProgress);
      gl_FragColor=vec4(col,1.);
    }`,
    light,
  ))
  mesh.position.z = -46
  return mesh
}

export function effects() {
  const root = new T.Group()
  const keris = makeKeris()
  const filaments = new T.Mesh(instances(5, 184, true), shader(ribbonVertex, ribbonFragment, light))
  const sparks = new T.Mesh(instances(1870), shader(sparkVertex, sparkFrag, light))
  const fire = flames(),
    bolts = lightning(),
    weave = mandala(),
    gate = portal()
  const pulse = burst()
  const kite = wau()
  const halo = seal()
  root.add(keris, filaments, fire, sparks, bolts, weave.group, gate, kite, halo)
  pulse.traverse((o) => (o.frustumCulled = false))
  root.traverse((o) => (o.frustumCulled = false))
  return {
    root,
    keris,
    pulse,
    detail(full: boolean) {
      sparks.geometry.instanceCount = full ? 1580 : 840
      weave.particles.instanceCount = full ? 9600 : 5800
    },
    select(spell: number) {
      kite.visible = spell === 4
      keris.visible = fire.visible = spell === 0
      bolts.visible = spell === 1
      weave.group.visible = spell === 2
      gate.visible = spell === 3
      filaments.visible = [0, 4, 5].includes(spell)
      filaments.geometry.instanceCount = [5, 0, 0, 0, 3, 4][spell]
    },
  }
}

// Keep short-lived motes in world coordinates so they lag behind a moving hand.
export function handTrail() {
  const g = new T.BufferGeometry()
  const num = 640
  const data = new T.BufferAttribute(new Float32Array(num * 3), 3).setUsage(T.DynamicDrawUsage)
  g.setAttribute('position', data)
  g.setAttribute(
    'seed',
    new T.BufferAttribute(
      Float32Array.from({ length: num * 3 }, () => Math.random()),
      3,
    ),
  )
  const trail = new T.Points(
    g,
    shader(
      `
    attribute vec3 seed;
    varying vec3 tint;
    void main(){
      float age=(uTime-position.z)*1.28;
      float t=age*(1.+seed.z);
      vec2 p=position.xy+vec2((seed.x-.5)*119.,(seed.y-.36)*164.)*t;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,0.,1.);
      gl_PointSize=(4.+10.*seed.z)*uPixel*sat(1.-t);
      tint=mix(uEdge,uGold,seed.y)*sat(1.-t)*step(.001,position.z);
    }`,
      `
    varying vec3 tint;
    void main(){
      float d=length(gl_PointCoord-.5);
      gl_FragColor=vec4(tint*(exp(-d*14.)*3.+exp(-d*6.)),1.);
    }
  `,
      light,
    ),
  )
  trail.frustumCulled = false
  const prev = new T.Vector2()
  let cursor = 0
  return {
    trail,
    clear(aim: T.Vector2) {
      data.array.fill(0)
      data.needsUpdate = true
      prev.copy(aim)
    },
    update(aim: T.Vector2, time: number, moving: boolean) {
      const count = moving ? Math.min(68, Math.floor(prev.distanceTo(aim) * 0.74)) : 0
      for (let i = 0; i < count; i++) {
        const t = Math.random()
        data.setXYZ(cursor, prev.x + (aim.x - prev.x) * t, prev.y + (aim.y - prev.y) * t, time)
        cursor = (cursor + 1) % num
      }
      if (count) data.needsUpdate = true
      prev.copy(aim)
    },
  }
}
