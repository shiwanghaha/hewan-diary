// Run with Node 22+ from any directory. No WebGL, browser, or generated files.
// Bundle the real player controller, street collision geometry and navigation in
// memory; replace the renderer only so this exercises world.go() and world.frame().
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { compileFunction } from 'node:vm'
import { buildSync } from 'esbuild'
import * as babylon from '@babylonjs/core'

const { outputFiles } = buildSync({
  stdin: {
    resolveDir: fileURLToPath(new URL('..', import.meta.url)),
    contents: `
      export { spawn, world } from './src/scene/world'
      export { distance, nearest, occupied, siteIds, sites } from './src/scene/path'
      export { newGame } from './src/sim/game'
    `
  },
  bundle: true, write: false, platform: 'node', target: 'node22',
  format: 'cjs', external: ['@babylonjs/core']
})
class HeadlessEngine extends babylon.NullEngine {
  constructor() { super() }
}
const module = { exports: {} }
const engine = { ...babylon, Engine: HeadlessEngine }
const load = compileFunction(outputFiles[0].text, ['module', 'require', 'window'])
load(module, name => {
  assert.equal(name, '@babylonjs/core')
  return engine
}, { addEventListener() {} })

const { spawn, world, distance, nearest, occupied, siteIds, sites, newGame } = module.exports
const player = spawn()
const sim = world({}, player)
sim.scene.render = () => {}
const game = newGame()
const handsOff = new Set()
const forward = new Set(['KeyW'])
const at = () => '(' + player.x.toFixed(3) + ', ' + player.z.toFixed(3) + ')'

function reset(p) {
  sim.go()
  Object.assign(player, spawn(), { x:p.x, z:p.z })
  assert(!occupied(sim.boxes, player.x, player.z), 'Blocked start ' + at())
}

function travel(origin, target, dt) {
  const from = origin ? sites[origin] : spawn()
  const label = (origin ?? 'spawn') + ' → ' + target + ' @ ' + Math.round(1 / dt) + ' FPS'
  reset(from)
  assert(sim.go(target), label + ': no path')
  for (let i = 0; i < 60 / dt; i++) {
    const arrived = sim.frame(dt, handsOff, game)
    assert(!occupied(sim.boxes, player.x, player.z), label + ': entered a blocker at ' + at())
    if (arrived) {
      assert.equal(sim.destination, undefined, label + ': route not cleared')
      assert(distance(player, sites[target]) <= .02, label + ': stopped short at ' + at())
      assert.equal(nearest(player), target, label + ': wrong interaction')
      return
    }
    assert(sim.destination === target, label + ': stalled or cancelled at ' + at())
  }
  assert.fail(label + ': timed out at ' + at())
}

function walkInside(id, z) {
  reset({ x:-4.5, z })
  player.yaw = -Math.PI / 2
  for (let i = 0; i < 360 && player.x > -8; i++) {
    sim.frame(1 / 60, forward, game)
    assert(!occupied(sim.boxes, player.x, player.z), id + ': entered furniture at ' + at())
  }
  // Shopfronts are at x = -6. Merely approaching a counter must not count.
  assert(player.x <= -8, id + ': cannot walk through the doorway at ' + at())
  assert.equal(nearest(player), id, id + ': interior interaction not detected')
  player.yaw = Math.PI / 2
  for (let i = 0; i < 360 && player.x < -4.5; i++) sim.frame(1 / 60, forward, game)
  assert(player.x >= -4.5, id + ': cannot exit at ' + at())
}

try {
  let routes = 0
  const failures = []
  for (const from of [null, ...siteIds]) {
    for (const to of siteIds) {
      if (from === to) continue
      for (const fps of [30, 60, 120]) {
        try { travel(from, to, 1 / fps) }
        catch (err) {
          if (!(err instanceof assert.AssertionError)) throw err
          failures.push(err.message)
        }
      }
      routes++
    }
  }
  assert.equal(routes, 36)
  if (!failures.length) console.log('PASS: 36 routes at 30, 60 and 120 FPS, including all six spawn routes.')
  for (const [id, z] of [['home', -19], ['cafe', 3], ['wholesale', 26]]) walkInside(id, z)
  console.log('PASS: walked into and back out of all three interiors.')
  // A fresh navigation request from the exact target must complete, not
  // leave a zero-speed route active. An obstructed target must fail cleanly.
  travel('cafe', 'cafe', 1 / 60)
  reset(spawn())
  const {x, z} = sites.cafe
  sim.boxes.push({x1:x-.3, x2:x+.3, z1:z-.3, z2:z+.3})
  assert.equal(sim.go('cafe'), false, 'navigation should reject an obstructed target')
  assert.equal(sim.destination, undefined)
  console.log('PASS: handled same-site navigation and a blocked destination.')
  if (failures.length) assert.fail(failures.join('\n'))
} finally {
  sim.scene.dispose()
  sim.engine.dispose()
}
