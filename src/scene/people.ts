import { Color3, Mesh, Scene, ShadowGenerator, StandardMaterial, TransformNode, VertexData } from '@babylonjs/core'

type Ring = [height:number,halfWidth:number,halfDepth:number,z?:number,x?:number]
// Each rigid part is a separate, smooth mesh. All its fabrics share one vertex-colour buffer.
class Tailor {
  p:number[]=[];i:number[]=[];c:number[]=[]
  cut(color:string,rings:Ring[],segments=14,square=1) {
    const rgb=Color3.FromHexString(color), start=this.p.length/3
    const curve=(v:number)=>Math.sign(v)*Math.pow(Math.abs(v),square)
    rings.forEach(([y,w,d,z=0,x=0],k)=>{
      for(let j=0;j<segments;j++){
        const a=j*Math.PI*2/segments, n=start+k*segments+j, next=start+k*segments+(j+1)%segments
        this.p.push(x+w*curve(Math.sin(a)),y,z+d*curve(Math.cos(a)))
        const l=(.88+.12*k/(rings.length-1))*(1+.027*Math.cos(a*5+k))
        this.c.push(rgb.r*l,rgb.g*l,rgb.b*l,1)
        if(k) this.i.push(n-segments,n,next-segments,next-segments,n,next)
      }
    })
    return this
  }
  oval(color:string,x:number,y:number,z:number,w:number,h:number,d:number,seg=12,square=1) {
    const a:Ring[]=[]
    for(let i=0;i<=8;i++){
      const ang=(i/8-.5)*Math.PI, r=Math.cos(ang)**square
      a.push([y+Math.sign(ang)*h*Math.abs(Math.sin(ang))**square,w*r,d*r,z,x])
    }
    return this.cut(color,a,seg,square)
  }
  make(name:string,parent:TransformNode,mat:StandardMaterial,shadow:ShadowGenerator) {
    const v=new VertexData(), normals:number[]=[]
    VertexData.ComputeNormals(this.p,this.i,normals)
    v.positions=this.p;v.normals=normals;v.colors=this.c;v.indices=this.i
    const mesh=new Mesh(name,parent.getScene())
    v.applyToMesh(mesh)
    mesh.parent=parent; mesh.material=mat;mesh.receiveShadows=true;mesh.isPickable=false
    shadow.addShadowCaster(mesh,false)
    return mesh
  }
}
export type Person=ReturnType<typeof createPerson>
export function createPerson(scene:Scene,shadow:ShadowGenerator,shirt:string,style=0) {
  const hero=style===0, slim=style%3===2, cook=style===1
  let mat=scene.getMaterialByName('cotton') as StandardMaterial
  if(!mat){
    mat=new StandardMaterial('cotton',scene)
    mat.specularColor=new Color3(.055,.05,.046)
    mat.backFaceCulling=false
  }
  const root=new TransformNode('walker',scene)
  const hips=new TransformNode('gait',scene)
  hips.parent=root
  const denim=hero?'#374050':style%2?'#2a3441':'#5b5c62',skin=['#ce906b','#bc8668','#e1af8b','#d69a70'][style%4]
  const black='#20272c', white='#e8e5d9', hair=style%4===1?'#392e27':'#24252a',strap='#254045'
  const coat=new Tailor()
  coat.cut(shirt,[[.822,0,0],[.834,.185,.142],[.865,.19,.144],[.889,.193,.143],[.924,.186,.133],[.96,.19,.138],[1.05,.173,.128],[1.18,.19,.145],[1.3,.211,.142],[1.366,.212,.129],[1.407,.18,.113],[1.44,.085,.087],[1.44,0,0]],20,.8)
  coat.oval(skin,0,1.455,0,.075,.117,.074)
  if(hero) {
    coat.cut('#b26e1f',[[.856,.19,.145],[.864,.191,.146]])
    coat.cut('#f9b438',[[1.21,.045,.04,-.137],[1.3,.158,.091,-.119],[1.398,.192,.135,-.07],[1.46,.152,.105,-.06],[1.479,.142,.094,-.056],[1.48,.12,.075,-.051]],22)
    coat.oval('#bc781f',0,1.46,-.067,.123,.022,.091)
    coat.cut('#ffc047',[[1.36,.145,.11],[1.443,.121,.111],[1.464,.103,.1],[1.463,.078,.09]])
    for(const s of [-1,1]) {
      coat.oval(strap,.148*s,1.344,-.009,.03,.084,.157,14,.7)
      coat.oval(strap,.151*s,1.206,.111,.023,.183,.025,10)
      coat.oval('#162f32',.151*s,1.105,-.141,.023,.185,.039)
      coat.oval('#e6dfc7',s*.076,1.288,.151,.005,.114,.006)
    }
    // Backpack, rolled seams, front pocket, zip and patch.
    coat.oval('#19363e',0,1.116,-.195,.172,.239,.093,20,.54)
    coat.oval('#31545a',0,1.121,-.221,.166,.232,.087,20,.53)
    coat.oval('#192f35',0,1.12,-.246,.158,.217,.069,22,.55)
    coat.oval('#3e6569',0,1.116,-.251,.153,.213,.076,20,.57)
    coat.oval('#203f48',0,1.035,-.317,.14,.106,.037,20,.42)
    coat.oval('#345762',0,1.032,-.323,.134,.097,.04,20,.44)
    coat.oval('#1b3034',0,1.083,-.364,.127,.005,.003)
    coat.oval('#e7b15a',.087,1.072,-.367,.007,.017,.004,8,.35)
    coat.oval('#deb677',0,1.224,-.328,.039,.023,.004,10,.32)
    coat.oval('#865937',0,1.224,-.333,.015,.006,.003)
    for (const s of [-1,1]) coat.oval('#243d43',s*.098,.937,-.354,.014,.028,.009,8,.33)
    coat.oval('#bc781f',0,1.125,.145,.005,.273,.004)
  }
  if(cook)coat.oval('#eeeece',0,1.075,.085,.188,.318,.08,12,.5)
  const body=coat.make('jacket',hips,mat,shadow)
  const head=new Tailor()
  head.cut(skin,[[-.128,0,0,.057],[-.104,.064,.073,.057],[-.05,.096,.105,.029],[.022,.109,.116,.02],[.076,.103,.112,.01],[.135,.078,.097],[.156,0,0]],18,.88)
  for(const s of [-1,1]){
    head.oval(skin,s*.104,-.007,.002,.018,.035,.021)
    head.oval('#322a25',s*.05,.012,.13,.017,.006,.005,8)
    head.oval(hair,s*.05,.035,.128,.023,.005,.004,8)
  }
  head.oval(skin,0,-.015,.137,.014,.028,.016)
  head.oval('#915c50',0,-.062,.134,.023,.004,.004)
  head.oval(hair,0,.029,-.045,.122,.142,.111,18)
  head.oval(hair,0,.102,.014,.127,.082,.136,18)
  for(let j=0;j<(hero?27:9);j++) {
    const a=j*2.4
    head.oval(j%3?hair:'#323034',.092*Math.cos(a),.089+.039*Math.cos(a*3),.095*Math.sin(a),.045,.045+.022*Math.abs(Math.sin(a)),.044,8)
  }
  if(slim){
    head.oval(hair,0,.012,-.15,.071,.067,.068)
    head.oval(hair,0,-.105,-.16,.05,.119,.046)
  }
  if(cook || style===4) {
    const cap=cook?'#faf1da':'#364656'
    head.oval(cap,0,.135,0,.141,.085,.164)
    head.oval(cap,0,.096,.121,.123,.012,.099)
  }
  const skull=head.make('head',body,mat,shadow)
  skull.position.y=1.579
  const limbs=[-1,1].map(s=>{
    const upper=new Tailor().cut(denim,[[-.455,.068,.077],[-.4,.074,.08],[-.33,.079,.089],[-.17,.094,.099],[-.058,.095,.107],[.036,.088,.108],[.064,0,0]],14)
    const thigh=upper.make('leg',hips,mat,shadow)
    thigh.position.set(.095*s,.89,0)
    const lower=new Tailor().cut(denim,[[-.38,.062,.062],[-.36,.066,.063],[-.33,.063,.066],[-.27,.057,.056],[-.13,.073,.083,-.016],[0,.071,.076],[.038,.061,.064],[.06,0,0]])
    lower.oval(white,0,-.413,.056,.074,.037,.154,14,.52)
    lower.oval(black,0,-.386,.057,.073,.044,.152,14,.6)
    lower.oval(hero?'#d39c41':white,0,-.371,-.076,.036,.012,.013,10,.48)
    lower.oval(black,0,-.363,0,.072,.052,.096)
    for(let i=0;i<3;i++)lower.oval(white,0,-.327-i*.008,.064+i*.021,.045,.005,.006,8)
    const shin=lower.make('shoe',thigh,mat,shadow)
    shin.position.y=-.433
    const sleeve=new Tailor().cut(shirt,[[-.336,.066,.072],[-.305,.07,.075],[-.278,.064,.068],[-.175,.072,.076],[-.025,.088,.087],[.045,.08,.076],[.081,.061,.062],[.1,0,0]],14)
    const arm=sleeve.make('sleeve',body,mat,shadow)
    arm.position.set(.222*s,1.298,0)
    const handMesh=new Tailor()
    handMesh.cut(shirt,[[-.265,0,0],[-.262,.051,.051],[-.239,.055,.056],[-.23,.061,.06],[-.21,.062,.062],[-.195,.058,.058],[-.058,.075,.074],[.01,.071,.073],[.055,.054,.055],[.067,0,0]],14)
    handMesh.oval(skin,0,-.304,0,.04,.084,.045)
    handMesh.oval(skin,-.017*s,-.305,.041,.023,.048,.019)
    const hand=handMesh.make('hand',arm,mat,shadow)
    hand.position.y=-.304
    return {s,thigh,shin,arm,hand}
  })
  const size=hero?1:slim?.941:1.015
  root.scaling.set(size*(cook?1.18:slim?.89:1),size,size)
  let stride=0, weight=0
  function pose(dt:number,t:number,speed:number,doing=false) {
    weight+=(Math.min(1,speed/.9)-weight)*Math.min(1,dt*12)
    stride+=dt*speed*4.02
    const wave=Math.sin(stride)*weight,run=Math.min(1,Math.max(0,(speed-1.7)/2))
    hips.position.y=-.008+Math.abs(wave)*.039+Math.sin(t*2.8)*.003
    body.rotation.y=.1*wave;body.rotation.x=.075*weight+.11*run
    body.position.z=-.87*body.rotation.x
    body.position.y=(1-Math.cos(body.rotation.x))*.9
    skull.rotation.y=Math.sin(t*.71)*.12
    skull.rotation.x=-body.rotation.x*.6+Math.cos(t*1.61)*.03
    for(const {s,thigh,shin,arm,hand} of limbs) {
      const bend=Math.max(0,Math.cos(stride)*s)*weight
      thigh.rotation.x=-wave*s*(.445+.19*run)-.31*bend-.038
      thigh.rotation.z=s*.043
      shin.rotation.x=.085+bend*(.7+.35*run)
      arm.rotation.x=wave*s*(.42+.24*run)+(doing?-.78+.15*Math.sin(t*6):.075)
      arm.rotation.z=.076*s
      hand.rotation.x=doing?-.7:-.19-.43*run
    }
  }
  return {root,pose}
}
