import type { SupabaseClient } from '@supabase/supabase-js';
import { localDateStr } from './dates';

// Countdown reminders for an exam ("Exam 1 in 3 days"). They belong to the exam folder, so they move when its date does.
export function nudgesFor(examName: string, examDate: string): { title: string; due_date: string }[] {
  const on = (days: number) => { const d = new Date(examDate + 'T00:00:00'); d.setDate(d.getDate() - days); return localDateStr(d); };
  return [
    { title: `2 weeks until ${examName}`, due_date: on(14) },
    { title: `1 week until ${examName}`, due_date: on(7) },
    { title: `${examName} in 3 days`, due_date: on(3) },
    { title: `${examName} tomorrow`, due_date: on(1) },
  ];
}

export async function createNudges(db: SupabaseClient, o: { examName: string; examDate: string; studentId: string; folderId: string }) {
  const today = localDateStr(new Date());
  const rows = nudgesFor(o.examName, o.examDate).filter(n => n.due_date >= today)
    .map(n => ({ student_id: o.studentId, ...n, task_type: 'nudge', completed: false, folder_id: o.folderId }));
  if (rows.length === 0) return;
  const { error } = await db.from('tasks').insert(rows);
  if (error) console.error('Could not add countdown reminders:', error.message);
}

/** Reminders made before v2.20.4 don't say which exam they belong to: match on the exact wording and day, one of each. */
export function oldNudgeIds(rows: { id: string; title: string; due_date: string }[], examName: string, oldDate: string): string[] {
  return nudgesFor(examName, oldDate).map(n => rows.find(r => r.title === n.title && r.due_date === n.due_date)?.id).filter((id): id is string => !!id);
}

/** The exam moved: clear its unfinished countdown reminders and set new ones for the new date (none if the date was removed). */
export async function moveNudges(db: SupabaseClient, o: { examName: string; oldDate: string | null; newDate: string | null; studentId: string; folderId: string }) {
  const { error } = await db.from('tasks').delete().eq('student_id', o.studentId).eq('folder_id', o.folderId).eq('task_type', 'nudge').eq('completed', false);
  if (error) { console.error('Could not clear old countdown reminders:', error.message); return; }   // don't add a second set on top
  if (o.oldDate) {
    const { data } = await db.from('tasks').select('id, title, due_date').eq('student_id', o.studentId).eq('task_type', 'nudge').eq('completed', false)
      .is('folder_id', null).in('due_date', nudgesFor(o.examName, o.oldDate).map(n => n.due_date));
    const ids = oldNudgeIds(data || [], o.examName, o.oldDate);
    if (ids.length) await db.from('tasks').delete().in('id', ids);
  }
  if (o.newDate) await createNudges(db, { examName: o.examName, examDate: o.newDate, studentId: o.studentId, folderId: o.folderId });
}
