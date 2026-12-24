import { type Scene, type ShadowGenerator } from '@babylonjs/core'
import { paint, type Pt, seed, StreetBatch, white } from './streetGeometry'
import { foliage, shade, signs, surface } from './streetPaint'

type Footprint = { x1: number, x2: number, z1: number, z2: number }

export function buildStreet(scene: Scene, shadows: ShadowGenerator) {
  const colliders: Footprint[]=[]
  const rand=seed(308)
  function block(x:number,z:number,w:number,d:number) {
    colliders.push({x1:x-w/2,x2:x+w/2,z1:z-d/2,z2:z+d/2})
  }
  const groups:StreetBatch[]=[]
  function group(name:string, options?: ConstructorParameters<typeof StreetBatch>[3]) {
    const batch=new StreetBatch(scene,shadows,name,options)
    groups.push(batch)
    return batch
  }
  const atlas=signs(scene)
  const structures=group('architecture',{casts:true})
  const details=group('fixtures')
  const metal=group('railings',{shine:.32})
  const darkGlass=group('windows',{shine:.32})
  const glow=group('bulbs',{glow:.96})
  const facade=group('stucco',{texture:surface(scene,'wall')})
  const wood=group('timber',{texture:surface(scene,'wood')})
  const brick=group('masonry',{texture:surface(scene,'brick')})
  const asphalt=group('asphalt',{texture:surface(scene,'road'),shine:.14})
  const paving=group('footpath',{texture:surface(scene,'tile'),shine:.09})
  const concrete=group('stone',{texture:surface(scene,'granite')})
  const leaves=group('plane-trees',{texture:foliage(scene),casts:true,cutout:true})
  const occlusion=group('contact',{texture:shade(scene),blend:true})
  const panels=group('shop-signs',{texture:atlas.texture,glow:.57})
  const woodTone=0xa1653a, soot=0x373f3e, bronze=0x865c3f, steel=0xb6bcb7
  const bone=0xe2dbc9, teal=0x285653, vermilion=0xc94c34
  const box=details.box.bind(details), solid=structures.box.bind(structures)
  const pipe=metal.rod.bind(metal), disc=details.cylinder.bind(details)
  const ao=(x:number,z:number,w:number,d:number,y=.015)=>occlusion.floor(x,z,w,d,y)
  function sign(id:string,x:number,y:number,z:number,w:number,h:number,face:'e'|'n'|'w'|'s'='e'){
    const dx=face==='n'?w:face==='s'?-w:0, dz=face==='e'?w:face==='w'?-w:0
    panels.quad([x-dx/2,y-h/2,z-dz/2],[dx,0,dz],[0,h,0],white,atlas.uv[id])
  }

  // Curb heights stay within walking tolerance. The public street runs along +Z.
  block(-11.8,1,.9,83);block(20.15,1,.65,83)
  block(5,-35.5,36,1);block(5,40.5,36,1)
  asphalt.floor(5.5,2,9.1,174,-.049,white,1,18)
  paving.floor(-2.5,2,7,152,0,white,1.35,29.3)
  paving.floor(15,2,10,152,0,0xfff6e9,1.9,28.88)
  for(const edge of [.93,10.07]){
    for(let i=-58;i<62;i++) {
      const x=edge<5?edge+.014:edge-.014
      box(x,-.025,i+.5,.195,.068,.992,i%4===0?0x999993:0xb4b4ac)
    }
    details.floor(edge<5?1.29:9.71,2,.097,148,-.043,0xe5e2c8)
    for(let z=-29;z<42;z+=9) {
      const x=edge<5?1.22:9.78
      details.floor(x,z,.35,.58,-.039,0x313738)
      for(let j=-4;j<=4;j++) details.floor(x,z+.06*j,.36,.016,-.036,0x81837a)
    }
  }
  for(let i=0;i<36;i++) {
    if(i>=11&&i<14||i>=17&&i<20||i>=24&&i<26) continue
    details.floor(5.5,i*4-61,.115,2.32,-.041,0xe8bc4b)
  }
  for(const z of [-12,10.5,34.5]) {
    for(let j=0;j<11;j++)details.floor(1.79+j*.74,z,.405,2.65,-.039,0xeeeeda)
    for(const s of [-1,1])details.floor(5.5+2.14*s,z+2.2*s,3.96,.24,-.038,0xebe9d5)
  }
  for(const x of [-.98,11.12]){
    details.floor(x,1,.31,90,.003,0xc7aa68)
    for(let i=-2;i<=2;i++) details.floor(x+.053*i,1,.024,90,.006,0xe0bf72)
  }
  for(const z of [-27,8,29]){
    const x=1.52
    metal.cylinder(x,-.033,z,.34,.022,0x323738,.34,24)
    metal.cylinder(x,-.018,z,.288,.012,0x5e6260,.288,24)
    for(let i=-3;i<=3;i++)details.floor(x+i*.061,z,.022,.36,-.01,0x424846)
  }
  for(const x of [11.25,18.5]) for(let z=-39;z<46;z+=5) {
    concrete.floor(x,z,1.02,4.97,.003,0xbbb5a9)
  }

  // Shop-front piers, deep first-floor recesses and staggered apartment blocks.
  const shops=[
    {z:-38,w:15,i:7},{z:-27.2,w:6.6,i:5},{z:-19,w:9.8,i:2},
    {z:-8.4,w:11.4,i:3},{z:3,w:11.4,i:0},{z:14.5,w:11.6,i:4},
    {z:26,w:11.4,i:1},{z:36.6,w:9.8,i:6},{z:48,w:13,i:7},{z:61,w:13,i:4}
  ]
  const colors=[0xe0c8ac,0xc7c5ba,0xcab29b,0xd4cebe,0xc0bba8,0xd2c6aa,0xc6b5a6,0xa2b5b2]
  const storefront=[0x8b392b,0x254f48,0x4b4941,0x1d503b,0x662e2a,0x304856,0x4d4135,0xaf5936]
  for(const {z,w,i} of shops) {
    const low=z-w/2, high=z+w/2
    const floors=4+Math.floor(rand()*4), yRoof=4.15+floors*3.18
    const body=colors[i], trim=storefront[i], open=i<=2
    solid(-12.36,(yRoof+4.1)/2,z,12.63,yRoof-4.1,w-.02,body)
    facade.quad([-6.03,4.1,low],[0,0,w],[0,yRoof-4.1,0],body,[0,0,w/3.7,floors],.78,1.1)
    solid(-12.25,yRoof,z,13.25,.25,w+.09,0x8b887f)
    solid(-11.9,yRoof+.32,z,12.27,.53,w-.27,body)
    solid(-10.7,yRoof+1,z,3.9,1.72,w*.36,0xada89b)
    solid(-12.2,3.992,z,12.88,.25,w-.014,0x8e826f)
    // Recessed ceiling, rear and party walls.
    solid(-15,1.975,z,7.18,3.95,w-.009,0x9e978c,.65)
    solid(-8.66,1.94,low+.12,5.43,3.88,.24,body)
    solid(-8.66,1.94,high-.12,5.43,3.88,.24,body)
    for(const z0 of [low+.19,high-.19]){
      solid(-5.95,1.96,z0,.45,3.92,.36,body,.7)
      box(-5.94,.27,z0,.49,.54,.41,0x71726b)
      box(-5.94,3.71,z0,.55,.21,.41,0xa7a292)
    }
    ao(-5.8,z,1.6,w*1.42)
    const frontage=i===0?7.96:open?7.12:w-.82
    // Apartments have repeated window frames but varied shades and drying balconies.
    const cols=Math.max(2,Math.round(w/3.45))
    const cw=w/cols
    for(let f=0;f<floors;f++) {
      const y=4.15+3.18*f
      box(-5.95,y+.06,z,.27,.13,w-.07,0xada699)
      for(let j=0;j<cols;j++){
        const zz=low+cw*(j+.5), ww=Math.min(2.02,cw*.66), curtain=rand()
        const glazing=curtain<.32?0x7c989f:curtain<.57?0x385060:curtain<.8?0x536672:0x364043
        box(-5.99,y+1.53,zz,.23,1.99,ww+.2,0x716e63,.77)
        const pane=curtain<.16?glow:darkGlass
        pane.quad([-5.858,y+.605,zz-ww/2],[0,0,ww],[0,1.83,0],curtain<.16?0xffcd8e:glazing,undefined,.53,1.07)
        for(const edge of [-1,0,1])box(-5.835,y+1.54,zz+edge*ww/2,.084,1.93,.052,0xadafa7)
        box(-5.825,y+2.034,zz,.077,.05,ww+.06,0xc0c0b5)
        box(-5.792,y+.55,zz,.46,.097,ww+.32,0xc3b8a8)
        if(curtain>.80)box(-5.834,y+1.27,zz+ww*.235,.022,1.31,ww*.38,0xb9a998,.65)
        if(j===1&&(i===0||i===2||i===3||i===6)) {
          solid(-5.51,y+.14,zz,1.05,.165,cw*.94,0xa7a297)
          box(-5.025,y+1.1,zz,.067,.082,cw*.94,soot)
          for(let a=-5;a<=5;a++)box(-5.025,y+.65,zz+a*cw*.09,.035,.91,.035,soot)
          for(const side of [-1,1]) box(-5.52,y+1.1,zz+side*cw*.46,.99,.08,.063,soot)
          if(f%2===0)box(-4.996,y+.82,zz-.35,.07,.66,.78,f===0?0x85a1aa:0xc08f72)
        }
        if(cw>2.75&&rand()<.66) {
          const az=zz-cw*.365
          box(-5.81,y+.82,az,.47,.58,.86,0xc5c6b3)
          sign('air',-5.56,y+.82,az,.86,.58)
          for(let k=0;k<2;k++) box(-5.799,y+.48,az-.27+k*.54,.58,.041,.043,soot)
        }
      }
    }
    pipe([-5.745,.35,low+.476],[-5.745,yRoof,low+.476],.054,0x898372)
    for(let f=0;f<floors;f++) pipe([-5.745,f*3.18+3.86,low+.476],[-5.745,f*3.18+3.97,low+.476],.076,soot)
    if(!open) {
      block(-8.8,z,5.64,w)
      solid(-8.7,1.5,z,5.22,3,w-.56,trim)
      for(let j=0;j<5;j++){
        const zz=z+(j-2)*(w-.92)/5
        darkGlass.quad([-6.04,.34,zz-(w-.96)/10],[0,0,(w-.96)/5],[0,2.34,0],j===2?0x313b3d:0x5f767a,undefined,.43,.91)
        box(-6,1.47,zz-(w-.94)/10,.11,2.83,.07,steel)
        box(-5.972,1.15,zz,.056,.105,(w-.96)/5,trim)
      }
      box(-5.975,2.74,z,.15,.12,w-.5,steel)
      box(-5.958,.17,z,.21,.33,w-.46,0x8c8677)
      for(const side of [-1,1])pipe([-5.867,.87,z+side*.23],[-5.867,1.43,z+side*.23],.024,steel)
    } else {
      // Only the three principal spaces have walkable interiors.
      const inner=frontage/2
      block(-8.55,low+(w-frontage)/4,5.95,(w-frontage)/2)
      block(-8.55,high-(w-frontage)/4,5.95,(w-frontage)/2)
      for(const side of [-1,1]) {
        const j=z+side*(w+frontage)/4
        solid(-8.78,1.86,j,5.58,3.72,(w-frontage)/2,body,.62)
        brick.quad([-5.97,0,j-(w-frontage)/4],[0,0,(w-frontage)/2],[0,2.93,0],i===2?0xd5d7c1:0xe4dbc8,[0,0,1.3,1.7],.72)
        box(-5.85,1.63,z+side*inner,.21,3.22,.136,soot)
        box(-5.79,.16,j,.42,.32,(w-frontage)/2,0x888679)
      }
      const shopfloor=i===2?wood:paving
      shopfloor.floor(-8.72,z,5.52,frontage,.006,i===2?white:0xe3d8ca,2,2.6)
      facade.quad([-11.386,0,z-inner],[0,0,frontage],[0,3.84,0],i===2?0xe5d9c2:0xb5b3a4,[0,0,1.83,1],.53,.85)
      for(const zz of [z-2.1,z+1.95]){
        glow.box(-8.41,3.77,zz,1.8,.052,.21,0xffeec1)
        ao(-10.74,zz,2.3,4)
      }
      box(-8.52,3.24,z,5.26,.12,frontage,0x9a9280)
      for(const zz of [z-1.99,z+1.99])glow.box(-7.29,3.166,zz,1.18,.07,.13,0xffe5a3)
    }
    const sw=Math.min(w-.95,i===2?4.11:7.17)
    solid(-5.786,3.552,z,.51,1.218,w-.55,trim)
    box(-5.48,3.576,z,.108,1.19,sw+.134,0x5d442d)
    sign('shop'+i,-5.418,3.576,z,sw,1.129)
    box(-5.61,4.2,z,.75,.09,w-.44,soot)
    for(const k of [-.34,0,.34]) {
      pipe([-5.65,4.125,z+sw*k],[-5.15,4.285,z+sw*k],.026,soot)
      pipe([-5.15,4.285,z+sw*k],[-5.125,4.205,z+sw*k],.071,soot,.14,8,true)
      glow.cylinder(-5.125,4.185,z+sw*k,.12,.033,0xffde9f)
    }
    if (i!==2&&i!==6) {
      const width=i===0?8.14:Math.min(w-.64,7.8), overhang=i===0?2.2:1.36
      const segments=i===0?23:19
      for(let s=0;s<segments;s++){
        const t=width/segments, zz=z-width/2+t*(s+.5)
        const tint=s%2===0?(i===0?0xc7523d:trim):i===1?0xd3d5b1:0xf3e6c7
        const x=-5.8+overhang
        structures.quad([x,2.549,zz-t/2],[0,0,t],[-overhang,.43,0],tint)
        details.quad([-5.8,2.979,zz-t/2],[0,0,t],[overhang,-.43,0],tint,undefined,.51,.79)
        box(x,2.467,zz,.038,.166,t+.001,tint)
        details.rod([x-.022,2.389,zz],[x+.023,2.389,zz],t*.498,tint,t*.499,12,true)
      }
      for(const side of [-1,1])pipe([-5.84,2.05,z+side*(width/2-.19)],[-5.84+overhang,2.54,z+side*(width/2-.19)],.025,steel)
    }
  }

  // Shop interiors.
  function counter(z:number) {
    const x=-6.245
    block(x,z,.91,2.85)
    solid(x,.44,z,.866,.88,2.79,0x7f8c90)
    metal.box(x,.916,z,.98,.08,2.825,steel)
    box(x-.002,.099,z,.867,.195,2.805,0x4d5149)
    for(const off of [-1.22,-.4,.4,1.22])box(-5.79,.492,z+off,.044,.647,.047,0xbfcac5)
    ao(x+.29,z,1.6,4.2)
  }
  counter(1.025);counter(24.02)
  // Projecting sign aligned with the initial camera view.
  const signZ=-1.34
  for(const y of [3.43,5.77])pipe([-5.93,y,signZ],[-4.35,y,signZ],.048,soot)
  solid(-4.775,4.526,signZ,.888,3.14,.215,0x743826)
  sign('vertical',-4.775,4.526,signZ-.113,.858,3.111,'n')
  sign('vertical',-4.775,4.526,signZ+.113,.858,3.111,'s')
  box(-5.825,1.62,7.672,.145,1.62,.968,bronze)
  sign('menu',-5.743,1.62,7.672,.915,1.556)
  sign('jobs',-5.952,1.55,-1.642,.564,.846)
  sign('address',-5.951,2.12,-23.15,.875,.33)
  // Bedroom and kitchen.
  solid(-9.67,.268,-21.017,2.42,.53,1.665,woodTone)
  block(-9.67,-21.017,2.42,1.665)
  box(-9.67,.579,-21.017,2.41,.17,1.65,bone)
  box(-9.344,.715,-21.017,1.844,.13,1.665,0x688187)
  box(-10.546,.725,-21.017,.436,.177,1.155,0xedebda)
  box(-11.234,.619,-21.017,.243,1.238,1.72,woodTone)
  wood.box(-10.914,.491,-16.638,.927,.982,2.183,0xffebc5)
  block(-10.914,-16.638,.927,2.183)
  box(-10.897,1.004,-16.638,1.015,.065,2.22,0xc1bcae)
  metal.box(-10.89,1.045,-17.067,.569,.048,.802,0x555e5a)
  metal.box(-10.89,1.073,-17.067,.512,.014,.74,steel)
  pipe([-11.165,1.035,-17.067],[-11.165,1.384,-17.067],.021,steel)
  pipe([-11.165,1.384,-17.067],[-10.93,1.384,-17.067],.021,steel)
  box(-11.269,2.267,-21.02,.074,1.474,1.12,woodTone)
  sign('poster',-11.225,2.267,-21.02,1.071,1.422)
  wood.floor(-8.563,-19.014,2.11,1.431,.014,0xc0a090)
  // Hot cabinet and nested bamboo steam baskets.
  solid(-10.94,.533,3,.86,1.066,6.973,0x828d8b)
  block(-10.94,3,.86,6.973)
  metal.box(-10.925,1.095,3,.931,.064,6.949,steel)
  metal.box(-10.925,2.603,2.035,.933,.32,3.673,0x7b8181)
  box(-11,3,2,.554,.703,1.3,soot)
  for(let i=0;i<3;i++){
    const z=.11+i*.598, x=-6.19
    const height=.96+(i===0?.35:i===1?.22:.113)
    disc(x,(height+.96)/2,z,.266,height-.96,0xd79e54,.266,22)
    for(let y=.978;y<height+.01;y+=.115)disc(x,y,z,.269,.014,0x976435,.269,22)
    for(let j=0;j<7;j++){
      const a=j*1.0472,rad=j===6?0:.156
      const bx=x+rad*Math.sin(a), bz=z+rad*Math.cos(a)
      disc(bx,height+.036,bz,.066,.065,0xf7eacd,.074)
      disc(bx,height+.083,bz,.074,.045,0xffefcf,.034)
      disc(bx,height+.106,bz,.031,.015,0xffefcf,.019,7)
    }
  }
  for(let i=0;i<6;i++){
    const z=1.703+i%3*.122,x=-6.08-Math.floor(i/3)*.168
    disc(x,1.049,z,.041,.18,bone,.054)
    disc(x,1.146,z,.059,.016,0xfbf9ea)
  }
  for(let i=0;i<3;i++) {
    const z=.766+i*1.78
    metal.cylinder(-10.819,1.292,z,.29,.355,steel,.325)
    disc(-10.819,1.5,z,.333,.067,0xb1b4ab,.189)
    disc(-10.819,1.548,z,.058,.059,soot)
  }
  sign('menu',-11.36,2.126,5.236,1.13,1.76)
  function dinerTable(x:number,z:number){
    block(x,z,1.268,1.85)
    ao(x,z,2.25,2.89)
    metal.box(x,.785,z,1.212,.065,.771,steel)
    for(const side of [-1,1]){
      for(const dir of [-1,1])pipe([x+side*.516,.02,z+.312*dir],[x-side*.446,.765,z+.312*dir],.026,soot)
      const zz=z+.675*side, xx=x+.159*side
      disc(xx,.391,zz,.216,.06,0xd33d25,.208,10)
      for(let k=0;k<4;k++){
        const a=k*1.571+.795
        pipe([xx+Math.sin(a)*.232,.01,zz+Math.cos(a)*.232],[xx+Math.sin(a)*.157,.381,zz+Math.cos(a)*.157],.032,0xbe3529)
      }
      ao(xx,zz,.778,.778)
      disc(xx,.866,z+side*.168,.056,.12,bone,.124)
      disc(xx,.929,z+side*.168,.10,.007,0x975327)
    }
    disc(x-.428,.905,z,.055,.18,vermilion)
    disc(x-.428,1,z,.058,.025,soot)
    for(let i=0;i<6;i++)pipe([x-.428,.965,z],[x-.495+rand()*.118,1.137+rand()*.104,z+rand()*.104-.052],.007,woodTone)
  }
  dinerTable(-4.863,-2.147)
  dinerTable(-4.762,5.617)
  dinerTable(-8.89,5.178)
  // Wholesale aisle, painted steel shelving, crates and bottles.
  function carton(x:number,y:number,z:number) {
    box(x,y+.178,z,.533,.356,.69,0xb49061)
    box(x,y+.178,z-.284,.54,.36,.033,0xecd4a6)
    sign('box',x+.272,y+.178,z,.477,.175)
  }
  for(const x of [-10.92,-9.247]){
    const z=x<-10?26:28.46, w=x<-10?6.84:1.85
    for(let s=-1;s<=1;s+=2)for(let j=-1;j<=1;j+=2)box(x+.38*s,1.165,z+j*(w-.055)/2,.057,2.33,.056,teal)
    block(x,z,.91,w)
    for(let k=0;k<5;k++){
      const y=.152+k*.484
      box(x,y,z,.846,.067,w,0xc4c3ad)
      if(k===0||k===4){
        for(let n=0;n<Math.floor(w/.781);n++)carton(x+.1,y+.035,z-w/2+.43+n*.78)
      }else{
        for(let n=0;n<Math.floor(w/.212);n++){
          if(rand()<.1)continue
          const zz=z-w/2+.121+n*.21
          const tint=[0xbd492a,0x448f70,0xd1b663,0x54919b][Math.floor(n/6+k)%4]
          box(x+.194,y+.193,zz,.251,.312,.171,tint)
          box(x+.194,y+.212,zz,.259,.069,.176,bone)
          box(x+.194,y+.366,zz,.094,.036,.095,0xf4e9ca)
        }
      }
    }
  }
  for(let i=0;i<4;i++){
    const z=28.21+i*.752
    block(-5.766,z,.66,.72)
    for(let j=0;j<(i%3)+1;j++)carton(-5.766,j*.361,z)
  }
  // Street and riverside.
  const ctx={structures,details,metal,glow,leaves,concrete,block,ao,sign,rand}
  streetFurniture(ctx)
  riverAndCity(ctx,scene,group)
  for(const batch of groups)batch.flush()
  return {colliders,lights(night:number){for(const batch of groups) batch.light(night)}}
}

type StreetContext = {
  structures:StreetBatch,details:StreetBatch,metal:StreetBatch,glow:StreetBatch,
  leaves:StreetBatch,concrete:StreetBatch,
  block:(x:number,z:number,w:number,d:number)=>void,
  ao:(x:number,z:number,w:number,d:number,y?:number)=>void,
  sign:(id:string,x:number,y:number,z:number,w:number,h:number,face?:'e'|'n'|'w'|'s')=>void,
  rand:()=>number
}
type NewBatch=(name:string, options?: ConstructorParameters<typeof StreetBatch>[3])=>StreetBatch
function streetFurniture(ctx:StreetContext) {
  const {structures:b,details:d,metal,glow,leaves,concrete,block,ao,sign,rand}=ctx
  const box=d.box.bind(d),pipe=metal.rod.bind(metal)
  const iron=0x384746, walkway=0xa3a096
  function crown(x:number,y:number,z:number,r:number,count:number,tint:number) {
    for(let j=0;j<count;j++){
      const theta=rand()*Math.PI*2, x0=x+(rand()-.5)*r, y0=y+(rand()-.5)*r, z0=z+(rand()-.5)*r
      const size=r*(.97+rand()*.72), lean=(rand()-.5)*Math.PI*.93
      const right:Pt=[size*Math.cos(theta),0,size*Math.sin(theta)]
      const up:Pt=[size*Math.sin(lean)*Math.sin(theta),size*Math.cos(lean),-size*Math.sin(lean)*Math.cos(theta)]
      leaves.quad([x0-(right[0]+up[0])/2,y0-up[1]/2,z0-(right[2]+up[2])/2],right,up,tint,undefined,.69,1.2)
    }
  }
  function planeTree(x:number,z:number) {
    const h=2.46+rand()*.89
    block(x,z,.85,.96)
    ao(x,z,2.9,3.82)
    box(x,.036,z,1.11,.078,1.28,0x6a6555)
    for(let side=-1;side<=1;side+=2) {
      box(x+.54*side,.08,z,.113,.16,1.388,walkway)
      box(x,.08,z+.643*side,1.012,.16,.104,walkway)
    }
    const twist=(rand()-.5)*.51
    const wood=0x746652
    b.rod([x,0,z],[x+twist,h,z+.037],.249,wood,.161,11)
    d.rod([x,0,z],[x+twist*.355,h*.355,z+.013],.258,0xc4beaf,.224,11)
    for(let j=0;j<7;j++) {
      const theta=j*.897+rand()*.588
      const offset=.534+rand()*.803
      const a:Pt=[x+Math.cos(theta)*offset,h+.73+rand()*1.44,z+Math.sin(theta)*offset]
      b.rod([x+twist,h-.21,z],a,.117,wood,.081)
      for(let k=-1;k<=1;k++){
        const angle=theta+k*.51
        const rad=1.21+rand()*1.22
        const end:Pt=[a[0]+Math.cos(angle)*rad,a[1]+.6+rand()*2.49,a[2]+Math.sin(angle)*rad]
        b.rod(a,end,.072,0x635844,.024,6)
        crown(end[0],end[1],end[2],1.51+rand()*.487,6,k===0?0xcfdfbb:rand()>.58?0xfbe7ae:0xadd2ae)
      }
    }
    crown(x,h+4.31,z,2.46,10,0xf7e9c7)
    for(let k=0;k<12;k++) {
      const theta=k*.5236
      const a:Pt=[x+Math.cos(theta)*.232,.13,z+Math.sin(theta)*.267]
      const s=.16+rand()*.23
      leaves.quad([a[0]-s*.5,.14,a[2]],[s,0,0],[Math.cos(theta)*.189,s,Math.sin(theta)*.189],white)
    }
    for(let k=0;k<53;k++) {
      const xx=x+(rand()-.57)*5.21, zz=z+(rand()-.5)*7.24
      const theta=rand()*6.28, w=.03+.03*rand(),len=.057+rand()*.058
      const y=xx>1&&xx<10?-.027:.013
      d.quad([xx,y,zz],[w*Math.cos(theta),0,w*Math.sin(theta)],[-len*Math.sin(theta),rand()*.011,len*Math.cos(theta)],rand()>.42?0x957944:0xd2ac6d)
    }
  }
  for(const z of [-33,-24,-15,1.57,14.36,23.27,31.68,42.47,52.71])planeTree(.259,z)
  for(const z of [-32,-20,-2,6,16.64,29.76,38,51])planeTree(12.83,z)
  function lamp(x:number,z:number,s:number) {
    block(x,z,.34,.34)
    const p:Pt=[x,5.78,z], q:Pt=[x+s*.337,6.182,z],r:Pt=[x+s*1.489,6.37,z]
    b.rod([x,0,z],p,.089,iron,.055,9)
    pipe(p,q,.059,iron,.05)
    pipe(q,r,.051,iron,.048)
    pipe([x,5.45,z],[x+s*.76,6.24,z],.026,iron)
    metal.cylinder(x,.19,z,.157,.38,iron,.132)
    metal.cylinder(x,.46,z,.132,.19,iron,.09)
    metal.box(r[0],r[1],z,.89,.113,.343,iron)
    glow.box(r[0],r[1]-.066,z,.77,.031,.315,0xffedca)
    ao(x,z,.76,.71)
  }
  for (const z of [-29,-16.8,6.48,19,30,44,57])lamp(.625,z,1)
  for (const z of [-25,-5,14.96,33,54])lamp(10.51,z,-1)
  // Roadside signal near the crossing.
  for(const s of [-1,1]) {
    const x=5.5+s*4.924,z=10.5-s*1.86
    block(x,z,.235,.235)
    pipe([x,.01,z],[x,5.61,z],.078,iron)
    pipe([x,5.56,z],[x-s*2.224,5.56,z],.066,iron)
    const xx=x-s*1.86
    box(xx,5.292,z,.424,1.067,.338,0x252d31)
    for(let i=0;i<3;i++) {
      const y=5.61-i*.316
      if(i===2) glow.rod([xx,y,z-.19],[xx,y,z+.19],.117,0x4ae2a7,.117,16,true)
      else d.rod([xx,y,z-.19],[xx,y,z+.19],.117,i===0?0x6a3835:0x625232,.117,16,true)
      box(xx,y+.141,z,.313,.025,.496,iron)
    }
    box(x,2.199,z,.337,.581,.242,0x232d2b)
    glow.rod([x,2.31,z-.133],[x,2.31,z+.133],.083,0xf25d4a,.083,12,true)
  }
  function bench(x:number,z:number,s:number) {
    block(x,z,.652,1.934)
    ao(x,z,1.843,2.897)
    for(const dir of [-1,1]) {
      const zz=z+dir*.669
      for (const off of [-.185,.185])pipe([x+off,.015,zz],[x+off,.457,zz],.037,iron)
      pipe([x+s*.232,.335,zz],[x+s*.336,.891,zz],.032,iron)
      pipe([x-.264,.404,zz],[x+.264,.404,zz],.039,iron)
    }
    for(let i=0;i<4;i++) {
      b.box(x-.216+i*.144,.478,z,.132,.067,1.922,i%2?0xaa7549:0x955d31)
      if(i<3) b.box(x+s*(.240+i*.024),.624+.127*i,z,.06,.112,1.922,0xb47644)
    }
  }
  for(const z of [-25,-13,3.825,14.47,34.468])bench(18.725,z,1)
  // Sheltered station: enough space between the timetable and backrest to wait.
  const stop=-9
  for(const dz of [-2.736,-.87,.87,2.736]) {
    const z=stop+dz
    pipe([12.977,0,z],[12.977,2.742,z],.052,iron)
    pipe([12.977,2.57,z],[10.897,2.731,z],.066,iron)
    pipe([12.977,2.055,z],[12.155,2.626,z],.04,iron)
    block(12.977,z,.128,.128)
  }
  b.box(11.998,2.791,stop,2.4,.165,5.865,0x25483f)
  glow.box(11.856,2.699,stop,1.553,.035,5.076,0xffefd0)
  b.box(10.946,2.69,stop,.212,.446,5.663,iron)
  sign('bus',10.833,2.69,stop,3.834,.424,'w')
  bench(12.23,-9,1)
  for(const dz of [-1,1]){
    const z=stop+1.808*dz
    block(12.947,z,.134,1.748)
    b.box(12.939,1.27,z,.139,2.25,1.76,iron)
    sign(dz===1?'schedule':'poster',12.862,1.27,z,1.621,2.118,'w')
    sign(dz===1?'poster':'schedule',13.017,1.27,z,1.621,2.118)
    ao(12.75,z,.89,2.84)
  }
  for(const z of [-23,5,28]){
    const x=11.961
    block(x,z,.58,.933)
    ao(x,z,.95,1.492)
    b.box(x,.503,z,.559,1.006,.884,0x3a594f)
    metal.box(x,.771,z,.607,.181,.77,0x202c29)
    metal.box(x,1.036,z,.615,.117,.946,0x8b968d)
  }
  // Small market entry marker, visible when approaching from the north.
  for(const s of [-1,1]) {
    const x=16+s*2.216
    block(x,19.553,.21,.21)
    b.rod([x,0,19.553],[x,3.772,19.553],.096,0x6a4533,.096,9,true)
    b.cylinder(x,.188,19.553,.208,.376,0x8f8779)
    for(let n=0;n<2;n++) {
      const xx=x-s*(.249+n*.38)
      pipe([xx,3.139,19.55],[xx,2.827,19.55],.013,iron)
      glow.cylinder(xx,2.769,19.55,.139,.277,0xe04f2d,.139,12)
      glow.cylinder(xx,2.934,19.55,.139,.054,0xc94824,.085,12)
      glow.cylinder(xx,2.604,19.55,.089,.054,0xc94824,.139,12)
      d.cylinder(xx,2.518,19.55,.016,.125,0xffac42)
    }
  }
  b.box(16,3.378,19.55,4.78,.637,.251,0x592d20)
  sign('market',16,3.378,19.417,4.489,.546,'n')
  sign('market',16,3.378,19.687,4.489,.546,'s')
  // Sagging communication cables running from building to building.
  for(const x of [-5.281,-4.978]){
    for(let z=-39;z<=50;z+=10){
      pipe([-5.98,5.744,z],[x,5.744,z],.031,iron)
      for(let n=0;n<3;n++){
        let a:Pt=[x,5.744+.087*n,z]
        const sag=.31+rand()*.472
        for(let i=1;i<=8;i++){
          const p:Pt=[x,5.744+.087*n-sag*Math.sin(Math.PI*i/8),z+1.25*i]
          pipe(a,p,.009+n*.003,0x343230,.009+n*.003,4)
          a=p
        }
      }
    }
  }
  // Low riverside beds keep the views through to the water.
  for(const z of [-32,-20,-3.5,9,30.48]) {
    const x=18.97
    block(x,z,1.4,3.67)
    b.box(x,.268,z,1.362,.536,3.629,0x8c8a7c)
    concrete.floor(x,z,1.452,3.752,.547,0xc9c4b9)
    d.floor(x,z,1.184,3.488,.552,0x665442)
    for(let j=0;j<8;j++)crown(x,.905,z+j*.413-1.483,.622,6,j%3===0?0xd3deaf:0x9ec78e)
  }
}
function riverAndCity(ctx:StreetContext,scene:Scene,group:NewBatch) {
  const {details:d,metal,concrete,glow,sign,rand}=ctx
  const gate=0x676e6d, stone=0xa9947f
  // Embankments and two shallow arched spans frame the river walk.
  concrete.box(19.78,-1.74,0,.416,3.50,179,0x87817a)
  concrete.box(46.72,-1.75,0,1.45,3.65,179,0xa29c90)
  concrete.floor(86.5,0,80,197,.016,0x9e9f8b,16,24)
  concrete.floor(-27,0,30,192,-.29,0x969380,4,26)
  for(const z of [-95,95])concrete.floor(7,z,93,44,-.11,0x8f9589,10,7)
  for(const x of [19.78,46.322]) {
    d.box(x,.091,0,.376,.182,180,0xaca59b)
    for(let z=-76;z<77;z+=2) {
      d.box(x,.593,z,.164,1.186,.17,gate)
      d.box(x,1.158,z,.214,.099,.224,0xb7ad9b)
      if(z%8===0)glow.box(x,1.217,z,.15,.068,.163,0xffdb94)
    }
    for(const y of [.33,.561,.792,1.048])metal.rod([x,y,-78],[x,y,78],y>1?.051:.022,gate)
  }
  for(const z of [-42,44]){
    d.box(33.5,-.234,z,28,.638,6.28,0x918b82)
    for(const side of [-1,1]) {
      const sideZ=z+side*3.137
      d.box(33.5,.108,sideZ,28,.381,.353,stone)
      d.box(33.5,1.216,sideZ,27.5,.135,.29,0x9b8e7a)
      for(let x=20;x<=47;x++){
        d.box(x,.71,sideZ,.19,1.05,.19,0x958e80)
        d.box(x,1.238,sideZ,.244,.195,.244,0xbab1a0)
      }
      for(let x=20;x<46;x++) {
        const down=.17+Math.pow(Math.cos((x-19.5)/13*Math.PI),4)*2.68
        d.box(x+.5,-.523-down/2,sideZ,1.004,down,.327,0x9f968a)
      }
      d.box(33,.365,sideZ,4.62,.76,.415,0x53554e)
      sign('bridge',33,.365,sideZ+side*.216,4.49,.71,side===1?'s':'n')
      for(const x of [21.5,33,44.5]){
        d.cylinder(x,1.96,sideZ,.087,3.804,gate,.049,7)
        glow.cylinder(x,4.149,sideZ,.221,.608,0xffe89f,.193,9)
        d.cylinder(x,4.487,sideZ,.33,.183,gate,.05,9)
      }
    }
    for(const x of [20,33,46])concrete.box(x,-2,z,1.87,3.7,6.28,0x9b8b73)
  }
  const skylineMat=paint(scene,'hw.skyline',512,512,c=>{
    c.fillStyle='#91a5aa';c.fillRect(0,0,512,512)
    for(let i=0;i<12;i++)for(let j=0;j<6;j++) {
      const x=i*512/12, y=j*512/6
      const pane=c.createLinearGradient(0,y,0,y+73)
      const lightness=44+rand()*26
      pane.addColorStop(0,'hsl(201,18%,'+(lightness+12)+'%)')
      pane.addColorStop(1,'hsl(197,20%,'+(lightness-6)+'%)')
      c.fillStyle=pane;c.fillRect(x+1,y+5,40,74)
      c.fillStyle='rgba(12,32,39,.28)';c.fillRect(x+1,y+4,40,5)
      c.fillStyle='rgba(243,244,241,.29)';c.fillRect(x,y+78,42,2)
      if(rand()<.23){c.fillStyle='#aeb6b6';c.fillRect(x+3,y+7,37,8+rand()*39)}
      if(rand()<.112){c.fillStyle='#efd09e';c.fillRect(x+3,y+18,37,56)}
    }
  })
  const glass=group('skyline',{texture:skylineMat,glow:.15,shine:.31})
  function tower(x:number,z:number,w:number,depth:number,h:number) {
    const tint=[0x94beca,0xc3d8db,0xebdec8,0xa7ccda,0xd1d6d7][Math.floor(rand()*5)]
    const pilaster=rand()<.6?0xa2afb0:0xc9c1b1
    const height=Math.max(1,Math.round(h/3.24)/6)
    const nx=Math.max(.5,Math.round(w/1.7)/12),nz=Math.max(.5,Math.round(depth/1.7)/12)
    for(const s of [-1,1]) {
      glass.quad([x+s*w/2,0,z-s*depth/2],[0,0,s*depth],[0,h,0],tint,[0,0,nz,height],.6,1.18)
      glass.quad([x-s*w/2,0,z-s*depth/2],[s*w,0,0],[0,h,0],tint,[0,0,nx,height],.68,1.19)
      for(const t of [-1,1]) d.box(x+s*w/2,h/2,z+t*depth/2,.295,h,.295,pilaster)
      if(w>12&&rand()<.7) {
        d.box(x,h/2,z-s*depth/2,w*.174,h,.529,pilaster)
        d.box(x+s*w/2,h/2,z,.478,h,depth*.133,pilaster)
      }
    }
    d.box(x,h,z,w+.383,.756,depth+.383,pilaster)
    d.box(x,h+1.225,z,w*.674,1.968,depth*.699,0x9da6a4)
    if(rand()<.68) {
      d.box(x+w*.153,h+2.839,z,w*.345,2.107,depth*.374,0x828e91)
      metal.rod([x,h+2,z],[x,h+6.79,z],.114,0x67767c,.059,5)
      glow.box(x,h+6.847,z,.177,.19,.177,0xff5537)
    }
  }
  for (let i=-5;i<=5;i++){
    const z=i*15.48
    tower(60,z,11+rand()*6,10+rand()*4,10+rand()*18)
    tower(89,z-8,15+rand()*5,12+rand()*3,20+rand()*39)
    tower(-33,z,13+rand()*6,10+rand()*4,13+rand()*27)
  }
  for (const s of [-1,1]){
    for(let i=-4;i<=5;i++){
      const x=i*14.4
      if(i!==0&&i!==1&&i!==2)tower(x,s*73,12.5,14,11+rand()*26)
      tower(x+7,s*(100+rand()*5),10+rand()*4,16,15+rand()*39)
      if(i%2===0)tower(x,s*128,17+rand()*5,18,35+rand()*45)
    }
  }
  // Shop row viewed through the open ends of the road.
  for(const s of [-1,1]) {
    for(let j=0;j<5;j++)tower(-7,s*(50+j*5.46),9.96,5.42,15+rand()*9)
  }
}
