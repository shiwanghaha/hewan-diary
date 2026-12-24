import {Color3,Engine,FreeCamera,Matrix,MeshBuilder,Scene,StandardMaterial,Vector3,Viewport} from '@babylonjs/core'
import type {GameState,Site} from '../sim/game'
import {buildStreet} from './street'
import {buildTraffic} from './traffic'
import {daylight} from './light'
import {createPerson} from './people'
import {paint} from './streetGeometry'
import {distance,occupied,route,sites,type Pos} from './path'

export type Player=Pos & {yaw:number,pitch:number,zoom:number,heading:number}
export const spawn=():Player=>({x:-1.85,z:-3.5,yaw:-.19,pitch:.157,zoom:4.7,heading:-.25})
const clamp=(x:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,x))
const deltaAngle=(a:number,b:number)=>Math.atan2(Math.sin(b-a),Math.cos(b-a))
const xyz=(x:number,y:number,z:number)=>new Vector3(x,y,z)

export function world(canvas:HTMLCanvasElement,player:Player) {
  const engine=new Engine(canvas,true,{stencil:false,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true,doNotHandleContextLost:false})
  const scene=new Scene(engine)
  scene.skipPointerMovePicking=true
  const camera=new FreeCamera('肩后视角',xyz(0,2,-8),scene)
  camera.minZ=.046;camera.maxZ=265;camera.fov=.92
  camera.inputs.clear()
  const light=daylight(scene)
  const street=buildStreet(scene,light.shadow)
  const boxes=street.colliders.concat([{x1:-2.65,x2:-1.35,z1:-10.12,z2:-7.88},{x1:15.35,x2:16.65,z1:21.88,z2:24.12}])
  const traffic=buildTraffic(scene,light.shadow)
  const hero=createPerson(scene,light.shadow,'#f5a421')
  const shadowMap=paint(scene,'foot shadow',96,96,c=>{
    const g=c.createRadialGradient(48,48,1,48,48,48)
    g.addColorStop(0,'rgba(28,21,19,.6)');g.addColorStop(.51,'rgba(28,21,19,.26)');g.addColorStop(1,'rgba(28,21,19,0)')
    c.fillStyle=g;c.fillRect(0,0,96,96)
  })
  const ao=new StandardMaterial('shoe-contact',scene)
  ao.diffuseTexture=shadowMap;ao.useAlphaFromDiffuseTexture=true;ao.disableLighting=true
  ao.emissiveColor=Color3.White()
  if(shadowMap)shadowMap.hasAlpha=true
  function ground(parent:typeof hero.root){
    const circle=MeshBuilder.CreateGround('soft shadow',{width:.95,height:.68},scene)
    circle.parent=parent;circle.position.y=.022;circle.material=ao;circle.isPickable=false
  }
  ground(hero.root)
  const colors=['#40424b','#bd6963','#c7daef','#2c4c63','#457164','#d8caaa','#c8a288','#768f98','#7a726d','#ddbd8f','#64a69e','#ede0cb','#bc5e51','#61798e','#566256','#978784','#846a67','#ccdad3','#497b7b','#d5b878']
  const walkers=colors.map((color,i)=>{
    const actor=createPerson(scene,light.shadow,color,i+1)
    ground(actor.root)
    const x=[-7.18,-7.29,-5,-4.3,-3.7,11.5,-5.1,14.65][i]?? (i%2===0?-2.9+(i%3)*.6:13.85+(i%3)*.71)
    const z=[1.65,24.5,1.46,1.35,1.58,-8.7,-18.8,22.8][i]?? -31+(i*13.7)%68
    actor.root.position.set(x,.01,z)
    actor.root.rotation.y=[1.57,1.57,-1.57,-1.57,-1.57,-1.4,.9,1.57][i]??0
    return {actor,x,z,v:(i%3?1:-1)*(.76+.137*(i%5))}
  })
  // Workbench model uses the same count as the pending order.
  const bag=MeshBuilder.CreateBox('纸袋',{width:.24,depth:.17,height:.23},scene)
  const paper=new StandardMaterial('牛皮纸',scene)
  paper.diffuseColor=Color3.FromHexString('#bd8651');paper.specularColor=Color3.Black()
  bag.material=paper
  const porcelain=new StandardMaterial('饮品',scene)
  porcelain.diffuseColor=Color3.FromHexString('#fdf0cb')
  const cups=Array.from({length:4},()=>{const m=MeshBuilder.CreateCylinder('杯',{height:.18,diameterBottom:.076,diameterTop:.09},scene);m.material=porcelain;return m})
  const buttonPos=xyz(0,0,0)
  let time=0, nav:Site|undefined, waypoints:Pos[]=[],working=false
  let smooth=4.9
  function go(id?:Site){
    waypoints=id?route(boxes,player,sites[id]):[]
    nav=waypoints.length?id:undefined
    return !!nav
  }
  function move(dt:number,keys:Set<string>){
    const axis=(a:string,b:string)=>Number(keys.has(a))-Number(keys.has(b))
    const h=axis('KeyD','KeyA')||axis('ArrowRight','ArrowLeft')
    const v=axis('KeyW','KeyS')||axis('ArrowUp','ArrowDown')
    let speed=0, direction=player.heading
    if(h||v){
      go()
      speed=(keys.has('ShiftLeft')||keys.has('ShiftRight'))?4.55:2.13
      direction=player.yaw+Math.atan2(h,v)
    }else if(nav){
      const p=waypoints[0]
      direction=Math.atan2(p.x-player.x,p.z-player.z)
      speed=Math.min(2.13,distance(player,p)/Math.max(dt,.0001))
      player.yaw+=deltaAngle(player.yaw,direction)*Math.min(1,dt*4)
    }
    player.heading+=deltaAngle(player.heading,direction)*Math.min(1,dt*13)
    if(speed||nav){
      const old={x:player.x,z:player.z},n=Math.ceil(speed*dt/.085)||1
      for(let i=0;i<n;i++) {
        const x=player.x+speed*Math.sin(direction)*dt/n,z=player.z+speed*Math.cos(direction)*dt/n
        if(!occupied(boxes,x,z)){player.x=x;player.z=z}
        else if(!nav){
          if(!occupied(boxes,x,player.z))player.x=x
          else if(!occupied(boxes,player.x,z))player.z=z
        }
      }
      // Take the next turn from the tested waypoint, not a few centimetres
      // before it. Cutting a corner can steer the player into a table or lamp.
      if(nav && distance(player,waypoints[0])<.00001) {
        const reached=waypoints.shift()!
        player.x=reached.x;player.z=reached.z
        if(!waypoints.length){nav=undefined;return true}
      } else if(distance(old,player)<.00001 && dt>.001) {speed=0;go()}
    }
    hero.pose(dt,time,speed)
    return false
  }
  function follow(dt:number){
    const p=hero.root.position
    const yaw=player.yaw, sine=Math.sin(yaw),cos=Math.cos(yaw)
    const aim=xyz(p.x,1.26,p.z)
    let len=player.zoom
    const side=.34
    for(let d=.22;d<=len;d+=.1){
      const x=aim.x-sine*d+cos*side*d/len,z=aim.z-cos*d-sine*side*d/len
      if(occupied(boxes,x,z,.09)){len=Math.max(.55,d-.16);break}
    }
    smooth=Math.min(len,smooth+dt*5)
    const shoulder=Math.min(1,smooth/2)*side
    const y=clamp(aim.y+smooth*Math.tan(player.pitch),.32,player.x< -4.3?2.73:5)
    camera.position.set(aim.x-sine*smooth+cos*shoulder,y,aim.z-cos*smooth-sine*shoulder)
    // A small shoulder offset leaves the centre clear for shops and passersby.
    camera.setTarget(xyz(aim.x+cos*shoulder,aim.y+.04,aim.z-sine*shoulder))
    hero.root.setEnabled(smooth>.82)
  }
  function workplace(s:GameState) {
    const job=s.job!
    const breakfast=job.kind==='cafe', left=job.site==='river'
    const x=breakfast?-6.25:left?16:-2, z=breakfast?2: left?23:-9, sign=left?-1:1
    hero.root.setEnabled(true)
    hero.root.position.set(x-sign*1.04,.012,z+.12)
    hero.root.rotation.y=sign*Math.PI/2
    camera.position.set(x-sign*2.85,2.04,z+sign*1.29)
    const room = engine.getRenderWidth()<1100 ? 1.16 : .76
    camera.setTarget(xyz(x+.38*sign,1.1,z-room*sign))
    bag.position.set(x,1.1,z+.14)
    buttonPos.set(x,1.34,z+.22)
    const packed=job.order?.packed??0
    bag.setEnabled(!!job.order)
    cups.forEach((c,i)=>{
      c.position.set(x+(i%2-.5)*.094,1.195,z+.1+Math.floor(i/2)*.088)
      c.setEnabled(packed>i)
    })
    const buyer=walkers[2].actor.root
    buyer.position.set(x+sign*1.22,.01,z+.12)
    buyer.rotation.y=-sign*Math.PI/2
    buyer.setEnabled(!!job.order||!!s.decision)
  }
  function frame(dt:number,keys:Set<string>,s:GameState){
    time+=dt
    let arrived=false
    working=!!s.job&&s.job.kind!=='delivery'
    for(let i=0;i<walkers.length;i++){
      const w=walkers[i],actor=w.actor, n=actor.root
      let speed=0
      if(i<8){
        n.position.set(w.x,.012,w.z)
        if(i===2)n.rotation.y=-1.57
        n.setEnabled(i===0?s.minute<805:i===1?s.minute<1260:i<=4?s.minute<715:i===6?s.minute<600||s.minute>=1200:i===7?s.minute>1050&&s.lan.plan==='夜市':true)
        if(working&&s.job?.kind==='cafe'&&i===0)n.position.z=.41
      }else{
        let dz=w.v*dt
        if(Math.abs(n.position.z+dz)>34||occupied(boxes,w.x,n.position.z+dz,.17)){w.v*=-1;dz=-dz}
        n.position.z+=dz
        n.rotation.y=w.v<0?Math.PI:0
        const offset=clamp(1.45-Math.abs(player.z-n.position.z),0,1)*Math.max(0,.72-Math.abs(player.x-w.x))
        n.position.x=w.x+(player.x<w.x?1:-1)*offset
        speed=Math.abs(w.v)
      }
      actor.pose(dt,time+i*2.52,speed,i<=1&&Math.sin(time)>.18)
    }
    if(working) {
      go()
      hero.pose(dt,time,0,!!s.job?.order)
      workplace(s)
    }else{
      bag.setEnabled(false);cups.forEach(c=>c.setEnabled(false))
      if(!s.job)arrived=move(dt,keys)
      hero.root.position.set(player.x,player.x>1&&player.x<10?-.04:.008,player.z)
      hero.root.rotation.y=player.heading
      follow(dt)
    }
    const night=light.apply(s.minute,time,hero.root.position,camera.position,s.weather)
    street.lights(night)
    traffic(dt,player.x,player.z,night)
    scene.render()
    return arrived
  }
  const project=(p:Pos,y=2.2)=>{
    const out=Vector3.Project(xyz(p.x,y,p.z),Matrix.IdentityReadOnly,scene.getTransformMatrix(),new Viewport(0,0,canvas.clientWidth,canvas.clientHeight))
    return out.z>0&&out.z<1?out:null
  }
  const resize=()=>engine.resize()
  window.addEventListener('resize',resize)
  return {engine,scene,camera,frame,go,project,buttonPos,get destination(){return nav},boxes}
}
