// Lectures: cutting long recordings into pieces (checked with real audio on a Mac), naming, filing, and the server route
// that writes them out. Every network call is faked.   Run: npx -y tsx e2e/unit/lecture.test.ts
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://fake.supabase.co'; process.env.SUPABASE_SERVICE_ROLE_KEY = 'fake'; process.env.ANTHROPIC_API_KEY = 'fake'; process.env.OPENAI_API_KEY = 'fake';
import { execFileSync } from 'child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'fs';
import { tmpdir } from 'os'; import { join } from 'path';
import { NextRequest } from 'next/server';
import { splitAudio } from '../../lib/audioSplit';
import { folderForLecture, isLecture, joinLecture, lectureFolder, splitLecture, titleWithTopic, lectureTitle } from '../../lib/lecture';
import { classNow, hasTimes, meetsOn, readMeetings, writeMeetings } from '../../lib/schedule';
import { classTerms, paragraphs } from '../../lib/lectureNotes';

let pass = 0, fail = 0;
const ok = (name: string, cond: unknown, extra: unknown = '') => { if (cond) pass++; else { fail++; console.log('  ✗', name, JSON.stringify(extra)?.slice(0, 400)); } };
const throws = async (f: () => Promise<unknown>) => { try { await f(); return ''; } catch (e) { return (e as Error).message; } };

/** A mono 16-bit WAV whose loudness steps up and down, so pieces can be compared with the original sample by sample. */
function wav(seconds: number, rate = 16000): Buffer {
  const n = seconds * rate, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin(i * (0.05 + 0.00002 * (Math.floor(i / rate) % 400))) * (2000 + 20 * (Math.floor(i / rate) % 900))), 44 + i * 2);
  return b;
}
const pcm = (f: Buffer) => { const at = f.indexOf('data') + 8; return f.subarray(at); };

async function audio() {
  const w = wav(1300), pieces = await splitAudio(new Blob([new Uint8Array(w)]), 'memo.wav');
  const back = Buffer.concat(await Promise.all(pieces.map(async p => pcm(Buffer.from(await p.blob.arrayBuffer())))));
  ok('a long WAV becomes 8-minute pieces that add up to exactly the original', pieces.length === 3 && back.equals(pcm(w)), pieces.length);
  ok('a small recording of another kind goes whole', (await splitAudio(new Blob([new Uint8Array(1000)], { type: 'audio/ogg' }), 'a.ogg')).length === 1);
  ok('a damaged M4A goes whole instead of failing', (await splitAudio(new Blob([new Uint8Array(1000)]), 'a.m4a')).length === 1);
  ok('one too big to split or send says what to do', /M4A or MP3/.test(await throws(() => splitAudio(new Blob([new Uint8Array(25 * 1024 * 1024)]), 'a.ogg'))));

  // MP3 frames: 128 kbps, 44.1 kHz, 417 bytes each
  const frame = Buffer.alloc(417, 0x11); frame.set([0xff, 0xfb, 0x90, 0x00]);
  const mp3 = Buffer.concat(Array(60000).fill(frame)), cut = await splitAudio(new Blob([new Uint8Array(mp3)]), 'a.mp3');
  const heads = await Promise.all(cut.map(async p => Buffer.from(await p.blob.slice(0, 4).arrayBuffer()).toString('hex')));
  ok('an MP3 is cut only where a frame starts, losing nothing', cut.length === 4 && heads.every(x => x === 'fffb9000') && cut.reduce((s, p) => s + p.blob.size, 0) === mp3.length, heads);

  if (!existsSync('/usr/bin/afconvert')) { console.log('  (real M4A check skipped: needs a Mac)'); return; }
  const dir = mkdtempSync(join(tmpdir(), 'lecture-'));
  try {
    const MIN = Number(process.env.MINUTES || 25);
    writeFileSync(join(dir, 'a.wav'), wav(MIN * 60));
    execFileSync('afconvert', ['-f', 'm4af', '-d', 'aac@48000', '-b', '64000', join(dir, 'a.wav'), join(dir, 'a.m4a')]);
    const src = readFileSync(join(dir, 'a.m4a')), t = Date.now(), parts = await splitAudio(new Blob([new Uint8Array(src)]), 'New Recording 4.m4a');
    console.log(`  ${MIN} min M4A, ${(src.length / 1048576).toFixed(1)} MB -> ${parts.length} pieces in ${Date.now() - t} ms, largest ${(Math.max(...parts.map(p => p.blob.size)) / 1048576).toFixed(1)} MB`);
    execFileSync('afconvert', ['-f', 'WAVE', '-d', 'LEI16@16000', join(dir, 'a.m4a'), join(dir, 'whole.wav')]);
    const whole = pcm(readFileSync(join(dir, 'whole.wav')));
    let total = 0, worst = 1; const shifts: number[] = [];
    for (let i = 0; i < parts.length; i++) {
      writeFileSync(join(dir, `p${i}.m4a`), Buffer.from(await parts[i].blob.arrayBuffer()));
      execFileSync('afconvert', ['-f', 'WAVE', '-d', 'LEI16@16000', join(dir, `p${i}.m4a`), join(dir, `p${i}.wav`)]);   // the Mac's own decoder must accept it
      const p = pcm(readFileSync(join(dir, `p${i}.wav`)));
      // the same second of sound, from the middle of the piece and from the same place in the whole file (allowing for encoder start-up)
      const at = Math.floor(p.length / 4) * 2, a = new Int16Array(p.buffer.slice(p.byteOffset + at, p.byteOffset + at + 8000));
      let best = -1, by = 0; const start = i * 480 * 16000 * 2;   // where this piece belongs in the original
      for (let shift = -4400; shift <= 4400; shift++) {
        const from = start + at + shift * 2; if (from < 0 || from + 8000 > whole.length) continue;
        let xy = 0, xx = 0, yy = 0; for (let k = 0; k < 4000; k += 8) { const x = a[k], y = whole.readInt16LE(from + k * 2); xy += x * y; xx += x * x; yy += y * y; }
        const c = xy / Math.sqrt(xx * yy || 1); if (c > best) { best = c; by = shift; }
      }
      worst = Math.min(worst, best); shifts.push(by); total += p.length;
    }
    const lost = Math.abs(total - whole.length) / 2 / 16000;
    ok('a real M4A becomes pieces the Mac can play, together as long as the original', parts.length === Math.ceil(MIN / 8) && lost < 0.5, { n: parts.length, lost });
    ok('and each piece holds the right part of the sound', worst > 0.99 && Math.max(...shifts.map(Math.abs)) < 1600, { worst, shifts });   // within a tenth of a second
    if (process.env.MINUTES) console.log('  offsets (samples at 16 kHz):', shifts.join(' '), 'match', worst.toFixed(4), 'length differs by', lost.toFixed(3), 's');
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

// ── fake storage, database, transcriber and Claude ──
const ID = '00000000-0000-4000-8000-0000000000aa', DIR = `matthew/f1/lecture-${ID}`, url = (d: string) => `https://fake.supabase.co/storage/v1/object/public/resources/${d}/p000.m4a`;
const files = new Map<string, string>(); let rows: Record<string, unknown>[] = [], heard: { prompt: string; file: string }[] = [], asked: string[] = [];
let role = 'parent', studentId: string | null = null, notesFail = false, whisperFail = '', dropSaves = false, noWords = false, speech = 'Buffers resist changes in pH because the weak acid and its conjugate base absorb added acid or base, and this will be on the exam so please learn the equation';
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'content-type': 'application/json' } });
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const req = input instanceof Request ? input : null, u = String(req ? req.url : input), m = init?.method || req?.method || 'GET';
  if (u.includes('/auth/v1/user')) return json({ id: 'u1', email: 'p@example.com', aud: 'authenticated' });
  if (u.includes('/rest/v1/accounts')) return json([{ email: 'p@example.com', user_id: 'u1', role, student_id: studentId, password_set_at: 'x' }]);
  if (u.includes('/rest/v1/exam_folders')) return json([{ name: 'Exam 2', class_id: 'c1' }]);
  if (u.includes('/rest/v1/classes')) return json([{ name: 'CHEM 115', professor: 'Dr Smith', student_id: 'matthew' }]);
  if (u.includes('/rest/v1/resources')) {
    const id = new URL(u).searchParams.get('id')?.replace('eq.', '');
    if (m === 'PATCH') { if (dropSaves) return new Response(null, { status: 204 }); const b = JSON.parse(init!.body as string); rows = rows.map(r => (r.id === id ? { ...r, ...b } : r)); return new Response(null, { status: 204 }); }
    return json(id ? rows.filter(r => r.id === id) : rows);
  }
  if (u.includes('/object/list/')) { const { prefix } = JSON.parse(init!.body as string); return json([...files.keys()].filter(k => k.startsWith(prefix.replace(/\/$/, '') + '/')).map(k => ({ name: k.split('/').pop(), id: k }))); }
  if (u.includes('/storage/v1/object/')) {
    const path = decodeURIComponent(u.split('/resources/')[1] || '');
    if (m === 'DELETE') { for (const p of JSON.parse(init!.body as string).prefixes) files.delete(p); return json([]); }
    if (m === 'POST' || m === 'PUT') { if (noWords && /p\d{3}\.json$/.test(path)) return json({ message: 'full' }, 500); files.set(path, String(init!.body)); return json({ Key: path, Id: 'x' }); }
    return files.has(path) ? new Response(files.get(path)) : json({ statusCode: '404', error: 'not_found', message: 'Object not found' }, 400);
  }
  if (u.includes('api.openai.com')) {
    const f = init!.body as FormData, file = (f.get('file') as File).name; heard.push({ prompt: String(f.get('prompt')), file });
    if (whisperFail === file) return json({ error: { message: 'secret internal detail' } }, 500);
    return json({ text: speech, duration: 240, segments: [{ start: 0, end: 12, text: speech, no_speech_prob: 0.01, avg_logprob: -0.2 }, { start: 230, end: 239, text: 'Thanks for watching!', no_speech_prob: 0.9, avg_logprob: -1.4 }] });
  }
  if (u.includes('api.anthropic.com')) { asked.push(init!.body as string); return notesFail ? json({ error: { message: 'bad' } }, 400) : json({ stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: 'TOPIC: **Buffers and pH**\n## Overview\nBuffers.\n## What the professor stressed\n- on the exam [4:00]' }] }); }
  throw new Error('unexpected ' + u);
}) as typeof fetch;

async function route() {
  const { POST } = await import('../../app/api/lecture/route');
  const call = async (body: unknown, auth = true) => { const r = await POST(new NextRequest('http://localhost/api/lecture', { method: 'POST', headers: { 'sec-fetch-site': 'same-origin', 'x-forwarded-for': String(Math.random()), ...(auth ? { authorization: 'Bearer t' } : {}) }, body: JSON.stringify(body) })); return { status: r.status, ...(await r.json()) }; };
  const lecture = () => rows.find(r => r.id === ID)! as { transcript: string; file_name: string };
  const reset = () => { files.clear(); heard = []; asked = []; notesFail = false; whisperFail = ''; dropSaves = false; noWords = false; role = 'parent'; studentId = null;
    for (const p of ['p000.m4a', 'p001.m4a']) files.set(`${DIR}/${p}`, 'sound');
    rows = [{ id: ID, folder_id: 'f1', file_name: 'Lecture Nov 16, 10:05 AM', file_type: 'audio', storage_url: url(DIR), transcript: null },
      { id: 's1', folder_id: 'f1', file_name: 'Unit 3 slides', file_type: 'pptx', transcript: 'Henderson-Hasselbalch equation. Henderson-Hasselbalch again. bicarbonate' },
      { id: 'ph', folder_id: 'f1', file_name: 'Lecture Nov 16, 10:05 AM · photo 1', file_type: 'image', transcript: 'pH = pKa + log' }]; };
  reset();
  ok('signed-out callers are refused', (await call({ action: 'finish', id: ID }, false)).status === 401);
  role = 'student'; studentId = 'michael'; ok('another student is refused', (await call({ action: 'finish', id: ID })).status === 403 && heard.length === 0);
  studentId = 'matthew'; ok('the student themself is allowed', (await call({ action: 'piece', id: ID, index: 0 })).state === 'done');
  reset(); rows[0].storage_url = url(`michael/f1/lecture-${ID}`); ok('a row pointing into someone else’s storage is refused', (await call({ action: 'finish', id: ID })).status === 400);
  reset(); ok('bad requests are refused', (await call({ action: 'piece', id: ID })).status === 400 && (await call({ action: 'finish', id: '../x' })).status === 400);
  ok('a deleted lecture says so', (await call({ action: 'finish', id: ID.replace('aa', 'bb') })).status === 404);

  reset(); let r = await call({ action: 'piece', id: ID, index: 0 });
  ok('a piece is written out and kept', r.state === 'done' && files.has(`${DIR}/p000.json`));
  ok('the transcriber is given the class, professor and unit vocabulary', /CHEM 115/.test(heard[0].prompt) && /Dr Smith/.test(heard[0].prompt) && /Henderson-Hasselbalch/.test(heard[0].prompt), heard[0]);
  await call({ action: 'piece', id: ID, index: 0 }); ok('and is never paid for twice', heard.length === 1);
  r = await call({ action: 'finish', id: ID });
  ok('finishing writes out only what is missing', heard.length === 2 && heard[1].file === 'p001.m4a' && r.state === 'done', heard.map(x => x.file));
  const { notes, full } = splitLecture(lecture().transcript);
  ok('the lecture holds organized notes and the full transcript with running times', /stressed/.test(notes) && !/TOPIC/.test(notes) && full.startsWith('[0:00] Buffers') && full.includes('[4:00] Buffers'), full);
  ok('invented words over silence are dropped', !/Thanks for watching/.test(full));
  ok('it is renamed after its topic, and its photos with it', lecture().file_name === 'Lecture Nov 16: Buffers and pH' && rows[2].file_name === 'Lecture Nov 16: Buffers and pH · photo 1', rows.map(x => x.file_name));
  ok('board photos taken during the lecture reach the notes; other material is for spelling only', asked[0].includes('<board>\\npH = pKa + log') && !asked[0].split('<board>')[0].includes('pH = pKa') && /ONLY to recognise terms/.test(asked[0]));
  ok('nothing is left marked as busy', !files.has(`${DIR}/busy.json`));
  const sound = () => [...files.keys()].filter(k => k.endsWith('.m4a')).length;
  ok('the sound is deleted once the words are saved; the words stay', sound() === 0 && files.has(`${DIR}/p000.json`) && files.has(`${DIR}/p001.json`), [...files.keys()]);
  await call({ action: 'finish', id: ID }); ok('finishing again costs nothing', heard.length === 2 && asked.length === 1);
  r = await call({ action: 'piece', id: ID, index: 0 }); ok('asking for a cleared piece again is harmless', r.state === 'done' && heard.length === 2);
  files.set(`${DIR}/p002.m4a`, 'sound'); r = await call({ action: 'finish', id: ID });
  ok('a part that arrives after the notes were made is added, and the notes redone', r.state === 'done' && heard.length === 3 && asked.length === 2 && splitLecture(lecture().transcript).full.includes('[8:00] Buffers') && splitLecture(lecture().transcript).full.startsWith('[0:00] Buffers') && sound() === 0, lecture().transcript);
  reset(); dropSaves = true; await call({ action: 'finish', id: ID }); ok('if the transcript did not really save, the sound is kept', sound() === 2);
  reset(); noWords = true; await call({ action: 'finish', id: ID }); ok('if a piece’s words could not be kept, its sound is kept', sound() === 2);

  reset(); whisperFail = 'p001.m4a'; r = await call({ action: 'finish', id: ID });
  ok('if a piece can’t be written out, it says so plainly and is not marked busy', r.status === 502 && /saved/.test(r.error) && !/secret/.test(r.error) && sound() === 2 && lecture().transcript === null && !files.has(`${DIR}/busy.json`), r);
  whisperFail = ''; r = await call({ action: 'finish', id: ID }); ok('and trying again picks up where it left off', r.state === 'done' && heard.filter(x => x.file === 'p000.m4a').length === 1);
  reset(); notesFail = true; r = await call({ action: 'finish', id: ID });
  ok('if only the notes fail, the transcript is kept and usable', r.status === 502 && lecture().transcript.startsWith('[0:00] Buffers'), r);
  notesFail = false; r = await call({ action: 'finish', id: ID }); ok('and the notes can still be made after the sound is gone', r.state === 'done' && sound() === 0 && heard.length === 2 && /stressed/.test(lecture().transcript));
  reset(); files.set(`${DIR}/busy.json`, JSON.stringify({ at: Date.now() })); ok('two requests don’t do the work twice', (await call({ action: 'finish', id: ID })).state === 'working' && heard.length === 0);
  files.set(`${DIR}/busy.json`, JSON.stringify({ at: Date.now() - 6 * 60000 })); ok('one that died is taken over', (await call({ action: 'finish', id: ID })).state === 'done');
  const keep = speech; speech = 'um okay'; reset(); r = await call({ action: 'finish', id: ID }); ok('a recording with hardly any speech gets no made-up notes', r.state === 'quiet' && asked.length === 0 && sound() === 2); speech = keep;

  // what the generators are given
  const { buildMaterials } = await import('../../lib/materials');
  const f = new FormData(); f.append('transcripts', JSON.stringify([{ name: 'L1', kind: 'audio', text: joinLecture('## Buffers\n- resist pH', '[0:00] um so buffers') }, { name: 'L2', kind: 'audio', text: 'plain words' }]));
  const c = (await buildMaterials(f, { slideImages: false })).content.map(x => String(x.text));
  ok('generators study from the notes, and from the plain transcript when there are none', c[0].includes('resist pH') && !c[0].includes('um so') && /organized from a recording/.test(c[0]) && c[1].includes('plain words'), c);
}

function small() {
  const F = (id: string, exam_date: string | null, created_at = '') => ({ id, name: id, exam_date, class_id: 'c', created_at });
  ok('a lecture goes to the next exam, else an undated one, else the latest', folderForLecture([F('old', '2026-09-01'), F('far', '2027-01-01'), F('next', '2026-12-01'), F('none', null)], '2026-11-16')?.id === 'next' && folderForLecture([F('old', '2026-09-01'), F('none', null)], '2026-11-16')?.id === 'none' && folderForLecture([F('a', '2026-08-01'), F('b', '2026-09-01')], '2026-11-16')?.id === 'b' && folderForLecture([], '2026-11-16') === null);
  const wed = new Date('2026-11-18T12:00:00'); ok('class days are read from the saved schedule', meetsOn('Mon/Wed/Fri Morning', wed) && !meetsOn('Tue/Thu', wed) && !meetsOn(null, wed));
  // which class is it right now?
  const S = 'Mon/Wed/Fri 9:00 AM-9:50 AM; Tue 2:00 PM-4:50 PM';
  ok('class times read back exactly as written', writeMeetings(readMeetings(S)) === S && readMeetings('Tue 12:05 PM-12:55 PM')[0].start === '12:05' && readMeetings('Tue 12:05 AM')[0].start === '00:05' && hasTimes(S) && !hasTimes('Mon/Wed/Fri Morning') && readMeetings(null).length === 0);
  const C = [{ id: 'chem', class_time: 'Tue/Thu 9:00 AM-9:50 AM' }, { id: 'bio', class_time: 'Tue/Thu 10:00 AM-10:50 AM; Mon 2:00 PM-4:50 PM' }, { id: 'phys', class_time: 'Mon/Wed/Fri' }];
  const at = (day: number, hm: string) => new Date(`2026-11-${String(day).padStart(2, '0')}T${hm}:00`), who = (d: Date, past: { classId: string; at: string }[] = []) => classNow(C, past, d)?.id || 'none';   // Nov 17 is a Tuesday
  ok('Tuesday 9:15 suggests chemistry', who(at(17, '09:15')) === 'chem' && /Started at 9:00 AM/.test(classNow(C, [], at(17, '09:15'))!.why));
  ok('a few minutes early still counts, too early does not', who(at(17, '08:46')) === 'chem' && who(at(17, '08:40')) === 'none' && /Starts at/.test(classNow(C, [], at(17, '08:50'))!.why));
  ok('between back-to-back classes it is the next one', who(at(17, '09:48')) === 'bio' && who(at(17, '09:55')) === 'bio' && who(at(17, '09:25')) === 'chem');
  ok('right day only, labs included, nothing after hours', who(at(18, '09:15')) === 'none' && who(at(16, '16:30')) === 'bio' && who(at(17, '10:50')) === 'none');
  const past = [{ classId: 'phys', at: at(9, '13:04').toISOString() }, { classId: 'chem', at: at(9, '13:00').toISOString() }];
  ok('without entered times it learns from earlier recordings, same weekday and hour', who(at(16, '13:10'), past) === 'phys' && who(at(18, '13:10'), past) === 'none' && who(at(16, '12:00'), past) === 'none');
  ok('names: topic added to Ascend’s own name, a chosen name kept', titleWithTopic(lectureTitle(new Date('2026-11-16T10:05:00')), 'Buffers') === 'Lecture Nov 16: Buffers' && titleWithTopic('Week 3 review', 'Buffers') === 'Week 3 review' && titleWithTopic('New Recording 12', 'Buffers') === 'Lecture: Buffers', lectureTitle(new Date('2026-11-16T10:05:00')));
  ok('a lecture is told apart from any other audio file', isLecture(url(DIR)) && lectureFolder(url(DIR)) === DIR && !isLecture('https://fake.supabase.co/storage/v1/object/public/resources/matthew/f1/123_a.m4a') && !isLecture(null));
  ok('vocabulary favours repeated, unusual words', (t => t[0] === 'glycolysis' && t.includes('ATP') && !t.includes('because'))(classTerms(['glycolysis makes ATP because glycolysis is the first pathway'])));
  ok('paragraph times pass the hour', paragraphs([{ start: 5, end: 6, text: 'Hi' }], 3600) === '[1:00:05] Hi');
}
(async () => { small(); await audio(); await route(); console.log(`lecture: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0); })();
