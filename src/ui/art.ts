import { siteIds, sites, type Pos } from '../scene/path'
import type { Player } from '../scene/world'
import type { Site } from '../sim/game'

const paths:Record<string,string> = {
  cup:'M4 8h13v6a6 6 0 0 1-6 6H9a5 5 0 0 1-5-5zM17 9h2a3 3 0 0 1 0 6h-2M7 3v2m4-2v2m4-2v2',
  box:'M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5M12 12v10M7 5l10 5v4',
  home:'M3 10l9-8 9 8v10H15v-7H9v7H3z',
  bus:'M5 19V6q0-3 3-3h8q3 0 3 3v13zM5 7h14M5 13h14M8 16h1m6 0h1M7 19v2m10-2v2',
  shop:'M4 11v10h16V11M9 21v-7h6v7M5 3h14l3 6q-2 5-5 1-2 4-5 0-3 4-5 0-3 4-5-1zM9 3L7 10m8-7 2 7',
  map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16',
  phone:'M8 2h8q3 0 3 3v14q0 3-3 3H8q-3 0-3-3V5q0-3 3-3zM10 18h4',
  pin:'M12 22Q4 13 4 9a8 8 0 0 1 16 0q0 4-8 13z M15 9a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  money:'M19 7V3L5 5Q3 5 3 7v11q0 2 2 2h16V7H3m18 5h-5a2 2 0 0 0 0 4h5',
  energy:'M14 2 4 14h7l-1 8L20 10h-7z',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0 M12 1v3M12 20v3M1 12h3M20 12h3M4 4l2 2m12 12 2 2M20 4l-2 2M6 18l-2 2',
  moon:'M20 15A9 9 0 0 1 9 3a9.5 9.5 0 1 0 11 12',
  cloud:'M6 17a4 4 0 0 1-1-8 7 7 0 0 1 13-1 4.5 4.5 0 0 1 0 9z',
  rain:'M6 14a4 4 0 0 1 0-8 6 6 0 0 1 12 1 3.5 3.5 0 0 1 0 7zM8 17l-1 3m6-3-1 4m6-4-1 3',
  fast:'M3 5l9 7-9 7zM12 5l9 7-9 7z',
  pause:'M7 5v14M17 5v14',
  close:'M5 5l14 14M19 5 5 19',
  go:'M4 12h16m-7-7 7 7-7 7',
  compass:'M3 11 21 3l-8 18-2-8z',
  save:'M3 3h14l4 4v14H3z M8 3v6h8V3M8 21v-8h8v8',
  reload:'M3 10a9 9 0 1 1 1 7M3 4v6h6',
  full:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  journal:'M12 6Q7 3 2 4v15q5-1 10 2 5-3 10-2V4q-5-1-10 2v15',
  tick:'M4 12l5 5L20 6',
  chat:'M5 4h14q2 0 2 2v10q0 2-2 2H9l-6 4V6q0-2 2-2z M8 9h8m-8 4h5',
  bag:'M5 8h14l2 13H3z M8 10V6a4 4 0 0 1 8 0v4',
  sound:'M3 9h4l5-5v16l-5-5H3z M16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14',
  mute:'M3 9h4l5-5v16l-5-5H3z M16 9l6 6m0-6-6 6',
}
export const icon=(id:string,size=20)=>'<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="'+(id==='pause'?3:1.8)+'" aria-hidden="true"><path d="'+paths[id]+'"/></svg>'
export const esc=(str:string)=>str.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
export const button=(cmd:string,label:string,cls='',title='')=>'<button class="'+cls+'" data-cmd="'+esc(cmd)+'"'+(title?' title="'+esc(title)+'" aria-label="'+esc(title)+'"':'')+'>'+label+'</button>'

// Geography is shared by the pocket map and the overview. North is positive Z.
export function drawMap(el:HTMLCanvasElement,p:Player,full=false,dest?:Site){
  const c=el.getContext('2d')!,width=el.width,height=el.height
  const scale=full?height/79:width/48
  const x=(v:number)=>width/2+(v-(full?4:p.x))*scale
  const y=(v:number)=>height/2-(v-(full?2:p.z))*scale
  function rect(a:number,b:number,w:number,h:number,color:string){
    c.fillStyle=color;c.fillRect(x(a),y(b+h),w*scale,h*scale)
  }
  function dot(pos:Pos,r:number,color:string){
    c.beginPath();c.arc(x(pos.x),y(pos.z),r*scale,0,Math.PI*2);c.fillStyle=color;c.fill()
  }
  c.fillStyle='#25403f';c.fillRect(0,0,width,height)
  rect(-6.6,-80,25,160,'#49615c')
  rect(11,-80,9,160,'#567664')
  rect(19.5,-80,35,160,'#27848d')
  rect(20,-80,.25,160,'#7ebeb3')
  for(let a=0;a<22;a++){
    rect(22+a%5*2,a*6-55,2.3,.18,'#52a1a3')
    dot({x:17.5,z:a*6-56},1.3,'#355d4c')
    dot({x:-.1,z:a*6-53},.86,'#364e45')
  }
  for(const v of [-52,-41,-30,-19,-8,2,13,25,36,47,58]){
    rect(-18,v-4,11,8,'#798780')
    rect(-33,v-4,12,8,'#5c7168')
  }
  rect(.6,-80,9.5,160,'#a5aca2')
  rect(1,-80,8.7,160,'#788786')
  rect(5.2,-80,.18,160,'#d6c38f')
  rect(13,-80,1.7,160,'#9fafa0')
  for(const z of [-12,10.5,34.5])for(let k=0;k<10;k++)rect(1.2+k*.85,z-1,.46,2,'#d8d9c9')
  if(dest){
    c.beginPath();c.moveTo(x(p.x),y(p.z));c.lineTo(x(sites[dest].x),y(sites[dest].z))
    c.strokeStyle='#ffcc62';c.lineWidth=.5*scale;c.setLineDash([scale,scale]);c.stroke();c.setLineDash([])
  }
  siteIds.forEach((id,i)=>{
    const site=sites[id]
    dot(site,full?2.55:1.58,'#112b2b')
    dot(site,full?2.32:1.25,id===dest||id==='cafe'?'#ffd47b':id==='home'?'#72e3c5':'#fbf8e6')
    if(full){
      c.fillStyle='#183134';c.font='bold '+2.6*scale+'px sans-serif';c.textAlign='center';c.textBaseline='middle'
      c.fillText(String(i+1),x(site.x),y(site.z)+1)
    }
  })
  c.save();c.translate(x(p.x),y(p.z));c.rotate(p.yaw);c.scale(scale,scale)
  c.beginPath();c.moveTo(0,0);c.arc(0,0,10,-2.18,-.96);c.closePath()
  c.fillStyle='#f8f9db30';c.fill()
  c.beginPath();c.moveTo(0,-3.1);c.lineTo(2.25,2.15);c.lineTo(0,1.15);c.lineTo(-2.25,2.15);c.closePath()
  c.lineWidth=1.04;c.strokeStyle='#183636';c.stroke();c.fillStyle='#fff5b7';c.fill();c.restore()
}
