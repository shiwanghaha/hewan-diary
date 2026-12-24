import { app, BrowserWindow, ipcMain, Menu, session, type IpcMainInvokeEvent } from 'electron'
import { mkdirSync } from 'node:fs'
import { isAbsolute, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { measure, runSmoke } from './smoke'
import { SaveStore } from './storage'

const name = '河湾日记'
const dist = resolve(__dirname, '..')
const page = join(dist, 'index.html')
const smoke = !app.isPackaged && process.defaultApp ? process.env.HEWAN_SMOKE_DIR : undefined
if (smoke && !isAbsolute(smoke)) throw new Error('HEWAN_SMOKE_DIR 需要绝对路径。')
app.setName(name)
if (process.platform === 'win32') app.setAppUserModelId('com.hewan.diary')
const profile = smoke ? join(smoke, 'userData') : join(app.getPath('appData'), name)
mkdirSync(profile, { recursive: true })
app.setPath('userData', profile)
app.setPath('sessionData', profile)
const store = new SaveStore(profile)

function localAsset(url: string) {
  if (/^(data|blob):/.test(url) || url === 'about:blank') return true
  if (!url.startsWith('file:')) return false
  try {
    const path = relative(dist, fileURLToPath(url))
    return !isAbsolute(path) && path !== '..' && !path.startsWith('..' + sep)
  } catch {
    return false
  }
}

function restrictSession() {
  const ses = session.defaultSession
  ses.webRequest.onBeforeRequest((details, callback) => callback({ cancel: !localAsset(details.url) }))
  const allowed = (permission: string) => permission === 'fullscreen' || permission === 'pointerLock'
  ses.setPermissionCheckHandler((_contents, permission) => allowed(permission))
  ses.setPermissionRequestHandler((_contents, permission, callback) => callback(allowed(permission)))
  ses.on('will-download', event => event.preventDefault())
}

function attachBridge(win: BrowserWindow) {
  const wc = win.webContents
  wc.setWindowOpenHandler(() => ({ action: 'deny' }))
  wc.on('will-navigate', event => event.preventDefault())
  wc.on('will-attach-webview', event => event.preventDefault())
  wc.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown' && input.meta && input.key.toLowerCase() === 'q') {
      event.preventDefault()
      app.quit()
    }
  })

  function handle(channel: string, action: (text: string) => unknown) {
    ipcMain.handle('hewan:' + channel, (event: IpcMainInvokeEvent, text: string) => {
      if (event.sender !== wc || event.senderFrame !== wc.mainFrame) throw new Error('窗口来源无效。')
      return action(text)
    })
  }
  handle('load', () => store.load())
  handle('save', text => store.save(text))
  handle('fullscreen', () => win.setFullScreen(!win.isFullScreen()))
  handle('quit', () => { setImmediate(() => app.quit()) })
  handle('stats', () => {
    const { memoryMB, platform } = measure()
    return { memoryMB, platform }
  })
}

async function launch() {
  Menu.setApplicationMenu(null)
  if (smoke) app.dock?.hide()
  restrictSession()
  const win = new BrowserWindow({
    title: name, width: 1440, height: 900, minWidth: 960, minHeight: 600,
    useContentSize: true, autoHideMenuBar: true, backgroundColor: '#102528',
    show: false,
    webPreferences: {
      preload: join(__dirname, 'preload.cjs'),
      sandbox: true, contextIsolation: true, nodeIntegration: false, webSecurity: true,
      devTools: false, backgroundThrottling: !smoke,
      additionalArguments: smoke ? ['--hewan-smoke'] : [],
    },
  })
  attachBridge(win)
  if (smoke) return runSmoke(win, page, smoke, store)
  win.once('ready-to-show', () => win.show())
  await win.loadFile(page)
}

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    const [win] = BrowserWindow.getAllWindows()
    if (win?.isMinimized()) win.restore()
    win?.focus()
  })
  app.on('before-quit', event => {
    if (store.busy) {
      event.preventDefault()
      void store.flush().then(() => app.quit())
    }
  })
  app.on('window-all-closed', () => app.quit())
  void app.whenReady().then(launch).catch(error => {
    console.error('河湾日记启动失败', error)
    app.exit(1)
  })
}
