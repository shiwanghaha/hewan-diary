import { Mesh, TransformNode, VertexData, type Scene, type ShadowGenerator } from '@babylonjs/core'
import { paint, StreetBatch, white, type Pt } from './streetGeometry'
import { shade } from './streetPaint'

const ink=0x17232a, rubber=0x202123, chrome=0xd0d5d4, green=0x117967, ice=0xe9eee4
const yellow=0xffbb39, red=0xde3023, tau=2*Math.PI
const road=-.049

// A bus, a sedan and its glasshouse can all be lofted across rounded horizontal sections.
// Extra profile coordinates describe the changing overhang, tumblehome and colour at each height.
type Section = [height:number,halfWidth:number,frontZ:number,backZ:number,radius:number,color:number]
class Panels {
  positions:number[]=[]
  colors:number[]=[]
  indices:number[]=[]
  face(color:number,...points:Pt[]) {
    const i=this.positions.length/3
    for(const v of points) {
      this.positions.push(...v)
      this.colors.push((color>>16)/255, (color>>8 & 255)/255, (color & 255)/255,1)
    }
    for(let n=2;n<points.length;n++) this.indices.push(i,i+n-1,i+n)
  }
  shell(rows:Section[]) {
    let lower:Pt[]=[]
    for(const [y,w,z0,z1,r,c] of rows) {
      const upper:Pt[]=[]
      for(let k=0;k<4;k++){
        const x=(k===0||k===3 ? 1:-1)*(w-r), z=k<2?z1-r:z0+r
        for(let t=0;t<=4;t++){
          const theta=(k+t/4)*Math.PI/2
          upper.push([x+r*Math.cos(theta),y,z+r*Math.sin(theta)])
        }
      }
      if(!lower.length) this.face(c,...[...upper].reverse())
      else upper.forEach((p,i)=>{
        const n=(i+1)%upper.length
        this.face(c,lower[i],lower[n],upper[n],p)
      })
      lower=upper
    }
    this.face(rows[rows.length-1][5],...lower)
  }
  bake(name:string,scene:Scene,shadow:ShadowGenerator,mat:StreetBatch) {
    const mesh=new Mesh(name,scene), data=new VertexData(), normals:number[]=[]
    VertexData.ComputeNormals(this.positions,this.indices,normals)
    data.positions=this.positions;data.normals=normals;data.indices=this.indices;data.colors=this.colors
    data.applyToMesh(mesh)
    mesh.material=mat.material;mesh.receiveShadows=true;mesh.isPickable=false
    shadow.addShadowCaster(mesh,false)
    return mesh
  }
}

function axle(b:StreetBatch, bus:boolean, track:number, r:number) {
  const tire=bus?.294:.228
  for(const s of [-1,1]) {
    function disk(depth:number,to:number,rr:number,color:number,rr2=rr) {
      b.rod([s*(track+depth),0,0],[s*(track+to),0,0],r*rr,color,r*rr2,24,true)
    }
    disk(-tire,-.04,1,rubber)
    disk(-.04,0,1,0x292a2b,.94)
    disk(0,.011,.94,0x151618,.79)
    disk(.012,.023,.71,chrome,.69)
    disk(.024,.026,.62,0x31363a)
    disk(.027,.03,.53,bus?0x8a9293:0x545958)
    disk(.032,.048,.225,bus?0x536064:chrome)
    disk(.049,.052,.124,ink)
    const n=bus?10:5
    for(let i=0;i<n;i++) {
      const a=tau*i/n
      const point=(f:number,d:number,da=0):Pt=>[s*(track+d),r*f*Math.cos(a+da),r*f*Math.sin(a+da)]
      if(bus) b.rod(point(.48,.032),point(.48,.038),r*.081,ink,r*.081,8,true)
      else for(const split of [-.17,.17]) b.rod(point(.17,.045),point(.65,.036,split),.019,chrome,.012,6)
      b.rod(point(.17,.049),point(.17,.054),r*.029,ice,r*.029,6,true)
    }
  }
}

function busBody(b:StreetBatch, shell:Panels, lights:StreetBatch, panels:StreetBatch) {
  const box=b.box.bind(b), rod=b.rod.bind(b)
  shell.shell([
    [.25,1.11,-4.86,4.85,.24,ink],[.32,1.21,-4.94,4.94,.23,green],
    [.48,1.23,-4.99,4.99,.26,0x13937e],[.79,1.23,-5,5,.25,green],
    [1.1,1.23,-5,5,.25,ice],[1.18,1.23,-5,5,.25,0x51b794],
    [1.31,1.23,-5,5,.25,ink],[2.76,1.23,-4.91,4.98,.23,0x182a30],
    [2.95,1.22,-4.89,4.95,.26,green],[3.02,1.15,-4.8,4.86,.28,ice]
  ])
  // Air conditioning, rear grille, windscreen gradient, dash and paired wipers.
  box(0,3.096,.8,1.79,.155,4.46,0xdbdfd9)
  for(let i=0;i<11;i++) box(0,3.18,-1.08+i*.124,1.55,.016,.061,0x6a7b7b)
  box(0,3.052,-3.01,1.02,.071,.7,chrome)
  box(0,1.934,4.995,2.03,1.18,.046,0x314750)
  for(let i=0;i<6;i++) box(0,.61+i*.067,5.008,1.38,.034,.025,ink)
  box(0,1.782,-5.012,2.12,1.475,.059,ink)
  b.quad([-1.022,1.106,-5.055],[2.044,0,0],[0,1.365,0],0x466572,undefined,.48,1.38)
  box(0,1.18,-5.064,2.04,.14,.014,0x203338)
  box(.36,1.9,-5.066,.031,1.13,.015,0x314d55)
  for(const x of [-.59,.4]){
    rod([x+.39,1.15,-5.086],[x-.24,1.49,-5.087],.013,ink)
    rod([x-.42,1.36,-5.091],[x+.16,1.59,-5.091],.022,ink)
  }
  box(0,2.678,-4.973,2.04,.374,.15,ink)
  panels.quad([-.967,2.523,-5.053],[1.934,0,0],[0,.31,0],white,[0,.75,1,1])
  panels.quad([.7,2.585,5.018],[-1.4,0,0],[0,.21,0],white,[0,.75,1,1])
  box(0,.593,-5.017,1.31,.185,.05,ink)
  for(let i=0;i<3;i++) box(0,.532+.057*i,-5.049,1.18,.014,.014,0x718484)
  box(0,.433,-5.055,.44,.138,.025,0xd5d75d)
  box(0,.92,-5.024,.7,.028,.026,chrome)
  b.rod([0,.923,-5.041],[0,.923,-5.067],.082,chrome,.072,18,true)
  b.rod([0,.923,-5.069],[0,.923,-5.077],.046,green,.046,18,true)
  for(const s of [-1,1]) {
    for(const z of [-3.18,2.86]) {
      b.rod([1.225*s,.455,z],[1.245*s,.455,z],.553,ink,.54,28,true)
      b.rod([1.245*s,.455,z],[1.255*s,.455,z],.508,0x0c1113,.508,28,true)
    }
    box(s*1.226,.461,.02,.02,.062,4.6,0x8be0b4)
    box(s*1.235,1.222,0,.016,.027,9.38,0x7c9194)
    for(let i=0;i<7;i++){
      const z=-4+i*1.334
      b.quad([1.235*s,1.356,z-.627*s],[0,0,1.254*s],[0,1.252,0],0x405961,undefined,.48,1.38)
      box(1.24*s,2.352,z,.024,.032,1.261,ink)
      box(1.24*s,2.487,z,.024,.258,.026,ink)
      if(i%2===0) lights.box(1.245*s,.977,z,.025,.047,.14,yellow)
    }
    for(const z of [-4,1.31]) if (s===-1) {
      box(1.255*s,1.51,z,.045,2.38,1.323,ink)
      for(const d of [-.308,.308]){
        box(1.284*s,1.519,z+d,.021,2.214,.533,0x324650)
        box(1.309*s,1.372,z+d,.024,.062,.53,0x9db9b5)
        box(1.312*s,1.631,z+d,.018,.134,.138,yellow)
      }
    }
    for(let i=0;i<9;i++) box(1.241*s,.49+i*.065,4.312,.022,.024,.73,0x254b45)
    box(1.239*s,2.847,0,.026,.035,9.37,0xa4e6c0)
    rod([1.04*s,2.7,-4.826],[1.42*s,2.6,-5.052],.039,ink)
    rod([1.42*s,2.6,-5.052],[1.42*s,2.4,-5.052],.032,ink)
    box(1.42*s,2.212,-5.051,.167,.433,.154,ink)
    box(1.42*s,2.227,-4.97,.131,.365,.017,0x859190)
    box(.868*s,.668,-5.002,.409,.265,.07,ink)
    lights.box(.87*s,.715,-5.043,.34,.057,.022,0xfff8ca)
    lights.box(.87*s,.594,-5.043,.26,.076,.022,0xf3faff)
    lights.box(1.02*s,.606,-5.048,.042,.113,.026,yellow)
    lights.box(.947*s,.808,5.005,.129,.486,.038,red)
    lights.box(.947*s,.907,5.027,.126,.079,.018,yellow)
    lights.box(1.005*s,2.772,-4.965,.099,.06,.041,yellow)
  }
}

function sedan(b:StreetBatch,shell:Panels,lights:StreetBatch,c:number) {
  const box=b.box.bind(b)
  shell.shell([
    [.18,.799,-2.101,2.156,.205,ink],[.255,.891,-2.227,2.258,.26,ink],
    [.426,.934,-2.276,2.282,.285,c],[.626,.935,-2.245,2.253,.316,c],
    [.715,.921,-2.08,2.209,.321,c],[.802,.899,-1.426,2.151,.355,c],
    [.851,.86,-1.241,1.918,.348,c]
  ])
  shell.shell([
    [.805,.858,-1.291,1.882,.23,chrome],[.852,.855,-1.283,1.82,.219,ink],
    [1.24,.737,-.697,1.291,.199,0x324855],[1.365,.695,-.47,1.117,.201,0x46616d],
    [1.4,.676,-.398,1.029,.204,ink],[1.45,.608,-.303,.972,.21,c],
    [1.466,.451,-.173,.811,.197,c]
  ])
  box(0,.447,-2.268,1.15,.184,.051,ink)
  for(let i=0;i<4;i++) box(0,.389+i*.038,-2.298,1.04,.011,.019,0x687779)
  box(0,.407,-2.312,.39,.113,.025,0x4871a4)
  box(0,.454,2.281,.398,.107,.025,0x426eab)
  box(0,.611,2.258,1.379,.032,.031,0x9c1d23)
  for(const s of [-1,1]){
    for(const z of [-1.423,1.466]) b.rod([.916*s,.324,z],[.947*s,.324,z],.385,0x191d21,.389,24,true)
    b.rod([.856*s,.851,.273],[.692*s,1.39,.245],.039,ink)
    b.rod([.821*s,.836,-1.131],[.649*s,1.391,-.328],.032,c)
    b.rod([.831*s,.839,1.679],[.659*s,1.38,.979],.061,c)
    b.rod([.86*s,.853,-.871],[1.029*s,.949,-.802],.031,ink)
    box(s*1.045,.956,-.825,.175,.103,.16,c)
    box(s*1.045,.957,-.739,.142,.069,.014,0x75858a)
    box(s*.937,.509,.01,.012,.43,.014,0x4a5558)
    box(s*.931,.28,.01,.021,.061,1.998,ink)
    for(const z of [-.122,.918]) box(.933*s,.691,z,.029,.031,.181,chrome)
    box(.675*s,.537,-2.218,.431,.118,.062,ink)
    lights.box(.677*s,.561,-2.258,.392,.035,.018,0xfff9d8)
    lights.box(.708*s,.507,-2.254,.259,.042,.014,0xe2f6ff)
    lights.box(.7*s,.614,2.236,.368,.085,.082,red)
    lights.box(.835*s,.544,2.18,.072,.109,.067,red)
    b.rod([.652*s,.255,2.205],[.652*s,.255,2.289],.042,chrome,.042,12,true)
  }
}

function stalls(scene:Scene,shadow:ShadowGenerator,signs:StreetBatch) {
  const b=new StreetBatch(scene,shadow,'drink-cart',{casts:true,shine:.1})
  const canopy=new Panels()
  for(const side of [-1,1]) {
    const x=side===1?-2:16, z=side===1?-9:23, tone=side===1?0xc45230:0x057065, cream=0xffefc6
    function box(a:number,y:number,h:number,w:number,height:number,d:number,c:number) {
      b.box(x+a*side,y,z+h*side,w,height,d,c)
    }
    box(0,.565,0,.766,.604,1.677,tone)
    box(0,.296,0,.806,.055,1.707,ink)
    box(0,.858,0,.899,.075,1.801,0x985630)
    box(0,.901,0,.88,.023,1.783,0xe4b178)
    for(const a of [-1,1]) {
      for(const h of [-1,1]){
        box(.375*a,.566,.831*h,.037,.537,.031,chrome)
        const wx=x+.332*a, wz=z+.687*h
        b.rod([wx-.039,.162,wz],[wx+.039,.162,wz],.162,rubber,.162,19,true)
        b.rod([wx-.047,.162,wz],[wx+.047,.162,wz],.113,chrome,.113,19,true)
        b.rod([wx-.054,.162,wz],[wx+.054,.162,wz],.052,ink,.052,10,true)
        b.rod([wx,.16,wz],[wx,.31,wz],.026,ink)
      }
      box(.386*a,.565,0,.014,.411,1.521,cream)
      box(.401*a,.576,0,.02,.36,1.444,tone)
    }
    signs.quad([x+.414*side,.397,z-.715*side],[0,0,1.43*side],[0,.354,0],white,[0,side>0?.5:.25,1,side>0?.75:.5])
    // Narrow segmented sunshade follows the exact cart footprint, including its valance.
    b.cylinder(x,1.727,z,.025,1.659,chrome)
    b.cylinder(x,2.57,z,.058,.072,tone)
    for(let i=0;i<16;i++) {
      const rim=(t:number,scale:number,y:number):Pt=>[x+.632*scale*Math.cos(t*tau/16),y,z+1.069*scale*Math.sin(t*tau/16)]
      const c=i%2?cream:tone
      const p=rim(i,1,2.153),q=rim(i+1,1,2.153)
      const m=rim(i,.55,2.426),n=rim(i+1,.55,2.426)
      canopy.face(c,m,n,[x,2.565,z])
      canopy.face(c,p,q,n,m)
      canopy.face(c,rim(i,1,2.025),rim(i+1,1,2.025),q,p)
      canopy.face(c,rim(i,1,2.025),rim(i+.5,.982,1.99),rim(i+1,1,2.025))
      b.rod([x,2.024,z],m,.006,chrome)
      b.rod(m,p,.008,cream)
    }
    // Cups, lids, sleeves, dispenser spouts, an upright menu and a wooden storage tray.
    for(let i=0;i<5;i++) for(let h=0;h<2;h++) {
      const a=x+side*(.16+.155*h),v=z+side*(-.018+i*.148)
      b.cylinder(a,1.002,v,.042,.172,(i+h)%2?0xffb437:0xe77a48,.063)
      b.cylinder(a,1.008,v,.054,.05,cream,.059)
      b.cylinder(a,1.095,v,.067,.019,white,.062)
      b.rod([a,1.09,v],[a+.025,1.213,v],.006,tone)
    }
    for(const h of [.332,.646]) {
      const a=x-.225*side,v=z+h*side
      b.cylinder(a,1.15,v,.132,.47,ice,.132,18)
      b.cylinder(a,1.16,v,.134,.264,tone,.134,18)
      b.cylinder(a,1.394,v,.144,.043,ink,.131)
      b.cylinder(a,1.423,v,.042,.032,chrome)
      b.rod([a,1.048,v],[a+side*.185,1.048,v],.021,chrome)
      box(-.042,1.047,h,.043,.085,.04,ink)
    }
    box(-.174,.989,-.535,.339,.147,.588,0xbf7737)
    for(let i=0;i<3;i++) for(const a of [-.241,-.093]){
      b.cylinder(x+a*side,1.081,z+side*(-.727+i*.191),.073,.081,0xffb827,.068)
      b.cylinder(x+a*side,1.134,z+side*(-.727+i*.191),.038,.027,0x61823f,.007)
    }
    box(.22,1.151,-.502,.057,.48,.531,0xa46031)
    signs.quad([x+.253*side,.943,z-.746*side],[0,0,.487*side],[0,.414,0],white,[0,0,.28,.25])
    for(const dz of [-1,1]) {
      const v=z+.779*dz
      b.cylinder(x,1.987,v,.008,.42,ink)
      b.cylinder(x,1.803,v,.091,.159,0xffc254,.109)
      b.cylinder(x,1.91,v,.056,.059,ink)
    }
  }
  b.flush()
  const cloth=new StreetBatch(scene,shadow,'awning-cloth')
  cloth.material.backFaceCulling=false
  cloth.material.twoSidedLighting=true
  canopy.bake('河湾 · 条纹遮阳伞',scene,shadow,cloth)
  signs.flush()
}

function graphics(scene:Scene) {
  return paint(scene,'route-and-stall',1024,1024,c=>{
    c.textAlign='center';c.textBaseline='middle'
    function text(value:string,x:number,y:number,size:number,color:string) {
      c.fillStyle=color
      c.font='bold '+size+'px "PingFang SC", "Microsoft YaHei", sans-serif'
      c.fillText(value,x,y)
    }
    c.fillStyle='#10181a';c.fillRect(0,0,1024,1024)
    text('37',174,130,200,'#ffba28')
    text('河 湾 路 口',642,97,117,'#ffbe25')
    text('H E W A N     R O A D',645,198,53,'#ffa724')
    c.fillStyle='#131612'
    for(let i=0;i<1024;i+=7)c.fillRect(i,0,1.7,254)
    for(let i=0;i<256;i+=7)c.fillRect(0,i,1024,1.7)
    for(const row of [1,2]){
      const y=256*row
      c.fillStyle=row===1?'#bd462a':'#09685d';c.fillRect(0,y,1024,256)
      text(row===1?'站 前 鲜 饮':'河 湾 冰 茶',512,y+105,139,'#fff1cd')
      text('鲜  柠  ·  手  作      /      F R E S H    T E A',512,y+210,39,'#ffda80')
    }
    text('鲜  饮',143,829,58,'#fff6d3')
    text('¥ 6 起',143,940,83,'#ffce52')
  })
}

export function buildTraffic(scene:Scene,shadow:ShadowGenerator) {
  const atlas=graphics(scene)
  stalls(scene,shadow,new StreetBatch(scene,shadow,'drink-signs',{texture:atlas,glow:.48}))
  const ao=shade(scene)
  function vehicle(name:string,dir:number,z:number,speed:number,c:number,bus=false) {
    const root=new TransformNode(name,scene)
    const x=dir<0?3.35:7.7
    root.position.set(x,road,z)
    if(dir>0) root.rotation.y=Math.PI
    const batch=(key:string,options:ConstructorParameters<typeof StreetBatch>[3]={})=>
      new StreetBatch(scene,shadow,name+'-'+key,options)
    // Reparent just the batch emitted here. StreetBatch normally freezes scenery in world space.
    function attach(b:StreetBatch){
      const before=scene.meshes.length
      b.flush()
      for(let i=before;i<scene.meshes.length;i++){
        const mesh=scene.meshes[i]
        mesh.unfreezeWorldMatrix()
        mesh.parent=root
      }
    }
    const shell=new Panels(), body=batch('body',{shine:.34,casts:true})
    const lamps=batch('lamps',{glow:.96})
    let led:StreetBatch|undefined
    if(bus){
      led=batch('led',{texture:atlas,glow:.91})
      busBody(body,shell,lamps,led)
      attach(led)
    } else sedan(body,shell,lamps,c)
    shell.bake(name+'-shell',scene,shadow,body).parent=root
    attach(body);attach(lamps)
    const r=bus?.478:.337
    const wheels=batch('wheels',{shine:.18,casts:true})
    axle(wheels,bus,bus?1.283:.966,r)
    attach(wheels)
    const front=scene.meshes[scene.meshes.length-1] as Mesh
    front.position.set(0,r,bus?-3.18:-1.423)
    const rear=front.clone(name+'-rear',root)
    rear.position.z=bus?2.86:1.466
    shadow.addShadowCaster(rear,false)
    const contact=batch('contact',{texture:ao,blend:true})
    contact.floor(0,0,bus?4.99:3.59,bus?14.01:6.61,.017)
    for(const s of [-1,1])for(const w of [front,rear])contact.floor((bus?1.097:.858)*s,w.position.z,1.01,1.35,.018)
    attach(contact)
    return {root,dir,x,lamps,led,front,rear,r,half:bus?5.09:2.31,width:bus?1.53:1.12,speed,v:bus?1.2:speed}
  }
  const fleet=[
    vehicle('37路',-1,18,5.8,green,true),
    vehicle('银灰轿车',-1,61,7.6,0x96a9b0),
    vehicle('珍珠白轿车',1,-25,6.9,0xe2e6de),
    vehicle('深蓝轿车',1,27,7.4,0x285378)
  ]
  const limit=76
  return (dt:number,px:number,pz:number,night:number)=>{
    for(const v of fleet){
      const pos=v.root.position
      let gap=Infinity
      if(Math.abs(px-v.x)<v.width+.74 && (pz-pos.z)*v.dir>=0) gap=(pz-pos.z)*v.dir-v.half-1.28
      for(const other of fleet) if(other!==v&&other.dir===v.dir) {
        const ahead=((other.root.position.z-pos.z)*v.dir+2*limit)%(2*limit)
        gap=Math.min(gap,ahead-other.half-v.half-2.18)
      }
      const free=Math.max(gap,0)
      const target=Math.min(v.speed,Math.sqrt(5.8*free),free*1.9)
      v.v=Math.max(0,Math.min(v.v+dt*1.61,Math.max(target,v.v-dt*4.6)))
      const travel=Math.min(v.v*dt,free)
      if(travel===free)v.v=0
      pos.z+=travel*v.dir
      if(pos.z*v.dir>limit) pos.z-=2*limit*v.dir
      v.front.rotation.x-=travel/v.r
      v.rear.rotation.x=v.front.rotation.x
      v.lamps.light(.24+night*.76)
      v.led?.light(.75+night*.25)
    }
  }
}
