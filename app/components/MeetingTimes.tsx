'use client';
import { useState, type CSSProperties } from 'react';
import { supabase } from '../../lib/supabase';
import { readMeetings, writeMeetings, type Meeting } from '../../lib/schedule';

// Which days and hours a class meets. A second row covers a lab or a day at another hour.
const WEEK = [[1, 'M', 'Monday'], [2, 'T', 'Tuesday'], [3, 'W', 'Wednesday'], [4, 'T', 'Thursday'], [5, 'F', 'Friday'], [6, 'S', 'Saturday'], [0, 'S', 'Sunday']] as const;
const font = 'var(--font-jakarta)';
const time: CSSProperties = { flex: 1, minWidth: 0, fontSize: 16, padding: '8px 10px', borderRadius: 9, border: '1.5px solid #E8E5F0', background: '#FFFFFF', color: '#1D1B26', fontFamily: font, boxSizing: 'border-box' };
const link: CSSProperties = { background: 'none', border: 'none', padding: '6px 0', fontSize: 12, fontWeight: 700, color: 'var(--accent)', cursor: 'pointer', fontFamily: font };

export function MeetingTimes({ value, onChange, name = 'class' }: { value: string; onChange: (text: string) => void; name?: string }) {
  const [rows, setRows] = useState<Meeting[]>(() => { const r = readMeetings(value); return r.length ? r : [{ days: [], start: '', end: '' }]; });
  const put = (next: Meeting[]) => { setRows(next); onChange(writeMeetings(next)); };
  const edit = (i: number, change: Partial<Meeting>) => put(rows.map((r, k) => (k === i ? { ...r, ...change } : r)));
  return (
    <div data-meeting-times style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {rows.map((r, i) => (
        <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 5 }}>
            {WEEK.map(([d, letter, full]) => {
              const on = r.days.includes(d);
              return <button key={d} type="button" aria-label={`${name} ${full}${i ? ` (time ${i + 1})` : ''}`} aria-pressed={on} onClick={() => edit(i, { days: on ? r.days.filter(x => x !== d) : [...r.days, d] })}
                style={{ height: 38, borderRadius: 9, border: `1.5px solid ${on ? 'var(--accent)' : '#E8E5F0'}`, background: on ? 'var(--accent)' : '#FFFFFF', color: on ? '#fff' : '#6B6880', fontSize: 13, fontWeight: 800, cursor: 'pointer', fontFamily: font, padding: 0 }}>{letter}</button>;
            })}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, fontWeight: 700, color: '#6B6880' }}>
            <input type="time" aria-label={`${name} starts${i ? ` (time ${i + 1})` : ''}`} value={r.start} onChange={e => edit(i, { start: e.target.value })} style={time} /> to
            <input type="time" aria-label={`${name} ends${i ? ` (time ${i + 1})` : ''}`} value={r.end} onChange={e => edit(i, { end: e.target.value })} style={time} />
          </div>
        </div>
      ))}
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <button type="button" onClick={() => put([...rows, { days: [], start: '', end: '' }])} style={link}>+ Lab or another time</button>
        {rows.length > 1 && <button type="button" onClick={() => put(rows.slice(0, -1))} style={{ ...link, color: '#9E9BB0' }}>Remove last</button>}
      </div>
    </div>
  );
}

/** Every class's times on one sheet, opened from the Record card. */
export function ClassTimesSheet({ classes, onClose, onSaved }: { classes: { id: string; name: string; class_time: string | null }[]; onClose: () => void; onSaved: () => void }) {
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const save = async () => {
    setSaving(true); setError('');
    const results = await Promise.all(Object.entries(edits).map(([id, text]) => supabase.from('classes').update({ class_time: text || null }).eq('id', id)));
    setSaving(false);
    if (results.some(r => r.error)) { setError('Some times couldn’t be saved. Please try again.'); return; }
    onSaved(); onClose();
  };
  return (
    <div data-class-times onClick={e => { if (e.target === e.currentTarget && !saving) onClose(); }} style={{ position: 'fixed', inset: 0, background: 'rgba(29,27,38,0.5)', backdropFilter: 'blur(4px)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div role="dialog" aria-label="Class times" style={{ background: '#FAFAF8', borderRadius: 22, padding: '22px 18px', width: '100%', maxWidth: 480, maxHeight: '88vh', overflowY: 'auto', boxShadow: '0 8px 40px rgba(29,27,38,0.18)', fontFamily: font }}>
        <div style={{ fontSize: 19, fontWeight: 800, color: '#1D1B26' }}>Class times</div>
        <div style={{ fontSize: 12, color: '#6B6880', lineHeight: 1.5, margin: '4px 0 18px' }}>Ascend uses these to put the class you’re in first when you record.</div>
        {classes.map(c => (
          <div key={c.id} style={{ marginBottom: 18 }}>
            <div style={{ fontSize: 14, fontWeight: 800, color: '#1D1B26', marginBottom: 8 }}>{c.name}</div>
            <MeetingTimes name={c.name} value={c.class_time || ''} onChange={text => setEdits(prev => ({ ...prev, [c.id]: text }))} />
          </div>
        ))}
        {error && <div role="alert" style={{ fontSize: 12, fontWeight: 600, color: '#C47878', marginBottom: 10 }}>{error}</div>}
        <div style={{ display: 'flex', gap: 10 }}>
          <button onClick={onClose} disabled={saving} style={{ flex: 1, padding: 13, borderRadius: 12, border: '1.5px solid #E8E5F0', background: 'transparent', color: '#6B6880', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: font }}>Cancel</button>
          <button onClick={save} disabled={saving} style={{ flex: 2, padding: 13, borderRadius: 12, border: 'none', background: 'var(--accent-gradient)', color: '#fff', fontSize: 13, fontWeight: 800, cursor: 'pointer', fontFamily: font }}>{saving ? 'Saving…' : 'Save times'}</button>
        </div>
      </div>
    </div>
  );
}
