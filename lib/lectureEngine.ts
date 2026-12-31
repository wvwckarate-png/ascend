import { supabase } from './supabase';
import { splitAudio } from './audioSplit';
import { lectureTitle, pieceName } from './lecture';
import { allJobs, dropJob, dropPiece, piecesOf, saveJob, savePiece, type LectureJob } from './lectureStore';

// The one lecture recorder for the whole app. It lives outside every page, so moving around Ascend never stops it.
// Sound is cut into short pieces as it is recorded; each is kept on the device, uploaded, and written out right away.
export type Recording = { id: string; title: string; where: string; folderId: string; phase: 'on' | 'interrupted'; base: number; since: number; muted: boolean };
export type Work = { id: string; title: string; where: string; phase: 'saving' | 'offline' | 'writing' | 'done' | 'quiet' | 'failed'; left: number; message: string };
export type LectureState = { rec: Recording | null; starting: boolean; work: Work[]; error: string };
export type Place = { studentId: string; classId: string; className: string; folderId: string; folderName: string; newFolder?: { id: string; class_id: string; name: string } };
type SavedRow = { id: string; file_name: string; file_type: string; storage_url: string | null; created_at: string; is_old_exam?: boolean; folder_id: string };

const EMPTY: LectureState = { rec: null, starting: false, work: [], error: '' };
let state = EMPTY;
const listeners = new Set<() => void>();
const set = (change: Partial<LectureState>) => { state = { ...state, ...change }; listeners.forEach(f => f()); };
const setRec = (change: Partial<Recording>) => { if (state.rec) set({ rec: { ...state.rec, ...change } }); };
export const lectureState = () => state;
export const emptyLectureState = () => EMPTY;
export const onLecture = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
export const clearLectureError = () => set({ error: '' });
export const secondsSoFar = (r: Recording) => Math.floor((r.base + (r.phase === 'on' ? Date.now() - r.since : 0)) / 1000);
/** Pages that list files refresh when a lecture is added, renamed or written out. */
const changed = () => window.dispatchEvent(new Event('ascend:lecture-changed'));
const publicUrl = (path: string) => supabase.storage.from('resources').getPublicUrl(path).data.publicUrl;
const dirOf = (j: LectureJob) => `${j.studentId}/${j.folderId}/lecture-${j.id}`;
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));

// ── recording ──
const pieceMs = () => (window as unknown as { __lecturePieceMs?: number }).__lecturePieceMs || 4 * 60 * 1000;
let stream: MediaStream | null = null, recorder: MediaRecorder | null = null, job: LectureJob | null = null;
let next = 0, lastSound = 0, wake: { release: () => Promise<void> } | null = null, letGo: (() => void) | null = null;
const closing = new Set<Promise<void>>();                                  // pieces still being closed off and kept
const growing = new Set<string>();                                         // pieces not complete yet: never upload these

/** Holds a lecture for this tab, so a second open tab doesn't pick up a recording that is still running. */
async function hold(id: string): Promise<(() => void) | null> {
  if (!navigator.locks) return () => {};
  return new Promise(resolve => {
    navigator.locks.request(`ascend-lecture-${id}`, { ifAvailable: true }, lock => {
      if (!lock) { resolve(null); return; }
      return new Promise<void>(free => resolve(() => free()));
    }).catch(() => resolve(() => {}));
  });
}
async function stayAwake() {
  try { wake = await (navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request('screen') ?? null; } catch { /* the screen may dim */ }
}
function release() { stream?.getTracks().forEach(t => { t.onended = t.onmute = t.onunmute = null; t.stop(); }); stream = null; wake?.release().catch(() => {}); wake = null; }

function beginPiece() {
  if (!stream || !job) return;
  const j = job, index = next++, chunks: Blob[] = [], began = Date.now();
  const type = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg'].find(t => MediaRecorder.isTypeSupported(t)) || '';
  const key = `${j.id}/${index}`;
  const rec = new MediaRecorder(stream, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 32000 });
  const mime = rec.mimeType || type || 'audio/webm', ext = mime.includes('mp4') ? 'm4a' : mime.includes('ogg') ? 'ogg' : 'webm';
  if (index === 0) { j.ext = ext; void saveJob(j); }
  growing.add(key);
  let finished!: () => void; const closed = new Promise<void>(r => { finished = r; });
  closing.add(closed); void closed.then(() => closing.delete(closed));
  let writing = Promise.resolve();
  const keepIt = () => { const blob = new Blob(chunks, { type: mime }); writing = writing.then(() => savePiece({ id: j.id, index, blob, ext, mime })); return writing; };
  rec.ondataavailable = e => {
    if (!e.data.size) return;
    chunks.push(e.data); lastSound = Date.now();
    if (rec.state === 'inactive' || chunks.length % 3 === 1) void keepIt();  // a crash now costs seconds, not the lecture
    if (recorder === rec && Date.now() - began >= pieceMs()) { rec.stop(); beginPiece(); }
  };
  rec.onstop = async () => {
    if (recorder === rec) interrupted();                                   // nobody asked it to stop
    await keepIt(); growing.delete(key); finished(); void run(j.id);
  };
  rec.onerror = () => { if (recorder === rec) interrupted(); };
  rec.start(5000); recorder = rec;
}
/** Closes the current piece and waits until every piece is safely kept. */
async function closePieces() {
  const rec = recorder, mine = [...growing]; recorder = null;
  try { if (rec && rec.state !== 'inactive') rec.stop(); } catch { /* already gone */ }
  await Promise.race([Promise.all(closing), wait(8000)]);
  mine.forEach(k => growing.delete(k));                                    // a recorder that never answered: use what was kept
}
/** A phone call, another app taking the microphone, or the phone putting Ascend to sleep. */
function interrupted() {
  if (!state.rec || state.rec.phase !== 'on') return;
  const till = lastSound || Date.now();
  setRec({ phase: 'interrupted', base: state.rec.base + Math.max(0, till - state.rec.since), muted: false });
  void closePieces(); release();
}
async function openMic(): Promise<boolean> {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') { set({ error: 'This browser can’t record. Use your phone’s Voice Memos and add the file with + Upload.' }); return false; }
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true } });
  } catch (e) {
    set({ error: (e as Error).name === 'NotAllowedError' ? 'Ascend isn’t allowed to use the microphone. Allow it in your browser settings, then tap Record again.' : 'Couldn’t start recording. Check that nothing else is using the microphone.' });
    return false;
  }
  const track = stream.getAudioTracks()[0];
  if (track) { track.onended = () => interrupted(); track.onmute = () => setRec({ muted: true }); track.onunmute = () => setRec({ muted: false }); }
  void stayAwake();
  return true;
}

export async function startLecture(p: Place) {
  if (state.rec || state.starting) return;
  set({ starting: true, error: '' });
  try {
    if (!(await openMic())) return;
    const id = crypto.randomUUID(), title = lectureTitle(new Date()), where = `${p.className} · ${p.folderName}`;
    job = { id, studentId: p.studentId, folderId: p.folderId, classId: p.classId, title, where, oldExam: false, ext: 'm4a', total: null, rowSaved: false, newFolder: p.newFolder };
    letGo = await hold(id); next = 0; lastSound = 0;
    await saveJob(job);
    beginPiece();
    set({ rec: { id, title, where, folderId: p.folderId, phase: 'on', base: 0, since: Date.now(), muted: false } });
  } catch (e) {
    console.error('Recording could not start:', e); release(); recorder = null;
    if (job) await dropJob(job.id); job = null; letGo?.(); letGo = null;
    set({ error: 'Couldn’t start recording. Please try again.' });
  } finally { set({ starting: false }); }
}
export async function resumeLecture() {
  if (!state.rec || state.rec.phase !== 'interrupted' || !job || state.starting) return;
  set({ starting: true, error: '' });
  try { if (await openMic()) { lastSound = 0; beginPiece(); setRec({ phase: 'on', since: Date.now(), muted: false }); } }
  catch { release(); recorder = null; set({ error: 'Couldn’t start recording again. What you have so far is safe.' }); }
  finally { set({ starting: false }); }
}
export async function stopLecture() {
  const j = job, r = state.rec;
  if (!j || !r) return;
  const seconds = secondsSoFar(r);
  if (seconds < 3) unwanted.add(j.id);                                    // a tap by mistake: never upload it
  job = null; set({ rec: null, error: '', starting: true });                // no new recording until this one is closed off
  await closePieces(); release();
  const free = letGo, count = next; letGo = null; set({ starting: false });
  if (seconds < 3) { await running.get(j.id); await dropJob(j.id); free?.(); set({ error: 'That was too short to keep. Tap Record when you’re ready.' }); return; }
  j.total = count; await saveJob(j);
  showWork(j, { phase: 'saving', left: (await piecesOf(j.id)).length });
  await running.get(j.id); free?.();
  void run(j.id);
}

// ── uploading and writing out ──
const running = new Map<string, Promise<void>>();
let watching = '';
function showWork(j: LectureJob, change: Partial<Work>) {
  const old = state.work.find(w => w.id === j.id), now: Work = { ...(old || { id: j.id, phase: 'saving', left: 0, message: '' }), title: j.title, where: j.where, ...change };
  set({ work: old ? state.work.map(w => (w.id === j.id ? now : w)) : [...state.work, now] });
}
export const dismissWork = (id: string) => set({ work: state.work.filter(w => w.id !== id) });
export async function discardLecture(id: string) { await running.get(id); await dropJob(id); dismissWork(id); }

class Gone extends Error {}
async function ask(body: Record<string, unknown>): Promise<{ state: string; title?: string }> {
  const res = await fetch('/api/lecture', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const out = await res.json().catch(() => null);
  if (res.status === 404) throw new Gone();
  if (!res.ok) throw new Error(out?.error || 'Ascend couldn’t write out this lecture yet.');
  return out;
}
const dup = (e: { code?: string } | null) => !e || e.code === '23505';
async function makeFolder(j: LectureJob) {
  if (!j.newFolder) return;                                                // only when the class had no exam folder yet
  const { error } = await supabase.from('exam_folders').insert({ ...j.newFolder, exam_date: null });
  if (!dup(error)) throw new Error(error!.message);
  delete j.newFolder; await saveJob(j);
}
/** Before a photo is filed with the lecture being recorded: its folder has to exist. */
export async function lectureFolderReady() { if (job) await makeFolder(job); }
async function saveRow(j: LectureJob): Promise<SavedRow | null> {
  await makeFolder(j);
  const { data, error } = await supabase.from('resources').insert({ id: j.id, folder_id: j.folderId, is_old_exam: j.oldExam, file_name: j.title, file_type: 'audio', storage_url: publicUrl(`${dirOf(j)}/${pieceName(0, j.ext)}`) }).select().single();
  if (!dup(error)) throw new Error(error!.message);
  j.rowSaved = true; await saveJob(j); changed();
  return data as SavedRow | null;
}

/** Moves one lecture along as far as it can go: upload its pieces, write each out, then make the notes. */
function run(id: string): Promise<void> {
  const going = running.get(id);
  if (going) { again.add(id); return going; }
  const p = work(id).catch(e => console.error('Lecture:', e)).finally(() => { running.delete(id); if (again.delete(id)) void run(id); });
  running.set(id, p); return p;
}
const again = new Set<string>(), unwanted = new Set<string>();
async function work(id: string) {
  const j = (await allJobs()).find(x => x.id === id);
  if (!j || unwanted.has(id)) return;
  const live = () => j.total === null;
  try {
    for (;;) {
      const ready = (await piecesOf(id)).filter(p => !growing.has(`${id}/${p.index}`));
      if (!live()) showWork(j, { phase: 'saving', left: ready.length, message: '' });
      const p = ready[0]; if (!p) break;
      if (p.blob.size > 0) {
        if (!j.rowSaved) await saveRow(j);
        const { error } = await supabase.storage.from('resources').upload(`${dirOf(j)}/${pieceName(p.index, p.ext)}`, p.blob, { upsert: true, contentType: p.mime.split(';')[0] });
        if (error) throw new Error(error.message);
      }
      await dropPiece(id, p.index);
      if (p.blob.size > 0) await ask({ action: 'piece', id, index: p.index }).catch(e => { if (e instanceof Gone) throw e; });   // "finish" fills in anything missed
    }
    if (live()) return;
    if (!j.rowSaved) { await dropJob(id); showWork(j, { phase: 'quiet', message: 'Nothing was recorded.' }); return; }
    showWork(j, { phase: 'writing', left: 0 });
    let answer = await ask({ action: 'finish', id });
    for (let i = 0; answer.state === 'working' && i < 40; i++) { await wait(10000); answer = await ask({ action: 'finish', id }); }
    if (answer.state === 'working' || answer.state === 'uploading') throw new Error('This lecture is taking longer than usual.');
    if (answer.title) j.title = answer.title;
    await dropJob(id); changed();
    showWork(j, answer.state === 'quiet' ? { phase: 'quiet', message: 'Very little speech was picked up, so there are no notes. The recording is saved.' } : { phase: 'done' });
  } catch (e) {
    if (e instanceof Gone) { await dropJob(id); dismissWork(id); return; }   // the lecture was deleted meanwhile
    if (live()) return;                                                      // still recording: the next piece tries again
    const offline = !navigator.onLine || /failed to fetch|load failed|network/i.test((e as Error).message);
    showWork(j, { phase: offline ? 'offline' : 'failed', message: offline ? '' : (e as Error).message });
    if (offline) setTimeout(() => void run(id), 20000);
  }
}
export const retryLecture = (id: string) => { void run(id); };

/** Called when a student's pages open: picks up lectures that were left unfinished (app closed, no signal, crash). */
export async function openLectures(studentId: string) {
  if (watching === studentId) return;
  if (!watching) {
    window.addEventListener('online', () => state.work.filter(w => w.phase === 'offline').forEach(w => void run(w.id)));
    window.addEventListener('beforeunload', e => { if (state.rec) { e.preventDefault(); e.returnValue = ''; } });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible' || state.rec?.phase !== 'on') return;
      void stayAwake();
      const back = Date.now();                                               // did sound keep arriving while away?
      setTimeout(() => { if (state.rec?.phase === 'on' && (recorder?.state !== 'recording' || (lastSound && back - lastSound > 15000 && lastSound < back))) interrupted(); }, 6000);
    });
  }
  watching = studentId;
  for (const j of await allJobs()) {
    if (j.studentId !== studentId || j.id === job?.id || running.has(j.id)) continue;
    const free = await hold(j.id); if (!free) continue;                      // another tab has it
    if (j.total === null) { const kept = await piecesOf(j.id); if (!kept.length && !j.rowSaved) { await dropJob(j.id); free(); continue; } j.total = (kept.at(-1)?.index ?? 0) + 1; await saveJob(j); }
    void run(j.id).finally(free);
  }
}

/** A recording made elsewhere (Voice Memos…), of any length. Shows up on the shelf at once; the rest happens in the background. */
export async function importLecture(o: { file: File; studentId: string; folderId: string; title: string; oldExam: boolean }): Promise<SavedRow> {
  const pieces = await splitAudio(o.file, o.file.name), id = crypto.randomUUID();
  const j: LectureJob = { id, studentId: o.studentId, folderId: o.folderId, classId: '', title: o.title, where: '', oldExam: o.oldExam, ext: pieces[0].ext, total: pieces.length, rowSaved: false };
  for (let i = 0; i < pieces.length; i++) await savePiece({ id, index: i, ...pieces[i] });
  await saveJob(j);
  let row: SavedRow | null = null;
  try { row = await saveRow(j); } catch (e) { await dropJob(id); console.error('Recording not saved:', e); throw new Error('the recording could not be saved'); }
  void run(id);
  return row || { id, folder_id: o.folderId, file_name: o.title, file_type: 'audio', storage_url: publicUrl(`${dirOf(j)}/${pieceName(0, j.ext)}`), created_at: new Date().toISOString(), is_old_exam: o.oldExam };
}

/** Removes an uploaded file from storage; for a lecture, all of its pieces. */
export async function removeStored(storageUrl: string | null | undefined, dir: string | null) {
  const bucket = supabase.storage.from('resources');
  if (dir) { const { data } = await bucket.list(dir, { limit: 1000 }); if (data?.length) await bucket.remove(data.map(f => `${dir}/${f.name}`)); return; }
  const stored = storageUrl?.split('/object/public/resources/')[1];
  if (stored) await bucket.remove([decodeURIComponent(stored)]);
}
