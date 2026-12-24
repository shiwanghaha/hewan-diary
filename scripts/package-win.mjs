// Package the current dist/ from macOS or Linux, using Node.js, curl, zip, and unzip.
// Keep all original Electron runtime files and licences except its sample application.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { access, copyFile, cp, mkdir, mkdtemp, open, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const work = join(root, 'work/win')
const output = join(root, 'outputs/河湾日记-Windows-x64.zip')
const json = async file => JSON.parse(await readFile(join(root, file), 'utf8'))
const { name, productName, version, main, devDependencies } = await json('package.json')
const { version: runtime } = await json('node_modules/electron/package.json')
if (devDependencies.electron !== runtime) throw Error('Electron 版本不符，请先按锁文件安装依赖。')
const file = 'electron-v' + runtime + '-win32-x64.zip'
const expected = (await json('node_modules/electron/checksums.json'))[file]
if (!expected) throw Error('Electron 缺少 Windows x64 的官方校验值。')
const cache = join(work, file)
const required = [main, 'dist/desktop/preload.cjs', 'dist/index.html', 'dist/river.js', 'dist/river.css']
for (const path of required) await access(join(root, path))
await mkdir(work, { recursive: true })
await mkdir(dirname(output), { recursive: true })

async function digest(path) {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(path)) hash.update(chunk)
  return hash.digest('hex')
}

async function getRuntime(stage) {
  try {
    if (await digest(cache) === expected) return
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  const partial = join(stage, file)
  execFileSync('curl', ['--disable', '--proto', '=https', '-fsSL', '--retry', '2', '--connect-timeout', '15',
    '-o', partial, 'https://github.com/electron/electron/releases/download/v' + runtime + '/' + file],
  { stdio: 'inherit' })
  if (await digest(partial) !== expected) throw Error('Electron SHA-256 校验失败，未解压文件。')
  await rename(partial, cache)
}

async function pack(stage) {
  await getRuntime(stage)
  const folder = join(stage, 'Hewan')
  execFileSync('unzip', ['-q', cache, '-d', folder])
  if ((await readFile(join(folder, 'version'), 'utf8')).trim() !== runtime) throw Error('Windows 运行库版本不符。')
  const exe = join(folder, 'Hewan.exe')
  await rename(join(folder, 'electron.exe'), exe)
  const fd = await open(exe, 'r')
  try {
    const header = Buffer.alloc(4096)
    await fd.read(header)
    const pe = header.readUInt32LE(0x3c)
    if (header.readUInt16LE(0) !== 0x5a4d || header.readUInt32LE(pe) !== 0x4550 ||
        header.readUInt16LE(pe + 4) !== 0x8664) throw Error('入口不是 Windows x64 程序。')
  } finally {
    await fd.close()
  }
  const app = join(folder, 'resources/app')
  await rm(join(folder, 'resources/default_app.asar'))
  await mkdir(app)
  await cp(join(root, 'dist'), join(app, 'dist'), {
    recursive: true,
    filter: path => !basename(path).startsWith('.'),
  })
  await writeFile(join(app, 'package.json'), JSON.stringify({ name, productName, version, main }, null, 2))
  for (const notice of ['license.md', 'NOTICE.md']) {
    await copyFile(join(root, 'node_modules/@babylonjs/core', notice), join(folder, 'Babylon-' + notice))
  }
  await writeFile(join(folder, 'README.txt'), [
    '\uFEFF' + productName + '  ' + version + '  |  Windows x64',
    '',
    '请先完整解压 ZIP，再双击 Hewan.exe。保留同目录下的所有文件和文件夹。',
    '游戏可离线运行。存档位于 %APPDATA%\\' + productName + '，移动游戏目录不会移动存档。',
    '',
    '运行库与许可',
    'Electron ' + runtime + '   LICENSE',
    'Chromium   LICENSES.chromium.html',
    'Babylon.js   Babylon-license.md / Babylon-NOTICE.md',
    '',
  ].join('\r\n'))

  // Validate the whole ZIP before replacing a prior successful build.
  const candidate = join(stage, 'portable.zip')
  execFileSync('zip', ['-q', '-X', '-r', candidate, 'Hewan'], { cwd: stage })
  execFileSync('unzip', ['-tqq', candidate])
  const entries = new Set(execFileSync('unzip', ['-Z1', candidate], { encoding: 'utf8' }).split('\n'))
  const files = ['Hewan.exe', 'LICENSE', 'LICENSES.chromium.html', 'Babylon-license.md', 'Babylon-NOTICE.md',
    'locales/zh-CN.pak', 'resources.pak', 'libEGL.dll', 'libGLESv2.dll', 'resources/app/package.json',
    ...required.map(path => 'resources/app/' + path)]
  for (const file of files) if (!entries.has('Hewan/' + file)) throw Error('压缩包缺文件 ' + file)
  if (entries.has('Hewan/resources/default_app.asar')) throw Error('压缩包里仍有示例应用。')
  for (const path of required) {
    if (await digest(join(root, path)) !== await digest(join(app, path))) throw Error('打包期间 dist 已改变，请重新打包。')
  }
  await rename(candidate, output)
  console.log('Windows x64 ZIP 校验完成，仍需在 Windows 上实际启动测试。')
  console.log(output, (await stat(output)).size, 'bytes')
  console.log('SHA-256', await digest(output))
}

const stage = await mkdtemp(join(work, 'stage-'))
try {
  await pack(stage)
} finally {
  await rm(stage, { recursive: true, force: true })
}
