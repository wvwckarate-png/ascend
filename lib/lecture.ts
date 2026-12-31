// What a recorded (or uploaded) lecture is, shared by the pages and the server.
//
// A lecture is ONE ordinary "From class" row of type audio. What Ascend keeps is its words. The sound (about 18 MB for
// 75 minutes) only passes through, as short pieces in their own folder, and is deleted once the words are safely saved:
//   resources/<student>/<exam folder>/lecture-<row id>/p000.m4a, p001.m4a …   and next to each its words, p000.json
// The row's storage_url is the address of the first piece (it marks the row as a lecture; the sound is usually gone); its transcript holds the organized notes followed by the full transcript.

const FOLDER = /\/object\/public\/resources\/((?:[^/]+\/){2}lecture-([0-9a-f-]{36}))\/p\d{3}\.[a-z0-9]+/i;

/** Storage folder of a lecture's pieces, or null when this isn't one. */
export function lectureFolder(storageUrl: string | null | undefined): string | null {
  const m = (storageUrl || '').match(FOLDER);
  return m ? decodeURIComponent(m[1]) : null;
}
export const isLecture = (storageUrl: string | null | undefined) => lectureFolder(storageUrl) !== null;
export const pieceName = (index: number, ext: string) => `p${String(index).padStart(3, '0')}.${ext}`;

const NOTES = '=== LECTURE NOTES ===', FULL = '=== FULL TRANSCRIPT ===';
export const joinLecture = (notes: string, full: string) => `${NOTES}\n${notes.trim()}\n\n${FULL}\n${full.trim()}`;
/** Splits a saved lecture back into its notes and its word-for-word transcript. Anything else is all transcript. */
export function splitLecture(saved: string | null | undefined): { notes: string; full: string } {
  const text = saved || '', at = text.indexOf(`\n${FULL}\n`);
  if (!text.startsWith(NOTES) || at < 0) return { notes: '', full: text.trim() };
  return { notes: text.slice(NOTES.length, at).trim(), full: text.slice(at + FULL.length + 2).trim() };
}

export const lectureTitle = (d: Date) => `Lecture ${d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}`;
/** The name once the topic is known. A name the student chose is left alone. */
export function titleWithTopic(title: string, topic: string): string {
  const t = topic.replace(/[\r\n]+/g, ' ').trim().slice(0, 60);
  if (!t) return title;
  const own = title.match(/^Lecture ([A-Z][a-z]{2} \d{1,2}), \d{1,2}:\d{2}\s[AP]M$/);
  if (own) return `Lecture ${own[1]}: ${t}`;
  return /^New Recording( \d+)?$/i.test(title) ? `Lecture: ${t}` : title;
}
export const photoTitle = (lecture: string, n: number) => `${lecture} · photo ${n}`;

export type ExamFolder = { id: string; name: string; exam_date: string | null; class_id: string; created_at?: string | null };
/** Where a class's lecture belongs: the next exam coming up, else one with no date yet, else the latest one. */
export function folderForLecture(folders: ExamFolder[], today: string): ExamFolder | null {
  const upcoming = folders.filter(f => f.exam_date && f.exam_date >= today).sort((a, b) => a.exam_date!.localeCompare(b.exam_date!));
  const undated = folders.filter(f => !f.exam_date).sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
  const past = folders.filter(f => f.exam_date).sort((a, b) => b.exam_date!.localeCompare(a.exam_date!));
  return upcoming[0] || undated[0] || past[0] || null;
}
