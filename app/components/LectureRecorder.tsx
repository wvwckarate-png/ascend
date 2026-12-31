'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState, useSyncExternalStore, type CSSProperties } from 'react';
import { supabase } from '../../lib/supabase';
import { localDateStr } from '../../lib/dates';
import { folderForLecture, type ExamFolder } from '../../lib/lecture';
import { classNow, hasTimes, meetsOn } from '../../lib/schedule';
import { ClassTimesSheet } from './MeetingTimes';
import { clearLectureError, discardLecture, dismissWork, emptyLectureState, lectureState, onLecture, openLectures, resumeLecture, retryLecture, secondsSoFar, startLecture, stopLecture, type Place, type Recording } from '../../lib/lectureEngine';
import Capture from './Capture';
import { PAPER, PaperMark } from './ResourceLooks';

// Everything a student sees of lecture recording: the Record buttons and the bar that stays put while it runs.
// Grey paper, because a lecture is something that came from class.
const RED = '#C0504D', font = 'var(--font-jakarta)';
export const useLecture = () => useSyncExternalStore(onLecture, lectureState, emptyLectureState);
const clock = (s: number) => `${s >= 3600 ? `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}` : Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const clip: CSSProperties = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };
const Dot = ({ on, size = 12 }: { on?: boolean; size?: number }) => <span aria-hidden className={on ? 'rec-dot' : undefined} style={{ width: size, height: size, borderRadius: '50%', background: RED, flexShrink: 0, display: 'inline-block' }} />;
const small: CSSProperties = { fontSize: 12, fontWeight: 800, padding: '9px 13px', minHeight: 40, borderRadius: 9, border: `1.5px solid ${PAPER.edge}`, background: PAPER.sheet, color: PAPER.ink, cursor: 'pointer', fontFamily: font, flexShrink: 0, textDecoration: 'none', display: 'inline-flex', alignItems: 'center' };

function Clock({ rec }: { rec: Recording }) {
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick(n => n + 1), 500); return () => clearInterval(t); }, []);
  return <span data-clock style={{ fontVariantNumeric: 'tabular-nums' }}>{clock(secondsSoFar(rec))}</span>;
}

/** The big one-tap button on a class or exam page. */
export function RecordButton({ place, label = 'Record lecture' }: { place: Place; label?: string }) {
  const { rec, starting } = useLecture();
  return (
    <button data-record onClick={() => startLecture(place)} disabled={!!rec || starting}
      style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 12, padding: '14px 16px', borderRadius: '4px 18px 4px 4px', border: `1.5px solid ${PAPER.edge}`, background: PAPER.shelf, cursor: rec ? 'default' : 'pointer', fontFamily: font, textAlign: 'left' }}>
      <span style={{ width: 40, height: 40, borderRadius: '50%', background: PAPER.sheet, border: `1.5px solid ${PAPER.edge}`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Dot on={!!rec} size={16} /></span>
      <span style={{ minWidth: 0 }}>
        <span style={{ display: 'block', fontSize: 15, fontWeight: 800, color: '#1D1B26' }}>{rec ? 'Recording now' : starting ? 'Starting…' : label}</span>
        <span style={{ display: 'block', fontSize: 11, fontWeight: 600, color: PAPER.ink, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{rec ? rec.where : `Starts right away · saved in ${place.folderName}`}</span>
      </span>
    </button>
  );
}

type ClassRow = { id: string; name: string; class_time: string | null };
const newPlace = (studentId: string, c: { id: string; name: string }, folders: ExamFolder[]): Place => {
  const f = folderForLecture(folders, localDateStr(new Date()));
  if (f) return { studentId, classId: c.id, className: c.name, folderId: f.id, folderName: f.name };
  const id = crypto.randomUUID();                                          // no exam folder yet: one is made when the lecture is saved
  return { studentId, classId: c.id, className: c.name, folderId: id, folderName: 'Exam 1', newFolder: { id, class_id: c.id, name: 'Exam 1' } };
};
export const classPlace = newPlace;

/** Home page and + menu: one tap on the class starts recording. The class he is in right now comes first, large. */
export function RecordClasses({ studentId, onStart, bare }: { studentId: string; onStart?: () => void; bare?: boolean }) {
  const { rec, starting } = useLecture();
  const [classes, setClasses] = useState<ClassRow[] | null>(null);
  const [folders, setFolders] = useState<ExamFolder[]>([]);
  const [recorded, setRecorded] = useState<{ classId: string; at: string }[]>([]);
  const [now, setNow] = useState(() => new Date());
  const [times, setTimes] = useState(false);
  const load = useCallback(async () => {
    const { data } = await supabase.from('classes').select('id, name, class_time').eq('student_id', studentId).eq('is_active', true).eq('grade_only', false).order('sort_order', { ascending: true, nullsFirst: false });
    const list: ClassRow[] = Array.isArray(data) ? data : [];
    const { data: rows } = list.length ? await supabase.from('exam_folders').select('id, name, exam_date, class_id, created_at').in('class_id', list.map(c => c.id)) : { data: [] };
    const all: ExamFolder[] = Array.isArray(rows) ? rows : [];
    setFolders(all); setClasses(list);
    // Lectures recorded in the app (not uploaded later) show when each class usually meets.
    const { data: past } = all.length ? await supabase.from('resources').select('folder_id, file_name, created_at').eq('file_type', 'audio').in('folder_id', all.map(f => f.id)).order('created_at', { ascending: false }).limit(60) : { data: [] };
    setRecorded((Array.isArray(past) ? past : []).filter(r => /^Lecture [A-Z][a-z]{2} \d/.test(r.file_name)).map(r => ({ classId: all.find(f => f.id === r.folder_id)?.class_id || '', at: r.created_at })));
  }, [studentId]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load(); window.addEventListener('ascend:lecture-changed', load); return () => window.removeEventListener('ascend:lecture-changed', load);
  }, [load]);
  useEffect(() => {
    const tick = () => setNow(new Date()), t = setInterval(tick, 30000);
    document.addEventListener('visibilitychange', tick); return () => { clearInterval(t); document.removeEventListener('visibilitychange', tick); };
  }, []);
  if (!classes || (classes.length === 0 && !bare)) return null;
  if (classes.length === 0) return <div style={{ fontSize: 13, color: '#6B6880', lineHeight: 1.5 }}>Add a class first, then you can record its lectures.</div>;
  const likely = classNow(classes, recorded, now), first = classes.find(c => c.id === likely?.id);
  const others = classes.filter(c => c !== first).sort((a, b) => Number(meetsOn(b.class_time, now)) - Number(meetsOn(a.class_time, now)));
  const start = (c: ClassRow) => { startLecture(newPlace(studentId, c, folders.filter(f => f.class_id === c.id))); onStart?.(); };
  return (
    <section data-record-home aria-label="Record a lecture" style={bare ? undefined : { background: PAPER.shelf, border: `1.5px solid ${PAPER.edge}`, borderRadius: '4px 18px 4px 4px', padding: '14px 14px 15px', marginBottom: 16 }}>
      {!bare && (
        <div style={{ marginBottom: rec ? 0 : 10, display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 15, fontWeight: 800, color: '#1D1B26' }}>{rec ? 'Recording now' : 'Record a lecture'}</div>
            <div style={{ fontSize: 11, fontWeight: 600, color: PAPER.ink }}>{rec ? rec.where : first ? 'One tap and it starts.' : 'Tap your class. It starts right away.'}</div>
          </div>
          {!rec && <button data-set-times onClick={() => setTimes(true)} style={{ background: 'none', border: 'none', padding: '4px 0', fontSize: 11, fontWeight: 800, color: PAPER.ink, textDecoration: 'underline', cursor: 'pointer', fontFamily: font, flexShrink: 0 }}>{classes.some(c => hasTimes(c.class_time)) ? 'Class times' : 'Set class times'}</button>}
        </div>
      )}
      {!rec && first && (
        <button data-record={first.id} data-likely disabled={starting} onClick={() => start(first)}
          style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 13, padding: '15px 15px', borderRadius: 12, border: `2px solid ${RED}`, background: PAPER.sheet, cursor: 'pointer', fontFamily: font, textAlign: 'left', marginBottom: others.length ? 10 : 0 }}>
          <Dot size={20} />
          <span style={{ minWidth: 0 }}>
            <span style={{ display: 'block', fontSize: 17, fontWeight: 800, color: '#1D1B26', ...clip }}>Record {first.name}</span>
            <span style={{ display: 'block', fontSize: 11, fontWeight: 600, color: PAPER.ink }}>{likely!.why}</span>
          </span>
        </button>
      )}
      {!rec && others.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(128px, 1fr))', gap: 8 }}>
          {others.map(c => (
            <button key={c.id} data-record={c.id} disabled={starting} onClick={() => start(c)}
              style={{ display: 'flex', alignItems: 'center', gap: 9, padding: first ? '9px 12px' : '13px 12px', minHeight: first ? 42 : 48, borderRadius: 10, border: `1.5px solid ${PAPER.edge}`, background: PAPER.sheet, color: first ? PAPER.ink : '#1D1B26', fontSize: first ? 12 : 14, fontWeight: 800, cursor: 'pointer', fontFamily: font, textAlign: 'left', minWidth: 0 }}>
              <Dot size={first ? 9 : 12} /><span style={clip}>{c.name}</span>
            </button>
          ))}
        </div>
      )}
      {times && <ClassTimesSheet classes={classes} onClose={() => setTimes(false)} onSaved={load} />}
    </section>
  );
}

const barBox: CSSProperties = { background: PAPER.sheet, border: `1.5px solid ${PAPER.edge}`, borderRadius: '6px 18px 6px 6px', padding: '10px 12px', display: 'flex', alignItems: 'center', gap: 10, boxShadow: '0 6px 24px rgba(29,27,38,0.16)' };

/** The bar above the tab bar: what is being recorded, and what is still being saved or written out. */
export function LectureBar({ studentId }: { studentId: string }) {
  const { rec, work, error } = useLecture();
  const [photo, setPhoto] = useState(false);
  useEffect(() => { openLectures(studentId); }, [studentId]);
  const rows = (rec ? 1 : 0) + work.length + (error ? 1 : 0);
  useEffect(() => { document.body.style.paddingBottom = rows ? `${rows * 74}px` : ''; return () => { document.body.style.paddingBottom = ''; }; }, [rows]);
  if (!rows) return null;
  return (
    <>
      {photo && rec && <Capture studentId={studentId} folderId={rec.folderId} during={rec.title} onClose={() => setPhoto(false)} />}
      <div data-lecture-bar style={{ position: 'fixed', left: 0, right: 0, bottom: 'calc(72px + env(safe-area-inset-bottom))', zIndex: 110, display: 'flex', flexDirection: 'column', gap: 8, padding: '0 12px', maxWidth: 720, margin: '0 auto', fontFamily: font }}>
        {error && (
          <div role="alert" style={barBox}>
            <div style={{ flex: 1, fontSize: 12, fontWeight: 700, color: RED, lineHeight: 1.45 }}>{error}</div>
            <button onClick={clearLectureError} style={small}>OK</button>
          </div>
        )}
        {work.map(w => (
          <div key={w.id} role="status" data-lecture-work={w.phase} style={barBox}>
            <PaperMark size={30} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 800, color: '#1D1B26', ...clip }}>{w.title}</div>
              <div style={{ fontSize: 11, fontWeight: 600, color: w.phase === 'failed' ? RED : PAPER.ink, lineHeight: 1.4 }}>
                {w.phase === 'saving' ? (w.left > 1 ? `Saving, ${w.left} parts to go. Keep Ascend open.` : 'Saving. Keep Ascend open.')
                  : w.phase === 'offline' ? 'Safe on this device. It uploads when you’re back online.'
                  : w.phase === 'writing' ? 'Saved. Making your notes, which takes a few minutes.'
                  : w.phase === 'done' ? 'Your notes are ready.' : w.message}
              </div>
            </div>
            {w.phase === 'done' && <Link href={`/${studentId}/lecture/${w.id}`} onClick={() => dismissWork(w.id)} style={small}>Open</Link>}
            {w.phase === 'failed' && <button onClick={() => retryLecture(w.id)} style={small}>Try again</button>}
            {w.phase === 'failed' && <button aria-label="Discard recording" onClick={() => { if (confirm('Delete the part of this recording that is only on this device? This can’t be undone.')) discardLecture(w.id); }} style={{ ...small, padding: '9px 11px' }}>✕</button>}
            {(w.phase === 'done' || w.phase === 'quiet') && <button aria-label="Dismiss" onClick={() => dismissWork(w.id)} style={{ ...small, padding: '9px 11px' }}>✕</button>}
          </div>
        ))}
        {rec && (
          <div data-recording={rec.phase} style={{ ...barBox, borderColor: RED }}>
            <Dot on={rec.phase === 'on'} size={14} />
            <div role="status" style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 15, fontWeight: 800, color: '#1D1B26' }}>{rec.phase === 'on' ? <Clock rec={rec} /> : 'Recording stopped'}</div>
              <div style={{ fontSize: 11, fontWeight: 600, color: rec.phase !== 'on' || rec.muted ? RED : PAPER.ink, lineHeight: 1.35, ...(rec.phase === 'on' && !rec.muted ? clip : {}) }}>
                {rec.phase !== 'on' ? 'Something interrupted it. What you have is safe.' : rec.muted ? 'The microphone is being used by something else.' : rec.where}
              </div>
            </div>
            {rec.phase === 'on' ? <button onClick={() => setPhoto(true)} style={small}>Photo</button> : <button onClick={resumeLecture} style={small}>Keep recording</button>}
            <button data-stop onClick={stopLecture} style={{ ...small, background: RED, borderColor: RED, color: '#fff' }}>{rec.phase === 'on' ? 'Stop' : 'Finish'}</button>
          </div>
        )}
      </div>
    </>
  );
}
