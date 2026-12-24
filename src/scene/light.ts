import {MeshBuilder,ShaderMaterial,Vector3,Color3,DirectionalLight,HemisphericLight,ShadowGenerator,Scene,Color4} from '@babylonjs/core'

const rgb=(s:string)=>Color3.FromHexString(s)
const mix=(a:Color3,b:Color3,t:number)=>Color3.Lerp(a,b,t)
const clamp=(x:number)=>Math.min(1,Math.max(0,x))
const vertexSource=`precision highp float;
attribute vec3 position;
uniform mat4 worldViewProjection,world;
varying vec3 p;
void main(){p=(world*vec4(position,1.)).xyz;gl_Position=worldViewProjection*vec4(position,1.);}`
const shared=`precision highp float;
varying vec3 p;
uniform vec3 eye,sunlight,top,horizon;
uniform float seconds,night;
float h(vec2 p){return fract(sin(dot(p,vec2(41.12,289.61)))*43137.545);}
float n(vec2 p){vec2 i=floor(p);vec2 a=fract(p);a=a*a*(3.-2.*a);
return mix(mix(h(i),h(i+vec2(1,0)),a.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),a.x),a.y);}
float field(vec2 p){return .55*n(p)+.28*n(2.01*p)+.135*n(4.13*p)+.065*n(8.21*p);}
`
function material(scene:Scene,name:string,source:string) {
  const m=new ShaderMaterial(name,scene,{vertexSource,fragmentSource:shared+source},{attributes:['position'],uniforms:['world','worldViewProjection','eye','sunlight','top','horizon','seconds','night']})
  m.backFaceCulling=false
  return m
}
export function daylight(scene:Scene) {
  const hemi=new HemisphericLight('sky fill',new Vector3(-.15,1,.18),scene)
  const sun=new DirectionalLight('morning sun',new Vector3(-.67,-.8,.4),scene)
  sun.autoUpdateExtends=false; sun.autoCalcShadowZBounds=false
  sun.shadowMinZ=.5;sun.shadowMaxZ=133;sun.shadowFrustumSize=52
  const shadow=new ShadowGenerator(2048,sun)
  shadow.usePercentageCloserFiltering=true
  shadow.filteringQuality=ShadowGenerator.QUALITY_MEDIUM
  shadow.bias=.00038;shadow.normalBias=.021
  shadow.setDarkness(.06)
  const sky=MeshBuilder.CreateSphere('dawn',{diameter:450,segments:16},scene)
  sky.infiniteDistance=true;sky.isPickable=false;sky.applyFog=false
  const air=material(scene,'sky gradients',`
  void main(){
    vec3 dir=normalize(p-eye);
    vec3 c=mix(horizon,top,smoothstep(.0,1.,pow(max(0.,dir.y),.52)));
    float a=max(0.,dot(dir,sunlight));
    vec2 uv=dir.xz/(max(0.,dir.y)+.095)*2.4;
    float cloud=smoothstep(.49,.79,field(uv+vec2(seconds*.006,0.)))*smoothstep(.01,.18,dir.y);
    c=mix(c,mix(vec3(1.,.98,.946),vec3(.17,.23,.32),night),cloud*.8);
    c+=(pow(a,12.)*.21+pow(a,240.)*.43+smoothstep(.99952,.9998,a))*(1.-night)*vec3(1.,.84,.58);
    gl_FragColor=vec4(c,1.);
  }`)
  sky.material=air
  const water=MeshBuilder.CreateGround('江面',{width:27,height:169},scene)
  water.position.set(33,-1.15,0);water.isPickable=false
  const ripples=material(scene,'ripples',`
  void main(){
    vec2 uv=p.xz*vec2(1.1,3.4);
    float a=field(uv+seconds*vec2(.24,.42));
    float b=field(uv.yx*1.3-seconds*vec2(.5,.21));
    vec3 norm=normalize(vec3((a-.55)*.5,1.,(b-.52)*.47));
    vec3 d=normalize(p-eye);
    float fres=pow(1.-abs(dot(d,norm)),2.);
    vec3 base=mix(vec3(.18,.46,.48),vec3(.035,.119,.18),night);
    vec3 col=mix(base*(.73+.46*a),horizon,.66*fres+.14*b);
    col+=pow(max(0.,dot(reflect(d,norm),sunlight)),165.)*(1.-night)*vec3(1.,.86,.6);
    gl_FragColor=vec4(mix(col,horizon,smoothstep(40.,115.,distance(p,eye))*.86),1.);
  }`)
  water.material=ripples
  scene.fogMode=Scene.FOGMODE_EXP2
  let last=-1, prevWeather='',night=0
  function apply(minute:number,t:number,at:Vector3,eye:Vector3,weather:string){
    const rainy=weather.includes('雨')
    if(Math.floor(minute)!==last||weather!==prevWeather){
      last=Math.floor(minute);prevWeather=weather
      night=clamp((minute-1060)/125)
      const golden=clamp(1-Math.abs(minute-1080)/145)+.43*clamp((555-minute)/135)
      const dir=new Vector3(.79,Math.max(.16,Math.sin((minute-323)/867*Math.PI)*.68+.32),-.48+(minute-420)/1000).normalize()
      sun.direction=dir.negate()
      sun.diffuse=mix(rgb('#fff4de'),rgb('#ffb478'),golden)
      sun.intensity=(.93-.27*golden)*(1-night)*(rainy?.32:1)+.025
      hemi.diffuse=mix(rgb('#e3eeff'),rgb('#92b3e8'),night)
      hemi.groundColor=mix(rgb('#ceb69e'),rgb('#848697'),night)
      hemi.intensity=.74-.25*night
      const top=mix(mix(rgb(rainy?'#838f9b':'#438ec5'),rgb('#787fa6'),golden),rgb('#0e1932'),night)
      const horizon=mix(mix(rgb(rainy?'#bed1d9':'#d0e6ef'),rgb('#ffcf96'),golden),rgb('#3c5574'),night)
      scene.fogColor=horizon;scene.fogDensity=rainy?.025:.013
      scene.clearColor=new Color4(horizon.r,horizon.g,horizon.b,1)
      for(const m of [air,ripples])m.setVector3('sunlight',dir).setColor3('top',top).setColor3('horizon',horizon).setFloat('night',night)
    }
    sun.position.copyFrom(at).subtractInPlace(sun.direction.scale(67))
    for(const m of [air,ripples])m.setFloat('seconds',t).setVector3('eye',eye)
    return night
  }
  return {shadow,apply}
}
