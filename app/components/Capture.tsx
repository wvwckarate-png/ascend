'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { uploadResourceFile } from '../../lib/uploadResource';
import { localDateStr } from '../../lib/dates';
import { lectureFolderReady } from '../../lib/lectureEngine';
import { photoTitle } from '../../lib/lecture';
import OldExamToggle from './OldExamToggle';
import { PAPER, PaperMark } from './ResourceLooks';

// Fast capture of class material, straight into an exam folder:
// snap the whiteboard, a handout or a graded exam (several shots in one go); the text is read for the AI.
// These are ordinary "From class" files, so this is drawn in the grey-paper look. (Recording lives in LectureRecorder.tsx.)
// Opened inside an exam folder it files there without asking; during a lecture (`during`) the photos belong to that lecture.
type Folder = { id: string; label: string; exam_date: string | null };
type Saved = { id: string; file_name: string; file_type: string; storage_url: string | null; created_at: string; is_old_exam?: boolean; folder_id: string };
const stamp = () => new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const button: React.CSSProperties = { padding: '12px', borderRadius: 10, border: `1.5px solid ${PAPER.edge}`, background: PAPER.sheet, color: PAPER.ink, fontSize: 13, fontWeight: 800, cursor: 'pointer', fontFamily: 'var(--font-jakarta)' };
const primary = (off: boolean): React.CSSProperties => ({ ...button, background: PAPER.ink, borderColor: PAPER.ink, color: '#fff', opacity: off ? 0.5 : 1 });
const field: React.CSSProperties = { width: '100%', fontSize: 16, padding: '10px 12px', borderRadius: 8, border: `1.5px solid ${PAPER.edge}`, background: PAPER.sheet, color: '#1D1B26', fontFamily: 'var(--font-jakarta)', boxSizing: 'border-box' };

export default function Capture({ studentId, folderId, during, onClose, onSaved }: { studentId: string; folderId?: string; during?: string; onClose: () => void; onSaved?: (rows: Saved[]) => void }) {
  const [folders, setFolders] = useState<Folder[] | null>(null);
  const [dest, setDest] = useState(folderId || '');
  const [oldExam, setOldExam] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  // photo
  const [shots, setShots] = useState<{ file: File; url: string }[]>([]);
  const camera = useRef<HTMLInputElement>(null);

  useEffect(() => {
    (async () => {
      const { data: classes } = await supabase.from('classes').select('id, name').eq('student_id', studentId).eq('is_active', true).order('sort_order', { ascending: true, nullsFirst: false });
      const classList = Array.isArray(classes) ? classes : [];
      const { data: rows } = classList.length ? await supabase.from('exam_folders').select('id, name, exam_date, class_id').in('class_id', classList.map(c => c.id)) : { data: [] };
      const nameOf = new Map(classList.map(c => [c.id, c.name]));
      const list: Folder[] = (Array.isArray(rows) ? rows : []).map(f => ({ id: f.id, label: `${nameOf.get(f.class_id) || ''} · ${f.name}`, exam_date: f.exam_date }));
      // Default to the next exam coming up: that is almost always what today's lecture is for.
      const today = localDateStr(new Date());
      const upcoming = list.filter(f => f.exam_date && f.exam_date >= today).sort((a, b) => a.exam_date!.localeCompare(b.exam_date!));
      setFolders(list);
      if (!folderId) setDest(d => (d && list.some(f => f.id === d) ? d : upcoming[0]?.id || list[0]?.id || ''));   // told where to file: never second-guess it
    })();
  }, [studentId, folderId]);

  const shotUrls = useMemo(() => shots.map(s => s.url), [shots]);
  useEffect(() => () => { shotUrls.forEach(u => URL.revokeObjectURL(u)); }, [shotUrls]);

  const addShots = (list: FileList | null) => {
    const files = [...(list || [])].filter(f => f.type.startsWith('image/') || /\.(png|jpe?g|webp|heic)$/i.test(f.name));
    if (files.length) setShots(prev => [...prev, ...files.map(file => ({ file, url: URL.createObjectURL(file) }))]);
    if (camera.current) camera.current.value = '';
  };

  const photosSoFar = async (lecture: string) => {
    const { data } = await supabase.from('resources').select('id').eq('folder_id', folderId!).like('file_name', `${photoTitle(lecture, 0).slice(0, -1)}%`);
    return Array.isArray(data) ? data.length : 0;
  };
  const save = async () => {
    if (!dest || busy) return;
    setError('');
    const base = during ? '' : `Photo ${stamp()}`, first = during ? await photosSoFar(during) : 0;
    const todo = shots.map((s, i) => ({ file: s.file, name: during ? photoTitle(during, first + i + 1) : `${base}${shots.length > 1 ? ` (${i + 1})` : ''}` }));
    if (todo.length === 0) return;
    const rows: Saved[] = []; const failed: string[] = []; const unsaved = new Set<File>();
    for (let i = 0; i < todo.length; i++) {
      setBusy(`Saving ${i + 1} of ${todo.length}…`);
      try { if (during) await lectureFolderReady(); rows.push(await uploadResourceFile({ file: todo[i].file, studentId, folderId: dest, name: todo[i].name, oldExam })); }
      catch (e) { failed.push(e instanceof Error ? e.message : 'failed'); unsaved.add(todo[i].file); }
    }
    setBusy('');
    if (rows.length) { onSaved?.(rows); window.dispatchEvent(new Event('ascend:data-changed')); }
    if (failed.length) { setError(`${failed.length} of ${todo.length} couldn’t be saved (${failed[0]}). ${rows.length ? `The rest were saved; ${failed.length === 1 ? 'that one is' : 'those are'} still here, so tap Save to try again.` : 'Nothing was saved; try again.'}`); setShots(prev => prev.filter(s => unsaved.has(s.file))); return; }
    const where = folders?.find(f => f.id === dest)?.label || 'the folder';
    setDone(`Saved ${rows.length} photo${rows.length === 1 ? '' : 's'} ${during ? 'with this lecture' : `to ${where}`}.`);
    setTimeout(onClose, 1300);
  };

  const close = onClose, ready = shots.length > 0;

  return (
    <div data-capture="photo" onClick={e => { if (e.target === e.currentTarget && !busy) close(); }} style={{ position: 'fixed', inset: 0, background: 'rgba(29,27,38,0.5)', backdropFilter: 'blur(4px)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div style={{ background: PAPER.shelf, borderRadius: '6px 26px 6px 6px', padding: '20px 18px 22px', width: '100%', maxWidth: 480, maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 8px 40px rgba(29,27,38,0.18)', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <PaperMark />
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 18, fontWeight: 800, color: '#1D1B26' }}>{during ? 'Add a photo to this lecture' : 'Snap class material'}</div>
            <div style={{ fontSize: 11, fontWeight: 600, color: PAPER.ink }}>{during ? 'Still recording. The board goes into your notes.' : 'Whiteboard, handout or graded exam. The text is read for you.'}</div>
          </div>
          <button aria-label="Close" onClick={close} disabled={!!busy} style={{ width: 30, height: 30, borderRadius: 8, border: 'none', background: PAPER.sheet, color: PAPER.ink, fontSize: 13, fontWeight: 800, cursor: 'pointer' }}>✕</button>
        </div>

        {folders === null && !folderId ? <div style={{ fontSize: 12, color: '#9E9BB0' }}>Loading your exams…</div> : folders?.length === 0 && !folderId ? (
          <div style={{ fontSize: 13, color: '#6B6880', lineHeight: 1.5, background: PAPER.sheet, borderRadius: 8, padding: 12 }}>Add a class with an exam folder first; that is where this will be filed.</div>
        ) : done ? <div role="status" style={{ fontSize: 14, fontWeight: 800, color: '#3F8A6C', background: '#EDF7F2', borderRadius: 10, padding: '14px 12px', textAlign: 'center' }}>{done}</div> : (
          <>
            {!folderId && <label style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1.5, textTransform: 'uppercase', color: PAPER.ink }}>File it under
              <select aria-label="File it under" value={dest} onChange={e => setDest(e.target.value)} disabled={!!busy} style={{ ...field, marginTop: 6, textTransform: 'none', letterSpacing: 0, fontWeight: 600 }}>
                {(folders || []).map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
              </select>
            </label>}

                <input ref={camera} type="file" accept="image/*" capture="environment" multiple onChange={e => addShots(e.target.files)} style={{ display: 'none' }} />
                {shots.length > 0 && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(84px, 1fr))', gap: 8 }}>
                    {shots.map((s, i) => (
                      <div key={s.url} style={{ position: 'relative', aspectRatio: '1', borderRadius: 4, overflow: 'hidden', border: `1.5px solid ${PAPER.edge}`, background: PAPER.tile }}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={s.url} alt={`Photo ${i + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        <button aria-label={`Remove photo ${i + 1}`} onClick={() => setShots(prev => prev.filter(x => x.url !== s.url))} disabled={!!busy} style={{ position: 'absolute', top: 3, right: 3, width: 22, height: 22, borderRadius: '50%', border: 'none', background: 'rgba(29,27,38,0.7)', color: '#fff', fontSize: 10, fontWeight: 800, cursor: 'pointer' }}>✕</button>
                      </div>
                    ))}
                  </div>
                )}
                <button onClick={() => camera.current?.click()} disabled={!!busy} style={button}>{shots.length ? 'Take another' : 'Take a photo'}</button>
                {!during && <OldExamToggle value={oldExam} onChange={setOldExam} />}

            {error && <div role="alert" style={{ fontSize: 12, fontWeight: 600, color: '#C47878', lineHeight: 1.5 }}>{error}</div>}
            {busy && <div role="status" style={{ fontSize: 12, fontWeight: 700, color: PAPER.ink }}>{busy}</div>}
            {ready && <button onClick={save} disabled={!!busy || !dest} style={primary(!!busy || !dest)}>{busy ? 'Saving…' : `Save ${shots.length} photo${shots.length === 1 ? '' : 's'}`}</button>}
          </>
        )}
      </div>
    </div>
  );
}
