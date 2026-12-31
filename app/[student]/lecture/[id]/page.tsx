'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import TabBar from '../../../components/TabBar';
import { PAPER, PaperMark, madeButton } from '../../../components/ResourceLooks';
import { useLecture } from '../../../components/LectureRecorder';
import { supabase } from '../../../../lib/supabase';
import { useStudent } from '../../../../lib/studentContext';
import { lectureFolder, splitLecture } from '../../../../lib/lecture';

// One lecture: its organized notes and the full transcript. The sound is there only until it has been written out.
type Row = { id: string; file_name: string; storage_url: string | null; transcript: string | null; created_at: string; folder_id: string };
type Spot = { id: string; name: string; class_id: string; className: string };
const ghost: CSSProperties = { fontSize: 12, fontWeight: 800, padding: '10px 14px', borderRadius: 9, border: `1.5px solid ${PAPER.edge}`, background: PAPER.sheet, color: PAPER.ink, cursor: 'pointer', fontFamily: 'var(--font-jakarta)' };

const bold = (t: string): ReactNode[] => t.split(/(\*\*[^*]+\*\*)/).map((p, i) => (p.startsWith('**') && p.endsWith('**') && p.length > 4 ? <b key={i}>{p.slice(2, -2)}</b> : p));
/** The notes are simple Markdown: headings, bullets (possibly nested) and paragraphs. */
function Notes({ text }: { text: string }) {
  return <div data-notes>{text.split('\n').map((line, i) => {
    const h = line.match(/^#{1,4}\s+(.*)/), b = line.match(/^(\s*)(?:[-*•]|\d+\.)\s+(.*)/);
    if (h) return <h2 key={i} style={{ fontSize: 16, fontWeight: 800, color: '#1D1B26', margin: i ? '22px 0 8px' : '0 0 8px', letterSpacing: '-0.2px' }}>{bold(h[1])}</h2>;
    if (b) return <div key={i} style={{ display: 'flex', gap: 9, marginLeft: Math.min(b[1].length, 6) * 8, marginBottom: 7 }}><span aria-hidden style={{ color: PAPER.ink }}>•</span><span>{bold(b[2])}</span></div>;
    return line.trim() ? <p key={i} style={{ margin: '0 0 9px' }}>{bold(line)}</p> : null;
  })}</div>;
}

export default function LecturePage() {
  const me = useStudent(), { id } = useParams<{ id: string }>(), { work } = useLecture();
  const [row, setRow] = useState<Row | null | undefined>(undefined);
  const [spots, setSpots] = useState<Spot[]>([]);
  const [sounds, setSounds] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const here = work.find(w => w.id === id && ['saving', 'offline', 'writing'].includes(w.phase));

  const load = useCallback(async () => {
    const [{ data }, { data: classes }] = await Promise.all([
      supabase.from('resources').select('id, file_name, storage_url, transcript, created_at, folder_id').eq('id', id).maybeSingle(),
      supabase.from('classes').select('id, name').eq('student_id', me.id).eq('is_active', true),
    ]);
    const list = Array.isArray(classes) ? classes : [];
    const { data: folders } = list.length ? await supabase.from('exam_folders').select('id, name, class_id').in('class_id', list.map(c => c.id)) : { data: [] };
    setSpots((Array.isArray(folders) ? folders : []).map(f => ({ ...f, className: list.find(c => c.id === f.class_id)?.name || '' })));
    setRow(data && lectureFolder(data.storage_url) ? data : null);
  }, [id, me.id]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load(); window.addEventListener('ascend:lecture-changed', load); return () => window.removeEventListener('ascend:lecture-changed', load);
  }, [load]);

  const writeOut = async () => {
    setBusy(true); setError('');
    try {
      const res = await fetch('/api/lecture', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'finish', id }) });
      const out = await res.json().catch(() => null);
      if (!res.ok) setError(out?.error || 'That didn’t work. Please try again.');
      else if (out.state === 'working') setError('Ascend is already working on this one. Check back in a few minutes.');
      else if (out.state === 'quiet') setError('Very little speech was picked up in this recording, so there is nothing to make notes from.');
      await load();
    } catch { setError('Can’t reach Ascend right now. Check your connection and try again.'); }
    setBusy(false);
  };
  const move = async (to: string) => {
    setError('');
    const { error: failed } = await supabase.from('resources').update({ folder_id: to }).eq('id', id);
    if (failed) { setError('Couldn’t move this lecture. Please try again.'); return; }
    setRow(r => (r ? { ...r, folder_id: to } : r));
  };
  const listen = async () => {
    const dir = lectureFolder(row?.storage_url); if (!dir) return;
    const bucket = supabase.storage.from('resources'), { data } = await bucket.list(dir, { limit: 1000, sortBy: { column: 'name', order: 'asc' } });
    setSounds((data || []).filter(f => /^p\d+\.(?!json$)/.test(f.name)).map(f => bucket.getPublicUrl(`${dir}/${f.name}`).data.publicUrl));
  };

  const spot = spots.find(s => s.id === row?.folder_id), { notes, full } = splitLecture(row?.transcript);
  return (
    <div style={{ minHeight: '100vh', background: '#FAFAF8' }}>
      <main style={{ maxWidth: 720, margin: '0 auto', padding: '24px 20px 110px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <Link href={spot ? `/${me.id}/classes/${spot.class_id}/${spot.id}` : `/${me.id}/classes`} style={{ fontSize: 12, fontWeight: 700, color: '#6B6880', textDecoration: 'none' }}>← {spot ? `${spot.className} · ${spot.name}` : 'Classes'}</Link>
        {row === undefined ? <div style={{ fontSize: 13, color: '#9E9BB0' }}>Loading…</div> : row === null ? <div style={{ fontSize: 14, color: '#6B6880' }}>This lecture isn’t in Ascend any more.</div> : (
          <>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              <PaperMark size={42} />
              <div style={{ minWidth: 0 }}>
                <h1 style={{ fontSize: 21, fontWeight: 800, color: '#1D1B26', letterSpacing: '-0.4px', margin: 0, lineHeight: 1.25 }}>{row.file_name}</h1>
                <div style={{ fontSize: 11, fontWeight: 600, color: PAPER.ink, marginTop: 3 }}>{new Date(row.created_at).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</div>
              </div>
            </div>
            {spots.length > 1 && (
              <label style={{ fontSize: 12, fontWeight: 700, color: PAPER.ink, display: 'flex', alignItems: 'center', gap: 10 }}>Filed under
                <select aria-label="Filed under" value={row.folder_id} onChange={e => move(e.target.value)} style={{ flex: 1, minWidth: 0, fontSize: 16, padding: '9px 10px', borderRadius: 8, border: `1.5px solid ${PAPER.edge}`, background: PAPER.sheet, color: '#1D1B26', fontFamily: 'var(--font-jakarta)' }}>
                  {spots.map(s => <option key={s.id} value={s.id}>{s.className} · {s.name}</option>)}
                </select>
              </label>
            )}
            {error && <div role="alert" style={{ fontSize: 13, fontWeight: 600, color: '#C0504D', lineHeight: 1.5 }}>{error}</div>}
            {!notes && (
              <div data-unwritten style={{ background: PAPER.shelf, borderRadius: '4px 16px 4px 4px', padding: 16 }}>
                <div style={{ fontSize: 14, fontWeight: 800, color: '#1D1B26', marginBottom: 4 }}>{here ? 'Ascend is working on this lecture' : full ? 'This lecture hasn’t been organized into notes yet' : 'This recording hasn’t been written out yet'}</div>
                <div style={{ fontSize: 12, color: PAPER.ink, lineHeight: 1.5, marginBottom: here ? 0 : 12 }}>{here ? 'The notes appear here when they’re ready.' : full ? 'Every word is saved. Making the notes takes a minute or two.' : 'The sound is saved. Making the notes takes a few minutes.'}</div>
                {!here && <button onClick={writeOut} disabled={busy} style={{ ...ghost, background: PAPER.ink, borderColor: PAPER.ink, color: '#fff', opacity: busy ? 0.6 : 1 }}>{busy ? 'Writing it out…' : 'Write it out'}</button>}
              </div>
            )}
            {notes && <article style={{ background: PAPER.sheet, border: `1.5px solid ${PAPER.edge}`, borderRadius: '4px 20px 4px 4px', padding: '20px 18px', fontSize: 14, lineHeight: 1.6, color: '#1D1B26' }}><Notes text={notes} /></article>}
            {full && spot && (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {([['study', 'Study guide'], ['flashcards', 'Flashcards'], ['practice-exam', 'Practice exam']] as const).map(([path, label]) => <Link key={path} href={`/${me.id}/${path}?folderId=${spot.id}&folderName=${encodeURIComponent(spot.name)}`} style={{ ...madeButton, padding: '10px 15px' }}>+ {label}</Link>)}
              </div>
            )}
            {full && (
              <details style={{ background: PAPER.shelf, borderRadius: '4px 16px 4px 4px', padding: '12px 14px' }}>
                <summary style={{ fontSize: 13, fontWeight: 800, color: PAPER.ink, cursor: 'pointer' }}>Full transcript</summary>
                <div style={{ fontSize: 13, lineHeight: 1.65, color: '#1D1B26', whiteSpace: 'pre-wrap', marginTop: 10 }}>{full}</div>
              </details>
            )}
            {notes ? <div data-cleared style={{ fontSize: 11, fontWeight: 600, color: PAPER.ink, lineHeight: 1.5 }}>The sound is deleted once every word is written down, so lectures take up almost no space.</div>
              : full.split(/\s+/).length >= 25 ? null : sounds ? sounds.map((s, i) => <audio key={s} controls preload="none" src={s} aria-label={`Part ${i + 1}`} style={{ width: '100%' }} />) : <button onClick={listen} style={{ ...ghost, alignSelf: 'flex-start' }}>Listen to the recording</button>}
          </>
        )}
      </main>
      <TabBar student={me.id} />
    </div>
  );
}
