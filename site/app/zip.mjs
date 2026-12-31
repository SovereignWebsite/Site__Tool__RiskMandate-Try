// zip.mjs: a ZIP with nothing pressed together, for "Keep a copy", and the question whether a picture has a ZIP behind it. It opens no ZIP. Apache 2.0.
const T = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n })
const crc = u => { let c = ~0; for (const x of u) c = T[(c ^ x) & 255] ^ c >>> 8; return ~c >>> 0 }
/** files: [[name, bytes]]. */
export function zip(files) {
    const out = [], dir = []; let at = 0, size = 0
    const head = (sign, n, u, c, where) => { const long = where !== undefined, v = new DataView(new ArrayBuffer(long ? 46 : 30)); let p = 0; const w = (x, b) => { b === 4 ? v.setUint32(p, x, true) : v.setUint16(p, x, true); p += b }
        w(sign, 4); if (long) w(20, 2); w(20, 2); w(0x800, 2); w(0, 2); w(0, 2); w(0x5d9e, 2); w(c, 4); w(u.length, 4); w(u.length, 4); w(n.length, 2); w(0, 2); if (long) { w(0, 2); w(0, 2); w(0, 2); w(0, 4); w(where, 4) } return new Uint8Array(v.buffer) }
    for (const [name, u] of files) { const n = new TextEncoder().encode(name), c = crc(u); out.push(head(0x04034b50, n, u, c), n, u); dir.push(head(0x02014b50, n, u, c, at), n); size += 46 + n.length; at += 30 + n.length + u.length }
    const e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, at, true)
    return new Blob([...out, ...dir, e.buffer], { type: 'application/zip' })
}
/** The end of a ZIP stands in the last 65,557 bytes of a file. */
export function hasZip(b) { for (let i = b.length - 22, stop = Math.max(0, b.length - 65557); i >= stop; i--) if (b[i] === 0x50 && b[i + 1] === 0x4b && b[i + 2] === 5 && b[i + 3] === 6) return true; return false }
