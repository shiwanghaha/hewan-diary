import type {Site} from '../sim/game'
export type Pos={x:number,z:number}
export type Box={x1:number,x2:number,z1:number,z2:number}
export const sites:Record<Site,Pos & {label:string,sub:string,icon:string,r:number}> = {
  cafe:{x:-5.1,z:2.4,label:'老王早点',sub:'早班兼职 · 简餐',icon:'cup',r:3.1},
  wholesale:{x:-5.1,z:25.8,label:'林姐批发部',sub:'询价 · 进货',icon:'box',r:3.2},
  station:{x:-.73,z:-9,label:'站前摊',sub:'早市 · 摊费 30 元',icon:'shop',r:2.7},
  home:{x:-7.3,z:-19,label:'安和里',sub:'租屋 · 生活目标',icon:'home',r:3.7},
  bus:{x:11.44,z:-9,label:'河湾站',sub:'跑腿 · 会友',icon:'bus',r:2.8},
  river:{x:14.63,z:23,label:'河湾夜市',sub:'夜市 · 摊费 18 元',icon:'shop',r:3}
}
export const siteIds=Object.keys(sites) as Site[]
export const distance=(p:Pos,q:Pos)=>Math.hypot(p.x-q.x,p.z-q.z)
export function nearest(p:Pos) {
  return siteIds.find(id=>{
    const s=sites[id]
    return distance(s,p)<=s.r || s.x<-4&&p.x<-6&&Math.abs(p.z-s.z)<3.65
  })
}
const playerRadius=.245
export function occupied(boxes:Box[],x:number,z:number,r=playerRadius) {
  if(x< -11.15||x>19.45||z< -34.65||z>39.5)return true
  for(const b of boxes) if(x>=b.x1-r&&x<=b.x2+r&&z>=b.z1-r&&z<=b.z2+r)return true
  return false
}
function clear(boxes:Box[],a:Pos,b:Pos){
  // Sweep the same footprint as occupied(). Sampling every few centimetres
  // misses corners when the movement frames fall between navigation samples.
  const minX=Math.min(a.x,b.x)-playerRadius, maxX=Math.max(a.x,b.x)+playerRadius
  const minZ=Math.min(a.z,b.z)-playerRadius, maxZ=Math.max(a.z,b.z)+playerRadius
  const nx=b.z-a.z,nz=a.x-b.x
  for(const box of boxes){
    if(box.x2<minX||box.x1>maxX||box.z2<minZ||box.z1>maxZ)continue
    // Once X and Z overlap, the segment normal is the only remaining
    // separating axis. Compare the projected centre with the expanded radius.
    const cx=(box.x1+box.x2)/2,cz=(box.z1+box.z2)/2
    const rx=(box.x2-box.x1)/2+playerRadius,rz=(box.z2-box.z1)/2+playerRadius
    if(Math.abs(nx*(cx-a.x)+nz*(cz-a.z))<=Math.abs(nx)*rx+Math.abs(nz)*rz)return false
  }
  return true
}
// Route on a 0.5 m grid, then skip waypoints where the whole swept path is clear.
export function route(boxes:Box[],from:Pos,to:Pos):Pos[]{
  if(occupied(boxes,from.x,from.z)||occupied(boxes,to.x,to.z))return []
  if(clear(boxes,from,to))return [to]
  const queue=[{x:from.x,z:from.z,parent:-1}], seen=new Set<string>()
  let found=-1
  for(let i=0;i<queue.length;i++){
    const node=queue[i]
    if(distance(node,to)<.65 && clear(boxes,node,to)){found=i;break}
    for(const [dx,dz] of [[0,1],[0,-1],[1,0],[-1,0]]){
      const x=node.x+dx*.5,z=node.z+dz*.5,key=Math.round(x*2)+','+Math.round(z*2)
      if(seen.has(key))continue
      seen.add(key)
      if(occupied(boxes,x,z,.27)||occupied(boxes,x-dx*.25,z-dz*.25))continue
      queue.push({x,z,parent:i})
    }
  }
  if(found===-1)return []
  const path:Pos[]=[to]
  for(let i=found;i>0;i=queue[i].parent)path.unshift(queue[i])
  let a=from
  const result:Pos[]=[]
  for(let i=0;i<path.length;i++){
    let j=path.length-1
    while(j>i&&!clear(boxes,a,path[j]))j--
    result.push(a=path[j]); i=j
  }
  return result
}
