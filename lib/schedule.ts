// When a class meets, kept as readable text in classes.class_time: "Mon/Wed/Fri 9:00 AM-9:50 AM; Tue 2:00 PM-4:50 PM".
// Older entries have days only ("Mon/Wed/Fri", "Tue/Thu Morning"); those still say which days.
export const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export type Meeting = { days: number[]; start: string; end: string };        // times as "HH:MM" (24 h), '' when not known

const to24 = (h: string, m: string, half?: string) => `${String((Number(h) % 12) + (/p/i.test(half || '') ? 12 : 0)).padStart(2, '0')}:${m}`;
export const niceTime = (t: string) => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
const minutes = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };

export function readMeetings(text: string | null | undefined): Meeting[] {
  return (text || '').split(';').map(part => {
    const days = DAYS.flatMap((d, i) => (new RegExp(`\\b${d}`, 'i').test(part) ? [i] : []));
    const [a, b] = [...part.matchAll(/(\d{1,2}):(\d{2})\s*(AM|PM)/gi)].map(m => to24(m[1], m[2], m[3]));
    return { days, start: a || '', end: b || '' };
  }).filter(m => m.days.length > 0);
}
export const writeMeetings = (list: Meeting[]): string =>
  list.filter(m => m.days.length > 0).map(m => `${[...m.days].sort((a, b) => a - b).map(d => DAYS[d]).join('/')}${m.start ? ` ${niceTime(m.start)}${m.end ? `-${niceTime(m.end)}` : ''}` : ''}`).join('; ');
export const hasTimes = (text: string | null | undefined) => readMeetings(text).some(m => m.start);
export const meetsOn = (text: string | null | undefined, d: Date) => readMeetings(text).some(m => m.days.includes(d.getDay()));

const EARLY = 15, USUAL = 75;                                                // may start 15 min early; length when no end is given
export type Suggestion = { id: string; why: string };
/**
 * The class he is most likely sitting in (or walking into) right now, or null.
 * Entered times decide; without a match, the same weekday and time as a lecture he recorded before. When two classes
 * touch, the one whose start is nearest wins: at 9:48 that is the 10:00 class, not the one ending at 9:50.
 */
export function classNow(classes: { id: string; class_time: string | null }[], recorded: { classId: string; at: string }[], now: Date): Suggestion | null {
  const t = now.getHours() * 60 + now.getMinutes(); let best: (Suggestion & { off: number }) | null = null;
  for (const c of classes) for (const m of readMeetings(c.class_time)) {
    if (!m.start || !m.days.includes(now.getDay())) continue;
    const start = minutes(m.start), end = m.end && minutes(m.end) > start ? minutes(m.end) : start + USUAL, off = Math.abs(t - start);
    if (t >= start - EARLY && t < end && (!best || off < best.off)) best = { id: c.id, off, why: `${t < start ? 'Starts at' : 'Started at'} ${niceTime(m.start)}` };
  }
  if (!best) for (const r of recorded) {
    const c = classes.find(x => x.id === r.classId), d = new Date(r.at);
    if (!c || hasTimes(c.class_time) || d.getDay() !== now.getDay()) continue;   // a class with real times is only ever suggested at them
    const off = Math.abs(t - (d.getHours() * 60 + d.getMinutes()));
    if (off <= 30 && (!best || off < best.off)) best = { id: c.id, off, why: `You usually record it around now` };
  }
  return best && { id: best.id, why: best.why };
}
