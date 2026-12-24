import type { Scene } from '@babylonjs/core'
import { type Brush, type UV, paint, seed } from './streetGeometry'

const typeface = '"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif'

// Overlay successively finer noise at constant average brightness. Drawing the
// same coarse grid on opposite edges keeps the repeated ground tiles seamless.
function weather(c:Brush,n:number,strength:number,r:()=>number) {
  const tile=document.createElement('canvas')
  tile.width=n;tile.height=n
  const g=tile.getContext('2d')!
  const img=g.createImageData(n,n)
  for(let i=0;i<img.data.length;i+=4){
    const v=Math.floor(r()*255)
    img.data[i]=img.data[i+1]=img.data[i+2]=v;img.data[i+3]=255
  }
  g.putImageData(img,0,0)
  c.save();c.globalCompositeOperation='overlay';c.globalAlpha=strength
  c.drawImage(tile,0,0,c.canvas.width,c.canvas.height); c.restore()
}
export function surface(scene:Scene, kind:'road'|'tile'|'wall'|'wood'|'granite'|'brick') {
  const r=seed(8761)
  const size=kind==='tile'||kind==='road'?1024:512
  return paint(scene,'hw.'+kind,size,size,c=>{
    c.fillStyle=kind==='road'?'#52565c':kind==='tile'?'#625f5d':kind==='wood'?'#755036':kind==='brick'?'#655d53':'#e4e1d9'
    c.fillRect(0,0,size,size)
    if(kind==='tile'||kind==='brick'||kind==='wood') {
      const w=kind==='tile'?128:kind==='brick'?64:256, h=kind==='tile'?64:kind==='brick'?32:32
      for(let j=0;j<size/h;j++) for(let i=-1;i<size/w;i++) {
        const x=w*i+w*(j%2)/2, y=h*j, tone=160+Math.floor(r()*20)
        c.fillStyle=kind==='wood'?'hsl(29,43%,'+(51+r()*12)+'%)':kind==='brick'?'hsl(19,30%,'+(50+r()*15)+'%)':'rgb('+tone+','+(tone+1)+','+(tone-1)+')'
        c.fillRect(x+1,y+1,w-2,h-2)
        c.fillStyle='rgba(255,251,234,.33)'
        c.fillRect(x+1,y+1,w-2,1.5);c.fillRect(x+1,y+1,1.5,h-2)
        c.fillStyle='rgba(30,20,16,.22)'
        c.fillRect(x+1,y+h-2,w-2,1);c.fillRect(x+w-2,y+1,1,h-2)
        if (kind==='wood') for(let k=0;k<30;k++) {
          c.fillStyle='rgba(40,20,10,'+r()*.12+')'
          c.fillRect(x+5+r()*180,y+1+r()*29,5+r()*67,1)
        }
      }
    }
    if(kind==='wall') {
      for(let i=0;i<100;i++){
        const x=r()*size,y=r()*size,w=1+r()*25,h=r()*150
        const grad=c.createLinearGradient(x,y,x,y+h)
        grad.addColorStop(0,'rgba(74,49,26,0.09)'); grad.addColorStop(1,'rgba(74,49,26,0)')
        c.fillStyle=grad;c.fillRect(x,y,w,h)
      }
    }
    if(kind==='road') {
      for(let i=0;i<14;i++) {
        let x=150+r()*700,y=150+r()*700
        c.beginPath();c.moveTo(x,y)
        const angle=r()*6.28
        for(let j=0;j<24;j++){
          x+=8*Math.cos(angle)+r()*9-4.5
          y+=8*Math.sin(angle)+r()*9-4.5
          c.lineTo(x,y)
        }
        c.strokeStyle='rgba(18,17,20,0.39)';c.lineWidth=.6+r()*1.4;c.stroke()
      }
    }
    weather(c,8,.075,r);weather(c,38,.055,r);weather(c,135,.08,r)
    weather(c,size,kind==='road'?.27:.11,r)
  })
}
export function foliage(scene: Scene) {
  return paint(scene,'hw.crown',256,256,c=>{
    const r=seed(313)
    for(let i=0;i<425;i++){
      const theta=r()*Math.PI*2, radius=Math.sqrt(r())*(91+Math.sin(theta*5)*12)
      const x=128+radius*Math.cos(theta),y=128+radius*Math.sin(theta)
      c.save();c.translate(x,y);c.rotate(theta+r()*2-1)
      const l=6+r()*15
      c.fillStyle='hsl('+(77+r()*31)+','+(26+r()*22)+'%,'+(25+radius*.13+r()*20)+'%)'
      c.beginPath();c.moveTo(-l,0);c.quadraticCurveTo(0,-l,l,0);c.quadraticCurveTo(0,l,-l,0);c.fill()
      c.restore()
    }
  })
}
export function shade(scene:Scene) {
  return paint(scene,'hw.shade',128,128,c=>{
    const gradient=c.createRadialGradient(64,64,2,64,64,64)
    gradient.addColorStop(0,'rgba(16,20,24,.48)');gradient.addColorStop(.45,'rgba(21,19,21,.29)');gradient.addColorStop(1,'rgba(19,17,23,0)')
    c.fillStyle=gradient;c.fillRect(0,0,128,128)
  })
}
export function signs(scene:Scene) {
  const uv:Record<string,UV>={}
  const texture=paint(scene,'hw.illustrations',2048,2048,c=>{
    const r=seed(5023)
    function panel(id:string,x:number,y:number,w:number,h:number,base:string,draw:()=>void) {
      c.save()
      c.translate(x,y)
      c.fillStyle=base;c.fillRect(0,0,w,h)
      c.beginPath();c.rect(0,0,w,h);c.clip()
      draw()
      c.restore()
      uv[id]=[(x+2)/2048,1-(y+h-2)/2048,(x+w-2)/2048,1-(y+2)/2048]
    }
    function label(s:string,x:number,y:number,size:number,fill:string,weight=700,ff=typeface) {
      c.fillStyle=fill;c.font=weight+' '+size+'px '+ff;c.textAlign='center';c.textBaseline='middle';c.fillText(s,x,y)
    }
    const stores=[
      ['老王早点','#96392a','#ffe8bb','豆浆  ·  包子  ·  油条'],
      ['林姐批发部','#135751','#fff5df','饮  品　｜　粮  油　｜　日  百'],
      ['安 和 里','#414748','#fbe1b1','河湾路    18  弄'],
      ['河湾邮局','#115648','#f4dc97','POST   •   车站营业所'],
      ['巷子口面馆','#71312b','#fce2a6','鲜 汤  ·  手 工 面'],
      ['光 明 理 发','#285168','#fff7e0','男 士　　女 士'],
      ['滨河书屋','#413d38','#efe0c1','BOOKS    &    COFFEE'],
      ['一家便利店','#c86631','#fff1d4','EVERYDAY    07 — 23']
    ]
    stores.forEach(([s,bg,fg,tag],i)=>{
      panel('shop'+i,(i%2)*1024,Math.floor(i/2)*256,1024,256,bg,()=>{
        c.strokeStyle=fg;c.globalAlpha=.68;c.lineWidth=4;c.strokeRect(15,15,994,226)
        c.lineWidth=1;c.strokeRect(24,24,976,208);c.globalAlpha=1
        c.fillStyle='rgba(0,0,0,.17)';c.fillRect(0,0,1024,11)
        c.shadowColor='rgba(36,15,9,.6)';c.shadowOffsetX=3;c.shadowOffsetY=5;c.shadowBlur=3
        label(i===0?'老 王 早 点':s,512,104,146,fg,800,i<=2?'"STKaiti","Kaiti SC","KaiTi",'+typeface:typeface)
        label(tag,512,205,32,fg,500)
        c.shadowColor='transparent'
        for(let j=0;j<580;j++) {
          c.fillStyle='rgba(244,223,196,'+(r()*.15)+')';c.fillRect(r()*1024,r()*256,r()*5,r()*4)
        }
      })
    })
    panel('menu',0,1024,384,640,'#263931',()=>{
      c.strokeStyle='#cebc8d';c.lineWidth=3;c.strokeRect(11,11,362,618)
      label('手作早餐',192,70,55,'#f4d37f')
      ;['肉  包     3.0','菜  包     2.0','油  条     2.5','热豆浆    3.0','茶叶蛋    2.0'].forEach((v,i)=>label(v,191,174+i*77,45,'#fff8e4',500))
      label('请 按 序 排 队',192,570,32,'#d7bb88')
    })
    panel('jobs',384,1024,256,384,'#f3dfaf',()=>{
      c.strokeStyle='#973b2b';c.lineWidth=4;c.strokeRect(10,10,236,364)
      label('招 工',128,82,82,'#993624');label('早班帮手',128,170,44,'#462922')
      label('欢迎来店',128,245,37,'#453127',400);label('当面详谈',128,305,37,'#453127',400)
    })
    panel('vertical',640,1024,160,640,'#b33d27',()=>{
      c.strokeStyle='#ffca74';c.lineWidth=5;c.strokeRect(9,9,142,622)
      ;['老','王','早','点'].forEach((l,i)=>label(l,80,100+149*i,113,'#fff0c1'))
    })
    panel('air',800,1024,384,256,'#d9d5bc',()=>{
      c.fillStyle='#373e3a';c.beginPath();c.arc(134,128,106,0,Math.PI*2);c.fill()
      for(let i=0;i<6;i++){
        c.save();c.translate(134,128);c.rotate(Math.PI*i/3)
        c.fillStyle='#6b6f66';c.beginPath();c.ellipse(54,10,48,19,.28,0,Math.PI*2);c.fill();c.restore()
      }
      c.strokeStyle='#c4c6b8';c.lineWidth=3
      for(let i=20;i<115;i+=8) { c.beginPath();c.arc(134,128,i,0,Math.PI*2);c.stroke() }
      for(let i=0;i<8;i++) {
        c.save();c.translate(134,128);c.rotate(Math.PI*i/4);c.fillStyle='#c7cbc3';c.fillRect(-2,0,4,110);c.restore()
      }
      c.fillStyle='#206073';c.fillRect(277,32,82,24)
      for(let i=0;i<12;i++){c.fillStyle='#94958d';c.fillRect(272,126+i*8,91,3)}
    })
    panel('schedule',1184,1024,384,640,'#e6ead8',()=>{
      c.fillStyle='#156757';c.fillRect(0,0,384,102);label('河湾路口',192,54,56,'#f1f3e6')
      ;['12','37','105','308','601'].forEach((v,i)=>{
        const top=117+i*99;c.fillStyle='#397c69';c.fillRect(14,top,90,80)
        label(v,59,top+40,38,'#ffffe4')
        for(let j=0;j<7;j++){ c.fillStyle='#3d514a';c.fillRect(118,top+j*12,170+r()*70,5) }
      })
    })
    panel('poster',1568,1024,480,640,'#e7d6a3',()=>{
      c.fillStyle='#dc643d';c.beginPath();c.arc(319,337,112,0,6.29);c.fill()
      ;['#7a9880','#558978','#14695f','#1f4544'].forEach((v,i)=>{
        c.fillStyle=v;c.beginPath();c.moveTo(0,640)
        for(let x=0;x<=500;x+=8)c.lineTo(x,352+60*i+Math.sin(x*.015+i*2)*46)
        c.lineTo(500,640);c.fill()
      })
      label('慢游河湾',240,108,91,'#154c45',800)
      label('R I V E R   W A L K',240,186,30,'#154c45')
      label('滨 河 步 道　　向 南 一 百 米',240,590,24,'#fae8ba',500)
    })
    panel('bus',0,1664,1024,192,'#146554',()=>{
      label('河湾路口　｜　公交站',512,95,76,'#fffceb')
    })
    panel('bridge',1024,1664,1024,192,'#354449',()=>{
      label('河    湾    大    桥',512,92,114,'#fdd392',600)
    })
    panel('address',0,1856,512,192,'#175988',()=>{
      label('河湾路   18',256,95,85,'#ffffff')
    })
    panel('market',512,1856,1024,192,'#933b2c',()=>{
      label('河 湾 广 场　 ·　 晚 市',512,94,76,'#ffecc4')
    })
    panel('box',1536,1856,512,192,'#c29962',()=>{
      label('↑↑　小心轻放',256,94,67,'#644222')
    })
  })
  return { texture, uv }
}
