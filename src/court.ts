import * as T from 'three'
import { shader } from './common'

const fragment = /* glsl */ `
varying vec2 vUv;
uniform sampler2D uSky, uCourt;

vec3 scenery(vec2 p, float lod) {
  float width = clamp(uWidth, 1060., 2250.);
  vec2 q = vec2(p.x*width/uWidth,450.-p.y);
  float skyX = p.x+max(0.,268.-uWidth*.285);
  vec2 uvSky = vec2(0.5,1.)+vec2(skyX,-q.y)/vec2(2400.,560.) + uLook*.002;
  vec2 uvCourt = vec2(0.5,1.)+vec2(q.x,-q.y)/vec2(2400.,560.) + uLook*vec2(.006,.004);
  vec4 temple = textureLod(uCourt,uvCourt,lod);
  vec3 sky=textureLod(uSky,uvSky,lod).rgb;
  vec2 moon=vec2(skyX-268.,p.y-276.);
  vec2 mistUV=p*vec2(.0009,.0028)+vec2(-uTime*.008,0.);
  float cloud=noiseAt(mistUV+uLook*.006);
  float moonlight=aura(moon/131.);
  float lunarDisc=1.-smoothstep(31.,38.,length(moon));
  vec3 lunar=sky;
  sky*=vec3(.87,1.,1.09)*(.89+.18*cloud);
  sky+=vec3(.085,.15,.19)*moonlight*(.32+cloud);
  sky=mix(sky,lunar*vec3(.95,.95,.98),lunarDisc);
  // Cold light catches the ridges. Each bank of interior lights breathes
  // at a slightly different rate, also in the reflected image.
  float windowLight=smoothstep(.42,.96,temple.r);
  float pulse=sin(uTime*2.9+floor(q.x/65.)*3.7);
  temple.rgb*=mix(vec3(1.,1.23,1.38),vec3(1.,.96,.88)*(1.+pulse*.035),windowLight);
  vec3 c=mix(sky,temple.rgb,temple.a);
  // Preserve the deep blues and warm, high-intensity lantern highlights.
  vec3 col=c*c*.48+c*.055;
  col+=pow(c,vec3(6.))*1.4;
  float veil=exp(-sq((p.y-14.-45.*cloud)/73.))*(.25+cloud);
  col+=vec3(.009,.024,.058)*veil;
  col+=vec3(.16,.063,.023)*windowLight*temple.a;
  if(lod<1.){
    vec2 star=vec2(skyX,p.y)/47.;
    vec2 id=floor(star);
    vec2 jitter=fract(textureLod(uNoise,id*.137,0.).rg*13.21);
    float dist=length(fract(star)-(.12+jitter*.76));
    float twinkle=pow(sat(sin(jitter.x*81.+id.y*13.+uTime*1.42)),5.);
    col+=vec3(.5,.73,1.)*twinkle*exp(-dist*54.)*(1.-temple.a)*smoothstep(110.,287.,p.y);
    col+=vec3(.029,.091,.15)*moonlight*cloud*(1.-temple.a);
  }
  return col;
}

vec3 terrace(vec2 p) {
  // Intersect each view ray with the stone plane, in courtyard coordinates.
  float depth = 202./(26.-p.y);
  vec2 stone=vec2(p.x*depth,1100.*(1.-depth))+vec2(16.*uLook.x,4.*uLook.y);
  vec2 grain=texture2D(uNoise,stone*.0015).rg-.5;
  vec2 n=texture2D(uNoise,stone*.0005).gr-.5;
  float gloss=noiseAt(stone*.00085);
  vec2 micro=texture2D(uNoise,stone*.0041).rg-.5;
  float wet=smoothstep(.28,.69,gloss+n.y*.29);
  vec3 normal=normalize(vec3(grain+micro*.58,1.5+wet));
  vec2 offset=(grain+.66*n+.21*micro)*(1.13-.53*wet);
  vec2 tile=stone/vec2(244.,187.)+offset*.009;
  tile.x+=floor(tile.y)*.5;
  vec2 seam=abs(fract(tile)-.5);
  float joint=max(seam.x,seam.y);
  float grout=smoothstep(.486,.498,joint);
  float bevel=smoothstep(.468,.487,joint)*(1.-grout);
  float slab=textureLod(uNoise,(floor(tile)+.5)*.123,1.).g;
  vec2 reflection=vec2(p.x,-168.-p.y)+offset*vec2(41.,264.);
  vec3 col=scenery(reflection,3.25+gloss*1.5);
  col=col*(.09+wet*.34)+vec3(.009,.015,.035)*(.57+grain.x+slab);
  vec2 moon=vec2(268.-max(0.,268.-uWidth*.285),-360.);
  vec2 stretch=(p-moon+offset*vec2(127.,178.))/vec2(88.,280.);
  col+=vec3(.024,.068,.145)*aura(stretch)*(.42+wet)*sq(.82+normal.y*2.);
  col*=.84+.34*slab;
  float hot = exp(-abs(p.x-uAim.x+offset.x*125.)/91.);
  float shade = .45+.55*noiseAt(stone*.003);
  float radius=length(stone);
  float flame=exp(-abs(p.x-uAim.x+offset.y*70.)/24.);
  float glint = sq(.58+offset.y+offset.x*.55);
  float power=(.75+.5*uCharge+uFlash)*(.93+.07*sin(6.*uTime));
  col+=uGold*(hot*.67+flame*.7)*glint*power*exp(-abs(p.y+177.)/189.);
  col+=uEdge*exp(-radius*.004)*.14;
  float spec=pow(sat(dot(normal,normalize(vec3((uAim.x-p.x)*.0007,.07,1.)))),52.);
  col+=uGold*hot*spec*(.21+.54*wet)*power;
  col+=bevel*(vec3(.011,.018,.032)+uGold*hot*.095)*(1.+grain.x);
  col*=1.-.84*grout;
  float weave=texture2D(uWeave,stone/818.+.5).r;
  float strength=.62*weave*shade*(1.-.5*grout);
  col=mix(col,col*.43+vec3(.19,.095,.027)*depth+uGold*(.36+hot+glint+uFlash),strength);
  float rim=exp(-abs(radius-388.)*.039);
  col+=uGold*(rim*(.022+.14*weave)+weave*spec*.16)*power;
  float echo=length(stone-vec2(uImpact.x,0.))-700.*sqrt(uAge);
  col+=uGold*exp(-abs(echo)*.049)*max(0.,1.-uAge)*.59;
  col+=vec3(.018,.024,.048)*exp(-sq((p.y+84.)/16.));
  if(uWidth>1000.) {
    float x=abs(p.x+uLook.x*22.8)-uLampX*1.0849;
    float y=p.y+183.+uLook.y*8.68;
    col*=1.-.93*exp(-sq(x/58.)-sq(y/10.));
    col*=1.-.51*exp(-sq(x/76.)-sq((y+10.)/29.));
    float c=sq(.65+offset.x*.82+offset.y);
    float refl=exp(-abs(x+offset.y*51.)/29.-abs(y+104.)/91.)*c;
    float pool=aura(vec2(x/114.,y/44.))*(.41+.44*c);
    float flameLight=.96+.09*sin(uTime*8.+sign(p.x)*1.6);
    col+=vec3(1.,.285,.028)*(pool*.19+refl*1.62*smoothstep(0.,23.,-y))*flameLight*(1.-.75*grout);
  }
  return col;
}

void main(){
  vec2 p=(vUv-.5)*vec2(uWidth,900.)/uZoom+uOrigin;
  vec2 q=(p-uAim)/uScale;
  float r=length(q);
  float a=atan(q.y,q.x);
  vec2 uv=p;
  float shock=max(0.,1.-uAge);
  vec2 delta=(p-uImpact)/uScale;
  float distanceToCast=length(delta);
  uv+=delta/(distanceToCast+1.)*exp(-sq((distanceToCast-(.86+uPower*.48)*518.*sqrt(uAge))/29.))*38.*shock;
  if(uSpell==3 || uSpell==5) {
    float radius=uSpell==3 ? 173. : 129.;
    float mass=exp(-abs(radius-r)*.018);
    vec2 warp=spin(mass*(.34+.16*sin(uFlow)))*q;
    uv+=uScale*(warp-q+warp*mass*(uSpell==3 ? .36 : -1.14));
  }
  vec3 c=uv.y < -81. ? terrace(uv) : scenery(uv,0.);
  c*=1.-.49*smoothstep(.33,.71,length(vUv-.5));
  float haze=exp(-sq(r/186.));
  c*=1.-.86*haze;
  c+=uEdge*haze*(.051+uCharge*.1+.28*uFlash);
  if(uSpell==3 && r<172.) {
    float cloud=noiseAt(spin(.26*uFlow+r*.004)*q/226.+uTime*.055);
    vec3 portal=vec3(.004,.002,.028)+uGold*pow(cloud,3.)*.52;
    portal+=uEdge*sq(r/179.)*(.32+cloud*.6);
    vec2 windowUV=vec2(.732,.40)+q*vec2(.0007,.0015);
    windowUV.x+=sin(q.y*.038+uFlow)*.004*cloud;
    vec4 building=textureLod(uCourt,windowUV,1.);
    float silhouette=building.a*(1.-smoothstep(95.,173.,r));
    portal=mix(portal,building.rgb*vec3(.37,.32,.67),.61*silhouette);
    c=mix(c,portal,.98);
  }
  if(uSpell==1){
    // A turquoise core and narrow corona light the banks of cloud at each fork.
    float arc=noiseAt(vec2(a/TAU+.5,r*.006)+vec2(0.,floor(uFlow*9.)*.22));
    float voltage=.4+.6*sq(sin(uFlow*14.));
    float shell=abs(r-39.-arc*13.-uCharge*18.);
    c+=uGold*(exp(-r*.037)*1.96+exp(-shell*.27)*arc*voltage);
    c+=uEdge*exp(-shell*.068)*arc*.59;
    c+=vec3(.58,1.,.96)*exp(-r*.11)*4.;
    c+=uGold*(.03*voltage+.13*uFlash)*smoothstep(65.,321.,p.y)*arc;
  }
  if(uSpell==2){
    c*=.14+.86*smoothstep(111.,240.,r);
    c+=uGold*(.018*haze+2.*exp(-r*.099));
  }
  if(uSpell==5){
    float rad=124.+6.*sin(uFlow)+11.*uCharge;
    float d=r-rad;
    float fire=noiseAt(q*.003+vec2(sin(a-uFlow),cos(a-uFlow))*.19);
    c+=uGold*exp(-abs(d)*.031)*(.45+fire)+uEdge*fire*exp(-abs(d)*.011);
    c+=vec3(1.,.74,.22)*exp(-abs(d)*.28)*2.;
    c=mix(vec3(.0007,.00035,.0015)+uEdge*.022*pow(r/rad,9.),c,smoothstep(-4.,2.,d));
  }
  gl_FragColor=vec4(c,1.);
}
`
export function courtyard() {
  const mat = shader(
    `
    varying vec2 vUv;
    void main(){
      vUv=uv;
      gl_Position=vec4(position.xy,1.,1.);
    }
  `,
    fragment,
    { depthWrite: false, depthTest: false },
  )
  const bg = new T.Mesh(new T.PlaneGeometry(2, 2), mat)
  bg.renderOrder = -100
  bg.frustumCulled = false
  return bg
}
