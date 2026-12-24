import { app, ipcMain, type BrowserWindow } from 'electron'
import { appendFileSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import type { SaveStore } from './storage'

export function measure() {
  const metrics = app.getAppMetrics()
  const processes = metrics.map(({ pid, type, memory }) => ({
    pid, type, memoryMB: Math.round(memory.workingSetSize / 1024),
  }))
  const memoryMB = Math.round(metrics.reduce((sum, m) => sum + m.memory.workingSetSize, 0) / 1024)
  return { processes, memoryMB, platform: process.platform }
}

const probe = `(() => {
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl2')
  if (!gl) return { available: false }
  const debug = gl.getExtension('WEBGL_debug_renderer_info')
  const result = {
    available: true,
    version: gl.getParameter(gl.VERSION),
    renderer: gl.getParameter(debug ? debug.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
    vendor: gl.getParameter(debug ? debug.UNMASKED_VENDOR_WEBGL : gl.VENDOR)
  }
  gl.getExtension('WEBGL_lose_context')?.loseContext()
  return result
})()`

// Only bootstrapped by an unpackaged Electron launch. Keep test I/O in the main process.
export async function runSmoke(win: BrowserWindow, page: string, directory: string, store: SaveStore) {
  const wc = win.webContents
  const started = Date.now()
  const log = join(directory, 'renderer.log')
  const report = join(directory, 'report.json')
  const errors: string[] = []
  const screenshots: string[] = []
  let ready = false
  let webgl: { available: boolean } | undefined
  let result: unknown = null
  let finished = false
  writeFileSync(log, '')
  rmSync(report, { force: true })
  rmSync(join(directory, 'screenshot.png'), { force: true })

  function finish(exitCode: number, cause?: unknown) {
    if (finished) return
    finished = true
    if (cause) {
      const message = cause instanceof Error ? cause.stack ?? cause.message : String(cause)
      errors.push(message)
      appendFileSync(log, message + '\n')
    }
    const summary = {
      ok: exitCode === 0, exitCode, ready, elapsedMs: Date.now() - started,
      pid: process.pid, ...measure(), arch: process.arch, electron: process.versions.electron,
      webgl, gpu: app.getGPUFeatureStatus(), screenshots, errors,
    }
    try {
      const output = JSON.stringify({ ...summary, result }, null, 2)
      writeFileSync(report, output + '\n')
      console.log('HEWAN_SMOKE', JSON.stringify({ ...summary, result }))
    } catch (error) {
      exitCode = 1
      writeFileSync(report, JSON.stringify({ ...summary, ok: false, exitCode, error: String(error) }, null, 2))
      console.error(error)
    }
    app.exit(exitCode)
  }

  async function shot(name: string) {
    if (typeof name !== 'string' || !/^[\p{L}\p{N}_.-]{1,96}$/u.test(name)) {
      throw new Error('截图文件名只能使用文字、数字、点、下划线或连字符。')
    }
    const file = /\.png$/i.test(name) ? name : name + '.png'
    const image = await wc.capturePage()
    if (image.isEmpty()) throw new Error('渲染器未生成可截图的画面。')
    writeFileSync(join(directory, file), image.toPNG())
    screenshots.push(file)
  }

  ipcMain.handle('hewan:test:shot', (event, name: string) => {
    if (event.senderFrame !== wc.mainFrame) throw new Error('截图请求来源无效。')
    return shot(name)
  })
  wc.on('console-message', ({ level, message, sourceId, lineNumber }) => {
    const line = `[${level}] ${message} (${sourceId}:${lineNumber})`
    appendFileSync(log, line + '\n')
    if (level === 'error') errors.push(line)
  })
  wc.on('preload-error', (_event, _path, error) => finish(2, error))
  wc.on('render-process-gone', (_event, details) => finish(2, '渲染进程退出 ' + details.reason))
  win.once('closed', () => finish(2, '烟测完成前窗口已关闭。'))
  setTimeout(() => finish(3, ready ? '测试脚本超时。' : '等待 __hewanReady 超时。'),
    Number(process.env.HEWAN_SMOKE_TIMEOUT_MS) || 120_000)

  try {
    await win.loadFile(page)
    webgl = await wc.executeJavaScript(probe)
    if (!webgl?.available) throw new Error('WebGL 2 不可用。')
    while (!await wc.executeJavaScript('Boolean(window.__hewanReady)')) {
      if (errors.length) throw new Error('启动时渲染器报错，请检查 renderer.log。')
      await wait(150)
    }
    ready = true
    await wait(1000)
    await shot('screenshot')
    const script = process.env.HEWAN_SMOKE_SCRIPT
    if (script) {
      const body = readFileSync(resolve(script), 'utf8')
      result = await wc.executeJavaScript(`(async (shot, wait) => {
        ${body}
      })(window.__hewanShot, ms => new Promise(resolve => setTimeout(resolve, ms)))`, true)
    }
    await store.flush()
    finish(errors.length ? 2 : 0)
  } catch (error) {
    if (!wc.isDestroyed()) await shot('failure').catch(() => {})
    finish(1, error)
  }
}
