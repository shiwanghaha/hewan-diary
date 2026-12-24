import { randomUUID } from 'node:crypto'
import { readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

async function readJSON(path: string): Promise<string | null> {
  try {
    const text = await readFile(path, 'utf8')
    JSON.parse(text)
    return text
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
    if (error instanceof SyntaxError) {
      console.warn('存档格式损坏，尝试读取备份。', path)
      return null
    }
    throw error
  }
}

async function replace(path: string, text: string) {
  const temporary = path + '.' + randomUUID() + '.tmp'
  try {
    await writeFile(temporary, text, { flag: 'wx', mode: 0o600, flush: true })
    await rename(temporary, path)
  } finally {
    await rm(temporary, { force: true })
  }
}

// Keep a separate valid generation even if the app exits during a write.
export class SaveStore {
  private readonly primary: string
  private readonly backup: string
  private tail: Promise<void> = Promise.resolve()
  private pending = 0

  constructor(directory: string) {
    this.primary = join(directory, 'save.json')
    this.backup = join(directory, 'save.backup.json')
  }

  private run<T>(work: () => Promise<T>): Promise<T> {
    this.pending++
    const result = this.tail.then(work)
    const done = () => { this.pending-- }
    this.tail = result.then(done, done)
    return result
  }

  load(): Promise<string | null> {
    return this.run(async () => (await readJSON(this.primary)) ?? readJSON(this.backup))
  }

  save(text: string): Promise<void> {
    return this.run(async () => {
      if (typeof text !== 'string') throw new TypeError('存档需要 JSON 字符串。')
      JSON.parse(text)
      const current = await readJSON(this.primary)
      if (current === text) return
      if (current !== null) await replace(this.backup, current)
      else if (await readJSON(this.backup) === null) await replace(this.backup, text)
      await replace(this.primary, text)
    })
  }

  get busy() { return this.pending > 0 }
  async flush() {
    while (this.busy) await this.tail
  }
}
