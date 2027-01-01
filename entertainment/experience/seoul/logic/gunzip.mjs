// DecompressionStream('gzip')이 없는 구형 사파리(iOS 15~16.3)에서 gzip(RFC 1952 + DEFLATE RFC 1951) 바이트를 직접 푼다.
const LEN_BASE = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258]
const LEN_EXTRA = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0]
const DIST_BASE = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577]
const DIST_EXTRA = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13]
const ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]

const CRC_TABLE = (() => {
  const t = new Uint32Array(256)
  for (let i = 0; i < 256; i++) {
    let c = i
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1)
    t[i] = c >>> 0
  }
  return t
})()

function crc32(buf, start, end) {
  let c = 0xffffffff
  for (let i = start; i < end; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function buildTable(lengths) {
  let max = 1
  const count = new Uint16Array(16), next = new Uint16Array(16)
  for (let i = 0; i < lengths.length; i++) { const l = lengths[i]; if (l) { count[l]++; if (l > max) max = l } }
  let code = 0
  for (let b = 1; b <= 15; b++) { code = (code+count[b-1])<<1; next[b] = code }
  const size = 1<<max, table = new Int32Array(size)
  for (let sym = 0; sym < lengths.length; sym++) {
    const l = lengths[sym]; if (!l) continue
    let c = next[l]++, rev = 0
    for (let b = 0; b < l; b++) { rev = (rev<<1)|(c&1); c >>= 1 }
    const entry = (sym<<4)|l, step = 1<<l
    for (let idx = rev; idx < size; idx += step) table[idx] = entry
  }
  return {table, max, mask: size-1}
}

const FIXED_LIT = (() => { const a = new Uint8Array(288); a.fill(8, 0, 144); a.fill(9, 144, 256); a.fill(7, 256, 280); a.fill(8, 280, 288); return buildTable(a) })()
const FIXED_DIST = (() => { const a = new Uint8Array(32); a.fill(5); return buildTable(a) })()

export function gunzip(src) {
  const bytes = src instanceof Uint8Array ? src : new Uint8Array(src)
  if (bytes.length < 18 || bytes[0] !== 0x1f || bytes[1] !== 0x8b || bytes[2] !== 8) throw new Error('GZIP_HEADER')
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const hint = view.getUint32(bytes.length-4, true)
  let out = new Uint8Array(hint > 0 && hint < 268435456 ? Math.min(hint, Math.max(65536, bytes.length*8)) : Math.max(65536, bytes.length*3)), outPos = 0, pos = 0
  const ensure = need => {
    if (outPos+need <= out.length) return
    let cap = out.length || 65536
    while (cap < outPos+need) cap *= 2
    const grown = new Uint8Array(cap); grown.set(out.subarray(0, outPos)); out = grown
  }
  while (pos < bytes.length) {
    if (pos+10 > bytes.length || bytes[pos] !== 0x1f || bytes[pos+1] !== 0x8b || bytes[pos+2] !== 8) throw new Error('GZIP_MEMBER')
    const flg = bytes[pos+3]
    if (flg&0xe0) throw new Error('GZIP_FLAGS')
    pos += 10
    if (flg&4) {
      if (pos+2 > bytes.length) throw new Error('GZIP_EOF')
      const xlen = bytes[pos]|(bytes[pos+1]<<8); pos += 2+xlen
      if (pos > bytes.length) throw new Error('GZIP_EOF')
    }
    if (flg&8) {
      while (pos < bytes.length && bytes[pos] !== 0) pos++
      if (pos >= bytes.length) throw new Error('GZIP_EOF')
      pos++
    }
    if (flg&16) {
      while (pos < bytes.length && bytes[pos] !== 0) pos++
      if (pos >= bytes.length) throw new Error('GZIP_EOF')
      pos++
    }
    if (flg&2) {
      if (pos+2 > bytes.length) throw new Error('GZIP_EOF')
      pos += 2
    }
    const memberStart = outPos
    let buf = 0, bitCount = 0
    const readBits = n => {
      if (!n) return 0
      while (bitCount < n) {
        if (pos >= bytes.length) throw new Error('GZIP_EOF')
        buf |= bytes[pos++]<<bitCount; bitCount += 8
      }
      const v = buf&((1<<n)-1); buf >>>= n; bitCount -= n; return v
    }
    const decode = h => {
      while (bitCount < h.max && pos < bytes.length) {
        buf |= bytes[pos++]<<bitCount; bitCount += 8
      }
      const e = h.table[buf&h.mask], l = e&15
      if (!l || l > bitCount) throw new Error('HUFFMAN_EOF')
      buf >>>= l; bitCount -= l; return e>>4
    }
    let final = 0
    while (!final) {
      final = readBits(1)
      const type = readBits(2)
      if (type === 0) {
        pos -= bitCount>>3; buf = 0; bitCount = 0
        if (pos+4 > bytes.length) throw new Error('GZIP_EOF')
        const len = bytes[pos]|(bytes[pos+1]<<8), nlen = bytes[pos+2]|(bytes[pos+3]<<8); pos += 4
        if ((len^0xffff) !== nlen) throw new Error('STORED_LEN')
        if (pos+len > bytes.length) throw new Error('GZIP_EOF')
        ensure(len); out.set(bytes.subarray(pos, pos+len), outPos); outPos += len; pos += len
        continue
      }
      let litTab = FIXED_LIT, distTab = FIXED_DIST
      if (type === 2) {
        const hlit = readBits(5)+257, hdist = readBits(5)+1, hclen = readBits(4)+4
        const cl = new Uint8Array(19)
        for (let i = 0; i < hclen; i++) cl[ORDER[i]] = readBits(3)
        const clTab = buildTable(cl), all = new Uint8Array(hlit+hdist)
        for (let i = 0; i < all.length;) {
          const s = decode(clTab)
          if (s < 16) all[i++] = s
          else if (s === 16) {
            if (i === 0) throw new Error('HUFFMAN')
            const rep = readBits(2)+3, prev = all[i-1]
            if (i+rep > all.length) throw new Error('HUFFMAN')
            all.fill(prev, i, i+rep); i += rep
          } else if (s === 17) {
            const rep = readBits(3)+3
            if (i+rep > all.length) throw new Error('HUFFMAN')
            i += rep
          } else {
            const rep = readBits(7)+11
            if (i+rep > all.length) throw new Error('HUFFMAN')
            i += rep
          }
        }
        litTab = buildTable(all.subarray(0, hlit))
        distTab = buildTable(all.subarray(hlit))
      } else if (type !== 1) throw new Error('BLOCK_TYPE')
      for (;;) {
        const sym = decode(litTab)
        if (sym < 256) { if (outPos >= out.length) ensure(65536); out[outPos++] = sym; continue }
        if (sym === 256) break
        if (sym > 285) throw new Error('HUFFMAN')
        const li = sym-257, len = LEN_BASE[li]+readBits(LEN_EXTRA[li])
        const di = decode(distTab)
        if (di > 29) throw new Error('HUFFMAN')
        const dist = DIST_BASE[di]+readBits(DIST_EXTRA[di])
        if (dist > outPos-memberStart) throw new Error('DIST_OOB')
        ensure(len)
        let from = outPos-dist
        for (let k = 0; k < len; k++) out[outPos++] = out[from++]
      }
    }
    pos -= bitCount>>3; buf = 0; bitCount = 0
    if (pos+8 > bytes.length) throw new Error('GZIP_TRAILER')
    const expectedCrc = view.getUint32(pos, true), expectedSize = view.getUint32(pos+4, true)
    pos += 8
    if (crc32(out, memberStart, outPos) !== expectedCrc || ((outPos-memberStart)>>>0) !== expectedSize) {
      throw new Error('GZIP_CHECKSUM')
    }
    if (pos < bytes.length && bytes[pos] === 0) {
      let z = pos
      while (z < bytes.length && bytes[z] === 0) z++
      if (z === bytes.length) break
    }
  }
  return out.buffer.slice(out.byteOffset, out.byteOffset+outPos)
}
