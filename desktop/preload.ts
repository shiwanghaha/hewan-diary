import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('hewan', {
  load: (): Promise<string | null> => ipcRenderer.invoke('hewan:load'),
  save: (text: string): Promise<void> => ipcRenderer.invoke('hewan:save', text),
  fullscreen: (): Promise<void> => ipcRenderer.invoke('hewan:fullscreen'),
  quit: (): Promise<void> => ipcRenderer.invoke('hewan:quit'),
  stats: (): Promise<{ memoryMB: number; platform: string }> => ipcRenderer.invoke('hewan:stats'),
})

// Only a local test launched by the development main process installs the handler.
if (process.argv.includes('--hewan-smoke')) {
  contextBridge.exposeInMainWorld('__hewanShot', (name: string): Promise<void> =>
    ipcRenderer.invoke('hewan:test:shot', name))
}
