import * as T from 'three'
import { basicVertex, batchDetails, light, shader } from './common'

// The oil lamps sit closer to the viewer than the pavilion windows.
export function lamps() {
  const bronze = shader(
    `
    varying vec3 vN;
    varying vec2 vUV;
    void main(){
      vN=normalMatrix*normal;vUV=uv;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }
  `,
    `
    varying vec3 vN;
    varying vec2 vUV;
    void main(){
      vec3 grain=texture2D(uNoise,vUV*3.).rgb-.5;
      vec3 n=normalize(vN+grain*.17);
      float patina=texture2D(uNoise,vUV*2.).r;
      float roughness=.34+patina*.54;
      float fresnel=pow(1.-abs(n.z),3.);
      float moon=pow(sat(dot(n,normalize(vec3(.42,.69,.8)))),38./roughness);
      float sheen=pow(sat(dot(n,normalize(vec3(-.52,.42,.81)))),18./roughness);
      float gilt=.68+.4*pow(abs(sin(vUV.x*94.25)),6.);
      float spec=pow(sat(abs(n.x)*1.08),6.)*.23+pow(abs(n.y),15.)*.74;
      float facing=pow(sat(n.y),5.)*.7;
      vec3 c=vec3(.008,.009,.023)+vec3(.23,.071,.012)*(spec+facing)*gilt*patina;
      c+=vec3(1.,.29,.032)*(spec+.08)*pow(vUV.y,4.)*gilt;
      c+=uGold*.11*spec;
      c+=vec3(.15,.21,.31)*(moon*1.45+fresnel*.38);
      c+=vec3(.94,.44,.067)*(sheen+.14*fresnel)*gilt;
      c+=vec3(.09,.039,.008)*gilt*(.3+.7*patina);
      gl_FragColor=vec4(c,1.);
    }
  `,
    { side: T.DoubleSide },
  )
  const oil = new T.Group()
  const profile = [
    [0, 0],
    [42, 0],
    [42, 7],
    [38, 10],
    [38, 14],
    [29, 15],
    [27, 20],
    [21, 22],
    [18, 39],
    [24, 42],
    [24, 46],
    [16, 48],
    [11, 52],
    [18, 55],
    [20, 58],
    [31, 62],
    [35, 67],
    [36, 71],
    [40, 73],
    [39, 76],
    [35, 76],
    [26, 70],
    [0, 70],
  ]
  const pot = new T.Mesh(
    new T.LatheGeometry(
      profile.map(([x, y]) => new T.Vector2(x, y)),
      32,
    ),
    bronze,
  )
  oil.add(pot)
  const gold = new T.MeshBasicMaterial({ color: new T.Color(0.52, 0.16, 0.018) })
  for (const [r, y] of [
    [38, 11],
    [24, 43],
    [20, 58],
    [35, 68],
    [39, 75],
  ]) {
    const band = new T.Mesh(new T.TorusGeometry(r, 0.64, 5, 36), gold)
    band.rotation.x = Math.PI / 2
    band.position.y = y
    oil.add(band)
  }
  for (let i = 0; i < 14; i++) {
    const bead = new T.Mesh(new T.OctahedronGeometry(2.72), gold)
    const a = (i / 14) * Math.PI * 2
    bead.position.set(22 * Math.cos(a), 29, 22 * Math.sin(a))
    bead.scale.y = 2.25
    oil.add(bead)
  }
  batchDetails(oil, gold)
  const fire = new T.Mesh(
    new T.PlaneGeometry(218, 235),
    shader(
      basicVertex,
      `
    varying vec2 vUv;
    uniform mat4 modelMatrix;
    void main(){
      vec2 p=(vUv-.5)*vec2(218.,235.);
      float t=uTime*1.72+sign(modelMatrix[3].x)*1.6;
      float n=noiseAt(p/114.+vec2(0.,-t*.48));
      float f=.9+.18*sin(t*7.)+.12*sin(t*18.);
      float h=p.y+7.;
      float halo=sq(sat(1.-length(p)*.0094));
      vec3 c=vec3(1.,.21,.017)*(.26*halo+.51*aura(p*.056))*f*(1.-smoothstep(56.,108.,length(p)));
      float flicker=sin(7.*t+p.y*.093)*.11+n*.59-.31;
      float x=p.x-h*flicker;
      float d=length(vec2(x/(.58+n),max(h,0.)*.27));
      float flame=sat((12.-d+n*4.-h*.09)/9.)*smoothstep(-10.,2.,h);
      c+=vec3(1.,.24,.006)*(flame*1.45+exp(-abs(h+6.)/3.-sq(x/21.))*.9);
      c+=vec3(1.,.56,.106)*pow(flame,3.)*3.;
      c+=vec3(.52,.71,1.)*exp(-sq(x/5.8)-sq((h-2.)/7.));
      gl_FragColor=vec4(c,1.);
    }
  `,
      { ...light, depthTest: false },
    ),
  )
  fire.position.set(0, 92, 0)
  oil.add(fire)
  const group = new T.Group()
  group.add(oil, oil.clone())
  return group
}

export function ambientEmbers() {
  const g = new T.BufferGeometry()
  g.setAttribute(
    'position',
    new T.BufferAttribute(
      Float32Array.from({ length: 1650 }, () => Math.random()),
      3,
    ),
  )
  const embers = new T.Points(
    g,
    shader(
      `
    varying float vLight;
    void main(){
      float t=uTime;
      float life=fract(position.y+t*(.04+position.z*.04));
      vec3 p=vec3((position.x-.5)*uWidth+sin(t*.56+position.z*22.)*39.,
        -247.+life*(343.+position.x*177.)+sin(t+position.y*91.)*8.,
        (position.z-.5)*573.);
      p.xy-=uLook*position.z*22.;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      gl_PointSize=(2.+10.*pow(position.z,6.))*uPixel;
      vLight=sin(PI*life)*sq(.53+.47*cos(t*2.29+position.y*241.))*position.z;
    }
  `,
      `
    varying float vLight;
    void main(){
      vec2 p=gl_PointCoord-.5;
      float r=length(p);
      float f=exp(-r*8.)+exp(-r*24.)*3.;
      gl_FragColor=vec4(vec3(1.,.41,.057)*f*vLight*1.8,1.);
    }
  `,
      light,
    ),
  )
  embers.frustumCulled = false
  return embers
}
