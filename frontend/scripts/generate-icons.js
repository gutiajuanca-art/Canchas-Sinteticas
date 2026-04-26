import zlib from 'zlib'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// ── CRC32 ─────────────────────────────────────────────────────────────────────
const crcTable = new Uint32Array(256)
for (let i = 0; i < 256; i++) {
  let c = i
  for (let j = 0; j < 8; j++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1)
  crcTable[i] = c
}
function crc32(buf) {
  let crc = 0xFFFFFFFF
  for (let i = 0; i < buf.length; i++) crc = crcTable[(crc ^ buf[i]) & 0xFF] ^ (crc >>> 8)
  return (crc ^ 0xFFFFFFFF) >>> 0
}

// ── PNG helpers ───────────────────────────────────────────────────────────────
function pngChunk(type, data) {
  const tb = Buffer.from(type, 'ascii')
  const lb = Buffer.alloc(4); lb.writeUInt32BE(data.length, 0)
  const cb = Buffer.alloc(4); cb.writeUInt32BE(crc32(Buffer.concat([tb, data])), 0)
  return Buffer.concat([lb, tb, data, cb])
}

function makePng(size, getPixel) {
  const rows = []
  for (let y = 0; y < size; y++) {
    const row = Buffer.alloc(1 + size * 3)
    row[0] = 0
    for (let x = 0; x < size; x++) {
      const [r, g, b] = getPixel(x, y, size)
      row[1 + x * 3] = r
      row[1 + x * 3 + 1] = g
      row[1 + x * 3 + 2] = b
    }
    rows.push(row)
  }
  const idat = zlib.deflateSync(Buffer.concat(rows), { level: 9 })
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8; ihdr[9] = 2 // bit-depth=8, RGB
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ])
}

// ── Icon pixel: green bg + white "C" (ring arc + horizontal terminals) ────────
function iconPixel(px, py, size) {
  const GREEN = [22, 163, 74]   // #16a34a
  const WHITE = [255, 255, 255]

  const x = px + 0.5 - size / 2  // center-relative pixel midpoint
  const y = py + 0.5 - size / 2

  const dist    = Math.sqrt(x * x + y * y)
  const outerR  = size * 0.38
  const innerR  = size * 0.26
  const midR    = (outerR + innerR) / 2
  const gapHalf = 0.87 // radians ≈ 50° — opening on right side
  const angle   = Math.atan2(y, x)

  // Ring arc body
  if (dist >= innerR && dist <= outerR && Math.abs(angle) >= gapHalf) return WHITE

  // Horizontal terminals at the two ends of the opening
  const termW = size * 0.07
  const termH = size * 0.055
  const termX = Math.cos(gapHalf) * midR
  const termYTop = -Math.sin(gapHalf) * midR
  const termYBot =  Math.sin(gapHalf) * midR

  if (Math.abs(x - termX) <= termW && Math.abs(y - termYTop) <= termH) return WHITE
  if (Math.abs(x - termX) <= termW && Math.abs(y - termYBot) <= termH) return WHITE

  return GREEN
}

// ── Generate ──────────────────────────────────────────────────────────────────
const publicDir = path.resolve(__dirname, '..', 'public')
if (!fs.existsSync(publicDir)) fs.mkdirSync(publicDir, { recursive: true })

for (const size of [192, 512]) {
  const buf = makePng(size, iconPixel)
  const outPath = path.join(publicDir, `pwa-${size}x${size}.png`)
  fs.writeFileSync(outPath, buf)
  console.log(`✓ ${outPath}  (${buf.length} bytes)`)
}
