import * as T from 'three'
import { batchDetails, shader } from './common'

const normalVertex = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal, vPos;
  void main(){
    vNormal = normalMatrix*normal;
    vUv = uv;
    vPos = position;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`

const metal = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal, vPos;
  void main(){
    vec3 n=normalize(vNormal);
    if(!gl_FrontFacing)n=-n;
    vec2 p=vPos.xy;
    float grain=texture2D(uNoise,p/67.).r;
    float details=noiseAt(p*.006);
    float band = sin(n.x*9.+n.y*8.+details*1.6+sin(uFlow)*.55);
    float shine=pow(sat(band),9.);
    vec3 c=vec3(.71,.277,.037)*(.08+.27*band+.5*details);
    c+=vec3(1.,.67,.24)*shine*1.53;
    c+=uGold*(1.-abs(n.z))*(.74+uCharge);
    c*=.38+grain;
    c+=vec3(.054,.009,.001);
    gl_FragColor=vec4(c,1.);
  }
`

const blade = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal, vPos;
  void main(){
    float y=vUv.y;
    float x=vUv.x*2.-1.;
    float d=abs(x);
    float t=uFlow;
    float damask=noiseAt(vec2(x*.27,y*.94));
    float fold=sin(10.*damask+5.*x+10.*y);
    float etch=sin(38.*x+fold*3.2+sin(34.*y+damask*9.)*1.3);
    vec3 n=normalize(vNormal);
    float glint=.5+.5*sin(n.x*12.+n.y*13.+sin(t*1.2)+y*8.);
    float line=smoothstep(.89,1.,etch)*(.7+.3*fold);
    float spine=exp(-d*14.);
    vec3 dark=vec3(.017,.008,.001)+uEdge*.026;
    vec3 gold=vec3(.82,.35,.043);
    vec3 c=mix(dark,gold,sq(glint)*.83)*(.5+.37*fold+.42*damask);
    c+=gold*(line*.37+spine*1.53);
    c+=vec3(1.,.79,.41)*pow(glint,9.)*sq(d)*1.7;
    float edge=smoothstep(.77,.96,d);
    c+=edge*vec3(1.,.66,.15)*1.7;
    c+=uGold*(.05+uCharge*.61+uFlash)*(.15+line+d);
    c+=vec3(1.,.74,.36)*(smoothstep(.96,.999,d)*2.+smoothstep(.91,1.,y)*2.7);
    gl_FragColor=vec4(c,1.);
  }
`

function waveGeometry() {
  const positions: number[] = [],
    uv: number[] = [],
    faces: number[] = []
  const steps = 184,
    across = 44
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const width = (23.2 + 10 * Math.exp(-t * 33) - 8 * t) * Math.pow(1 - t, 0.42) * Math.min(1, (1 - t) * 8)
    const sway = Math.sin(t * 24.2 - 0.37) * 11 * Math.pow(1 - t, 0.34)
    for (let j = 0; j <= across; j++) {
      const x = (j / across) * 2 - 1
      const depth = (1 - Math.abs(x)) * 0.39 + 0.045 * Math.sin(Math.abs(x) * 10)
      positions.push(sway + x * width, -69 + t * 281, depth * width)
      uv.push(j / across, t)
      const k = i * (across + 1) + j
      if (i * j) faces.push(k - across - 2, k - across - 1, k, k - across - 2, k, k - 1)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(faces)
  g.computeVertexNormals()
  return g
}

export function makeKeris() {
  const root = new T.Group()
  const gilt = shader(normalVertex, metal, { side: T.DoubleSide })
  const ember = new T.MeshBasicMaterial({ color: new T.Color(4, 1.4, 0.14) })
  function add(g: T.BufferGeometry, x = 0, y = 0, z = 0, mat: T.Material = gilt) {
    const obj = new T.Mesh(g, mat)
    obj.position.set(x, y, z)
    root.add(obj)
    return obj
  }
  add(waveGeometry(), 0, 0, 0, shader(normalVertex, blade, { side: T.DoubleSide }))

  // Ornamental gold scrolls and raised inlays.
  function curl(points: number[][], w: number, mat: T.Material = gilt) {
    const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(p[0], p[1], p[2])))
    add(new T.TubeGeometry(path, 32, w, 7, false), 0, 0, 0, mat)
  }
  const shape = new T.Shape()
  shape.moveTo(-2, -81)
  shape.bezierCurveTo(-18, -72, -48, -78, -67, -53)
  shape.bezierCurveTo(-44, -63, -34, -50, -24, -38)
  shape.bezierCurveTo(-20, -49, -20, -53, -11, -54)
  shape.lineTo(9, -54)
  shape.quadraticCurveTo(21, -47, 20, -35)
  shape.bezierCurveTo(31, -54, 27, -59, 47, -61)
  shape.quadraticCurveTo(38, -73, -2, -81)
  add(
    new T.ExtrudeGeometry(shape, { bevelSize: 1.7, bevelThickness: 2, depth: 7, bevelSegments: 4 }),
    0,
    0,
    -3,
  )
  for (const s of [-1, 1]) {
    const ext = s < 0 ? 1.27 : 1
    curl(
      [
        [0, -73, 6],
        [s * 25, -66, 7],
        [s * 35 * ext, -65, 6],
        [s * 47 * ext, -59, 4],
      ],
      1.7,
    )
    curl(
      [
        [s * 7, -68, 8],
        [s * 24, -60, 7],
        [s * 18, -53, 8],
        [s * 14, -59, 9],
        [s * 18, -60, 9],
      ],
      1.75,
    )
    curl(
      [
        [s * 7, -68, 9],
        [s * 11, -53, 10],
        [s * 20, -42, 7],
      ],
      1.1,
    )
    for (let j = 0; j < 6; j++) add(new T.SphereGeometry(1.8, 10, 6), s * (10 + j * 4), -71 + j * 1.07, 7)
  }
  add(new T.OctahedronGeometry(7), 0, -66, 11, ember).scale.set(0.76, 1.25, 0.6)
  const profile = [
    [0, -166],
    [10, -164],
    [13, -155],
    [9, -140],
    [8, -124],
    [9, -109],
    [13, -101],
    [14, -93],
    [17, -89],
    [16, -84],
    [22, -80],
    [19, -77],
    [17, -75],
    [0, -73],
  ]
  add(
    new T.LatheGeometry(
      profile.map(([x, y]) => new T.Vector2(x, y)),
      24,
    ),
  )
  for (let i = 0; i < 12; i++) {
    const r = i < 5 ? [19, 16, 14, 16, 14][i] : 10 - i * 0.1
    const ring = add(new T.TorusGeometry(r, i < 5 ? 2.15 : 1.25, 8, 36), 0, -79 - 5.5 * i)
    ring.rotation.x = Math.PI / 2 + (i > 4 ? 0.34 : 0)
    if (i > 4) ring.rotation.y = 0.32
  }
  curl(
    [
      [0, -133, 0],
      [-4, -151, 0],
      [-1, -164, 1],
      [18, -168, 0],
      [34, -161, 0],
      [31, -151, 0],
    ],
    10.2,
  )
  curl(
    [
      [-11, -145, 1],
      [-16, -157, 0],
      [-11, -171, 3],
      [12, -179, 1],
      [34, -169, 0],
      [40, -154, 0],
      [31, -144, 0],
      [28, -151, 3],
    ],
    3.1,
  )
  curl(
    [
      [-5, -141, 9],
      [-4, -157, 11],
      [4, -166, 11],
      [23, -165, 10],
      [33, -157, 11],
      [29, -151, 11],
      [23, -155, 11],
      [26, -160, 11],
    ],
    2.1,
  )
  for (let j = 0; j < 8; j++) add(new T.SphereGeometry(2.3, 10, 6), j * 3.2, -170 + Math.sin(j * 0.53) * 3, 9)
  add(new T.SphereGeometry(3.6), 14, -162, 10, ember)
  batchDetails(root, gilt)
  return root
}
