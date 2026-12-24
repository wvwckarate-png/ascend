'use client';
import Link from 'next/link';
import { useState, useEffect, useRef } from 'react';
import { useRouter, useParams } from 'next/navigation';
import TabBar from '../../../../components/TabBar';
import { moveNudges } from '../../../../../lib/examNudges';
import { supabase } from '../../../../../lib/supabase';
import { Shelf, FileCard, MadeCard, paperButton, madeButton, kindName, PAPER } from '../../../../components/ResourceLooks';
import { noteRecent } from '../../../../../lib/recent';
import Capture from '../../../../components/Capture';
import { isInsights, type ExamInsights } from '../../../../../lib/examInsights';
import { examRunway } from '../../../../../lib/examRunway';
import { localDateStr } from '../../../../../lib/dates';
import { uploadResourceFile } from '../../../../../lib/uploadResource';
import { useStudent } from '../../../../../lib/studentContext';
import OldExamToggle from '../../../../components/OldExamToggle';

function Mountain() {
  return (
    <svg width="22" height="20" viewBox="0 0 60 56" fill="none">
      <path d="M4 52L22 10L40 52" stroke="#7B6FA0" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round"/>
      <path d="M31 52L42 28L53 52" stroke="#7B6FA0" strokeWidth="2.8" strokeLinejoin="round" strokeLinecap="round"/>
      <line x1="2" y1="52" x2="56" y2="52" stroke="#7B6FA0" strokeWidth="2.5" strokeLinecap="round"/>
    </svg>
  );
}

function IconBrain({ c, size = 28 }: { c: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
      <path d="M4 6c5 0 8 2 10 4C16 8 19 6 24 6v16c-5 0-8 2-10 4C12 24 9 22 4 22V6z"
        stroke={c} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
      <line x1="14" y1="10" x2="14" y2="24" stroke={c} strokeWidth="1.4" strokeLinecap="round"/>
      <path d="M19 11l-2 3h3l-2 3" stroke={c} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}

function IconCards({ c, size = 28 }: { c: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
      <rect x="5" y="8" width="16" height="12" rx="2" stroke={c} strokeWidth="1.6" fill="none"/>
      <rect x="8" y="5" width="16" height="12" rx="2" stroke={c} strokeWidth="1.6" fill="var(--accent-light)" strokeOpacity="0.7"/>
      <line x1="11" y1="11" x2="21" y2="11" stroke={c} strokeWidth="1.2" strokeOpacity="0.5"/>
    </svg>
  );
}

function IconExam({ c, size = 28 }: { c: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
      <rect x="7" y="3" width="14" height="22" rx="2" stroke={c} strokeWidth="1.6" fill="none"/>
      <line x1="10" y1="9"  x2="18" y2="9"  stroke={c} strokeWidth="1.2"/>
      <line x1="10" y1="13" x2="18" y2="13" stroke={c} strokeWidth="1.2"/>
      <line x1="10" y1="17" x2="15" y2="17" stroke={c} strokeWidth="1.2"/>
      <path d="M16 19l1.5 1.5 3-3" stroke={c} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}

function IconFolder({ c, size = 28 }: { c: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
      <path d="M3 9a2 2 0 012-2h5l2 2h11a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"
        stroke={c} strokeWidth="1.6" strokeLinejoin="round" fill="none"/>
    </svg>
  );
}

function IconMic({ c, size = 28 }: { c: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
      <rect x="10" y="3" width="8" height="13" rx="4" stroke={c} strokeWidth="1.6" fill="none"/>
      <path d="M6 15a8 8 0 0016 0" stroke={c} strokeWidth="1.6" strokeLinecap="round" fill="none"/>
      <line x1="14" y1="23" x2="14" y2="26" stroke={c} strokeWidth="1.6" strokeLinecap="round"/>
      <line x1="10" y1="26" x2="18" y2="26" stroke={c} strokeWidth="1.6" strokeLinecap="round"/>
    </svg>
  );
}

function IconPhoto({ c, size = 28 }: { c: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
      <rect x="3" y="6" width="22" height="16" rx="2" stroke={c} strokeWidth="1.6" fill="none"/>
      <circle cx="9" cy="12" r="2" stroke={c} strokeWidth="1.4" fill="none"/>
      <path d="M3 20l6-5 4 4 3-3 6 5" stroke={c} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}

function IconLink({ c, size = 28 }: { c: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
      <path d="M11 17l6-6" stroke={c} strokeWidth="1.6" strokeLinecap="round"/>
      <path d="M8 13l-2 2a4 4 0 005.7 5.7l2-2" stroke={c} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
      <path d="M14 10l2-2a4 4 0 015.7 5.7l-2 2" stroke={c} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
    </svg>
  );
}

function IconFilePDF({ c, size = 28 }: { c: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
      <path d="M6 4h10l6 6v14a2 2 0 01-2 2H6a2 2 0 01-2-2V6a2 2 0 012-2z"
        stroke={c} strokeWidth="1.6" strokeLinejoin="round" fill="none"/>
      <path d="M16 4v6h6" stroke={c} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
      <line x1="9" y1="15" x2="19" y2="15" stroke={c} strokeWidth="1.2" strokeLinecap="round"/>
      <line x1="9" y1="19" x2="15" y2="19" stroke={c} strokeWidth="1.2" strokeLinecap="round"/>
    </svg>
  );
}

function IconSlides({ c, size = 28 }: { c: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
      <rect x="2" y="5" width="24" height="16" rx="2" stroke={c} strokeWidth="1.6" fill="none"/>
      <line x1="14" y1="21" x2="14" y2="25" stroke={c} strokeWidth="1.6" strokeLinecap="round"/>
      <line x1="10" y1="25" x2="18" y2="25" stroke={c} strokeWidth="1.6" strokeLinecap="round"/>
      <path d="M11 10l5 3-5 3V10z" stroke={c} strokeWidth="1.4" strokeLinejoin="round" fill="none"/>
    </svg>
  );
}

function IconCloudUpload({ c, size = 28 }: { c: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
      <path d="M20 19a5 5 0 10-1-9.9A7 7 0 104 17" stroke={c} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
      <path d="M14 15v8" stroke={c} strokeWidth="1.6" strokeLinecap="round"/>
      <path d="M11 18l3-3 3 3" stroke={c} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}

function IconEdit({ c, size = 14 }: { c: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
      <path d="M4 24l4-1 13-13-3-3L5 20l-1 4z" stroke={c} strokeWidth="1.6" strokeLinejoin="round" fill="none"/>
      <path d="M18 8l3 3" stroke={c} strokeWidth="1.6" strokeLinecap="round"/>
    </svg>
  );
}

function FileTypeIcon({ type, c, size = 20 }: { type: string; c: string; size?: number }) {
  if (type === 'pdf')     return <IconFilePDF c={c} size={size} />;
  if (type === 'pptx')   return <IconSlides  c={c} size={size} />;
  if (type === 'audio')  return <IconMic     c={c} size={size} />;
  if (type === 'image')  return <IconPhoto   c={c} size={size} />;
  if (type === 'gdoc')   return <IconLink    c={c} size={size} />;
  if (type === 'link')   return <IconLink    c={c} size={size} />;
  if (type === 'youtube') return <IconLink   c={c} size={size} />;
  return <IconFilePDF c={c} size={size} />;
}

function TabIcon({ tabKey, active }: { tabKey: string; active: boolean }) {
  const c = active ? 'var(--accent)' : '#C4C1D4';
  if (tabKey === 'resources') return <IconFolder c={c} size={15} />;
  if (tabKey === 'cards')     return <IconCards  c={c} size={15} />;
  if (tabKey === 'exam')      return <IconExam   c={c} size={15} />;
  if (tabKey === 'guide')     return <IconBrain  c={c} size={15} />;
  return null;
}

function classLabel(name: string) {
  const n = (name || '').toLowerCase();
  if (n.includes('physics'))   return 'PHY';
  if (n.includes('biology'))   return 'BIO';
  if (n.includes('chemistry')) return 'CHM';
  if (n.includes('algebra') || n.includes('math')) return 'MTH';
  if (n.includes('english'))   return 'ENG';
  if (n.includes('science'))   return 'SCI';
  if (n.includes('history'))   return 'HIS';
  if (n.includes('sat') || n.includes('act')) return 'SAT';
  return name.slice(0, 3).toUpperCase();
}

type ClassRow  = { id: string; name: string; semester: string; professor: string; };
type Folder    = { id: string; name: string; exam_date: string | null; exam_insights?: unknown; };
type Resource  = { id: string; file_name: string; file_type: string; storage_url: string | null; created_at: string; is_old_exam?: boolean; };
type WeakSpot  = { text: string; source: 'flashcard' | 'exam'; topic?: string | null; };
type WeakTopic = { topic: string; cards: number; questions: number; };

const TABS = [
  { key: 'resources', label: 'Resources' },
  { key: 'guide',     label: 'Study Guide' },
  { key: 'cards',     label: 'Flashcards' },
  { key: 'exam',      label: 'Practice Exam' },
];

const FILE_TYPES = [
  { key: 'pdf',   label: 'PDF',    accept: '.pdf' },
  { key: 'pptx',  label: 'Slides', accept: '.pptx,.ppt' },
  { key: 'audio', label: 'Audio',  accept: '.mp3,.m4a,.wav,.ogg' },
  { key: 'image', label: 'Image',  accept: '.png,.jpg,.jpeg,.webp' },
  { key: 'link',  label: 'Link',   accept: '' },
];

function formatDate(d: string | null) {
  if (!d) return null;
  return new Date(d + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function daysUntil(d: string | null) {
  if (!d) return null;
  const diff = Math.ceil((new Date(d + 'T00:00:00').getTime() - Date.now()) / 86400000);
  if (diff < 0)   return null;
  if (diff === 0) return 'Today';
  if (diff === 1) return '1 day away';
  return `${diff} days away`;
}

export default function StudentBinder() {
  const me = useStudent();
  const studentId = me.id;
  const router   = useRouter();
  const params   = useParams();
  const classId  = params.classId as string;
  const folderId = params.folderId as string;

  const [cls,            setCls]            = useState<ClassRow | null>(null);
  const [folder,         setFolder]         = useState<Folder | null>(null);
  const [resources,      setResources]      = useState<Resource[]>([]);
  const [loading,        setLoading]        = useState(true);
  // Everything Ascend has made for this exam (each remembers which uploaded files it was built from).
  const [decks,          setDecks]          = useState<{ id: string; title: string; card_count: number; created_at: string; source_resource_ids: string[] | null }[]>([]);
  const [exams,          setExams]          = useState<{ id: string; title: string; status: string; score: number | null; created_at: string; completed_at: string | null; source_resource_ids: string[] | null }[]>([]);
  const [guides,         setGuides]         = useState<{ id: string; title: string; created_at: string; source_filename: string | null; source_resource_ids: string[] | null }[]>([]);
  const [weakSpots,      setWeakSpots]      = useState<WeakSpot[]>([]);
  const [weakLoading,    setWeakLoading]    = useState(true);
  const [weakTopics,     setWeakTopics]     = useState<WeakTopic[]>([]);
  const [debriefing,     setDebriefing]     = useState(false);
  const [debriefError,   setDebriefError]   = useState('');
  const [showUpload,     setShowUpload]     = useState(false);
  const [reviews,        setReviews]        = useState<{ due_date: string; completed: boolean }[]>([]);
  const [dropping,       setDropping]       = useState(false);
  const [capture,        setCapture]        = useState<'photo' | 'record' | null>(null);
  const [dropNote,       setDropNote]       = useState('');
  const [upType,         setUpType]         = useState('');
  const [upName,         setUpName]         = useState('');
  const [upOldExam,      setUpOldExam]      = useState(false);
  // Arriving from "Upload the graded exam" on the home page: open the upload form with the old-exam switch already on.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('upload') === 'oldexam') { setUpOldExam(true); setShowUpload(true); }
  }, []);
  const [upLink,         setUpLink]         = useState('');
  const [upFile,         setUpFile]         = useState<File | null>(null);
  const [uploading,      setUploading]      = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [upError,        setUpError]        = useState('');
  const [upSaved,        setUpSaved]        = useState(false);

  // Date editing state
  const [editingDate,   setEditingDate]   = useState(false);
  const [newDate,       setNewDate]       = useState('');
  const [savingDate,    setSavingDate]    = useState(false);
  const [dateSaved,     setDateSaved]     = useState(false);
  const [dateError,     setDateError]     = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const load = async () => {
      const [{ data: classData }, { data: folderData }, { data: resourceData }, { data: deckData }, { data: examData }, { data: guideData }] = await Promise.all([
        supabase.from('classes').select('id, name, semester, professor').eq('id', classId).single(),
        supabase.from('exam_folders').select('id, name, exam_date, exam_insights').eq('id', folderId).single(),
        supabase.from('resources').select('id, file_name, file_type, storage_url, created_at, is_old_exam').eq('folder_id', folderId).order('created_at', { ascending: false }),
        supabase.from('flashcard_decks').select('id, title, card_count, created_at, source_resource_ids').eq('folder_id', folderId).eq('student_id', studentId).order('created_at', { ascending: false }),
        supabase.from('practice_exams').select('id, title, status, score, created_at, completed_at, source_resource_ids').eq('folder_id', folderId).eq('student_id', studentId).order('created_at', { ascending: false }),
        supabase.from('study_guides').select('id, title, created_at, source_filename, source_resource_ids').eq('folder_id', folderId).eq('student_id', studentId).order('created_at', { ascending: false }),
      ]);
      if (classData)    setCls(classData);
      if (folderData)   { setFolder(folderData); setNewDate(folderData.exam_date || ''); }
      if (resourceData) setResources(resourceData);
      if (Array.isArray(deckData))  setDecks(deckData);
      if (Array.isArray(examData))  setExams(examData);
      if (Array.isArray(guideData)) setGuides(guideData);
      // Spaced reviews (Day +1 / +3 / +7) scheduled for anything made in this folder.
      const madeIds = [...(Array.isArray(deckData) ? deckData : []), ...(Array.isArray(examData) ? examData : []), ...(Array.isArray(guideData) ? guideData : [])].map(m => m.id);
      if (madeIds.length) {
        const { data: reviewData } = await supabase.from('tasks').select('due_date, completed, resource_id').eq('student_id', studentId).eq('task_type', 'review').in('resource_id', madeIds);
        if (Array.isArray(reviewData)) setReviews(reviewData);
      }
      setLoading(false);

      // Weak spots
      const weak: WeakSpot[] = [];
      const { data: deckRows } = await supabase.from('flashcard_decks').select('id').eq('folder_id', folderId).eq('student_id', studentId);
      if (deckRows && deckRows.length > 0) {
        const deckIdList = deckRows.map(d => d.id);
        const { data: items } = await supabase.from('flashcard_items').select('card_id, times_seen, times_missed, is_retired').in('deck_id', deckIdList).eq('student_id', studentId).gte('times_seen', 3).eq('is_retired', false);
        if (items) {
          const weakCardIds = items.filter(it => it.times_missed / it.times_seen >= 0.4).map(it => it.card_id);
          if (weakCardIds.length > 0) {
            const { data: cards } = await supabase.from('flashcard_cards').select('id, front, topic').in('id', weakCardIds);
            if (cards) cards.forEach(c => weak.push({ text: c.front, source: 'flashcard', topic: c.topic }));
          }
        }
      }
      const { data: examWeak } = await supabase.from('practice_exam_items').select('question_text, question_type, topic').eq('folder_id', folderId).eq('student_id', studentId).eq('is_correct', false).in('question_type', ['mc', 'tf']);
      if (examWeak) examWeak.forEach(q => weak.push({ text: q.question_text, source: 'exam', topic: q.topic }));
      // Group the misses by topic (only items new enough to carry one), most-missed first.
      const byTopic = new Map<string, WeakTopic>();
      for (const w of weak) {
        const name = (w.topic || '').trim(); if (!name) continue;
        const t = byTopic.get(name.toLowerCase()) || { topic: name, cards: 0, questions: 0 };
        if (w.source === 'flashcard') t.cards++; else t.questions++;
        byTopic.set(name.toLowerCase(), t);
      }
      setWeakTopics([...byTopic.values()].sort((a, b) => (b.cards + b.questions) - (a.cards + a.questions)).slice(0, 5));
      setWeakSpots(weak.slice(0, 6));
      setWeakLoading(false);
    };
    load();
  }, [classId, folderId]);

  const handleSaveDate = async () => {
    if (!folder) return;
    setSavingDate(true);
    const dateToSave = newDate || null;

    // Update exam_folders
    const { error: dateSaveError } = await supabase.from('exam_folders').update({ exam_date: dateToSave }).eq('id', folderId);
    if (dateSaveError) { console.error('Exam date save failed:', dateSaveError.message); setDateError('Couldn’t save the new date. Please try again.'); setSavingDate(false); return; }
    setDateError('');

    // Update linked calendar task via folder_id
    await supabase.from('tasks').update({ due_date: dateToSave }).eq('folder_id', folderId).eq('student_id', studentId).neq('task_type', 'nudge');
    // Countdown reminders each sit on their own day before the exam, so they are set again for the new date.
    if (dateToSave !== folder.exam_date) await moveNudges(supabase, { examName: folder.name, oldDate: folder.exam_date, newDate: dateToSave, studentId, folderId });

    setFolder(prev => prev ? { ...prev, exam_date: dateToSave } : prev);
    setSavingDate(false);
    setDateSaved(true);
    setEditingDate(false);
    setTimeout(() => setDateSaved(false), 2000);
  };

  const deleteResource = async (id: string) => {
    const target = resources.find(r => r.id === id);
    const { error: resourceError } = await supabase.from('resources').delete().eq('id', id);
    if (resourceError) { console.error('Resource delete failed:', resourceError.message); return; }
    // Also free the stored file (best effort) — uploads live in the 'resources' bucket.
    const stored = target?.storage_url?.split('/object/public/resources/')[1];
    if (stored) await supabase.storage.from('resources').remove([decodeURIComponent(stored)]);
    setResources(prev => prev.filter(r => r.id !== id));
  };

  const toggleOldExam = async (r: Resource) => {
    const next = !r.is_old_exam;
    const { error } = await supabase.from('resources').update({ is_old_exam: next }).eq('id', r.id);
    if (error) { console.error('Could not update resource:', error.message); return; }
    setResources(prev => prev.map(x => x.id === r.id ? { ...x, is_old_exam: next } : x));
  };

  const resetUpload = () => {
    setUpType(''); setUpName(''); setUpLink(''); setUpFile(null); setUpOldExam(false);
    setUploading(false); setUploadProgress(0); setUpError(''); setUpSaved(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setUpFile(f);
    if (!upName.trim()) setUpName(f.name.replace(/\.[^/.]+$/, ''));
  };

  const handleAddResource = async () => {
    if (!upName.trim() || !upType) return;
    setUploading(true);
    setUpError('');

    try {
      let storageUrl: string | null = null;

      if (upFile && upType !== 'link') {
        const ext      = upFile.name.split('.').pop();
        const safeName = upName.trim().replace(/[^a-zA-Z0-9-_]/g, '_');
        const path     = `${studentId}/${folderId}/${Date.now()}_${safeName}.${ext}`;

        const progressInterval = setInterval(() => {
          setUploadProgress(p => Math.min(p + 12, 85));
        }, 200);

        const { error: uploadError } = await supabase.storage
          .from('resources')
          .upload(path, upFile, { upsert: false });

        clearInterval(progressInterval);
        setUploadProgress(100);

        if (uploadError) throw new Error(uploadError.message);

        const { data: urlData } = supabase.storage
          .from('resources')
          .getPublicUrl(path);

        storageUrl = urlData.publicUrl;

        if (upType === 'audio') {
          try {
            // The file is already in storage: the server reads it from there (lecture audio is far bigger than the ~4.5 MB request cap).
            const transcribeRes = await fetch('/api/transcribe-audio', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: storageUrl, name: upFile.name }) });
            const transcribeData = await transcribeRes.json();
            if (transcribeData.transcript) {
              const { data } = await supabase.from('resources').insert({ folder_id: folderId, is_old_exam: upOldExam, file_name: upName.trim(), file_type: 'audio', storage_url: storageUrl, transcript: transcribeData.transcript }).select().single();
              if (data) setResources(prev => [data, ...prev]);
              setUpSaved(true);
              setTimeout(() => { setShowUpload(false); resetUpload(); }, 900);
              return;
            }
          } catch { /* fall through */ }
        }

        if (upType === 'image') {
          try {
            const imageForm = new FormData();
            imageForm.append('file', upFile);
            const extractRes = await fetch('/api/extract-image-text', { method: 'POST', body: imageForm });
            const extractData = await extractRes.json();
            if (extractData.transcript) {
              const { data } = await supabase.from('resources').insert({ folder_id: folderId, is_old_exam: upOldExam, file_name: upName.trim(), file_type: 'image', storage_url: storageUrl, transcript: extractData.transcript }).select().single();
              if (data) setResources(prev => [data, ...prev]);
              setUpSaved(true);
              setTimeout(() => { setShowUpload(false); resetUpload(); }, 900);
              return;
            }
          } catch { /* fall through */ }
        }

        if (upType === 'pptx') {
          try {
            const pptxForm = new FormData();
            pptxForm.append('file', upFile);
            const extractRes = await fetch('/api/extract-pptx-text', { method: 'POST', body: pptxForm });
            const extractData = await extractRes.json();
            if (extractData.transcript) {
              const { data } = await supabase.from('resources').insert({ folder_id: folderId, is_old_exam: upOldExam, file_name: upName.trim(), file_type: 'pptx', storage_url: storageUrl, transcript: extractData.transcript }).select().single();
              if (data) setResources(prev => [data, ...prev]);
              setUpSaved(true);
              setTimeout(() => { setShowUpload(false); resetUpload(); }, 900);
              return;
            }
          } catch { /* fall through */ }
        }

      } else if (upType === 'link' && upLink.trim()) {
        const isYouTube = upLink.includes('youtube.com') || upLink.includes('youtu.be');
        if (isYouTube) {
          const res = await fetch('/api/fetch-youtube-transcript', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: upLink.trim() }),
          });
          const data = await res.json();
          if (data.transcript) {
            const { data: saved } = await supabase.from('resources').insert({ folder_id: folderId, is_old_exam: upOldExam, file_name: upName.trim(), file_type: 'youtube', storage_url: upLink.trim(), transcript: data.transcript }).select().single();
            if (saved) setResources(prev => [saved, ...prev]);
            setUpSaved(true);
            setTimeout(() => { setShowUpload(false); resetUpload(); }, 900);
            return;
          } else {
            setUpError(data.error || 'Could not fetch transcript. The video may not have captions.');
            setUploading(false);
            return;
          }
        } else {
          storageUrl = upLink.trim();
        }
      }

      const { data, error: insertError } = await supabase.from('resources').insert({ folder_id: folderId, is_old_exam: upOldExam, file_name: upName.trim(), file_type: upType, storage_url: storageUrl }).select().single();
      if (insertError || !data) throw new Error('Uploaded the file but could not save it. Please try again.');
      setResources(prev => [data, ...prev]);
      setUpSaved(true);
      setTimeout(() => { setShowUpload(false); resetUpload(); }, 900);

    } catch (err: any) {
      setUpError(err.message || 'Upload failed. Please try again.');
      setUploadProgress(0);
    } finally {
      setUploading(false);
    }
  };

  const countdown    = folder ? daysUntil(folder.exam_date) : null;
  const isUrgent     = countdown && countdown !== 'Today' && parseInt(countdown) <= 7;
  const hasResources = resources.length > 0;
  const selectedType = FILE_TYPES.find(f => f.key === upType);

  // What Ascend made here, newest first, each with the names of the uploads it came from.
  const nameOf = new Map(resources.map(r => [r.id, r.file_name]));
  const ids = (v: string[] | null | undefined) => (Array.isArray(v) ? v : []);
  const fromNames = (v: string[] | null | undefined) => ids(v).map(id => nameOf.get(id)).filter((n): n is string => !!n);
  const day = (d: string | null) => d ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '';
  const q = folder ? `folderId=${folderId}&folderName=${encodeURIComponent(folder.name)}` : '';
  const madeAll = [
    ...guides.map(g => ({ key: 'guide-' + g.id, kind: 'guide' as const, label: 'Study guide', title: g.title, created: g.created_at, sources: ids(g.source_resource_ids), from: fromNames(g.source_resource_ids).length ? fromNames(g.source_resource_ids) : (g.source_filename && g.source_filename !== 'Custom' ? g.source_filename.split(', ').slice(0, 3) : []), note: day(g.created_at), action: 'Open', href: `/${studentId}/study?guideId=${g.id}&${q}` })),
    ...decks.map(d => ({ key: 'deck-' + d.id, kind: 'deck' as const, label: `Flashcards · ${d.card_count}`, title: d.title, created: d.created_at, sources: ids(d.source_resource_ids), from: fromNames(d.source_resource_ids), note: day(d.created_at), action: 'Study', href: `/${studentId}/flashcards?deckId=${d.id}` })),
    ...exams.map(e => ({ key: 'exam-' + e.id, kind: 'exam' as const, label: e.status === 'completed' ? `Practice exam · ${e.score ?? 0}%` : 'Practice exam · in progress', title: e.title, created: e.created_at, sources: ids(e.source_resource_ids), from: fromNames(e.source_resource_ids), note: e.status === 'completed' ? `taken ${day(e.completed_at || e.created_at)}` : day(e.created_at), action: e.status === 'completed' ? 'Review' : 'Continue', href: `/${studentId}/practice-exam?examId=${e.id}` })),
  ].sort((a, b) => (b.created || '').localeCompare(a.created || ''));
  // Things made before Ascend recorded sources can't say which files they used, so "not used yet" is only shown when it is certain.
  const canTellUnused = madeAll.every(m => m.sources.length > 0);
  const unusedFiles = resources.filter(r => !madeAll.some(m => m.sources.includes(r.id)));
  const readySteps = [{ label: 'Materials', done: hasResources }, { label: 'Study guide', done: guides.length > 0 }, { label: 'Flashcards', done: decks.length > 0 }, { label: 'Practice exam', done: exams.length > 0 }];
  const nextStep = readySteps.find(x => !x.done)?.label;

  // After the exam: the graded exam itself (marked as an old exam, added on or after exam day) can teach Ascend how
  // this professor really tests. What it learns is kept on this folder and used for the class's next exam.
  const examDay = folder?.exam_date || null;
  const examPassed = !!examDay && examDay < localDateStr(new Date());
  const gradedExams = examPassed ? resources.filter(r => r.is_old_exam && localDateStr(new Date(r.created_at)) >= examDay!) : [];
  const insights = isInsights(folder?.exam_insights) ? folder!.exam_insights as ExamInsights : null;
  const learnFromExam = async () => {
    if (!folder || !cls || gradedExams.length === 0 || debriefing) return;
    setDebriefing(true); setDebriefError('');
    try {
      const ids = gradedExams.map(r => r.id);
      const [{ data: files }, { data: taken }] = await Promise.all([
        supabase.from('resources').select('id, file_name, file_type, storage_url, transcript').in('id', ids),
        supabase.from('practice_exams').select('questions').eq('folder_id', folderId).eq('student_id', studentId),
      ]);
      const rows = Array.isArray(files) ? files : [];
      const fd = new FormData();
      fd.append('resources', JSON.stringify(rows.filter(r => !r.transcript && r.storage_url).map(r => ({ name: r.file_name, url: r.storage_url, oldExam: true }))));
      fd.append('transcripts', JSON.stringify(rows.filter(r => r.transcript).map(r => ({ name: r.file_name, text: r.transcript, kind: r.file_type, oldExam: true }))));
      fd.append('context', JSON.stringify({ className: cls.name, professor: cls.professor, folderName: folder.name }));
      fd.append('practice', JSON.stringify((Array.isArray(taken) ? taken : []).flatMap(e => Array.isArray(e.questions) ? e.questions : []).slice(0, 120).map((q: { type?: string; topic?: string; question?: string }) => ({ type: q.type, topic: q.topic, question: q.question }))));
      fd.append('materialNames', JSON.stringify(resources.filter(r => !ids.includes(r.id)).map(r => r.file_name)));
      fd.append('sourceName', gradedExams.map(r => r.file_name).join(', '));
      const res = await fetch('/api/exam-debrief', { method: 'POST', body: fd });
      const data = await res.json().catch(() => null);
      if (!res.ok || !isInsights(data?.insights)) throw new Error(data?.error || 'Ascend couldn\u2019t read the exam. Please try again.');
      const { error } = await supabase.from('exam_folders').update({ exam_insights: data.insights }).eq('id', folderId);
      if (error) throw new Error('Read the exam, but couldn\u2019t save what it showed. Please try again.');
      setFolder(prev => prev ? { ...prev, exam_insights: data.insights } : prev);
    } catch (e) { setDebriefError(e instanceof Error ? e.message : 'Something went wrong. Please try again.'); }
    finally { setDebriefing(false); }
  };
  // What "make something targeted" focuses on: weak topics by name first, then the individual misses.
  const weakFocus = [...weakTopics.map(t => `Topic: ${t.topic}`), ...weakSpots.map(w => w.text)].slice(0, 8);
  // The run-up, planned backwards around the spacing: first pass, then Day +1, +3, +7.
  const localDay = (iso: string) => localDateStr(new Date(iso));
  const firstPassDay = [...guides, ...decks].map(m => localDay(m.created_at)).sort()[0] || null;
  const dayPlus = (n: number) => { const d = new Date(firstPassDay + 'T00:00:00'); d.setDate(d.getDate() + n); return localDateStr(d); };
  const runway = folder?.exam_date ? examRunway({ todayStr: localDateStr(new Date()), examDate: folder.exam_date, firstPassDay, reviewsDone: firstPassDay ? [1, 3, 7].filter(o => reviews.some(r => r.completed && r.due_date === dayPlus(o))) : [] }) : null;

  // Dropping files from a computer onto the grey shelf uploads them all into this exam.
  const dropFiles = async (list: FileList | null) => {
    const files = [...(list || [])];
    if (files.length === 0) return;
    let done = 0; const failed: string[] = [];
    for (const file of files) {
      setDropNote(`Uploading ${done + 1} of ${files.length}: ${file.name}`);
      try { const row = await uploadResourceFile({ file, studentId, folderId }); setResources(prev => [row as Resource, ...prev]); }
      catch (err) { failed.push(`${file.name} (${err instanceof Error ? err.message : 'failed'})`); }
      done++;
    }
    setDropNote(failed.length ? `Couldn\u2019t add: ${failed.join('; ')}` : `Added ${files.length} file${files.length === 1 ? '' : 's'}.`);
  };

  return (
    <div style={{ minHeight: '100vh', background: '#FAFAF8' }}>
      <nav style={{ height: 58, display: 'flex', alignItems: 'center', padding: '0 20px', gap: 10, background: 'rgba(250,250,248,0.95)', backdropFilter: 'blur(16px)', borderBottom: '1px solid #E8E5F0', position: 'sticky', top: 0, zIndex: 90 }}>
        <Link href={`/${studentId}`} style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 8 }}>
          <Mountain />
          <span style={{ fontSize: 18, fontWeight: 800, color: '#1D1B26', letterSpacing: '-0.5px' }}>Ascend</span>
          <span style={{ fontSize: 9, fontWeight: 700, color: '#C4C1D4', letterSpacing: 1.5, textTransform: 'uppercase', fontStyle: 'italic', marginLeft: 4 }}>Forged in Focus</span>
        </Link>
      </nav>

      <main style={{ maxWidth: 720, margin: '0 auto', padding: '20px 20px 80px' }}>
        <button onClick={() => router.push(`/${studentId}/classes/${classId}`)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 700, color: '#6B6880', fontFamily: 'var(--font-jakarta)', marginBottom: 16, padding: 0, display: 'flex', alignItems: 'center', gap: 4 }}>
          ← {cls?.name || 'Back'}
        </button>

        {!loading && cls && folder && (
          <div style={{ background: '#FFFFFF', border: '1.5px solid #E8E5F0', borderRadius: 20, overflow: 'hidden', boxShadow: '0 2px 12px rgba(29,27,38,0.07)' }}>

            {/* Header */}
            <div style={{ padding: '22px 24px 0' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 18 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <div style={{ width: 48, height: 48, borderRadius: 13, background: 'var(--accent-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 800, color: 'var(--accent)', flexShrink: 0 }}>
                    {classLabel(cls.name)}
                  </div>
                  <div>
                    <div style={{ fontSize: 11, fontWeight: 700, color: '#9E9BB0', marginBottom: 3 }}>{cls.name}</div>
                    <div style={{ fontSize: 22, fontWeight: 900, color: '#1D1B26', letterSpacing: '-0.5px', lineHeight: 1.2 }}>{folder.name}</div>
                    {cls.semester && <div style={{ fontSize: 11, color: '#C4C1D4', marginTop: 3 }}>{cls.semester}</div>}
                  </div>
                </div>

                {/* Date section with edit */}
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6, flexShrink: 0, paddingTop: 4 }}>
                  {editingDate ? (
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
                      <input
                        type="date"
                        value={newDate}
                        onChange={e => setNewDate(e.target.value)}
                        style={{ padding: '5px 10px', border: '1.5px solid var(--accent)', borderRadius: 8, fontFamily: 'var(--font-jakarta)', fontSize: 12, color: '#1D1B26', background: '#FAFAF8', outline: 'none' }}
                      />
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button onClick={() => { setEditingDate(false); setNewDate(folder.exam_date || ''); }} style={{ fontSize: 11, fontWeight: 700, color: '#9E9BB0', background: '#F3F1EC', border: 'none', borderRadius: 7, padding: '4px 10px', cursor: 'pointer', fontFamily: 'var(--font-jakarta)' }}>Cancel</button>
                        <button onClick={handleSaveDate} disabled={savingDate} style={{ fontSize: 11, fontWeight: 700, color: 'white', background: 'var(--accent)', border: 'none', borderRadius: 7, padding: '4px 10px', cursor: 'pointer', fontFamily: 'var(--font-jakarta)', opacity: savingDate ? 0.6 : 1 }}>
                          {savingDate ? 'Saving...' : 'Save'}
                        </button>
                      </div>
                      {dateError && <div role="alert" style={{ fontSize: 11, fontWeight: 700, color: '#C47878' }}>{dateError}</div>}
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        {folder.exam_date
                          ? <div style={{ fontSize: 13, fontWeight: 700, color: '#6B6880' }}>{formatDate(folder.exam_date)}</div>
                          : <div style={{ fontSize: 12, color: '#C4C1D4' }}>No date set</div>
                        }
                        <button onClick={() => setEditingDate(true)} style={{ background: '#F3F1EC', border: 'none', borderRadius: 6, padding: '4px 6px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <IconEdit c="#9E9BB0" size={12} />
                        </button>
                      </div>
                      {countdown && (
                        <div style={{ fontSize: 11, fontWeight: 700, padding: '3px 10px', borderRadius: 999, background: countdown === 'Today' ? '#FDF2F2' : isUrgent ? '#FFF3E8' : 'var(--accent-light)', color: countdown === 'Today' ? '#C47878' : isUrgent ? '#C8965A' : 'var(--accent)' }}>
                          {countdown}
                        </div>
                      )}
                      {dateSaved && (
                        <div style={{ fontSize: 11, fontWeight: 700, color: '#5FAD8E' }}>✓ Date updated</div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Getting ready: which of the four pieces exist for this exam */}
              <div data-getting-ready style={{ border: '1.5px solid #E8E5F0', borderRadius: 16, padding: '12px 14px', marginBottom: 20 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 }}>
                  <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: 2.2, textTransform: 'uppercase', color: '#9E9BB0' }}>Getting ready</span>
                  <span style={{ fontSize: 11, color: '#9E9BB0', fontWeight: 600 }}>{readySteps.filter(x => x.done).length} of {readySteps.length}</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
                  {readySteps.map(step => {
                    const next = !step.done && step.label === nextStep;
                    return (
                      <div key={step.label} data-step={step.done ? 'done' : next ? 'next' : 'todo'} style={{ fontSize: 10, fontWeight: 700, color: step.done ? '#5FAD8E' : next ? 'var(--accent)' : '#9E9BB0', display: 'flex', flexDirection: 'column', gap: 5 }}>
                        <i style={{ height: 5, borderRadius: 999, display: 'block', background: step.done ? '#5FAD8E' : next ? 'repeating-linear-gradient(90deg, var(--accent) 0 6px, var(--accent-light) 6px 10px)' : '#E8E5F0' }} />
                        {step.label}
                      </div>
                    );
                  })}
                </div>
              </div>
              {runway && runway.daysToExam >= 0 && hasResources && (
                <div data-runway={runway.tone} style={{ border: '1.5px solid #E8E5F0', borderRadius: 16, padding: '12px 14px', marginBottom: 20 }}>
                  <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: 2.2, textTransform: 'uppercase', color: '#9E9BB0', marginBottom: 8 }}>Spaced review</div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6, marginBottom: 10 }}>
                    {runway.passes.map(p => {
                      const c = p.status === 'done' ? '#5FAD8E' : p.status === 'today' ? 'var(--accent)' : p.status === 'missed' ? '#C47878' : p.status === 'wont-fit' ? '#C4C1D4' : '#9E9BB0';
                      return (
                        <div key={p.offset} data-pass={p.status} style={{ borderRadius: 10, padding: '7px 6px', textAlign: 'center', background: p.status === 'done' ? '#EDF7F2' : p.status === 'today' ? 'var(--accent-light)' : p.status === 'missed' ? '#FDF2F2' : '#FAFAF8', border: `1.5px ${p.status === 'wont-fit' ? 'dashed' : 'solid'} ${p.status === 'today' ? 'var(--accent)' : 'transparent'}` }}>
                          <div style={{ fontSize: 10, fontWeight: 800, color: c }}>{p.label}</div>
                          <div style={{ fontSize: 10, fontWeight: 600, color: c, textDecoration: p.status === 'wont-fit' ? 'line-through' : 'none' }}>{p.status === 'done' ? 'Done' : p.status === 'wont-fit' ? 'after exam' : p.day ? new Date(p.day + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : ''}</div>
                        </div>
                      );
                    })}
                  </div>
                  <div style={{ fontSize: 12, fontWeight: 700, lineHeight: 1.5, color: runway.tone === 'late' ? '#C47878' : runway.tone === 'warn' ? '#C8965A' : runway.tone === 'good' ? '#3F8A6C' : '#6B6880' }}>{runway.headline}</div>
                </div>
              )}
            </div>

            {/* Weak Spots */}
            {!weakLoading && (weakSpots.length >= 3 || weakTopics.length > 0) && (
              <div style={{ margin: '0 24px 0', borderTop: '1.5px solid #E8E5F0', paddingTop: 20, paddingBottom: 4 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                  <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#C47878', flexShrink: 0 }} />
                  <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: 2, textTransform: 'uppercase' as const, color: '#C47878' }}>Weak Spots</div>
                  <div style={{ fontSize: 10, fontWeight: 600, color: '#9E9BB0' }}>{weakSpots.length} item{weakSpots.length !== 1 ? 's' : ''} flagged</div>
                </div>
                {weakTopics.length > 0 && (
                  <div data-weak-topics style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 12 }}>
                    {weakTopics.map(t => (
                      <div key={t.topic} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '9px 12px', background: '#FDF2F2', borderRadius: 10, border: '1.5px solid #C4787820' }}>
                        <span style={{ fontSize: 13, fontWeight: 800, color: '#1D1B26', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.topic}</span>
                        <span style={{ fontSize: 11, fontWeight: 700, color: '#C47878', flexShrink: 0 }}>{[t.cards ? `${t.cards} card${t.cards === 1 ? '' : 's'}` : '', t.questions ? `${t.questions} exam question${t.questions === 1 ? '' : 's'}` : ''].filter(Boolean).join(' · ')}</span>
                      </div>
                    ))}
                  </div>
                )}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 16 }}>
                  {weakSpots.map((w, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '9px 12px', background: '#FDF2F2', borderRadius: 10, border: '1.5px solid #C4787820' }}>
                      <div style={{ width: 18, height: 18, borderRadius: 5, background: w.source === 'flashcard' ? 'var(--accent-light)' : '#FFF3E8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 1 }}>
                        <span style={{ fontSize: 9, fontWeight: 800, color: w.source === 'flashcard' ? 'var(--accent)' : '#C8965A' }}>{w.source === 'flashcard' ? 'FC' : 'EX'}</span>
                      </div>
                      <div style={{ fontSize: 12, color: '#1D1B26', lineHeight: 1.5, flex: 1 }}>{w.text.length > 120 ? w.text.slice(0, 120) + '...' : w.text}</div>
                    </div>
                  ))}
                </div>
                <div style={{ fontSize: 11, color: '#9E9BB0', marginBottom: 12 }}>Generate targeted material focused on these weak areas:</div>
                {weakSpots.some(w => w.source === 'flashcard') && (
                  <button onClick={() => router.push(`/${studentId}/flashcards?drill=weak&drillFolder=${folderId}`)} style={{ width: '100%', padding: '11px', borderRadius: 10, border: 'none', background: '#C47878', color: 'white', fontSize: 12, fontWeight: 800, cursor: 'pointer', fontFamily: 'var(--font-jakarta)', marginBottom: 8 }}>
                    Drill the cards I keep missing
                  </button>
                )}
                <div style={{ display: 'flex', gap: 8 }}>
                  <button onClick={() => router.push(`/${studentId}/flashcards?folderId=${folderId}&folderName=${encodeURIComponent(folder!.name)}&weakSpots=${encodeURIComponent(JSON.stringify(weakFocus))}`)} style={{ flex: 1, padding: '9px 6px', borderRadius: 10, border: '1.5px solid #E8E5F0', background: '#FFFFFF', color: 'var(--accent)', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-jakarta)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}>
                    <IconCards c="var(--accent)" size={13} />Flashcards
                  </button>
                  <button onClick={() => router.push(`/${studentId}/practice-exam?folderId=${folderId}&folderName=${encodeURIComponent(folder!.name)}&weakSpots=${encodeURIComponent(JSON.stringify(weakFocus))}`)} style={{ flex: 1, padding: '9px 6px', borderRadius: 10, border: '1.5px solid #E8E5F0', background: '#FFFFFF', color: 'var(--accent)', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-jakarta)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}>
                    <IconExam c="var(--accent)" size={13} />Practice Exam
                  </button>
                  <button onClick={() => router.push(`/${studentId}/study?folderId=${folderId}&folderName=${encodeURIComponent(folder!.name)}&weakSpots=${encodeURIComponent(JSON.stringify(weakFocus))}`)} style={{ flex: 1, padding: '9px 6px', borderRadius: 10, border: '1.5px solid #E8E5F0', background: '#FFFFFF', color: 'var(--accent)', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-jakarta)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}>
                    <IconBrain c="var(--accent)" size={13} />Study Guide
                  </button>
                </div>
              </div>
            )}

            {(insights || gradedExams.length > 0) && (
              <div data-exam-insights={insights ? 'learned' : 'ready'} style={{ margin: '0 16px', padding: '14px 16px', borderRadius: 18, background: 'var(--accent-light)', border: '1.5px solid color-mix(in srgb, var(--accent) 30%, white)' }}>
                <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: 1.6, textTransform: 'uppercase', color: 'var(--accent)', marginBottom: 6 }}>What the real exam showed</div>
                {insights ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {insights.summary && <div style={{ fontSize: 13, fontWeight: 700, color: '#1D1B26', lineHeight: 1.5 }}>{insights.summary}</div>}
                    {insights.topics.length > 0 && (
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {insights.topics.map(t => <span key={t.topic} style={{ fontSize: 11, fontWeight: 700, padding: '4px 10px', borderRadius: 999, background: t.weight === 'heavy' ? 'var(--accent)' : '#FFFFFF', color: t.weight === 'heavy' ? '#fff' : t.weight === 'light' ? '#9E9BB0' : 'var(--accent-dark)', border: t.weight === 'heavy' ? 'none' : '1px solid color-mix(in srgb, var(--accent) 30%, white)' }}>{t.topic}{t.weight === 'heavy' ? ' · heavy' : ''}</span>)}
                      </div>
                    )}
                    {([['How it asked', insights.styles], ['Tested, but thin in your practice', insights.surprises], ['For this professor\u2019s next exam', insights.nextTime]] as const).filter(([, items]) => items.length > 0).map(([label, items]) => (
                      <div key={label}>
                        <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1.2, textTransform: 'uppercase', color: 'var(--accent-dark)', marginBottom: 3 }}>{label}</div>
                        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12, color: '#1D1B26', lineHeight: 1.55 }}>{items.map((x, i) => <li key={i}>{x}</li>)}</ul>
                      </div>
                    ))}
                    {insights.difficulty && <div style={{ fontSize: 12, color: '#6B6880', lineHeight: 1.5 }}><b style={{ color: '#1D1B26' }}>Difficulty:</b> {insights.difficulty}</div>}
                    <div style={{ fontSize: 11, color: '#6B6880', lineHeight: 1.5 }}>Learned from {insights.source || 'your graded exam'}. Ascend uses this when it makes the study guide, flashcards and practice exams for the next exam in {cls.name}.
                      {gradedExams.length > 0 && <> <button onClick={learnFromExam} disabled={debriefing} style={{ background: 'none', border: 'none', padding: 0, color: 'var(--accent)', fontWeight: 800, fontSize: 11, cursor: 'pointer', fontFamily: 'var(--font-jakarta)' }}>{debriefing ? 'Reading\u2026' : 'Read it again'}</button></>}
                    </div>
                  </div>
                ) : (
                  <>
                    <div style={{ fontSize: 13, color: '#1D1B26', lineHeight: 1.5, marginBottom: 10 }}>You added your graded exam ({gradedExams.map(r => r.file_name).join(', ')}). Ascend can read it to learn how {cls.professor || 'this professor'} really tests, and use that for the next exam in {cls.name}.</div>
                    <button onClick={learnFromExam} disabled={debriefing} style={{ ...madeButton, padding: '10px 18px', fontSize: 12, opacity: debriefing ? 0.6 : 1 }}>{debriefing ? 'Reading the exam\u2026 about a minute' : 'Learn from this exam'}</button>
                  </>
                )}
                {debriefError && <div role="alert" style={{ fontSize: 12, fontWeight: 600, color: '#C47878', marginTop: 8, lineHeight: 1.5 }}>{debriefError}</div>}
              </div>
            )}

            {/* The two shelves: what came from class, and what Ascend made from it */}
            <div style={{ padding: '20px 16px 16px', display: 'flex', flexDirection: 'column', gap: 14 }}>

              <div onDragOver={e => { if (e.dataTransfer?.types?.includes('Files')) { e.preventDefault(); setDropping(true); } }} onDragLeave={() => setDropping(false)} onDrop={e => { e.preventDefault(); setDropping(false); dropFiles(e.dataTransfer.files); }}
                style={{ borderRadius: 22, outline: dropping ? `2px dashed ${PAPER.ink}` : 'none', outlineOffset: 3 }}>
                <Shelf kind="class" title="From class" sub={resources.length === 0 ? 'Nothing uploaded yet' : `${resources.length} file${resources.length === 1 ? '' : 's'} you uploaded`}
                  action={<div style={{ display: 'flex', gap: 6 }}>
                    <button data-capture-open="photo" onClick={() => setCapture('photo')} style={paperButton}>Photo</button>
                    <button data-capture-open="record" onClick={() => setCapture('record')} style={paperButton}>Record</button>
                    <button onClick={() => setShowUpload(true)} style={paperButton}>+ Upload</button>
                  </div>}>
                  {dropNote && <div style={{ fontSize: 11, fontWeight: 700, color: PAPER.ink }}>{dropNote}</div>}
                  {resources.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '22px 14px', border: `1.5px dashed ${PAPER.edge}`, borderRadius: '4px 16px 4px 4px', background: PAPER.sheet }}>
                      <div style={{ fontSize: 14, fontWeight: 800, color: '#1D1B26', marginBottom: 4 }}>Start with what your professor gave you</div>
                      <div style={{ fontSize: 12, color: '#9E9BB0', marginBottom: 14, lineHeight: 1.5 }}>Slides, handouts, lecture recordings, video links and old exams. Everything Ascend makes is built from these.</div>
                      <button onClick={() => setShowUpload(true)} style={{ ...paperButton, padding: '10px 18px', fontSize: 12 }}>Upload First Resource</button>
                    </div>
                  ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(148px, 1fr))', gap: 8 }}>
                      {resources.map(r => {
                        const uses = madeAll.filter(m => m.sources.includes(r.id)).length;
                        return (
                          <FileCard key={r.id} name={r.file_name} type={r.file_type} oldExam={!!r.is_old_exam}
                            meta={`${new Date(r.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} · ${kindName(r.file_type)}`}
                            usage={uses > 0 ? { text: `Used in ${uses}` } : canTellUnused ? { text: 'Not used yet', unused: true } : null}
                            onOpen={r.storage_url ? () => { noteRecent(studentId, { key: 'file-' + r.id, made: false, kind: r.file_type, title: r.file_name, sub: `${cls.name} · ${folder.name}`, href: r.storage_url! }); window.open(r.storage_url!, '_blank', 'noopener'); } : undefined}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-start' }}>
                              <button onClick={() => toggleOldExam(r)} aria-pressed={!!r.is_old_exam} title={r.is_old_exam ? 'Marked as an old exam — tap to unmark' : 'Mark this file as an old exam or quiz'}
                                style={{ fontSize: 10, fontWeight: 700, padding: '3px 8px', borderRadius: 999, cursor: 'pointer', fontFamily: 'var(--font-jakarta)', border: r.is_old_exam ? `1px solid ${PAPER.ink}` : `1px dashed ${PAPER.edge}`, background: r.is_old_exam ? PAPER.ink : 'transparent', color: r.is_old_exam ? 'white' : '#9E9BB0' }}>
                                {r.is_old_exam ? 'Old exam ✓' : 'Mark as old exam'}
                              </button>
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                              {r.storage_url ? <a href={r.storage_url} target="_blank" rel="noreferrer" style={{ fontSize: 10, fontWeight: 800, color: PAPER.ink, textDecoration: 'none' }}>Open</a> : <span />}
                              <button onClick={() => { if (confirm('Delete this resource?')) deleteResource(r.id); }} aria-label="Delete" title="Delete" style={{ fontSize: 11, fontWeight: 700, color: '#C47878', background: 'none', border: 'none', padding: '0 2px', cursor: 'pointer', fontFamily: 'var(--font-jakarta)' }}>✕</button>
                              </div>
                            </div>
                          </FileCard>
                        );
                      })}
                    </div>
                  )}
                </Shelf>
              </div>

              <Shelf kind="made" title="Made by Ascend" sub={madeAll.length === 0 ? 'Nothing made yet' : `${madeAll.length} thing${madeAll.length === 1 ? '' : 's'} built from your files`}>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {([['study', 'Study guide'], ['flashcards', 'Flashcards'], ['practice-exam', 'Practice exam']] as const).map(([path, label]) => (
                    <button key={path} data-make={path} onClick={() => hasResources ? router.push(`/${studentId}/${path}?folderId=${folderId}&folderName=${encodeURIComponent(folder.name)}`) : setShowUpload(true)}
                      style={{ ...madeButton, background: hasResources ? 'var(--accent)' : 'rgba(255,255,255,0.7)', color: hasResources ? '#fff' : 'var(--accent-dark)' }}>+ {label}</button>
                  ))}
                </div>
                {!hasResources && <div style={{ fontSize: 12, color: 'var(--accent-dark)', lineHeight: 1.5 }}>Upload your class files first. Ascend builds study guides, flashcards and practice exams only from what you upload.</div>}
                {hasResources && madeAll.length === 0 && <div style={{ fontSize: 12, color: 'var(--accent-dark)', lineHeight: 1.5 }}>Pick one above and Ascend will build it from the files on the grey shelf.</div>}
                {madeAll.map(m => (
                  <MadeCard key={m.key} kind={m.kind} label={m.label} title={m.title} from={m.from} note={m.note} action={m.action} onOpen={() => { noteRecent(studentId, { key: m.key, made: true, kind: m.kind, title: m.title, sub: `${cls.name} · ${folder.name}`, href: m.href }); router.push(m.href); }} />
                ))}
                {canTellUnused && unusedFiles.length > 0 && madeAll.length > 0 && (
                  <div data-unused style={{ border: '1.5px dashed var(--accent)', borderRadius: 18, padding: '11px 12px' }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent-dark)' }}>{unusedFiles.length} file{unusedFiles.length === 1 ? ' hasn\u2019t' : 's haven\u2019t'} been used yet</div>
                    <div style={{ fontSize: 10, color: '#6B6880', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{unusedFiles.map(f => f.file_name).join(', ')}</div>
                  </div>
                )}
              </Shelf>

            </div>
          </div>
        )}
      </main>

      {capture && <Capture studentId={studentId} mode={capture} folderId={folderId} onClose={() => setCapture(null)} onSaved={rows => setResources(prev => [...(rows.filter(r => r.folder_id === folderId) as Resource[]), ...prev])} />}

      {/* Upload Modal */}
      {showUpload && (
        <div onClick={e => { if (e.target === e.currentTarget) { setShowUpload(false); resetUpload(); }}} style={{ position: 'fixed', inset: 0, background: 'rgba(29,27,38,0.5)', backdropFilter: 'blur(4px)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
          <div style={{ background: '#FFFFFF', borderRadius: 22, padding: '24px 20px 32px', width: '100%', maxWidth: 480, boxShadow: '0 8px 40px rgba(29,27,38,0.18)', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ width: 34, height: 4, background: '#E8E5F0', borderRadius: 99, margin: '0 auto 20px' }} />
            <div style={{ fontSize: 20, fontWeight: 800, color: '#1D1B26', marginBottom: 4 }}>Add Resource</div>
            <div style={{ fontSize: 13, color: '#9E9BB0', marginBottom: 20 }}>What type of resource is this?</div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8, marginBottom: 20 }}>
              {FILE_TYPES.map(ft => (
                <div key={ft.key} onClick={() => { setUpType(ft.key); setUpFile(null); if (fileInputRef.current) fileInputRef.current.value = ''; }} style={{ padding: '12px 6px', borderRadius: 12, border: `1.5px solid ${upType === ft.key ? 'var(--accent)' : '#E8E5F0'}`, background: upType === ft.key ? 'var(--accent-light)' : '#FAFAF8', cursor: 'pointer', textAlign: 'center', transition: 'all 0.15s' }}>
                  <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 5 }}>
                    <FileTypeIcon type={ft.key} c={upType === ft.key ? 'var(--accent)' : '#C4C1D4'} size={22} />
                  </div>
                  <div style={{ fontSize: 10, fontWeight: 700, color: upType === ft.key ? 'var(--accent)' : '#9E9BB0' }}>{ft.label}</div>
                </div>
              ))}
            </div>

            <div style={{ marginBottom: 14 }}>
              <label style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1.5, textTransform: 'uppercase' as const, color: '#9E9BB0', marginBottom: 6, display: 'block' }}>Name</label>
              <input autoFocus value={upName} onChange={e => setUpName(e.target.value)} placeholder='e.g. "Lecture 8 - Krebs Cycle"' style={{ width: '100%', padding: '12px 14px', border: '1.5px solid #E8E5F0', borderRadius: 10, fontFamily: 'var(--font-jakarta)', fontSize: 14, color: '#1D1B26', background: '#FAFAF8', outline: 'none', boxSizing: 'border-box' as const }} />
            </div>

            <OldExamToggle value={upOldExam} onChange={setUpOldExam} />

            {upType === 'link' && (
              <div style={{ marginBottom: 14 }}>
                <label style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1.5, textTransform: 'uppercase' as const, color: '#9E9BB0', marginBottom: 6, display: 'block' }}>Link <span style={{ fontWeight: 400, textTransform: 'none', letterSpacing: 0 }}>(YouTube, Google Doc, article, lecture recording)</span></label>
                <input value={upLink} onChange={e => setUpLink(e.target.value)} placeholder="https://..." style={{ width: '100%', padding: '12px 14px', border: '1.5px solid #E8E5F0', borderRadius: 10, fontFamily: 'var(--font-jakarta)', fontSize: 14, color: '#1D1B26', background: '#FAFAF8', outline: 'none', boxSizing: 'border-box' as const }} />
                {upLink && upLink.includes('youtube.com') || upLink.includes('youtu.be') ? (
                  <div style={{ marginTop: 8, fontSize: 11, fontWeight: 600, color: 'var(--accent)', background: 'var(--accent-light)', padding: '6px 10px', borderRadius: 8 }}>
                    YouTube detected — Ascend will fetch the transcript automatically
                  </div>
                ) : null}
              </div>
            )}

            {upType && upType !== 'link' && (
              <div style={{ marginBottom: 14 }}>
                <label style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1.5, textTransform: 'uppercase' as const, color: '#9E9BB0', marginBottom: 6, display: 'block' }}>File</label>
                <input ref={fileInputRef} type="file" accept={selectedType?.accept || '*'} onChange={handleFileChange} style={{ display: 'none' }} />
                {upFile ? (
                  <div style={{ padding: '14px 16px', borderRadius: 12, border: '1.5px solid var(--accent)', background: 'var(--accent-light)', display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{ width: 36, height: 36, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <FileTypeIcon type={upType} c="var(--accent)" size={24} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 700, color: '#1D1B26', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{upFile.name}</div>
                      <div style={{ fontSize: 11, color: '#9E9BB0' }}>{(upFile.size / 1024 / 1024).toFixed(1)} MB</div>
                    </div>
                    <button onClick={() => { setUpFile(null); if (fileInputRef.current) fileInputRef.current.value = ''; }} aria-label="Remove file" title="Remove file" style={{ fontSize: 13, color: '#C4C1D4', background: 'none', border: 'none', cursor: 'pointer', padding: 4 }}>✕</button>
                  </div>
                ) : (
                  <div onClick={() => fileInputRef.current?.click()} style={{ border: '2px dashed #E8E5F0', borderRadius: 12, padding: '28px 20px', textAlign: 'center', cursor: 'pointer', background: '#FAFAF8' }} onMouseEnter={e => (e.currentTarget as HTMLDivElement).style.borderColor = 'var(--accent)'} onMouseLeave={e => (e.currentTarget as HTMLDivElement).style.borderColor = '#E8E5F0'}>
                    <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 10 }}>
                      <IconCloudUpload c="#C4C1D4" size={40} />
                    </div>
                    <div style={{ fontSize: 14, fontWeight: 700, color: '#1D1B26', marginBottom: 4 }}>Tap to choose file</div>
                    <div style={{ fontSize: 11, color: '#9E9BB0' }}>{selectedType?.accept?.replace(/\./g, '').toUpperCase().replace(/,/g, ', ')}</div>
                  </div>
                )}
              </div>
            )}

            {uploading && uploadProgress > 0 && uploadProgress < 100 && (
              <div style={{ marginBottom: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: '#9E9BB0' }}>Uploading...</span>
                  <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>{uploadProgress}%</span>
                </div>
                <div style={{ height: 6, background: '#F3F1EC', borderRadius: 99, overflow: 'hidden' }}>
                  <div style={{ height: '100%', background: 'var(--accent)', borderRadius: 99, width: `${uploadProgress}%`, transition: 'width 0.2s' }} />
                </div>
              </div>
            )}

            {upError && (
              <div style={{ background: '#FDF2F2', border: '1.5px solid rgba(196,120,120,0.25)', borderRadius: 10, padding: '10px 14px', fontSize: 12, color: '#C47878', fontWeight: 600, marginBottom: 14 }}>
                {upError}
              </div>
            )}

            <div style={{ display: 'flex', gap: 10 }}>
              <button onClick={() => { setShowUpload(false); resetUpload(); }} disabled={uploading} style={{ flex: 1, padding: '13px', borderRadius: 12, border: '1.5px solid #E8E5F0', background: 'transparent', color: '#6B6880', fontFamily: 'var(--font-jakarta)', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>Cancel</button>
              <button onClick={handleAddResource} disabled={!upName.trim() || !upType || uploading || upSaved || (upType === 'link' ? !upLink.trim() : false)} style={{ flex: 2, padding: '13px', borderRadius: 12, border: 'none', background: upSaved ? '#5FAD8E' : !upName.trim() || !upType ? '#F3F1EC' : 'var(--accent-gradient)', color: !upName.trim() || !upType ? '#C4C1D4' : 'white', fontSize: 13, fontWeight: 800, cursor: 'pointer', fontFamily: 'var(--font-jakarta)', opacity: uploading ? 0.7 : 1 }}>
                {upSaved ? 'Saved!' : uploading ? 'Uploading...' : upFile ? 'Upload & Save' : 'Save Resource'}
              </button>
            </div>
          </div>
        </div>
      )}

      <TabBar student={studentId} />
    </div>
  );
}