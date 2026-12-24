import { crc32, deflateSync } from 'node:zlib'

function word(value) {
  const data = Buffer.alloc(4)
  data.writeUInt32BE(value)
  return data
}

function pngChunk(kind, data) {
  const body = Buffer.concat([Buffer.from(kind), data])
  return Buffer.concat([word(data.length), body, word(crc32(body))])
}

function blend(a, b, amount) {
  const t = Math.min(1, Math.max(0, amount))
  return a.map((c, i) => c + (b[i] - c) * t)
}

// Invert one monotone coordinate of a cubic Bézier to sample a shoreline.
function curve(u, sections) {
  const [a, b, c, d] = sections.find(([, , , end]) => end[0] >= u) ?? sections.at(-1)
  const point = (axis, t) => a[axis] * (1 - t) ** 3 + 3 * b[axis] * t * (1 - t) ** 2
    + 3 * c[axis] * t * t * (1 - t) + d[axis] * t ** 3
  let lo = 0, hi = 1
  for (let i = 0; i < 16; i++) {
    const t = (lo + hi) / 2
    if (point(0, t) < u) lo = t
    else hi = t
  }
  return point(1, lo)
}

const leftBank = [
  [[500, 490], [531, 294], [569, 227], [593, 393]],
  [[593, 393], [619, 568], [640, 669], [682, 488]],
  [[682, 488], [735, 260], [800, 184], [963, 142]],
]
const rightBank = [
  [[500, 534], [530, 423], [548, 363], [564, 472]],
  [[564, 472], [588, 638], [598, 877], [683, 701]],
  [[683, 701], [750, 562], [825, 441], [963, 620]],
]
const farRidge = [
  [[0, 392], [241, 338], [274, 508], [507, 500]],
  [[507, 500], [666, 498], [810, 298], [1024, 345]],
]
const nearRidge = [
  [[0, 441], [226, 359], [362, 501], [512, 500]],
  [[512, 500], [677, 499], [854, 364], [1024, 422]],
]

// Render at a high sampling resolution for small Dock and Finder icons.
function render(size) {
  const scale = Math.min(16, Math.max(2, Math.ceil(1024 / size)))
  const res = scale * size
  const pos = i => (i + 0.5) * 1024 / res
  const ridges = Array.from({ length: res }, (_, i) =>
    [curve(pos(i), farRidge), curve(pos(i), nearRidge)])
  const pixels = new Float64Array(size * size * 4)
  for (let j = 0; j < res; j++) {
    const y = pos(j)
    const left = curve(y, leftBank), right = curve(y, rightBank)
    const sky = blend([15, 51, 49], [48, 111, 96], (y - 92) / 460)
    const land = blend([16, 64, 56], [9, 42, 42], (y - 420) / 490)
    const sun = blend([255, 208, 100], [255, 128, 54], (y - 214) / 285)
    const river = blend([255, 229, 175], [255, 249, 226], (y - 500) / 180)
    for (let i = 0; i < res; i++) {
      const x = pos(i)
      const dx = Math.max(0, Math.abs(x - 512) - 202)
      const dy = Math.max(0, Math.abs(y - 504) - 202)
      const depth = 210 - (dx ** 2.5 + dy ** 2.5) ** 0.4
      let color, alpha = 1
      if (depth < 0) {
        const shadowY = Math.max(0, Math.abs(y - 517) - 202)
        const drop = Math.max(0, (dx ** 2.5 + shadowY ** 2.5) ** 0.4 - 210)
        alpha = 0.22 * Math.exp(-((drop / 18) ** 2))
        if (alpha < 1 / 255) continue
        color = [3, 23, 23]
      } else {
        const [far, near] = ridges[i]
        if (y >= 500 && x >= left && x <= right) color = river
        else if (y >= near) color = land
        else if (y >= far) color = [31, 84, 70]
        else if ((x - 512) ** 2 + (y - 383) ** 2 < 171 ** 2) color = sun
        else color = sky
        if (depth < 4) color = blend(color, [255, 255, 220], (4 - depth) * 0.04 * (1 - y / 1060))
      }
      const offset = (Math.floor(j / scale) * size + Math.floor(i / scale)) * 4
      for (let k = 0; k < 3; k++) pixels[offset + k] += color[k] * alpha
      pixels[offset + 3] += alpha
    }
  }
  const rgba = Buffer.alloc(size * size * 4)
  for (let i = 0; i < size * size; i++) {
    const p = i * 4, alpha = pixels[p + 3]
    if (alpha === 0) continue
    for (let k = 0; k < 3; k++) rgba[p + k] = Math.round(pixels[p + k] / alpha)
    rgba[p + 3] = Math.round(255 * alpha / scale ** 2)
  }
  return rgba
}

export function iconPNG(size) {
  const pixels = render(size)
  const stride = size * 4
  const rows = Buffer.alloc(size * (stride + 1))
  for (let y = 0; y < size; y++) pixels.copy(rows, 1 + y * (stride + 1), y * stride, (y + 1) * stride)
  const header = Buffer.concat([word(size), word(size), Buffer.from([8, 6, 0, 0, 0])])
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'), pngChunk('IHDR', header),
    pngChunk('IDAT', deflateSync(rows)), pngChunk('IEND', Buffer.alloc(0)),
  ])
}

// Finder's 16px and 32px 1x slots use RLE color planes and a separate 8-bit alpha mask.
function pack(plane) {
  const data = []
  function run(i) {
    let n = 1
    while (n < 130 && plane[i] === plane[i + n]) n++
    return n
  }
  for (let i = 0; i < plane.length;) {
    const n = run(i)
    if (n >= 3) {
      data.push(125 + n, plane[i])
      i += n
    } else {
      const start = i++
      while (i < plane.length && i - start < 128 && run(i) < 3) i++
      data.push(i - start - 1, ...plane.subarray(start, i))
    }
  }
  return Buffer.from(data)
}

export function macIcon() {
  const entries = new Map()
  for (const [size, key] of [[16, 's'], [32, 'l']]) {
    const pixels = render(size)
    const planes = [0, 1, 2, 3].map(c => pixels.filter((_, i) => i % 4 === c))
    entries.set(key + '8mk', planes[3])
    entries.set('i' + key + '32', Buffer.concat(planes.slice(0, 3).map(pack)))
  }
  for (const [key, size] of Object.entries({ ic07: 128, ic08: 256, ic09: 512, ic10: 1024, ic11: 32, ic12: 64 })) {
    entries.set(key, iconPNG(size))
  }
  entries.set('ic13', entries.get('ic08'))
  entries.set('ic14', entries.get('ic09'))
  const contents = Buffer.concat([...entries].flatMap(([key, data]) =>
    [Buffer.from(key), word(data.length + 8), data]))
  return Buffer.concat([Buffer.from('icns'), word(8 + contents.length), contents])
}
