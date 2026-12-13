import * as T from 'three'
import { shader } from './common'

// Draw the gold thread once, in textile space. The same eight-petal bunga
// and rows of pucuk rebung are carried into the wind spell's kite.
function flower(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(r / 50, r / 50)
  const petal = new Path2D('M0 -49 L6 -36 L6 -30 L12 -24 L0 -8 L-12 -24 L-6 -30 L-6 -36 Z')
  const vein = new Path2D('M0 -36 L4 -25 L0 -14 L-4 -25 Z')
  ctx.lineWidth = 2
  for (let i = 0; i < 8; i++) {
    ctx.stroke(petal)
    ctx.fill(vein)
    ctx.rotate(Math.PI / 4)
  }
  ctx.fillRect(-5, -5, 10, 10)
  ctx.restore()
}
function textile(kite: boolean) {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  canvas.width = 512
  canvas.height = kite ? 512 : 1536
  ctx.scale(4, 4)
  ctx.fillStyle = ctx.strokeStyle = '#fff'
  if (kite) {
    const outline = new Path2D('M64 7 Q74 29 95 32 Q115 37 125 59 Q93 48 73 69 L68 78 Q88 101 109 76 Q104 105 70 109 L64 124 L58 109 Q24 105 19 76 Q40 101 60 78 L55 69 Q35 48 3 59 Q13 37 33 32 Q54 29 64 7 Z')
    ctx.fillStyle = '#29456b'
    ctx.fill(outline)
    ctx.lineWidth = 1.4
    ctx.stroke(outline)
    ctx.clip(outline)
    ctx.fillStyle = '#fff'
    flower(ctx, 64, 48, 26)
    ctx.lineWidth = 0.75
    for (const sign of [-1, 1]) {
      ctx.save()
      ctx.translate(64, 0)
      ctx.scale(sign, 1)
      ctx.stroke(new Path2D('M0 8 L0 123 M0 24 Q13 42 29 37 Q47 38 58 55 Q27 42 4 76 M0 81 Q24 105 44 81 Q28 112 0 104'))
      flower(ctx, 31, 44, 7)
      flower(ctx, 8, 97, 7)
      ctx.restore()
    }
  } else {
    // A pointed panel with a pair of narrow brocade borders.
    ctx.fillStyle = '#8a1226'
    const panel = new Path2D('M4 0 H124 V298 L64 348 L4 298 Z')
    ctx.fill(panel)
    // Gold cap, cords and fine fringe follow the same displacement as the cloth.
    ctx.fillStyle = '#fcca68'
    ctx.beginPath()
    ctx.arc(64, 350, 3.4, 0, 2 * Math.PI)
    ctx.fill()
    for (let i = -4; i <= 4; i++) {
      ctx.beginPath()
      ctx.moveTo(64, 351)
      ctx.lineTo(64 + 1.4 * i, 377 - Math.abs(i))
      ctx.stroke()
    }
    ctx.clip(panel)
    ctx.strokeStyle = ctx.fillStyle = '#fcca68'
    for (let y = 7; y < 330; y += 15) {
      for (let x = 18 + (y % 2) * 7; x < 115; x += 15) {
        ctx.fillStyle = '#b04935'
        ctx.fillRect(x - 1.5, y - 1.5, 3, 3)
      }
    }
    ctx.fillStyle = '#fcca68'
    for (const d of [6, 9, 15, 17, 111, 113, 119, 122]) ctx.fillRect(d, 0, 1.3, 317)
    for (let i = 0; i < 39; i++) {
      for (const x of [12.5, 116.5]) {
        ctx.save()
        ctx.translate(x, i * 8)
        ctx.rotate(Math.PI / 4)
        ctx.fillRect(-1.8, -1.8, 3.6, 3.6)
        ctx.restore()
      }
    }
    for (const y of [8, 14, 19, 44, 48, 265, 270, 295]) ctx.fillRect(4, y, 120, 1.7)
    for (let i = 0; i < 5; i++) {
      const x = 24 + i * 20
      flower(ctx, x, 32, 9)
      flower(ctx, x, 282, 9)
      for (const sign of [-1, 1]) {
        ctx.save()
        ctx.translate(x, sign === 1 ? 49 : 265)
        ctx.scale(1, sign)
        ctx.lineWidth = 1.5
        ctx.stroke(new Path2D('M-10 0 L0 38 L10 0 M-6 0 L0 21 L6 0'))
        ctx.fill(new Path2D('M0 27 L4 34 L0 47 L-4 34 Z'))
        ctx.restore()
      }
    }
    ctx.lineWidth = 1.6
    ctx.stroke(new Path2D('M64 85 L108 157 L64 229 L20 157 Z M64 100 L102 157 L64 214 L26 157 Z'))
    flower(ctx, 64, 157, 46)
    flower(ctx, 64, 315, 16)
    for (const y of [286, 292, 297]) {
      ctx.beginPath()
      ctx.moveTo(4, y)
      ctx.lineTo(64, y + 50)
      ctx.lineTo(124, y)
      ctx.stroke()
    }
  }
  const map = new T.CanvasTexture(canvas)
  map.anisotropy = 4
  return map
}

export function standards() {
  const group = new T.Group()
  const cloth = shader(
    `
    varying vec2 vUv;
    varying float vFold;
    void main(){
      vUv=uv;
      float side=sign(modelMatrix[3].x);
      float y=1.-uv.y;
      float phase=uv.x*18.+y*3.+sin(uTime*1.4+side*2.+y*4.)*y*1.7;
      vFold=sin(phase)*.7+sin(phase*1.72)*.27;
      vec3 p=position;
      p.z+=vFold*5.;
      p.x+=y*y*(sin(uTime*1.58+y*3.+side)*8.-side*6.);
      p.y+=y*(sin(phase)*2.+sin(uTime*1.3+uv.x*3.)*4.);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
    `
    varying vec2 vUv;
    varying float vFold;
    uniform sampler2D panel;
    void main(){
      vec4 brocade=texture2D(panel,vUv);
      if(brocade.a<.45) discard;
      float thread=texture2D(uNoise,vUv*vec2(2.,7.)).r;
      float gold=smoothstep(.12,.71,brocade.g);
      float light=.55+.28*vFold+.38*thread;
      vec3 silk=vec3(.17,.002,.013)*light*light+vec3(.005,.004,.019);
      vec3 c=mix(silk,vec3(.84,.41,.08)*light*(.64+.42*vFold),gold);
      c*=.38+.52*sin(PI*(.92-vUv.y*.85));
      c+=vec3(.015,.022,.056)*pow(sat(.5+.5*vFold),5.);
      c+=vec3(.31,.067,.004)*exp(-vUv.y*4.)*(.31+gold);
      c+=uGold*(uFlash*.25+uCharge*.05)*(.25+gold);
      gl_FragColor=vec4(c,1.);
    }`,
    { side: T.DoubleSide },
  )
  cloth.uniforms = { ...cloth.uniforms, panel: { value: textile(false) } }
  const brass = shader(
    `
    varying vec3 vNormal;
    void main(){
      vNormal=normalMatrix*normal;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    `
    varying vec3 vNormal;
    void main(){
      float top=sat(vNormal.y*.7+.45);
      vec3 c=mix(vec3(.064,.019,.002),vec3(.75,.39,.105),top);
      c+=vec3(.88,.58,.27)*exp(-sq((vNormal.y-.25)*4.));
      gl_FragColor=vec4(c,1.);
    }`,
  )
  const standard = new T.Group()
  const clothMesh = new T.Mesh(new T.PlaneGeometry(113, 339, 48, 28), cloth)
  clothMesh.position.y = 135
  const bar = new T.Mesh(new T.CylinderGeometry(3.1, 3.1, 256, 12), brass)
  bar.rotation.z = Math.PI / 2
  bar.position.set(-59, 304, 5)
  const end = new T.Mesh(new T.OctahedronGeometry(6), brass)
  end.scale.x = 1.75
  end.position.set(69, 304, 5)
  standard.add(clothMesh, bar, end)
  const other = standard.clone()
  other.scale.x = -1
  group.add(standard, other)
  return group
}

export function wau() {
  const mat = shader(
    `
    varying vec2 vUv;
    void main(){
      vUv=uv;
      vec3 p=position;
      p.z+=32.*sin(uv.x*PI)+14.*cos(uv.y*PI+uFlow*2.);
      p.xy=spin(.31*sin(uFlow*1.42)-.16)*p.xy;
      p.y+=13.*sin(uFlow*2.2);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
    `
    varying vec2 vUv;
    uniform sampler2D panel;
    void main(){
      vec4 thread=texture2D(panel,vUv);
      if(thread.a<.45)discard;
      float glint=pow(sat(cos(13.*vUv.x+uFlow*2.7)),9.);
      vec3 c=vec3(.009,.04,.118)+uEdge*.19*noiseAt(vUv);
      c+=vec3(1.,.68,.21)*(1.+glint+uCharge)*smoothstep(.24,.85,thread.r);
      gl_FragColor=vec4(c,1.);
    }`,
  )
  mat.uniforms = { ...mat.uniforms, panel: { value: textile(true) } }
  return new T.Mesh(new T.PlaneGeometry(243, 243, 30, 16), mat)
}
