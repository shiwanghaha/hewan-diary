import { execFileSync } from 'node:child_process'
import {
  accessSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync,
  renameSync, rmSync, writeFileSync,
} from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { macIcon } from '../desktop/icon.mjs'

if (process.platform !== 'darwin') throw new Error('请在 macOS 上构建应用。')
const root = fileURLToPath(new URL('../', import.meta.url))
const electron = resolve(process.env.HEWAN_ELECTRON_APP || join(root, 'node_modules/electron/dist/Electron.app'))
const { name, productName, version, main } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const id = 'com.hewan.diary'
const executable = 'Hewan'
const target = join(root, 'outputs', productName + '.app')
for (const file of ['dist/index.html', 'dist/desktop/preload.cjs', main]) accessSync(join(root, file))
accessSync(join(electron, 'Contents/MacOS/Electron'))

const plist = bundle => join(bundle, 'Contents/Info.plist')
const readInfo = bundle => JSON.parse(execFileSync('/usr/bin/plutil',
  ['-convert', 'json', '-o', '-', plist(bundle)], { encoding: 'utf8' }))
function changeInfo(bundle, values, remove = []) {
  const info = { ...readInfo(bundle), ...values }
  for (const key of remove) delete info[key]
  execFileSync('/usr/bin/plutil', ['-convert', 'xml1', '-o', plist(bundle), '-'],
    { input: JSON.stringify(info) })
}

function copy(source, destination) {
  execFileSync('/usr/bin/ditto', ['--noextattr', '--noacl', source, destination])
}

function sign(path) {
  execFileSync('/usr/bin/codesign', ['--force', '--sign', '-', '--timestamp=none', path],
    { stdio: ['ignore', 'ignore', 'pipe'] })
}

function signFrameworks(frameworks) {
  // Sign leaf binaries first. The Electron binary distribution uses versioned framework symlinks.
  const framework = join(frameworks, 'Electron Framework.framework/Versions/Current')
  const libs = join(framework, 'Libraries')
  for (const lib of readdirSync(libs)) {
    if (lib.endsWith('.dylib')) sign(join(libs, lib))
  }
  sign(join(framework, 'Helpers/chrome_crashpad_handler'))
  sign(join(frameworks, 'Squirrel.framework/Versions/Current/Resources/ShipIt'))
  for (const item of readdirSync(frameworks)) {
    if (item.endsWith('.framework')) sign(join(frameworks, item))
  }
  for (const item of readdirSync(frameworks)) {
    if (!/^Electron Helper.*\.app$/.test(item)) continue
    const oldName = basename(item, '.app')
    const helper = oldName.replace(/^Electron/, executable)
    const bundle = join(frameworks, helper + '.app')
    renameSync(join(frameworks, item), bundle)
    const bin = join(bundle, 'Contents/MacOS')
    renameSync(join(bin, oldName), join(bin, helper))
    const role = oldName.match(/\((\w+)\)/)?.[1]
    changeInfo(bundle, {
      CFBundleName: helper, CFBundleDisplayName: helper, CFBundleExecutable: helper,
      CFBundleIdentifier: id + '.helper' + (role ? '.' + role.toLowerCase() : ''),
      CFBundleVersion: version, CFBundleShortVersionString: version,
    })
    sign(bundle)
  }
}

function build(bundle) {
  copy(electron, bundle)
  const contents = join(bundle, 'Contents')
  const resources = join(contents, 'Resources')
  renameSync(join(contents, 'MacOS/Electron'), join(contents, 'MacOS', executable))
  rmSync(join(resources, 'default_app.asar'), { force: true })
  rmSync(join(resources, 'electron.icns'), { force: true })
  writeFileSync(join(resources, 'Hewan.icns'), macIcon())
  changeInfo(bundle, {
    CFBundleIdentifier: id, CFBundleExecutable: executable, CFBundleName: executable,
    CFBundleDisplayName: productName, CFBundleVersion: version, CFBundleShortVersionString: version,
    CFBundleIconFile: 'Hewan.icns', LSApplicationCategoryType: 'public.app-category.simulation-games',
  }, [
    'ElectronAsarIntegrity', 'NSAppTransportSecurity', 'NSAudioCaptureUsageDescription',
    'NSBluetoothAlwaysUsageDescription', 'NSBluetoothPeripheralUsageDescription',
    'NSCameraUsageDescription', 'NSMicrophoneUsageDescription',
  ])
  const appDir = join(resources, 'app')
  mkdirSync(appDir)
  copy(join(root, 'dist'), join(appDir, 'dist'))
  writeFileSync(join(appDir, 'package.json'), JSON.stringify({ name, productName, version, main }, null, 2))
  const licenses = join(resources, 'Licenses')
  mkdirSync(licenses)
  copyFileSync(join(dirname(electron), 'LICENSE'), join(licenses, 'Electron.txt'))
  copyFileSync(join(dirname(electron), 'LICENSES.chromium.html'), join(licenses, 'Chromium.html'))
  for (const file of ['license.md', 'NOTICE.md']) {
    copyFileSync(join(root, 'node_modules/@babylonjs/core', file), join(licenses, 'Babylon-' + file))
  }
  signFrameworks(join(contents, 'Frameworks'))
  sign(bundle)
  execFileSync('/usr/bin/codesign', ['--verify', '--strict', '--deep', bundle])
}

mkdirSync(dirname(target), { recursive: true })
mkdirSync(join(root, 'work'), { recursive: true })
if (existsSync(target) && readInfo(target).CFBundleIdentifier !== id) {
  throw new Error('输出目录已有其他同名应用，请先移走。')
}
const stage = mkdtempSync(join(root, 'work/package-mac-'))
const candidate = join(stage, basename(target))
const previous = join(stage, 'previous.app')
try {
  build(candidate)
  if (existsSync(target)) renameSync(target, previous)
  try {
    renameSync(candidate, target)
  } catch (error) {
    if (existsSync(previous)) renameSync(previous, target)
    throw error
  }
  console.log('已生成本机临时签名应用', target)
} finally {
  if (!existsSync(previous) || existsSync(target)) rmSync(stage, { recursive: true, force: true })
}
