import { test, type TestContext } from 'node:test'
import { setImmediate } from 'node:timers/promises'
import assert from 'node:assert/strict'
import { act, newGame } from '../src/sim/game'
import { GameSave } from '../src/save'

const spawn=()=>({x:-1.85,z:-3.5,yaw:-.19,pitch:.157,zoom:4.7,heading:-.25})
function emulateDesktop(t:TestContext, text:string|null=null) {
  const data={text,fail:false}
  Object.defineProperty(globalThis,'window',{configurable:true,value:{hewan:{
    load:async()=>data.text,
    save:async(value:string)=>{
      await setImmediate()
      if (data.fail) throw Error('写入失败')
      data.text=value
    }
  }}})
  t.after(()=>{Reflect.deleteProperty(globalThis,'window')})
  return data
}

test('手动存档仍在落盘时触发自动保存，重启后两个进度、朝向和订单分开恢复', async t=>{
  emulateDesktop(t)
  const store=new GameSave()
  assert.equal(await store.read(),null)
  const player=spawn()
  const shift=act(newGame(),'cafe','shift')
  const one=act(shift,'cafe','pack:1:0')
  const two=act(one,'cafe','pack:1:1')
  const manual=store.write(one,player,true)
  player.yaw=.25
  const autosave=store.write(two,player)
  await Promise.all([manual,autosave])
  const restarted=new GameSave()
  assert.deepEqual(await restarted.read(),{game:two,player})
  assert.deepEqual(restarted.restore(),{game:one,player:spawn()})
  const snap=restarted.restore()!
  snap.game.cash=1000
  assert.equal(restarted.restore()!.game.cash,300)
})

test('存档失败不会替换可读记录，之后的保存可以成功',async t=>{
  const disk=emulateDesktop(t)
  const store=new GameSave()
  await store.write(newGame(),spawn(),true)
  disk.fail=true
  await assert.rejects(store.write(act(newGame(),'home','meal'),spawn(),true),/写入失败/)
  disk.fail=false
  await store.write(act(newGame(),'home','meal'),spawn())
  const restarted=new GameSave()
  assert.equal((await restarted.read())!.game.cash,280)
  assert.equal(restarted.restore()!.game.cash,300)
})

test('遇到新版本的存档时不覆盖用户原文件',async t=>{
  const disk=emulateDesktop(t,'{"format":2}')
  const store=new GameSave()
  await assert.rejects(store.read(),/版本/)
  await assert.rejects(store.write(newGame(),spawn()),/停止覆盖/)
  assert.equal(disk.text,'{"format":2}')
})
