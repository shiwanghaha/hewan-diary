import { clock, type GameState } from './sim/game'
import type { Player } from './scene/world'
import { siteIds } from './scene/path'

declare global {
  interface Window {
    hewan?: {
      save(text:string): Promise<void>
      load(): Promise<string|null>
      quit(): Promise<void>
      fullscreen(): Promise<void>
      stats(): Promise<{memoryMB:number,platform:string}>
    }
  }
}

export type Snapshot={ game:GameState, player:Player }
type Archive={format:1,auto:Snapshot,manual:Snapshot|null}
const key='hewan.save.v1'
function validate({game:s,player:p}:Snapshot){
  if(s.version!==1 || !Number.isInteger(s.day) || !(s.minute>=420&&s.minute<1380) ||
    !Number.isFinite(s.cash) || ![p.x,p.z,p.yaw,p.pitch,p.zoom,p.heading].every(Number.isFinite) ||
    !Array.isArray(s.phone) || !Array.isArray(s.ledger) || !Array.isArray(s.book) || !s.friends ||
    (s.job&&!siteIds.includes(s.job.site))) throw Error('无法识别这个版本的存档。')
}
export class GameSave {
  private last:Archive|null=null
  private locked=false
  private pending=Promise.resolve()
  async read(){
    try{
      const text=window.hewan? await window.hewan.load():localStorage.getItem(key)
      if(!text)return null
      const data:Archive=JSON.parse(text)
      if(data.format!==1)throw Error('存档版本不兼容')
      validate(data.auto)
      if(data.manual)validate(data.manual)
      this.last=data
      return this.restore(true)
    }catch(e){
      this.locked=true
      throw e
    }
  }
  get hasSave(){return !!this.last}
  get manualTime(){
    const s=this.last?.manual?.game
    return s?'手动存档 · 第 '+s.day+' 天 '+clock(s.minute):''
  }
  restore(auto=false){
    return this.last?structuredClone(auto?this.last.auto:this.last.manual??this.last.auto):null
  }
  async write(game:GameState,player:Player,manual=false){
    if(this.locked)throw Error('无法读取现有存档，已停止覆盖')
    const auto={game,player:{...player}}
    validate(auto)
    // A keypress and a blur can arrive together. Wait for the previous manual
    // slot to commit before constructing a subsequent desktop autosave.
    const archive=():Archive=>({format:1,auto,manual:manual?auto:this.last?.manual??null})
    const bridge=window.hewan
    if(!bridge){
      const next=archive()
      localStorage.setItem(key,JSON.stringify(next))
      this.last=next
      return
    }
    const write=this.pending.then(async()=>{
      const next=archive()
      await bridge.save(JSON.stringify(next))
      this.last=next
    })
    this.pending=write.catch(()=>{})
    return write
  }
}
