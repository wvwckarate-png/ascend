// Cuts a long recording into short pieces that each play on their own, WITHOUT re-encoding and without loading the whole
// file: only the small index at the front/back is read, the sound is referenced with Blob.slice. That is what lets a phone
// upload a 90-minute Voice Memo. Pieces stay well under the transcriber's 25 MB limit and quick to write out.
export type AudioPiece = { blob: Blob; ext: string; mime: string };
const PIECE_SECONDS = 8 * 60, PIECE_BYTES = 20 * 1024 * 1024, WHOLE_BYTES = 24 * 1024 * 1024;
const str = (v: DataView, at: number) => String.fromCharCode(v.getUint8(at), v.getUint8(at + 1), v.getUint8(at + 2), v.getUint8(at + 3));
const view = async (b: Blob) => new DataView(await b.arrayBuffer());

type Box = { type: string; start: number; body: number; end: number };
function boxes(v: DataView, from: number, to: number): Box[] {
  const out: Box[] = [];
  for (let at = from; at + 8 <= to;) {
    let size = v.getUint32(at), head = 8;
    if (size === 1) { size = Number(v.getBigUint64(at + 8)); head = 16; } else if (size === 0) size = to - at;
    if (size < head || at + size > to) break;
    out.push({ type: str(v, at + 4), start: at, body: at + head, end: at + size }); at += size;
  }
  return out;
}
const bytes = (v: DataView, b: Box) => new Uint8Array(v.buffer, v.byteOffset + b.start, b.end - b.start).slice();
const u32 = (...n: number[]) => { const a = new Uint8Array(n.length * 4), d = new DataView(a.buffer); n.forEach((x, i) => d.setUint32(i * 4, x)); return a; };
function box(type: string, ...parts: Uint8Array[]): Uint8Array {
  const size = 8 + parts.reduce((s, p) => s + p.length, 0), out = new Uint8Array(size);
  new DataView(out.buffer).setUint32(0, size); [...type].forEach((c, i) => { out[4 + i] = c.charCodeAt(0); });
  let at = 8; for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

async function splitM4a(file: Blob, seconds: number): Promise<AudioPiece[] | null> {
  let moov: Blob | null = null;
  for (let at = 0; at + 8 <= file.size;) {
    const h = await view(file.slice(at, at + 16)); let size = h.getUint32(0);
    if (size === 1 && h.byteLength >= 16) size = Number(h.getBigUint64(8)); else if (size === 0) size = file.size - at;
    if (size < 8) return null;
    if (str(h, 4) === 'moov') { moov = file.slice(at, at + size); break; }
    at += size;
  }
  if (!moov) return null;
  const v = await view(moov), top = boxes(v, 8, v.byteLength);
  const kid = (b: Box | undefined, type: string) => (b ? boxes(v, b.body, b.end).find(x => x.type === type) : undefined);
  for (const trak of top.filter(b => b.type === 'trak')) {
    const mdia = kid(trak, 'mdia'), hdlr = kid(mdia, 'hdlr'), mdhd = kid(mdia, 'mdhd'), minf = kid(mdia, 'minf'), stbl = kid(minf, 'stbl'), tkhd = kid(trak, 'tkhd');
    if (!hdlr || str(v, hdlr.body + 8) !== 'soun' || !mdhd || !stbl || !tkhd) continue;
    const stsd = kid(stbl, 'stsd'), stts = kid(stbl, 'stts'), stsc = kid(stbl, 'stsc'), stsz = kid(stbl, 'stsz'), co = kid(stbl, 'stco') || kid(stbl, 'co64'), smhd = kid(minf, 'smhd'), dinf = kid(minf, 'dinf');
    if (!stsd || !stts || !stsc || !stsz || !co || !smhd || !dinf) return null;
    const scale = v.getUint32(mdhd.body + (v.getUint8(mdhd.body) === 1 ? 20 : 12)), count = v.getUint32(stsz.body + 8), fixed = v.getUint32(stsz.body + 4);
    if (!count || !scale) return null;                                    // a live-streamed file keeps its index elsewhere
    const size = (i: number) => fixed || v.getUint32(stsz.body + 12 + i * 4);
    const length = new Uint32Array(count);
    for (let e = 0, i = 0; e < v.getUint32(stts.body + 4); e++) { const n = v.getUint32(stts.body + 8 + e * 8), d = v.getUint32(stts.body + 12 + e * 8); for (let k = 0; k < n && i < count; k++) length[i++] = d; }
    const offset = new Float64Array(count), chunks = v.getUint32(co.body + 4), runs = v.getUint32(stsc.body + 4);
    for (let c = 0, i = 0, r = 0; c < chunks && i < count; c++) {
      while (r + 1 < runs && v.getUint32(stsc.body + 8 + (r + 1) * 12) <= c + 1) r++;
      let at = co.type === 'co64' ? Number(v.getBigUint64(co.body + 8 + c * 8)) : v.getUint32(co.body + 8 + c * 4);
      for (let k = v.getUint32(stsc.body + 12 + r * 12); k > 0 && i < count; k--) { offset[i] = at; at += size(i); i++; }
    }
    const out: AudioPiece[] = [];
    for (let from = 0; from < count;) {
      let to = from, time = 0, total = 0; const parts: Blob[] = []; let a = offset[from], b = a;
      while (to < count && time < seconds * scale && total < PIECE_BYTES) {
        if (offset[to] !== b) { parts.push(file.slice(a, b)); a = b = offset[to]; }
        b += size(to); total += size(to); time += length[to]; to++;
      }
      parts.push(file.slice(a, b));
      const sizes: number[] = [], times: number[] = [];
      for (let i = from; i < to; i++) { sizes.push(size(i)); if (times.length && times[times.length - 1] === length[i]) times[times.length - 2]++; else times.push(1, length[i]); }
      const ftyp = box('ftyp', new TextEncoder().encode('M4A '), u32(0), new TextEncoder().encode('M4A mp42isom'));
      const mvhd = box('mvhd', u32(0, 0, 0, scale, time, 0x00010000, 0x01000000, 0, 0, 0x00010000, 0, 0, 0, 0x00010000, 0, 0, 0, 0x40000000, 0, 0, 0, 0, 0, 0, 2));
      const track = bytes(v, tkhd), tv = new DataView(track.buffer), long = track[8] === 1;
      if (long) tv.setBigUint64(8 + 28, BigInt(time)); else tv.setUint32(8 + 20, time);
      const build = (start: number) => box('moov', mvhd, box('trak', track, box('mdia', box('mdhd', u32(0, 0, 0, scale, time, 0x55c40000)), bytes(v, hdlr),
        box('minf', bytes(v, smhd), bytes(v, dinf), box('stbl', bytes(v, stsd), box('stts', u32(0, times.length / 2, ...times)), box('stsc', u32(0, 1, 1, sizes.length, 1)), box('stsz', u32(0, 0, sizes.length, ...sizes)), box('stco', u32(0, 1, start)))))));
      const start = ftyp.length + build(0).length + 8;
      const mdat = u32(total + 8, 0x6d646174);
      out.push({ blob: new Blob([ftyp, build(start), mdat, ...parts] as BlobPart[], { type: 'audio/mp4' }), ext: 'm4a', mime: 'audio/mp4' });
      from = to;
    }
    return out;
  }
  return null;
}

/** MP3 is a row of independent frames: cut near each target size, exactly where a frame starts. */
async function splitMp3(file: Blob, target = 7 * 1024 * 1024): Promise<AudioPiece[]> {
  const cuts = [0];
  for (let at = target; at < file.size - 65536; at += target) {
    const w = new Uint8Array(await file.slice(at, at + 8192).arrayBuffer());
    const i = w.findIndex((x, k) => x === 0xff && (w[k + 1] & 0xe6) === 0xe2 && (w[k + 2] >> 4) % 15 !== 0 && ((w[k + 2] >> 2) & 3) !== 3);
    cuts.push(at + Math.max(i, 0));
  }
  return cuts.map((c, i) => ({ blob: file.slice(c, cuts[i + 1] ?? file.size, 'audio/mpeg'), ext: 'mp3', mime: 'audio/mpeg' }));
}

async function splitWav(file: Blob, seconds: number): Promise<AudioPiece[] | null> {
  const v = await view(file.slice(0, 65536));
  if (str(v, 0) !== 'RIFF' || str(v, 8) !== 'WAVE') return null;
  let fmt: Uint8Array | null = null, rate = 0, align = 0;
  for (let at = 12; at + 8 <= v.byteLength;) {
    const id = str(v, at), size = v.getUint32(at + 4, true);
    if (id === 'fmt ') { fmt = new Uint8Array(v.buffer.slice(at, at + 8 + size)); rate = v.getUint32(at + 16, true); align = v.getUint16(at + 20, true); }
    if (id === 'data') {
      if (!fmt || !align) return null;
      const end = Math.min(file.size, at + 8 + size), step = Math.max(align, Math.floor(Math.min(PIECE_BYTES, seconds * rate) / align) * align), out: AudioPiece[] = [];
      for (let from = at + 8; from < end; from += step) {
        const to = Math.min(end, from + step), head = new Uint8Array(12 + fmt.length + 8), h = new DataView(head.buffer);
        head.set(new TextEncoder().encode('RIFF')); h.setUint32(4, 4 + fmt.length + 8 + to - from, true); head.set(new TextEncoder().encode('WAVE'), 8);
        head.set(fmt, 12); head.set(new TextEncoder().encode('data'), 12 + fmt.length); h.setUint32(16 + fmt.length, to - from, true);
        out.push({ blob: new Blob([head, file.slice(from, to)], { type: 'audio/wav' }), ext: 'wav', mime: 'audio/wav' });
      }
      return out;
    }
    at += 8 + size + (size % 2);
  }
  return null;
}

export async function splitAudio(file: Blob, name: string, seconds = PIECE_SECONDS): Promise<AudioPiece[]> {
  const ext = (name.split('.').pop() || '').toLowerCase();
  let pieces: AudioPiece[] | null = null;
  try {
    if (ext === 'm4a' || ext === 'mp4') pieces = await splitM4a(file, seconds);
    else if (ext === 'mp3') pieces = await splitMp3(file);
    else if (ext === 'wav') pieces = await splitWav(file, seconds);
  } catch { pieces = null; }                                              // an odd file: fall back to sending it whole
  if (pieces?.length) return pieces;
  if (file.size > WHOLE_BYTES) throw new Error('this recording is too big to read in this format; share it as an M4A or MP3 instead');
  return [{ blob: file, ext, mime: file.type || 'audio/mpeg' }];
}
