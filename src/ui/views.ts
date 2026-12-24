import { icon, esc, button } from './art'
import { sites, siteIds, distance, type Pos } from '../scene/path'
import { clock, getPanel, tips, known, type GameState, type Site } from '../sim/game'

export const shortcuts=(entries:string[][])=>entries.map(([key,text])=>'<span><kbd>'+key+'</kbd>'+text+'</span>').join('')
const close=button('close',icon('close'),'round','返回街区 Esc')
export function hud(){
  return '<div class="bar"><div class="glass time">'+
    '<span class="sun" id="weather"></span><div><b id="clock"></b><small id="day"></small></div>'+
    button('speed',icon('fast',16)+'<span id="speed"></span>','speed','切换速度 T')+'</div>'+
    '<div class="barRight"><button class="glass wallet" data-cmd="ledger" title="查看账本">'+
    icon('money',21)+'<b id="cash"></b><span class="meter">'+icon('energy',18)+'<span id="energy"></span><i><i id="level"></i></i></span></button>'+
    button('phone',icon('phone',22)+'<i id="dot"></i>','glass quick','手机 P')+
    button('pause',icon('pause',19),'glass quick','暂停 Esc')+'</div></div>'+
    button('map','<div class="radar"><canvas width="360" height="360" id="mini"></canvas><b>N</b></div>'+
      '<span class="district"><kbd>M</kbd><strong id="district"></strong></span>','radarBtn','街区地图 M')+
    '<div id="guide">'+shortcuts([['WASD','移动'],['Shift','跑步'],['拖动','视角'],['E','互动'],['P','手机']])+'</div>'+
    '<div id="anchor"></div><div id="suggest"></div><div role="status" id="toast" hidden></div>'
}
export function mapView(player:Pos,dest?:Site){
  return '<section class="sheet atlas"><header><div><small>步行导航</small><h1>河湾街区</h1></div>'+close+'</header>'+
    '<div class="mapBody"><div class="chart"><canvas id="chart" width="620" height="880"></canvas><span>↑ 北</span></div>'+
    '<div class="routes">'+siteIds.map((id,i)=>{
      const s=sites[id]
      return button('go:'+id,'<span class="index">'+(i+1)+'</span><div><b>'+esc(s.label)+'</b><small>'+s.sub+'</small></div><small>'+(dest===id?'前往中':Math.ceil(distance(player,s))+' m')+'</small>'+icon('go',16),'route')
    }).join('')+'</div></div><footer>选择地点自动步行，按方向键随时接手。距离按直线估算。</footer></section>'
}
const stamp=(x:{day:number,minute:number})=>'第 '+x.day+' 天　'+clock(x.minute)
const paragraph=(str:string)=>'<p>'+esc(str)+'</p>'
const post=(from:string,when:string,body:string)=>'<article><div class="line"><b>'+esc(from)+'</b><small>'+when+'</small></div>'+paragraph(body)+'</article>'
const tabs=['消息','账本','街坊','图鉴']
export function phoneView(s:GameState,tab:number){
  let feed=''
  if(tab===0){
    feed='<div class="feature"><b>今天的安排</b>'+tips(s).map(paragraph).join('')+'</div>'+
      s.phone.map(m=>post(m.from,stamp(m),m.text)).join('')
  }else if(tab===1){
    const remain=s.cash-s.debt-s.credit-140
    feed='<div class="feature"><small>手中现金</small><h1>¥ '+s.cash+'</h1>'+paragraph(known(s))+
      paragraph('扣除欠款和下期租金后，'+(remain<0?'还差 '+(-remain):'还余 '+remain)+' 元。')+'</div>'+
      s.ledger.map(r=>'<article><div class="line"><b>'+esc(r.title)+'</b><b class="'+(r.amount>=0?'plus':'')+'">'+(r.amount>0?'+':'')+r.amount+' 元</b></div><div class="line"><small>'+stamp(r)+'</small><small>结余 '+r.balance+' 元</small></div></article>').join('')+
      (s.ledger.length<300?post('搬进安和里','第 1 天　07:00','带来 300 元，首周房租已付。'):'<footer>仅显示最近 300 笔流水</footer>')
  }else if(tab===2){
    const entries=Object.entries(s.friends).filter(([,f])=>f.memory)
    feed=entries.map(([k,f])=>post(k,f.trust<0?'有些失望':f.trust>1?'熟悉':'打过交道',f.memory)).join('')||
      post('还没认识新朋友','','逛逛早餐店、批发部和车站，也许有人愿意聊上几句。')
  }else{
    feed='<div class="feature"><b>生活里的经济学</b>'+paragraph(s.book.length?'已解锁 '+s.book.length+' 个概念。每项保留最近的一次经历。':'你做过的选择，会变成这里的案例。试试替老王完成一单，看看货款进了谁的口袋。')+'</div>'+
      s.book.map(m=>post(m.title,stamp(m),m.text)).join('')
  }
  return '<section class="sheet phone"><header><div><small>'+stamp(s)+'</small><h1>随身手记</h1></div>'+close+'</header>'+
    '<nav>'+tabs.map((t,i)=>button('tab:'+i,t,i===tab?'active':'')).join('')+'</nav><div class="scroll">'+feed+'</div></section>'
}
export function panelView(s:GameState,site:Site){
  const panel=getPanel(s,site),job=s.job
  const rows=panel.actions.map((a,i)=>{
    const main=!a.disabled && (i===0&&a.id!=='auto'||job&&!job.order&&a.id==='wait')
    const label=(main?'<kbd>1</kbd>':'')+esc(a.label)+(a.disabled?'<small>'+esc(a.disabled)+'</small>':'')
    return a.disabled?'<button disabled>'+label+'</button>':button('act:'+a.id,label,main?'primary':a.id==='leave'?'leave':'')
  })
  return '<section class="sheet interaction"><header><div><small>'+icon(sites[site].icon,16)+
    (s.decision?'  等你决定':job?(job.auto?'  自动工作中':'  手动工作中'):'  '+sites[site].sub)+'</small><h1>'+esc(panel.title)+'</h1></div>'+
    (job?button('pause',icon('pause',18),'round','暂停 Esc'):close)+'</header>'+
    (job?'<progress value="'+(s.minute-job.start)+'" max="'+(job.end-job.start)+'"></progress>':'')+
    '<p>'+esc(panel.text)+'</p><div class="actions">'+rows.join('')+'</div></section>'
}
export function pauseView(desktop:boolean,hasSave:boolean,manualTime:string,stats:string,confirm:string){
  const saveBtn=button('save',icon('save',18)+'保存进度')
  const loadBtn=hasSave?button('restore',icon('reload',18)+'读档'):'<button disabled>读档</button>'
  return '<section class="sheet pause"><header><div><small>时间已暂停</small><h1>河湾日记</h1></div>'+close+'</header>'+
    (confirm?'<p>'+ (confirm==='restart'?'从第一天重新开始，将替换自动存档。手动存档会保留。':'将回到'+esc(manualTime||'最近一次自动保存的进度')+'。')+'</p><div class="controls">'+button('apply:'+confirm,'确认','primary')+button('pause','取消')+'</div>':
    '<div class="controls">'+button('close','继续游戏 '+icon('go',18),'primary')+saveBtn+loadBtn+button('full',icon('full',17)+'全屏切换')+button('restart','重新开始')+
      (desktop?button('quit','保存并退出'):'')+'</div><p>每 15 秒自动保存 · '+esc(manualTime||'暂无手动存档')+'</p>'+
    '<div class="help">'+shortcuts([['WASD','移动'],['Shift','跑步'],['拖动','转动视角'],['滚轮','镜头距离'],['E','互动'],['M','地图导航'],['P','手机'],['T','时间倍率'],['Esc','暂停或返回'],['F5','手动保存']])+'</div>')+
    '<footer id="stats">'+esc(stats)+'</footer></section>'
}
