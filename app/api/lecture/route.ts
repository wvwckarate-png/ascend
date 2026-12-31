import { NextRequest, NextResponse, after } from 'next/server';
import { guardAI } from '../../../lib/apiGuard';
import { getCaller } from '../../../lib/authServer';
import { supabaseAdmin } from '../../../lib/supabaseAdmin';
import { joinLecture, lectureFolder, pieceName, splitLecture, titleWithTopic } from '../../../lib/lecture';
import { classTerms, lectureNotes, paragraphs, type Segment } from '../../../lib/lectureNotes';

export const maxDuration = 300;

// Lectures arrive as short pieces already in storage (see lib/lecture.ts).
//   { action: 'piece',  id, index }          — write out one piece. Its words are kept beside it, so it is never paid for twice.
//   { action: 'finish', id, again? }         — write out anything still missing, join it, and make the organized notes.
// Answers { state: 'done' | 'quiet' | 'working' | 'uploading' } or an error worth showing. Safe to call again at any time.
const MAX_PIECE = 25 * 1024 * 1024, BUSY_MS = 5 * 60 * 1000;
const bucket = () => supabaseAdmin.storage.from('resources');
type Words = { text: string; seconds: number; segments: Segment[] };
type Row = { id: string; folder_id: string; file_name: string; storage_url: string; transcript: string | null };
type Ctx = { row: Row; dir: string; cls: string; professor: string; exam: string; terms: string[]; slides: string; board: string; photos: { id: string; file_name: string }[] };
class Problem extends Error { constructor(message: string, public status = 500) { super(message); } }

async function readWords(dir: string, index: number): Promise<Words | null> {
  const { data } = await bucket().download(`${dir}/${pieceName(index, 'json')}`);
  if (!data) return null;
  try { return JSON.parse(await data.text()); } catch { return null; }
}
const keep = (path: string, body: unknown) => bucket().upload(path, JSON.stringify(body), { contentType: 'application/json', upsert: true });

async function writeOut(ctx: Ctx, index: number, file: string): Promise<Words> {
  const done = await readWords(ctx.dir, index);
  if (done) return done;
  const { data: sound, error } = await bucket().download(`${ctx.dir}/${file}`);
  if (error || !sound) throw new Problem('Part of the recording could not be opened.');
  if (sound.size > MAX_PIECE) throw new Problem('Part of the recording is too large to write out.', 400);
  const before = index > 0 ? (await readWords(ctx.dir, index - 1))?.text.slice(-200) || '' : '';
  const form = new FormData();
  form.append('file', new File([sound], file, { type: sound.type || undefined }));
  form.append('model', 'whisper-1'); form.append('language', 'en'); form.append('response_format', 'verbose_json');
  // The transcriber spells names and terms the way this hint does.
  form.append('prompt', `${ctx.cls} lecture${ctx.professor ? `, ${ctx.professor}` : ''}. ${ctx.terms.join(', ').slice(0, 480)}. ${before}`.trim());
  const res = await fetch('https://api.openai.com/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` }, body: form, signal: AbortSignal.timeout(240000) });
  const out = await res.json().catch(() => null);
  if (!res.ok || typeof out?.text !== 'string') { console.error('Transcription failed:', res.status, out?.error?.message); throw new Problem('The recording is saved, but part of it could not be written out yet.', 502); }
  // The transcriber invents phrases over silence; it says so itself, segment by segment.
  const segments: Segment[] = (Array.isArray(out.segments) ? out.segments : [{ start: 0, end: out.duration || 0, text: out.text }])
    .filter((s: { no_speech_prob?: number; avg_logprob?: number }) => !((s.no_speech_prob ?? 0) > 0.6 && (s.avg_logprob ?? 0) < -1))
    .map((s: Segment) => ({ start: s.start, end: s.end, text: s.text }));
  const words: Words = { text: segments.map(s => s.text.trim()).join(' '), seconds: Number(out.duration) || segments.at(-1)?.end || 0, segments };
  const { error: saveError } = await keep(`${ctx.dir}/${pieceName(index, 'json')}`, words);
  if (saveError) console.error('Could not keep the words of a piece:', saveError.message);
  return words;
}

async function finish(ctx: Ctx, again: boolean) {
  const { row, dir } = ctx;
  const { data: listed, error } = await bucket().list(dir, { limit: 1000 });
  if (error) throw new Problem('The recording could not be opened.');
  const sounds = new Map<number, string>();
  for (const f of listed || []) { const m = f.name.match(/^p(\d{3})\.(?!json$)[a-z0-9]+$/i); if (m) sounds.set(Number(m[1]), f.name); }
  // Notes made and no sound waiting: finished. Sound still there means a part arrived later, or was never cleared away.
  if (splitLecture(row.transcript).notes && sounds.size === 0 && !again) return { state: 'done', title: row.file_name };
  const written = (listed || []).flatMap(f => { const m = f.name.match(/^p(\d{3})\.json$/); return m ? [Number(m[1])] : []; });
  const order = [...new Set([...sounds.keys(), ...written])].sort((a, b) => a - b);
  if (order.length === 0) throw new Problem('None of this recording has been uploaded yet.', 409);
  if (listed?.some(f => f.name === 'busy.json')) {
    const { data } = await bucket().download(`${dir}/busy.json`);
    let since = 0; try { since = JSON.parse(await data!.text()).at; } catch { /* unreadable: treat as stale */ }
    if (Date.now() - since < BUSY_MS) return { state: 'working' };
  }
  await keep(`${dir}/busy.json`, { at: Date.now() });
  try {
    const words = new Map<number, Words>();
    for (let i = 0; i < order.length; i += 4) await Promise.all(order.slice(i, i + 4).map(async n => { words.set(n, await writeOut(ctx, n, sounds.get(n) || '')); }));
    let offset = 0; const parts: string[] = [];
    for (const n of order) { const w = words.get(n)!; const p = paragraphs(w.segments, offset); if (p) parts.push(p); offset += w.seconds; }
    const full = parts.join('\n\n');
    if (full.split(/\s+/).length < 25) {                                   // a pocket, an empty room, a test
      if (full) await save(row.id, { transcript: full });
      return { state: 'quiet' };
    }
    await save(row.id, { transcript: full });                              // usable from here on, even if the notes fail
    await clearSound(row.id, dir, sounds, full);
    const made = await lectureNotes({ ...ctx, transcript: full }).catch(e => { console.error('Lecture notes failed:', e); throw new Problem('The lecture is written out, but its notes could not be organized yet.', 502); });
    const title = titleWithTopic(row.file_name, made.topic);
    await save(row.id, { transcript: joinLecture(made.notes, full), file_name: title });
    if (title !== row.file_name) for (const p of ctx.photos) await save(p.id, { file_name: p.file_name.replace(row.file_name, title) }).catch(() => {});   // its photos keep matching it
    return { state: 'done', title };
  } finally { await bucket().remove([`${dir}/busy.json`]); }
}
/** The words are all Ascend needs. Deletes each piece of sound, but only after reading back that its words really are saved. */
async function clearSound(id: string, dir: string, sounds: Map<number, string>, full: string) {
  try {
    const { data: saved } = await supabaseAdmin.from('resources').select('transcript').eq('id', id).maybeSingle();
    if (saved?.transcript !== full) return;
    const kept = await Promise.all([...sounds].map(async ([n, name]) => ((await readWords(dir, n)) ? `${dir}/${name}` : '')));
    const safe = kept.filter(Boolean);
    if (safe.length) { const { error } = await bucket().remove(safe); if (error) console.error('Sound not cleared:', error.message); }
  } catch (e) { console.error('Sound not cleared:', e); }                   // never costs him the lecture; the next "finish" tries again
}
async function save(id: string, change: Record<string, string>) {
  const { error } = await supabaseAdmin.from('resources').update(change).eq('id', id);
  if (error) { console.error('Lecture save failed:', error.message); throw new Problem('The lecture could not be saved.'); }
}

export async function POST(req: NextRequest) {
  const blocked = guardAI(req, 'lecture', 150);
  if (blocked) return blocked;
  const caller = await getCaller(req);
  if (!caller) return NextResponse.json({ error: 'Please sign in again.' }, { status: 401 });
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Bad request' }, { status: 400 }); }
  const id = typeof body.id === 'string' && /^[0-9a-f-]{36}$/i.test(body.id) ? body.id : '';
  const index = Number.isInteger(body.index) && (body.index as number) >= 0 && (body.index as number) < 1000 ? body.index as number : -1;
  if (!id || (body.action !== 'finish' && (body.action !== 'piece' || index < 0))) return NextResponse.json({ error: 'Bad request' }, { status: 400 });
  if (!process.env.OPENAI_API_KEY) return NextResponse.json({ error: 'Writing out recordings is not set up yet.' }, { status: 503 });

  const { data: row } = await supabaseAdmin.from('resources').select('id, folder_id, file_name, storage_url, transcript').eq('id', id).maybeSingle();
  if (!row) return NextResponse.json({ error: 'That lecture is no longer in Ascend.' }, { status: 404 });
  const { data: folder } = await supabaseAdmin.from('exam_folders').select('name, class_id').eq('id', row.folder_id).maybeSingle();
  const { data: cls } = folder ? await supabaseAdmin.from('classes').select('name, professor, student_id').eq('id', folder.class_id).maybeSingle() : { data: null };
  const dir = lectureFolder(row.storage_url);
  if (!cls || (caller.role !== 'parent' && caller.studentId !== cls.student_id)) return NextResponse.json({ error: 'Not allowed' }, { status: 403 });
  // The address is written by the browser: only ever touch this lecture's own folder, in this student's own storage.
  if (!dir || !dir.startsWith(`${cls.student_id}/`) || !dir.endsWith(`/lecture-${id}`) || dir.includes('..')) return NextResponse.json({ error: 'This file is not a lecture recording.' }, { status: 400 });

  const work = (async () => {
    const { data: near } = await supabaseAdmin.from('resources').select('id, file_name, file_type, transcript').eq('folder_id', row.folder_id);
    const others = (Array.isArray(near) ? near : []).filter(r => r.id !== id);
    const isPhoto = (r: { file_name: string }) => r.file_name.startsWith(`${row.file_name} · photo`);
    const unit = others.filter(r => r.transcript && ['pptx', 'image'].includes(r.file_type) && !isPhoto(r));
    const slides = unit.map(r => `# ${r.file_name}\n${r.transcript}`).join('\n\n').slice(0, 24000);
    const ctx: Ctx = { row, dir, cls: cls.name, professor: cls.professor || '', exam: folder!.name, slides, terms: classTerms([slides, ...others.map(r => r.file_name)]),
      photos: others.filter(isPhoto), board: others.filter(r => r.transcript && isPhoto(r)).map(r => r.transcript).join('\n\n').slice(0, 24000) };
    if (body.action === 'finish') return finish(ctx, body.again === true);
    const { data: listed } = await bucket().list(dir, { limit: 1000 });
    const file = (listed || []).find(f => f.name.startsWith(`${pieceName(index, '')}`) && !f.name.endsWith('.json'));
    if (!file) return { state: (await readWords(dir, index)) ? 'done' : 'uploading' };
    await writeOut(ctx, index, file.name);
    return { state: 'done' };
  })();
  // Keep going if the phone locks or the page closes before the answer gets back to it.
  try { after(() => work.catch(() => {})); } catch { /* outside a real request (tests) */ }
  try { return NextResponse.json(await work); }
  catch (e) { return NextResponse.json({ error: e instanceof Problem ? e.message : 'Something went wrong while writing out the lecture.' }, { status: e instanceof Problem ? e.status : 500 }); }
}
