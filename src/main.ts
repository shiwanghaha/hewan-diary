import './ui/style.css'
import { world, spawn } from './scene/world'
import { sites, distance, nearest, occupied } from './scene/path'
import { newGame, advance, act, getPanel, clock, type Site, type GameState } from './sim/game'
import { GameSave } from './save'
import { icon, drawMap, button, esc } from './ui/art'
import { hud, mapView, panelView, phoneView, pauseView } from './ui/views'

const el=(id:string)=>document.getElementById(id)!
const canvas=el('world') as HTMLCanvasElement
const layer=el('layer'),ui=el('hud')
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n))
const keys=new Set<string>()
type Mode='play'|'pause'|'phone'|'map'|'site'

async function start(){
  const store=new GameSave()
  let s=newGame(),loadFailed=false
  const player=spawn()
  try{
    const data=await store.read()
    if(data){s=data.game;Object.assign(player,data.player)}
  }catch{loadFailed=true}
  const env=world(canvas,player)
  if(occupied(env.boxes,player.x,player.z))Object.assign(player,spawn())
  let mode:Mode='play',site:Site|undefined,tab=0,speed=1,unread=true,confirm=''
  let notice=0,last=performance.now(),lastSave=last,lastStats=last,frames=0
  let stats='',mem='',refresh=true,renderKey='',overlayKey='',guideKey='',pinKey=''
  ui.innerHTML=hud()
  const mini=el('mini') as HTMLCanvasElement
  function toast(msg:string){
    el('toast').textContent=msg
    el('toast').hidden=false
    clearTimeout(notice)
    notice=window.setTimeout(()=>el('toast').hidden=true,3900)
  }
  async function save(manual=false){
    lastSave=performance.now()
    try{
      await store.write(s,player,manual)
      if(manual){toast('已保存 · 第 '+s.day+' 天 '+clock(s.minute));overlayKey='';sync()}
      return true
    }catch{
      toast(loadFailed?'存档读取异常，已停止写入，以保护原进度。':'保存失败，请检查可用空间和存储权限。')
      return false
    }
  }
  function enter(m:Mode,id?:Site){
    mode=m;site=id;confirm='';keys.clear();refresh=true
    overlayKey=guideKey=pinKey=''
    last=performance.now()
    if(mode==='phone'&&tab===0)unread=false
    if(mode==='pause'&&window.hewan)void window.hewan.stats().then(data=>{
      mem=' · '+data.memoryMB+' MB'
      const info=document.getElementById('stats')
      if(info)info.textContent=stats+mem
    }).catch(()=>{})
    if(m==='play')canvas.focus({preventScroll:true})
    sync()
  }
  function arrive(id:Site){
    env.go()
    speed=1
    enter('site',id)
  }
  function travel(id:Site){
    if(s.job)return toast('请先结束手头的工作。')
    if(nearest(player)===id)return arrive(id)
    enter('play')
    if(!env.go(id))toast('这里不太好走，往街道挪两步再试。')
  }
  function interact(){
    const id=nearest(player)
    if(id)arrive(id)
    else toast('靠近店铺、摊位或公交站再互动，按 M 打开地图。')
  }
  function update(next:GameState,direct=false){
    const old=s
    s=next
    if(old.phone[0]?.text!==s.phone[0]?.text)unread=true
    if(s.day!==old.day){
      speed=1
      env.go()
      Object.assign(player,spawn(),{x:-4,z:-19,yaw:.22,heading:.22})
      if(occupied(env.boxes,player.x,player.z))Object.assign(player,sites.home)
      enter('play')
      toast(s.message)
    }else if(old.job&&!s.job){
      speed=1;enter('play');toast(s.message)
    }else if(s.decision&&!old.decision){speed=1;refresh=true}
    else if(direct){
      if(!old.job&&s.job){speed=1;enter('play')}
      else if(s.message!==old.message&&!s.job?.order)toast(s.message)
    }else if(!s.job&&s.message!==old.message)toast(s.message)
    if(direct || old.day!==s.day || !!old.job!==!!s.job || old.decision!==s.decision){
      refresh=true;overlayKey=renderKey=''
      void save()
    }
  }
  function doAction(id:string){
    const where=s.job?.site??site
    if(!where || (mode!=='play'&&mode!=='site'))return
    if(!s.job&&nearest(player)!==where)return enter('play')
    const a=getPanel(s,where).actions.find(a=>a.id===id)
    if(!a||a.disabled)return
    update(act(s,where,id),true)
    sync()
  }
  function setRate(){
    if(mode!=='play'||s.decision)return
    speed=speed===1?4:speed===4?12:1
    toast(speed===1?'已恢复正常时间':'时间加速至 '+speed+' 倍')
    sync()
  }
  function command(cmd:string){
    const [action,value]=cmd.split(':')
    if(action==='act')return doAction(cmd.slice(4))
    if(action==='go')return travel(value as Site)
    switch(action){
      case 'stop':env.go();return
      case 'pause':return enter('pause')
      case 'close':return enter('play')
      case 'map':return s.job?toast('工作结束后可以导航。'):enter('map')
      case 'phone':case 'ledger':case 'tab':
        tab=action==='tab'?Number(value):action==='ledger'?1:0;return enter('phone')
      case 'interact':return interact()
      case 'save':void save(true);return
      case 'speed':return setRate()
      case 'full':
        if(window.hewan)void window.hewan.fullscreen()
        else if(document.fullscreenElement)void document.exitFullscreen()
        else void document.documentElement.requestFullscreen().catch(()=>toast('当前窗口不支持全屏。'))
        return
      case 'quit':void save().then(ok=>{if(ok)void window.hewan?.quit()});return
      case 'restart':case 'restore':confirm=action;overlayKey='';sync();return
      case 'apply':{
        if(value!==confirm)return
        const data=value==='restore'?store.restore():{game:newGame(),player:spawn()}
        if(!data)return
        s=data.game;Object.assign(player,data.player);env.go();speed=1;unread=true
        enter('play');void save();toast(value==='restore'?'已回到存档时间。':'新的一天，去街上看看吧。')
      }
    }
  }
  function sync(){
    const working=!!s.job&&mode==='play',covered=mode!=='play'
    const stateKey=[s.day,clock(s.minute),speed,s.cash,s.energy,s.weather,unread,player.x>10,player.z>16,mode,working,!!s.decision].join('/')
    if(renderKey!==stateKey){
      ui.className=covered?'covered':working?'working':''
      el('clock').textContent=clock(s.minute)
      el('weather').innerHTML=icon(s.weather.includes('雨')?'rain':s.minute>=1110?'moon':s.weather==='晴'?'sun':'cloud',29)
      el('day').textContent='第 '+s.day+' 天 · '+s.weather
      el('speed').textContent=(covered||s.decision?'暂停':speed+'×')
      el('cash').textContent='¥ '+s.cash
      el('energy').textContent=String(s.energy)
      el('level').style.width=s.energy+'%'
      el('level').style.backgroundColor=s.energy<21?'#f99969':''
      el('dot').hidden=!unread
      el('district').textContent=player.x>10&&player.z>16?'河湾广场':player.x>10?'河畔步道':player.z>16?'河边生活区':'站前商业街'
      renderKey=stateKey
    }
    const viewKey=[mode,tab,confirm,s.job?.order?.id,s.job?.order?.packed,s.job?.auto,s.decision,s.job?Math.floor(s.minute):'',site].join('/')
    if(viewKey!==overlayKey){
      const scroll=layer.querySelector('section')?.scrollTop??0
      layer.className=mode==='play'?(working?'side':''):mode==='site'||mode==='phone'?'dim side':'dim'
      if(mode==='map'){
        layer.innerHTML=mapView(player,env.destination)
        drawMap(el('chart') as HTMLCanvasElement,player,true,env.destination)
      }else if(mode==='phone')layer.innerHTML=phoneView(s,tab)
      else if(mode==='pause')layer.innerHTML=pauseView(!!window.hewan,store.hasSave,store.manualTime,stats+mem,confirm)
      else if(working||site){
        layer.innerHTML=panelView(s,s.job?.site??site!)
        if(working)layer.querySelector('section')!.scrollTop=scroll
      }else layer.innerHTML=''
      overlayKey=viewKey
    }
    if(!covered)markers()
  }
  function markers(){
    let html='',pos=null
    const a=el('anchor')
    if(s.job){
      if(s.job.order&&!s.job.auto&&!s.decision){
        const o=s.job.order,pack=o.packed<o.qty
        html=button('act:'+(pack?'pack:':'pay:')+o.id+':'+o.packed,
          icon(pack?'bag':'money',17)+(pack?'装袋 '+o.packed+'/'+o.qty:'收款 ¥'+o.qty*o.price),'pin primary')
        pos=env.project(env.buttonPos,env.buttonPos.y+.05)
      }
    }else{
      const near=nearest(player),nav=env.destination
      const next:Site=s.energy<20||s.minute>1260?'home':s.stock?(s.minute<960?'station':'river'):s.minute<660&&!s.cafe.worked?'cafe':'wholesale'
      const id=nav||near||next,poi=sites[id],d=Math.ceil(distance(player,poi))
      const hint=id==='cafe'?'11 点前开班 · 两小时 ¥40':id==='wholesale'?'打听进价，试着做点生意':poi.sub
      const headline=nav?'前往'+poi.label:near?poi.label:next==='cafe'?'老王早点招短工':next==='wholesale'?'去林姐批发部看看':poi.label
      const desc=nav?d+' 米 · 点击停止':near?'按 E 互动 · '+poi.sub:hint
      const newKey=headline+desc
      if(newKey!==guideKey){
        el('suggest').innerHTML=button(nav?'stop':near?'interact':'go:'+id,'<span class="badge">'+icon(nav?'compass':poi.icon,23)+'</span><div><b>'+esc(headline)+'</b><small>'+esc(desc)+'</small></div>'+icon(nav?'close':'go',18),'glass suggestion')
        guideKey=newKey
      }
      if(near||nav||d<21){
        pos=env.project(poi,id==='cafe'?2.2:2.42)
        html=button(near&&!nav?'interact':'go:'+id,icon(poi.icon,16)+esc(poi.label)+'<span>'+(near&&!nav?'E':d+' m')+'</span>','pin')
      }
    }
    const onScreen=pos&&pos.x>86&&pos.x<innerWidth-(s.job?420:86)&&pos.y>129&&pos.y<innerHeight-85
    a.hidden=!onScreen
    if(pos&&onScreen){
      a.style.left=Math.round(pos.x)+'px';a.style.top=Math.round(pos.y)+'px'
      if(html!==pinKey||!a.hasChildNodes()){a.innerHTML=html;pinKey=html}
    }
  }


  document.addEventListener('click',e=>{
    const b=(e.target as HTMLElement).closest('button')
    if(b?.dataset.cmd&&!b.disabled)command(b.dataset.cmd)
    else if(e.target===layer&&mode!=='play')enter('play')
  })
  addEventListener('keydown',e=>{
    const k=e.code
    if(e.metaKey||e.ctrlKey){
      if(k==='KeyS'){e.preventDefault();if(!e.repeat)void save(true)}
      return
    }
    keys.add(k)
    if(k==='F5'||k==='Space'||k.startsWith('Arrow'))e.preventDefault()
    if(e.repeat)return
    if(k==='F5')void save(true)
    else if(k==='Escape'||k==='Space')enter(mode==='play'?'pause':'play')
    else if(k==='KeyP')command(mode==='phone'?'close':'phone')
    else if(k==='KeyM')command(mode==='map'?'close':'map')
    else if(k==='KeyT')setRate()
    else if(k==='KeyE'){
      if(mode==='play'&&!s.job)interact()
      else if(mode==='site')enter('play')
      else if(mode==='play'&&s.job?.order&&!s.job.auto){
        const o=s.job.order
        doAction((o.packed<o.qty?'pack:':'pay:')+o.id+':'+o.packed)
      }
    }else if(k==='Digit1')layer.querySelector<HTMLButtonElement>('.actions .primary')?.click()
  })
  addEventListener('keyup',e=>keys.delete(e.code))
  let dragging=false,px=0,py=0
  canvas.onpointerdown=e=>{
    if(mode!=='play'||s.job)return
    canvas.setPointerCapture(e.pointerId);dragging=true;px=e.clientX;py=e.clientY
  }
  canvas.onpointermove=e=>{
    if(!dragging||mode!=='play'||s.job)return
    player.yaw+=(e.clientX-px)*.005
    player.pitch=clamp(player.pitch+(e.clientY-py)*.004,-.10,.78)
    px=e.clientX;py=e.clientY
  }
  canvas.onlostpointercapture=()=>dragging=false
  canvas.onwheel=e=>{if(mode==='play'&&!s.job)player.zoom=clamp(player.zoom+e.deltaY*.008,2.1,6.8)}
  canvas.oncontextmenu=e=>e.preventDefault()
  addEventListener('blur',()=>{keys.clear();dragging=false;void save()})
  addEventListener('resize',()=>{refresh=true})
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){void save();if(mode==='play')enter('pause')}
    last=performance.now()
  })
  window.addEventListener('pagehide',()=>void save())
  function status(ms:number){
    const fps=1000/ms
    stats=(window.hewan?'桌面版':'浏览器')+' · '+env.engine.getRenderWidth()+' × '+env.engine.getRenderHeight()+
      (ms?' · '+fps.toFixed(0)+' FPS · '+ms.toFixed(1)+' ms':'')
  }
  status(0)
  if(loadFailed)toast('无法读取现有存档，本次仅试玩，保留原文件。')
  let ready=false,mapTimer=0
  env.engine.runRenderLoop(()=>{
    const now=performance.now(),elapsed=Math.max(0,(now-last)*.001)
    last=now
    const stopped=mode!=='play'||!!s.decision
    if(stopped&&!refresh){frames=0;lastStats=now;return}
    const dt=stopped?0:Math.min(.16,elapsed)
    if(!stopped){
      update(advance(s,Math.min(elapsed,.65)*speed*.5))
      if(now-lastStats>1800&&frames){
        status((now-lastStats)/frames);frames=0;lastStats=now
      }
      frames++
      if(now-lastSave>15000)void save()
    }
    refresh=false
    const nav=env.destination
    const here=env.frame(dt,keys,s)
    if(here&&nav&&mode==='play')arrive(nav)
    if(now-mapTimer>55||!ready){drawMap(mini,player,false,env.destination);mapTimer=now}
    sync()
    if(!ready){
      ready=true;el('loading').hidden=true;Reflect.set(window,'__hewanReady',true)
    }
  })
}
void start().catch(error=>{
  console.error(error)
  el('loading').innerHTML='<div class="loadingTitle">河湾日记</div><p>街景加载失败。请确认已开启图形加速并支持 WebGL 2。</p><small>'+esc(String(error))+'</small>'
})
