'use client';
import Link from 'next/link';
import { useState, useEffect, useRef, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import TabBar from '../../components/TabBar';
import { noTranscriptMessage, withoutTranscript } from '../../../lib/recordings';
import { forgetClock, rememberClock, secondsLeft } from '../../../lib/examClock';
import { supabase } from '../../../lib/supabase';
import { localDateStr } from '../../../lib/dates';
import { parseJSONArray } from '../../../lib/parseAI';
import FolderPicker from '../../components/FolderPicker';
import RichText from '../../components/RichText';
import { MATH_FORMAT_RULES_JSON, CLASS_RULES } from '../../../lib/prompts';
import { gradeShort } from '../../../lib/students';
import { generateChecked, contextFrom } from '../../../lib/checkedGeneration';
import QuestionNotes from '../../components/QuestionNotes';
import type { MCQuestion, TFQuestion, SAQuestion, EssayQuestion, ExamQuestion as Question } from '../../../lib/quizChecks';
import { useStudent } from '../../../lib/studentContext';
import { insightsForPrompt, isInsights } from '../../../lib/examInsights';
import { MadeTag, madeCardFrame, paperPick, PAPER, PaperMark } from '../../components/ResourceLooks';
import { ACCENT as color, ACCENT_LIGHT as light, alpha } from '../../../lib/theme';

function Mountain() {
  return (
    <svg width="22" height="20" viewBox="0 0 60 56" fill="none">
      <path d="M4 52L22 10L40 52" stroke="#7B6FA0" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round"/>
      <path d="M31 52L42 28L53 52" stroke="#7B6FA0" strokeWidth="2.8" strokeLinejoin="round" strokeLinecap="round"/>
      <line x1="2" y1="52" x2="56" y2="52" stroke="#7B6FA0" strokeWidth="2.5" strokeLinecap="round"/>
    </svg>
  );
}
function IconFile({ c, size = 14 }: { c: string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 28 28" fill="none"><path d="M6 4h10l6 6v14a2 2 0 01-2 2H6a2 2 0 01-2-2V6a2 2 0 012-2z" stroke={c} strokeWidth="1.6" strokeLinejoin="round" fill="none"/><path d="M16 4v6h6" stroke={c} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/></svg>;
}
function IconPhoto({ c, size = 14 }: { c: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
      <rect x="3" y="6" width="22" height="16" rx="2" stroke={c} strokeWidth="1.6" fill="none"/>
      <circle cx="9" cy="12" r="2" stroke={c} strokeWidth="1.4" fill="none"/>
      <path d="M3 20l6-5 4 4 3-3 6 5" stroke={c} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}

function IconPptx({ c, size = 14 }: { c: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
      <rect x="3" y="5" width="22" height="15" rx="2" stroke={c} strokeWidth="1.6" fill="none"/>
      <line x1="14" y1="20" x2="14" y2="24" stroke={c} strokeWidth="1.4" strokeLinecap="round"/>
      <line x1="9" y1="24" x2="19" y2="24" stroke={c} strokeWidth="1.4" strokeLinecap="round"/>
      <rect x="7" y="13" width="3" height="4" rx="0.5" stroke={c} strokeWidth="1.2" fill="none"/>
      <rect x="12" y="10" width="3" height="7" rx="0.5" stroke={c} strokeWidth="1.2" fill="none"/>
      <rect x="17" y="12" width="3" height="5" rx="0.5" stroke={c} strokeWidth="1.2" fill="none"/>
    </svg>
  );
}
function IconAudio({ c, size = 14 }: { c: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
      <line x1="4" y1="14" x2="4" y2="14" stroke={c} strokeWidth="1.6" strokeLinecap="round"/>
      <line x1="8" y1="10" x2="8" y2="18" stroke={c} strokeWidth="1.6" strokeLinecap="round"/>
      <line x1="12" y1="6" x2="12" y2="22" stroke={c} strokeWidth="1.6" strokeLinecap="round"/>
      <line x1="16" y1="9" x2="16" y2="19" stroke={c} strokeWidth="1.6" strokeLinecap="round"/>
      <line x1="20" y1="11" x2="20" y2="17" stroke={c} strokeWidth="1.6" strokeLinecap="round"/>
      <line x1="24" y1="13" x2="24" y2="15" stroke={c} strokeWidth="1.6" strokeLinecap="round"/>
    </svg>
  );
}
function IconYoutube({ c, size = 14 }: { c: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
      <rect x="2" y="7" width="24" height="14" rx="3" stroke={c} strokeWidth="1.6" fill="none"/>
      <path d="M11 10.5l7 3.5-7 3.5V10.5z" stroke={c} strokeWidth="1.4" strokeLinejoin="round" fill="none"/>
    </svg>
  );
}

function IconFolder({ c, size = 14 }: { c: string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 28 28" fill="none"><path d="M3 9a2 2 0 012-2h5l2 2h11a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" stroke={c} strokeWidth="1.6" strokeLinejoin="round" fill="none"/></svg>;
}
function IconEmptyFolder({ size = 36 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 36 36" fill="none"><path d="M4 11a2 2 0 012-2h6l3 3h14a2 2 0 012 2v12a2 2 0 01-2 2H6a2 2 0 01-2-2V11z" stroke="#C4C1D4" strokeWidth="1.6" strokeLinejoin="round" fill="none"/><line x1="12" y1="20" x2="24" y2="20" stroke="#E8E5F0" strokeWidth="1.4" strokeLinecap="round"/><line x1="12" y1="24" x2="19" y2="24" stroke="#E8E5F0" strokeWidth="1.4" strokeLinecap="round"/></svg>;
}
function IconStack({ c, size = 14 }: { c: string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 28 28" fill="none"><rect x="4" y="14" width="20" height="10" rx="2" stroke={c} strokeWidth="1.5" fill="none"/><rect x="6" y="9" width="16" height="8" rx="2" stroke={c} strokeWidth="1.4" fill="none" opacity="0.6"/><rect x="8" y="4" width="12" height="8" rx="2" stroke={c} strokeWidth="1.3" fill="none" opacity="0.35"/></svg>;
}
function IconExam({ c, size = 28 }: { c: string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 28 28" fill="none"><rect x="7" y="3" width="14" height="22" rx="2" stroke={c} strokeWidth="1.6" fill="none"/><line x1="10" y1="9" x2="18" y2="9" stroke={c} strokeWidth="1.2"/><line x1="10" y1="13" x2="18" y2="13" stroke={c} strokeWidth="1.2"/><line x1="10" y1="17" x2="15" y2="17" stroke={c} strokeWidth="1.2"/><path d="M16 19l1.5 1.5 3-3" stroke={c} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/></svg>;
}
function IconTimer({ c, size = 16 }: { c: string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 28 28" fill="none"><circle cx="14" cy="16" r="10" stroke={c} strokeWidth="1.6" fill="none"/><path d="M14 10v6l4 3" stroke={c} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/><line x1="11" y1="3" x2="17" y2="3" stroke={c} strokeWidth="1.6" strokeLinecap="round"/><line x1="14" y1="3" x2="14" y2="6" stroke={c} strokeWidth="1.6" strokeLinecap="round"/></svg>;
}

function IconSave({ c, size = 16 }: { c: string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 28 28" fill="none"><path d="M5 4h13l5 5v14a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2z" stroke={c} strokeWidth="1.6" strokeLinejoin="round" fill="none"/><path d="M9 4v6h10V4" stroke={c} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/><rect x="8" y="16" width="12" height="8" rx="1" stroke={c} strokeWidth="1.4" fill="none"/></svg>;
}

// Question types (with the optional `source` quote and `flag` note) live in lib/quizChecks.ts
type PastExam     = { id: string; title: string; questions: Question[]; responses: Record<string, string>; score: number | null; status: string; created_at: string; completed_at: string | null; timer_seconds: number | null; folder_id?: string | null; folder_name?: string; class_name?: string; };
type LibResource  = { id: string; file_name: string; file_type: string; storage_url: string; folder_id: string; is_old_exam?: boolean; };
type LibFolder    = { id: string; name: string; class_id: string; resources: LibResource[]; };
type LibClass     = { id: string; name: string; folders: LibFolder[]; };


function StudentPracticeExamInner() {
  const me = useStudent();
  const studentId = me.id;
  const studentName = me.name;
  const searchParams = useSearchParams();
  const folderId      = searchParams.get('folderId');
  const folderName    = searchParams.get('folderName');
  const examIdParam   = searchParams.get('examId');
  const weakSpotsRaw  = searchParams.get('weakSpots');
  const weakSpotsList: string[] = weakSpotsRaw ? (() => { try { return JSON.parse(decodeURIComponent(weakSpotsRaw)); } catch { return []; } })() : [];

  const [screen,        setScreen]        = useState<'history' | 'setup' | 'exam' | 'results'>('history');
  const [pastExams,     setPastExams]     = useState<PastExam[]>([]);
  const [histLoading,   setHistLoading]   = useState(true);
  const [activeExam,    setActiveExam]    = useState<PastExam | null>(null);

  // Setup
  const [topic,              setTopic]              = useState('');
  const [questionTypes,      setQuestionTypes]      = useState<Set<string>>(new Set(['mc']));
  const [countMode,          setCountMode]          = useState<'preset' | 'auto' | 'custom'>('preset');
  const [count,              setCount]              = useState(20);
  const [customCount,        setCustomCount]        = useState('');
  const [customInstructions, setCustomInstructions] = useState('');
  const [chemMode,           setChemMode]           = useState(false);
  const [timerEnabled,       setTimerEnabled]       = useState(false);
  const [timerMinutes,       setTimerMinutes]       = useState(30);
  const [examNameInput,      setExamNameInput]      = useState('');
  const [renamingId,         setRenamingId]         = useState<string | null>(null);
  const [renameValue,        setRenameValue]        = useState('');
  const [movingId,           setMovingId]           = useState<string | null>(null);
  const [pickingFolder,      setPickingFolder]      = useState(false);
  const [selectedFolderId,   setSelectedFolderId]   = useState<string | null>(null);
  const [selectedFolderName, setSelectedFolderName] = useState<string>('');
  const [selectedClassName,  setSelectedClassName]  = useState<string>('');
  const [scheduleReview,     setScheduleReview]     = useState(false);
  const [reviewScheduled,    setReviewScheduled]    = useState(false);
  const [stage, setStage] = useState('');
  const [qcNote, setQcNote] = useState('');
  const classMetaAsk = useRef(0);
  const [classMeta, setClassMeta] = useState<{ className: string; professor: string; notes: string; folderName: string; examDate: string | null; studentName: string; studentGrade: string; studentTrack: string; studentSchool: string; studentProgram: string; studentGradYear: string; generationProfile: string; } | null>(null);

  // Library
  const [library,         setLibrary]         = useState<LibClass[]>([]);
  const [libLoading,      setLibLoading]       = useState(true);
  const [selectedIds,     setSelectedIds]      = useState<Set<string>>(new Set());
  const [expandedClasses, setExpandedClasses]  = useState<Set<string>>(new Set());
  const [expandedFolders, setExpandedFolders]  = useState<Set<string>>(new Set());
  const [newFiles,        setNewFiles]         = useState<File[]>([]);
  const [newFileNames,    setNewFileNames]      = useState<Record<number, string>>({});
  const [fileInputRef,    setFileInputRef]     = useState<HTMLInputElement | null>(null);

  // Exam
  const [questions,       setQuestions]       = useState<Question[]>([]);
  const [responses,       setResponses]       = useState<Record<number, string>>({});
  const [reviewed,        setReviewed]        = useState<Set<number>>(new Set());
  const [showExplanation, setShowExplanation] = useState<Set<number>>(new Set());
  const [examId,          setExamId]          = useState<string | null>(null);
  const [examTitle,       setExamTitle]       = useState('');
  const [generating,      setGenerating]      = useState(false);
  const [saving,          setSaving]          = useState(false);
  const [saveFlash,       setSaveFlash]       = useState(false);
  const [submitting,        setSubmitting]        = useState(false);
  const [saveError,         setSaveError]         = useState('');
  const unsavedExam = useRef<Record<string, unknown> | null>(null);   // a new exam whose first save failed; saved again on Save or Submit
  const [error,             setError]             = useState('');
  const [retryMissedLoading,  setRetryMissedLoading]  = useState(false);
  const [weakAreas,           setWeakAreas]           = useState<{ question: string; missCount: number }[]>([]);
  const [selectedWeakAreas,   setSelectedWeakAreas]   = useState<Set<number>>(new Set());
  const [weakAreasExpanded,   setWeakAreasExpanded]   = useState(true);
  const [weakAreasLoading,    setWeakAreasLoading]    = useState(false);

  // Timer
  const [timeLeft,     setTimeLeft]     = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    loadHistory();
    loadLibrary();
    if (examIdParam) {
      const loadExam = async () => {
        const { data } = await supabase.from('practice_exams').select('*').eq('id', examIdParam).single();
        if (data) { openExam(data); }
      };
      loadExam();
    } else if (folderId) { setScreen('setup'); if (folderName) setTopic(folderName); fetchClassMeta(folderId); loadWeakAreas(folderId); }
  }, []);

  // Countdown based on an absolute end time, so it stays correct when the tab is in the background (browsers throttle
  // timers there) and it auto-submits at 0:00 instead of just stopping.
  const endAtRef = useRef<number | null>(null);
  const submitRef = useRef<() => void>(() => {});
  const clockFor = useRef<string | null>(null);   // the exam whose remaining time is being remembered
  useEffect(() => {
    if (!timerRunning) { endAtRef.current = null; return; }
    if (endAtRef.current === null) endAtRef.current = Date.now() + timeLeft * 1000;
    const tick = () => {
      if (endAtRef.current === null) return;
      const remaining = Math.max(0, Math.round((endAtRef.current - Date.now()) / 1000));
      setTimeLeft(remaining); rememberClock(clockFor.current, remaining);
      if (remaining === 0) { endAtRef.current = null; setTimerRunning(false); submitRef.current(); }
    };
    const id = setInterval(tick, 500);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', tick); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timerRunning]);

  // Auto-save every 30 seconds while on exam screen
  useEffect(() => {
    if (screen !== 'exam' || !examId) return;
    const interval = setInterval(async () => {
      await supabase.from('practice_exams').update({ responses: Object.fromEntries(Object.entries(responses)) }).eq('id', examId);
    }, 30000);
    return () => clearInterval(interval);
  }, [screen, examId, responses]);

  const fetchClassMeta = async (fId: string, spanName?: string) => {
    const ask = ++classMetaAsk.current;
    const [{ data: folder }, { data: student }] = await Promise.all([
      supabase.from('exam_folders').select('name, exam_date, class_id').eq('id', fId).single(),
      supabase.from('students').select('name, track, target_school, target_program, grad_year, generation_profile').eq('id', studentId).single(),
    ]);
    if (!folder) return;
    const { data: cls } = await supabase.from('classes').select('name, professor, notes').eq('id', folder.class_id).single();
    // What this professor's earlier graded exams in this class showed about how they test (see lib/examInsights.ts).
    const { data: learned } = await supabase.from('exam_folders').select('exam_insights').eq('class_id', folder.class_id).not('exam_insights', 'is', null);
    const professorProfile = insightsForPrompt((Array.isArray(learned) ? learned : []).map(r => r.exam_insights).filter(isInsights));
    if (ask !== classMetaAsk.current) return;   // a newer selection has replaced this one
    if (cls) setClassMeta({
      className:         cls.name,
      professor:         cls.professor || '',
      notes:             (cls.notes || '') + professorProfile,
      folderName:        spanName || folder.name,
      examDate:          spanName ? null : folder.exam_date,
      studentName:       student?.name || studentName,
      studentGrade:      student?.grad_year ? gradeShort(student.grad_year) : '',
      studentTrack:      student?.track || me.track,
      studentSchool:     student?.target_school || 'WVU',
      studentProgram:    student?.target_program || me.program,
      studentGradYear:   student?.grad_year ? String(student.grad_year) : '',
      generationProfile: student?.generation_profile || '',
    });
  };

  // Picked from the general screen (not opened from a class folder): if everything chosen belongs to one class,
  // give the AI that class and professor too, so the result is aimed at this class just the same.
  useEffect(() => {
    if (folderId) return;
    const folders = library.flatMap(c => c.folders).filter(f => f.resources.some(r => selectedIds.has(r.id)));
    const classIds = new Set(folders.map(f => f.class_id));
    if (folders.length === 0 || classIds.size !== 1) { classMetaAsk.current++; setClassMeta(null); return; }
    fetchClassMeta(folders[0].id, folders.length > 1 ? folders.map(f => f.name).join(' + ') : undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedIds, library, folderId]);

  const loadHistory = async () => {
    setHistLoading(true);
    const { data } = await supabase.from('practice_exams').select('*').eq('student_id', studentId).order('created_at', { ascending: false });
    if (data) {
      const folderIds = data.map(e => e.folder_id).filter(Boolean);
      const folderMap: Record<string, { name: string; class_id: string }> = {};
      const classMap: Record<string, string> = {};
      if (folderIds.length > 0) {
        const { data: folders } = await supabase.from('exam_folders').select('id, name, class_id').in('id', folderIds);
        if (folders) {
          folders.forEach(f => { folderMap[f.id] = { name: f.name, class_id: f.class_id }; });
          const classIds = folders.map(f => f.class_id);
          const { data: classes } = await supabase.from('classes').select('id, name').in('id', classIds);
          if (classes) classes.forEach(c => { classMap[c.id] = c.name; });
        }
      }
      setPastExams(data.map(e => ({
        ...e,
        folder_name: e.folder_id ? folderMap[e.folder_id]?.name : undefined,
        class_name:  e.folder_id ? classMap[folderMap[e.folder_id]?.class_id] : undefined,
      })));
    }
    setHistLoading(false);
  };

  const loadLibrary = async () => {
    setLibLoading(true);
    const { data: classData } = await supabase.from('classes').select('id, name').eq('student_id', studentId).eq('is_active', true).order('created_at', { ascending: true });
    if (!classData || classData.length === 0) { setLibLoading(false); return; }
    const classIds = classData.map(c => c.id);
    const { data: folderData } = await supabase.from('exam_folders').select('id, name, class_id').in('class_id', classIds).order('exam_date', { ascending: true });
    const folderIds = (folderData || []).map(f => f.id);
    let resourceData: any[] = [];
    if (folderIds.length > 0) {
      const { data } = await supabase.from('resources').select('id, file_name, file_type, storage_url, folder_id, is_old_exam').in('folder_id', folderIds).in('file_type', ['pdf', 'youtube', 'audio', 'image', 'pptx']).not('storage_url', 'is', null);
      resourceData = data || [];
    }
    const rByFolder: Record<string, LibResource[]> = {};
    resourceData.forEach(r => { if (!rByFolder[r.folder_id]) rByFolder[r.folder_id] = []; rByFolder[r.folder_id].push(r); });
    const fByClass: Record<string, LibFolder[]> = {};
    (folderData || []).forEach(f => { if (!fByClass[f.class_id]) fByClass[f.class_id] = []; fByClass[f.class_id].push({ ...f, resources: rByFolder[f.id] || [] }); });
    const lib = classData.map(c => ({ ...c, folders: (fByClass[c.id] || []).filter(f => f.resources.length > 0) })).filter(c => c.folders.length > 0);
    setLibrary(lib);
    if (folderId) {
      const folder = (folderData || []).find(f => f.id === folderId);
      if (folder) { setExpandedClasses(new Set([folder.class_id])); setExpandedFolders(new Set([folderId])); setSelectedIds(new Set()); }
    }
    setLibLoading(false);
  };

  const toggleType     = (t: string) => setQuestionTypes(prev => { const n = new Set(prev); if (n.has(t) && n.size === 1) return n; n.has(t) ? n.delete(t) : n.add(t); return n; });
  const toggleResource = (id: string) => setSelectedIds(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const toggleFolder   = (folder: LibFolder) => { const ids = folder.resources.map(r => r.id); const allSel = ids.every(id => selectedIds.has(id)); setSelectedIds(prev => { const n = new Set(prev); allSel ? ids.forEach(id => n.delete(id)) : ids.forEach(id => n.add(id)); return n; }); };
  const toggleClass    = (cls: LibClass) => { const ids = cls.folders.flatMap(f => f.resources.map(r => r.id)); const allSel = ids.every(id => selectedIds.has(id)); setSelectedIds(prev => { const n = new Set(prev); allSel ? ids.forEach(id => n.delete(id)) : ids.forEach(id => n.add(id)); return n; }); };
  const handleNewFileInput = (e: React.ChangeEvent<HTMLInputElement>) => { const imageExts = ['.jpg', '.jpeg', '.png', '.heic', '.heif', '.webp', '.gif']; const sel = Array.from(e.target.files || []).filter(f => f.type === 'application/pdf' || ['.pdf', '.pptx', '.ppt', '.docx', '.doc', ...imageExts].some(ext => f.name.toLowerCase().endsWith(ext))); setNewFiles(prev => [...prev, ...sel]); e.target.value = ''; };

  const totalSelected = selectedIds.size + newFiles.length;
  const canGenerate   = totalSelected > 0 || topic.trim().length > 0;
  const actualCount   = countMode === 'auto' ? 'auto' : countMode === 'custom' ? (parseInt(customCount) || 20) : count;

  const buildPrompt = (fileCount: number) => {
    const typeList = Array.from(questionTypes);
    const typeDescriptions = typeList.map(t => t === 'mc' ? 'Multiple Choice (4 options A/B/C/D)' : t === 'tf' ? 'True/False' : t === 'sa' ? 'Short Answer' : 'Essay').join(', ');
    const countStr = countMode === 'auto' ? 'an appropriate number of' : `exactly ${actualCount}`;
    const crossDoc = fileCount > 1 ? `Analyze all ${fileCount} documents and identify the highest-yield topics — concepts that appear repeatedly or are most likely to be tested. Weight your questions heavily toward these topics. ` : '';
    const custom   = customInstructions.trim() ? ` Additional instructions: ${customInstructions.trim()}.` : '';
    const studentCtx = classMeta
      ? `You are generating a practice exam for ${classMeta.studentName}. Calibrate difficulty and vocabulary to match the level of the uploaded materials.${classMeta.generationProfile ? ` Additional context: ${classMeta.generationProfile}` : ''}`
      : `You are generating a practice exam. Calibrate difficulty and vocabulary to match the level of the uploaded materials.`;
    const classCtx   = classMeta
      ? `Class: ${classMeta.className}. Exam: ${classMeta.folderName}${classMeta.examDate ? ` (${new Date(classMeta.examDate + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })})` : ''}. Professor: ${classMeta.professor || 'unknown'}.${classMeta.notes ? ` Professor notes: "${classMeta.notes}"` : ''}`
      : '';
    const goalCtx = classMeta
      ? `Your ONLY goal is to generate a realistic practice exam that mirrors how ${classMeta.professor || 'this professor'} actually tests in ${classMeta.className}. Think exactly like this professor — their emphasis, their style, their scope. STRICT RULES: (1) Every question must come strictly from the uploaded materials — no outside knowledge, no career framing. (2) If a concept appears across multiple sources, weight questions toward it — it is high-yield and almost certainly tested.`
      : `Your ONLY goal is to generate a realistic practice exam. STRICT RULES: (1) Every question must come strictly from the uploaded materials — no outside knowledge. (2) If a concept appears across multiple sources, weight questions toward it as high-yield.`;
    const formats  = typeList.map(t => {
      if (t === 'mc')    return `MC: {"type":"mc","question":"...","options":{"A":"...","B":"...","C":"...","D":"..."},"answer":"A","explanation":"Why this is correct and why others are wrong..."}`;
      if (t === 'tf')    return `TF: {"type":"tf","question":"...","answer":"True","explanation":"Why this statement is true/false..."}`;
      if (t === 'sa')    return `SA: {"type":"sa","question":"...","model_answer":"Key points a strong short answer should include: ..."}`;
      if (t === 'essay') return `Essay: {"type":"essay","question":"...","key_points":"Key points a strong essay response should address: 1)... 2)... 3)..."}`;
      return '';
    }).join('\n');
    const selectedWeakList = weakAreas.filter((_, i) => selectedWeakAreas.has(i));
    const weakAreasInject = selectedWeakList.length > 0
      ? ` PRIORITY FOCUS — ${studentName} has previously missed questions on these specific concepts (miss count in parentheses): ${selectedWeakList.map((w, i) => `${i + 1}. ${w.question.slice(0, 120)}${w.missCount > 1 ? ` (missed ${w.missCount}x)` : ''}`).join('; ')}. Weight at least half of the questions toward these areas, approaching them from fresh angles to test genuine understanding.`
      : '';
    const weakSpotsInject = weakSpotsList.length > 0
      ? ` PRIORITY FOCUS — These are ${studentName}'s confirmed weak spots from prior study sessions: ${weakSpotsList.map((w, i) => `${i + 1}. ${w}`).join('; ')}. Weight at least half of the questions toward these specific concepts, approaching them from fresh angles to test genuine understanding.`
      : '';
    const chemInject = chemMode ? ' CHEMISTRY MODE — When referencing molecules, compounds, or chemical structures, include their SMILES string formatted exactly as [SMILES: xxx] inline so they can be rendered as structural diagrams. Use standard SMILES notation.' : '';
    return `You are Ascend generating a practice exam. ${studentCtx} ${classCtx}\n\n${goalCtx}${topic.trim() ? ` Topic focus: ${topic.trim()}.` : ''} ${crossDoc}Generate ${countStr} questions of these types: ${typeDescriptions}. ${typeList.length > 1 ? 'Distribute evenly across all types.' : ''} Make questions realistic to what this professor would actually test.${weakAreasInject}${weakSpotsInject}${chemInject}${custom}${CLASS_RULES}\n\nReturn ONLY a JSON array, no markdown, no backticks.${MATH_FORMAT_RULES_JSON} Use these exact formats:\n${formats}`;
  };

  const generate = async () => {
    if (!canGenerate) return;
    setGenerating(true); setError(''); setStage(''); setQcNote('');
    try {
      const allResources = library.flatMap(c => c.folders.flatMap(f => f.resources));
      const selResources = allResources.filter(r => selectedIds.has(r.id));

      // Fetch transcripts from selected folders
      const selectedResourceIds = selResources.map(r => r.id);
      let transcripts: { name: string; text: string }[] = [];
      if (selectedResourceIds.length > 0) {
        const { data: transcriptResources } = await supabase
          .from('resources')
          .select('file_name, transcript, file_type, is_old_exam')
          .in('id', selectedResourceIds)
          .not('transcript', 'is', null);
        if (transcriptResources) {
          transcripts = transcriptResources
            .filter(r => r.file_type !== 'image')
            .map(r => ({ name: r.file_name, text: r.transcript, kind: r.file_type, oldExam: !!r.is_old_exam }));
        }
      }

      const unheard = withoutTranscript(selResources, transcripts);
      if (unheard.length > 0) { setError(noTranscriptMessage(unheard)); return; }

      // Library files are fetched by the server straight from storage (no download + re-upload through the browser,
      // which also avoids the ~4.5 MB request-size cap). Name-only stand-ins keep the file counts and labels below working.
      const storedResources = selResources
        .filter(r => r.storage_url && r.file_type !== 'youtube' && r.file_type !== 'audio')   // videos and recordings go as their transcript
        .map(r => ({ name: r.file_name, url: r.storage_url, oldExam: !!r.is_old_exam }));
      const fetchedFiles: File[] = storedResources.map(r => new File([], r.name));
      const renamedFiles = newFiles.map((f, i) => {
        const customName = newFileNames[i]?.trim();
        if (!customName) return f;
        const ext = f.name.slice(f.name.lastIndexOf('.'));
        return new File([f], customName + ext, { type: f.type });
      });
      const allFiles = [...fetchedFiles, ...renamedFiles];
      if (renamedFiles.reduce((n, f) => n + f.size, 0) > 4 * 1024 * 1024) {
        setError('Files attached here must be under 4 MB in total. Add bigger files to a class folder first, then pick them from your library.');
        return;
      }
      const prompt   = buildPrompt(allFiles.length + transcripts.length);
      const fd = new FormData(); renamedFiles.forEach(f => fd.append('files', f)); fd.append('resources', JSON.stringify(storedResources)); fd.append('student', studentId); fd.append('prompt', prompt); fd.append('type', 'exam');
      if (transcripts.length > 0) fd.append('transcripts', JSON.stringify(transcripts));
      const checked = await generateChecked({ kind: 'exam', formData: fd, onStage: setStage, target: countMode === 'auto' ? undefined : (Number(actualCount) || undefined), context: contextFrom(classMeta) });
      setQcNote(checked.report.summary);
      const parsed = parseJSONArray<Question>(checked.text);
      const title = examNameInput.trim() || topic.trim() || folderName || `Practice Exam — ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
      setExamId(null); setActiveExam(null); setSaveError('');   // never let answers land on the exam opened before this one
      unsavedExam.current = { student_id: studentId, title, questions: parsed, responses: {}, status: 'in_progress', timer_seconds: timerEnabled ? timerMinutes * 60 : null, folder_id: selectedFolderId || folderId || null, source_resource_ids: [...selectedIds] };
      if (!await saveNewExam({})) setSaveError('This exam isn’t saved yet. You can keep answering; it will try again when you tap Save Progress or Submit.');
      setExamTitle(title); setQuestions(parsed); setResponses({}); setReviewed(new Set()); setShowExplanation(new Set());
      if (timerEnabled) { setTimeLeft(timerMinutes * 60); setTimerRunning(true); }
      setScreen('exam');
    } catch { setError('Could not generate exam. Please try again.'); }
    finally { setGenerating(false); }
  };

  const saveNewExam = async (answers: Record<number, string>): Promise<PastExam | null> => {
    if (!unsavedExam.current) return null;
    const { data, error: insertError } = await supabase.from('practice_exams').insert({ ...unsavedExam.current, responses: answers }).select().single();
    if (insertError || !data) { console.error('Exam save failed:', insertError?.message); return null; }
    unsavedExam.current = null;
    setExamId(data.id); setActiveExam(data);
    return data;
  };

  const saveProgress = async () => {
    setSaving(true);
    const failed = examId
      ? !!(await supabase.from('practice_exams').update({ responses: Object.fromEntries(Object.entries(responses)) }).eq('id', examId)).error
      : !await saveNewExam(responses);
    setSaving(false);
    if (failed) { setSaveError('Your answers aren’t saved yet. Check your connection and tap Save Progress again.'); return; }
    setSaveError(''); setSaveFlash(true); setTimeout(() => setSaveFlash(false), 1500);
  };

  const submitExam = async () => {
    if (submitting) return;
    const clockWasOn = timerRunning && timeLeft > 1;
    setSubmitting(true); setTimerRunning(false); setSaveError('');
    // Nothing is lost if saving fails: the answers stay on screen and the student can submit again.
    const notSaved = () => { setSubmitting(false); if (clockWasOn) setTimerRunning(true); setSaveError('Your exam couldn’t be submitted. Your answers are still here: check your connection and tap Submit again.'); };
    const row = examId ? { id: examId, folder_id: activeExam?.folder_id } : await saveNewExam(responses);
    if (!row) { notSaved(); return; }
    let correct = 0; let objTotal = 0;
    questions.forEach((q, i) => { if (q.type === 'mc' || q.type === 'tf') { objTotal++; if ((responses[i] || '') === q.answer) correct++; } });
    const scoreVal = objTotal > 0 ? Math.round((correct / objTotal) * 100) : null;
    const { error: submitError } = await supabase.from('practice_exams').update({ responses: Object.fromEntries(Object.entries(responses)), score: scoreVal, status: 'completed', completed_at: new Date().toISOString() }).eq('id', row.id);
    if (submitError) { console.error('Exam submit failed:', submitError.message); notSaved(); return; }
    forgetClock(row.id);
    const items = questions.map((q, i) => {
      let isCorrect: boolean | null = null;
      if (q.type === 'mc' || q.type === 'tf') isCorrect = (responses[i] || '') === q.answer;
      return { exam_id: row.id, student_id: studentId, folder_id: row.folder_id || null, question_index: i, question_type: q.type, question_text: q.question, is_correct: isCorrect, topic: (q as { topic?: string }).topic || null };
    });
    const { error: itemsError } = await supabase.from('practice_exam_items').insert(items);
    if (itemsError) console.error('practice_exam_items insert error:', itemsError);
    // Keep activeExam in sync with what was just submitted — Retry Missed reads its responses.
    setActiveExam(prev => prev ? { ...prev, responses: Object.fromEntries(Object.entries(responses)), score: scoreVal, status: 'completed' } : prev);
    setSubmitting(false); setScreen('results'); loadHistory();
  };

  const openExam = (exam: PastExam) => {
    setQcNote(''); setSaveError(''); unsavedExam.current = null;
    setActiveExam(exam); setExamId(exam.id); setExamTitle(exam.title);
    setQuestions(exam.questions);
    const resp: Record<number, string> = {};
    Object.entries(exam.responses || {}).forEach(([k, v]) => { resp[parseInt(k)] = v; });
    setResponses(resp); setReviewed(new Set()); setShowExplanation(new Set()); setScheduleReview(false); setReviewScheduled(false);
    if (exam.status === 'completed') { setScreen('results'); }
    else { if (exam.timer_seconds) { setTimeLeft(secondsLeft(exam.id, exam.timer_seconds)); setTimerRunning(true); } setScreen('exam'); }
  };

  // `target` is passed from the history list, where examId/activeExam state isn't set yet.
  const retakeExam = async (target?: PastExam) => {
    setQcNote('');
    const exam = target ?? activeExam;
    const id = target?.id ?? examId;
    if (!id) return;
    forgetClock(id); setSaveError(''); unsavedExam.current = null;
    await supabase.from('practice_exams').update({ responses: {}, score: null, status: 'in_progress', completed_at: null }).eq('id', id);
    await supabase.from('practice_exam_items').delete().eq('exam_id', id);
    if (target) { setExamId(target.id); setExamTitle(target.title); setQuestions(target.questions); }
    setActiveExam(exam ? { ...exam, responses: {}, score: null, status: 'in_progress' } : exam);
    setResponses({}); setReviewed(new Set()); setShowExplanation(new Set()); setScheduleReview(false); setReviewScheduled(false);
    if (exam?.timer_seconds) { setTimeLeft(exam.timer_seconds); setTimerRunning(true); }
    setScreen('exam');
  };

  const loadWeakAreas = async (fId: string) => {
    setWeakAreasLoading(true);
    try {
      const { data } = await supabase
        .from('practice_exam_items')
        .select('question_text, is_correct')
        .eq('student_id', studentId)
        .eq('folder_id', fId)
        .eq('is_correct', false)
        .in('question_type', ['mc', 'tf']);
      if (data && data.length > 0) {
        // Deduplicate by question similarity, weight by miss count
        const missMap: Record<string, number> = {};
        data.forEach(item => {
          // Normalize: lowercase, trim, first 120 chars as key
          const key = item.question_text.toLowerCase().trim().slice(0, 120);
          missMap[key] = (missMap[key] || 0) + 1;
        });
        // Build deduped list sorted by miss count descending
        const deduped = Object.entries(missMap)
          .sort((a, b) => b[1] - a[1])
          .map(([key, count]) => {
            // Find original casing from data
            const original = data.find(d => d.question_text.toLowerCase().trim().slice(0, 120) === key);
            return { question: original?.question_text || key, missCount: count };
          });
        setWeakAreas(deduped);
        // Select all by default
        setSelectedWeakAreas(new Set(deduped.map((_, i) => i)));
      } else {
        setWeakAreas([]);
        setSelectedWeakAreas(new Set());
      }
    } catch { }
    finally { setWeakAreasLoading(false); }
  };

  const deleteExam = async (id: string) => {
    // Items feed the Weak Areas banner — remove them with the exam so deleted exams stop counting against the student.
    await supabase.from('practice_exam_items').delete().eq('exam_id', id);
    await supabase.from('tasks').delete().eq('resource_id', id).eq('resource_type', 'practice_exam');
    const { error: examError } = await supabase.from('practice_exams').delete().eq('id', id);
    if (examError) { console.error('Exam delete failed:', examError.message); return; }
    setPastExams(prev => prev.filter(e => e.id !== id));
  };

  const retryMissed = async (sourceExam?: PastExam) => {
    setQcNote('');
    const exam = sourceExam || activeExam;
    if (!exam) return;
    setRetryMissedLoading(true);
    try {
      // Get missed MC/TF questions from this exam
      const missedQuestions = exam.questions.filter((q, i) => {
        if (q.type !== 'mc' && q.type !== 'tf') return false;
        const resp = Object.entries(exam.responses || {}).find(([k]) => parseInt(k) === i);
        const userAnswer = resp ? resp[1] : '';
        return userAnswer !== q.answer;
      });
      if (missedQuestions.length === 0) return;
      // Shuffle
      const shuffled = [...missedQuestions].sort(() => Math.random() - 0.5);
      const title = `Retry: ${exam.title}`;
      const { data: newExam } = await supabase.from('practice_exams').insert({
        student_id: studentId,
        title,
        questions: shuffled,
        responses: {},
        status: 'in_progress',
        timer_seconds: null,
        folder_id: exam.folder_id || null,
      }).select().single();
      if (newExam) {
        setExamId(newExam.id);
        setActiveExam(newExam);
        setExamTitle(title);
        setQuestions(shuffled);
        setResponses({});
        setReviewed(new Set());
        setShowExplanation(new Set());
        setTimerRunning(false);
        setScreen('exam');
        loadHistory();
      }
    } catch { }
    finally { setRetryMissedLoading(false); }
  };

  useEffect(() => { submitRef.current = submitExam; clockFor.current = examId; });

  const objQuestions  = questions.filter(q => q.type === 'mc' || q.type === 'tf');
  const correctCount  = objQuestions.filter(q => { const i = questions.indexOf(q); return (responses[i] || '') === q.answer; }).length;
  const displayScore  = objQuestions.length > 0 ? Math.round((correctCount / objQuestions.length) * 100) : null;

  const formatTime = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const formatDate = (d: string) => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

  const inputStyle: React.CSSProperties = { width: '100%', padding: '11px 13px', border: '1.5px solid #E8E5F0', borderRadius: 10, fontFamily: 'var(--font-jakarta)', fontSize: 14, color: '#1D1B26', background: '#FAFAF8', outline: 'none', boxSizing: 'border-box' };

  return (
    <div style={{ minHeight: '100vh', background: '#FAFAF8' }}>
      <nav style={{ height: 58, display: 'flex', alignItems: 'center', padding: '0 20px', gap: 10, background: 'rgba(250,250,248,0.95)', backdropFilter: 'blur(16px)', borderBottom: '1px solid #E8E5F0', position: 'sticky', top: 0, zIndex: 90 }}>
        <Link href={`/${studentId}`} style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 8 }}>
          <Mountain />
          <span style={{ fontSize: 18, fontWeight: 800, color: '#1D1B26', letterSpacing: '-0.5px' }}>Ascend</span>
          <span style={{ fontSize: 9, fontWeight: 700, color: '#C4C1D4', letterSpacing: 1.5, textTransform: 'uppercase', fontStyle: 'italic', marginLeft: 4 }}>Forged in Focus</span>
        </Link>
      </nav>

      {/* ── HISTORY SCREEN ── */}
      {screen === 'history' && (
        <main style={{ maxWidth: 600, margin: '0 auto', padding: '28px 20px 80px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
            <div>
              <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: 2.5, textTransform: 'uppercase', color: '#C4C1D4', marginBottom: 4 }}>{studentName}</div>
              <div style={{ fontSize: 28, fontWeight: 800, color: '#1D1B26', letterSpacing: '-0.8px' }}>Practice Exams</div>
            </div>
            <button onClick={() => setScreen('setup')} style={{ padding: '10px 18px', borderRadius: 999, background: 'var(--accent-gradient)', border: 'none', color: 'white', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-jakarta)' }}>+ New Exam</button>
          </div>
          {histLoading ? (
            <div style={{ textAlign: 'center', padding: '40px 0', color: '#9E9BB0', fontSize: 13 }}>Loading...</div>
          ) : pastExams.length === 0 ? (
            <div style={{ background: '#FFFFFF', border: '1.5px dashed #C4C1D4', borderRadius: 18, padding: '48px 20px', textAlign: 'center' }}>
              <div style={{ width: 72, height: 72, borderRadius: 20, background: light, display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
                <IconExam c={color} size={36} />
              </div>
              <div style={{ fontSize: 16, fontWeight: 800, color: '#1D1B26', marginBottom: 8 }}>No practice exams yet</div>
              <div style={{ fontSize: 13, color: '#9E9BB0', marginBottom: 24 }}>Generate a practice exam from your uploaded materials.</div>
              <button onClick={() => setScreen('setup')} style={{ padding: '12px 24px', borderRadius: 999, background: 'var(--accent-gradient)', border: 'none', color: 'white', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-jakarta)' }}>Generate First Exam</button>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              {pastExams.map(exam => (
                <div key={exam.id} data-kind="made" style={madeCardFrame}>
                  <MadeTag kind="exam" />
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 6 }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      {renamingId === exam.id ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginBottom: 4 }}>
                          <input value={renameValue} onChange={e => setRenameValue(e.target.value)} onKeyDown={async e => { if (e.key === 'Enter') { await supabase.from('practice_exams').update({ title: renameValue.trim() }).eq('id', exam.id); setPastExams(prev => prev.map(ex => ex.id === exam.id ? { ...ex, title: renameValue.trim() } : ex)); setRenamingId(null); } if (e.key === 'Escape') setRenamingId(null); }} autoFocus style={{ width: '100%', padding: '4px 8px', border: `1.5px solid ${color}`, borderRadius: 7, fontFamily: 'var(--font-jakarta)', fontSize: 12, fontWeight: 700, color: '#1D1B26', background: '#FAFAF8', outline: 'none', boxSizing: 'border-box' as const }} />
                          <div style={{ display: 'flex', gap: 5 }}>
                            <button onClick={async () => { await supabase.from('practice_exams').update({ title: renameValue.trim() }).eq('id', exam.id); setPastExams(prev => prev.map(ex => ex.id === exam.id ? { ...ex, title: renameValue.trim() } : ex)); setRenamingId(null); }} style={{ flex: 1, fontSize: 10, fontWeight: 700, color: 'white', background: color, border: 'none', borderRadius: 6, padding: '4px 0', cursor: 'pointer', fontFamily: 'var(--font-jakarta)' }}>Save</button>
                            <button onClick={() => setRenamingId(null)} style={{ flex: 1, fontSize: 10, fontWeight: 700, color: '#9E9BB0', background: '#F3F1EC', border: 'none', borderRadius: 6, padding: '4px 0', cursor: 'pointer', fontFamily: 'var(--font-jakarta)' }}>Cancel</button>
                          </div>
                        </div>
                      ) : (
                        <div style={{ fontSize: 13, fontWeight: 800, color: '#1D1B26', lineHeight: 1.3, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', marginBottom: 4 }}>{exam.title}</div>
                      )}
                      {(exam.class_name || exam.folder_name) && (
                        <div style={{ fontSize: 10, fontWeight: 700, color, background: light, padding: '2px 7px', borderRadius: 999, display: 'inline-block', marginBottom: 4 }}>
                          {exam.class_name}{exam.folder_name ? ` · ${exam.folder_name}` : ''}
                        </div>
                      )}
                      <div style={{ display: 'flex', gap: 5, alignItems: 'center', flexWrap: 'wrap', marginBottom: 2 }}>
                        <span style={{ fontSize: 10, fontWeight: 700, color: exam.status === 'completed' ? '#5FAD8E' : color, background: exam.status === 'completed' ? '#EDF7F2' : light, padding: '2px 6px', borderRadius: 999 }}>{exam.status === 'completed' ? 'Done' : 'In Progress'}</span>
                        {exam.score !== null && <span style={{ fontSize: 10, fontWeight: 700, color: exam.score >= 80 ? '#5FAD8E' : exam.score >= 60 ? '#C8965A' : '#C47878' }}>{exam.score}%</span>}
                      </div>
                      <div style={{ fontSize: 10, color: '#9E9BB0' }}>{formatDate(exam.created_at)} · {exam.questions?.length || 0}q</div>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flexShrink: 0 }}>
                      <button onClick={() => { setRenamingId(exam.id); setRenameValue(exam.title); }} style={{ color: '#9E9BB0', background: '#F3F1EC', border: 'none', borderRadius: 6, padding: '5px 6px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <svg width="11" height="11" viewBox="0 0 28 28" fill="none"><path d="M4 24l4-1 13-13-3-3L5 20l-1 4z" stroke="#9E9BB0" strokeWidth="1.6" strokeLinejoin="round" fill="none"/><path d="M18 8l3 3" stroke="#9E9BB0" strokeWidth="1.6" strokeLinecap="round"/></svg>
                      </button>
                      <button onClick={() => setMovingId(exam.id)} style={{ color: '#9E9BB0', background: '#F3F1EC', border: 'none', borderRadius: 6, padding: '5px 6px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <svg width="11" height="11" viewBox="0 0 28 28" fill="none"><path d="M5 14h18M14 5l9 9-9 9" stroke="#9E9BB0" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
                      </button>
                      <button onClick={() => { if (confirm('Delete this exam?')) deleteExam(exam.id); }} style={{ color: '#C47878', background: '#FDF2F2', border: 'none', borderRadius: 6, padding: '5px 6px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <svg width="11" height="11" viewBox="0 0 28 28" fill="none"><path d="M6 6l16 16M22 6L6 22" stroke="#C47878" strokeWidth="2" strokeLinecap="round"/></svg>
                      </button>
                    </div>
                  </div>
                  <button onClick={() => openExam(exam)} style={{ width: '100%', padding: '8px', borderRadius: 10, border: 'none', background: 'var(--accent-gradient)', color: 'white', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-jakarta)' }}>{exam.status === 'completed' ? 'View Results' : 'Continue'}</button>
                  {exam.status === 'completed' && (
                    <button onClick={() => retakeExam(exam)} style={{ width: '100%', padding: '8px', borderRadius: 10, border: '1.5px solid #E8E5F0', background: '#F3F1EC', color: '#6B6880', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-jakarta)' }}>Clear & Retake</button>
                  )}
                  {exam.status === 'completed' && (() => {
                    const missedCount = exam.questions.filter((q, i) => {
                      if (q.type !== 'mc' && q.type !== 'tf') return false;
                      const resp = Object.entries(exam.responses || {}).find(([k]) => parseInt(k) === i);
                      return (resp ? resp[1] : '') !== q.answer;
                    }).length;
                    return missedCount > 0 ? (
                      <button onClick={() => retryMissed(exam)} disabled={retryMissedLoading} style={{ width: '100%', padding: '8px', borderRadius: 10, border: '1.5px solid #C4787840', background: '#FDF2F2', color: '#C47878', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-jakarta)', opacity: retryMissedLoading ? 0.6 : 1 }}>
                        Retry Missed ({missedCount})
                      </button>
                    ) : null;
                  })()}
                </div>
              ))}
            </div>
          )}
        </main>
      )}

      {movingId && (
        <FolderPicker
          studentId={studentId}
          currentFolderId={pastExams.find(e => e.id === movingId)?.folder_id}
          accentColor={color}
          onClose={() => setMovingId(null)}
          onSelect={async (folderId, folderName, className) => {
            await supabase.from('practice_exams').update({ folder_id: folderId }).eq('id', movingId);
            setPastExams(prev => prev.map(e => e.id === movingId ? { ...e, folder_id: folderId, folder_name: folderName, class_name: className } : e));
            setMovingId(null);
          }}
        />
      )}

      {/* ── SETUP SCREEN ── */}
      {screen === 'setup' && (
        <main style={{ maxWidth: 600, margin: '0 auto', padding: '28px 20px 80px' }}>
          <button onClick={() => { setScreen('history'); setNewFileNames({}); }} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 700, color: '#6B6880', fontFamily: 'var(--font-jakarta)', marginBottom: 20, padding: 0 }}>← Exams</button>
          <div style={{ marginBottom: 24 }}>
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: 2.5, textTransform: 'uppercase', color: '#C4C1D4', marginBottom: 4 }}>{studentName}</div>
            <div style={{ fontSize: 28, fontWeight: 800, color: '#1D1B26', letterSpacing: '-0.8px', marginBottom: 4 }}>New Practice Exam</div>
            <div style={{ fontSize: 13, color: '#9E9BB0' }}>Select materials, choose question types, and generate a realistic exam.</div>
          </div>

          {/* Weak Areas Banner — only shown when opened from a folder */}
          {folderId && (weakAreasLoading || weakAreas.length > 0) && (
            <div style={{ background: '#FDF2F2', border: '1.5px solid #C4787840', borderRadius: 18, padding: '16px 20px', marginBottom: 12, boxShadow: '0 1px 6px rgba(29,27,38,0.06)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: weakAreasExpanded ? 12 : 0 }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 800, color: '#C47878' }}>
                    Your Weak Areas {weakAreas.length > 0 && `— ${folderName || 'This Folder'}`}
                  </div>
                  {weakAreas.length > 0 && (
                    <div style={{ fontSize: 11, color: '#9E9BB0', marginTop: 2 }}>
                      {selectedWeakAreas.size} of {weakAreas.length} selected · AI will target these in your exam
                    </div>
                  )}
                </div>
                <button onClick={() => setWeakAreasExpanded(e => !e)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 11, fontWeight: 700, color: '#C47878', fontFamily: 'var(--font-jakarta)', padding: '4px 8px' }}>
                  {weakAreasExpanded ? 'Collapse' : 'Expand'}
                </button>
              </div>
              {weakAreasExpanded && (
                weakAreasLoading ? (
                  <div style={{ fontSize: 12, color: '#9E9BB0' }}>Loading your weak areas...</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div style={{ display: 'flex', gap: 8, marginBottom: 4 }}>
                      <button onClick={() => setSelectedWeakAreas(new Set(weakAreas.map((_, i) => i)))} style={{ fontSize: 10, fontWeight: 700, color: '#C47878', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'var(--font-jakarta)', padding: 0 }}>Select all</button>
                      <span style={{ color: '#E8E5F0' }}>·</span>
                      <button onClick={() => setSelectedWeakAreas(new Set())} style={{ fontSize: 10, fontWeight: 700, color: '#9E9BB0', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'var(--font-jakarta)', padding: 0 }}>Deselect all</button>
                    </div>
                    {weakAreas.map((w, i) => {
                      const selected = selectedWeakAreas.has(i);
                      return (
                        <div key={i} onClick={() => setSelectedWeakAreas(prev => { const n = new Set(prev); n.has(i) ? n.delete(i) : n.add(i); return n; })} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '10px 12px', borderRadius: 10, border: `1.5px solid ${selected ? '#C47878' : '#E8E5F0'}`, background: selected ? '#FDF2F2' : '#FAFAF8', cursor: 'pointer' }}>
                          <div style={{ width: 16, height: 16, borderRadius: 4, border: `2px solid ${selected ? '#C47878' : '#C4C1D4'}`, background: selected ? '#C47878' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 1 }}>
                            {selected && <span style={{ color: 'white', fontSize: 9 }}>✓</span>}
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontSize: 12, fontWeight: selected ? 700 : 400, color: selected ? '#1D1B26' : '#6B6880', lineHeight: 1.4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                              {w.question}
                            </div>
                            {w.missCount > 1 && (
                              <div style={{ fontSize: 10, fontWeight: 700, color: '#C47878', marginTop: 3 }}>Missed {w.missCount}x</div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )
              )}
            </div>
          )}

          {/* Exam Name */}
          <div style={{ background: '#FFFFFF', border: '1.5px solid #E8E5F0', borderRadius: 18, padding: '20px', marginBottom: 12, boxShadow: '0 1px 6px rgba(29,27,38,0.06)' }}>
            <label style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1.5, textTransform: 'uppercase', color: '#9E9BB0', marginBottom: 6, display: 'block' }}>Exam Name (optional)</label>
            <input value={examNameInput} onChange={e => setExamNameInput(e.target.value)} placeholder='e.g. "Chem 115 Exam 1 Practice"' style={{ ...inputStyle }} />
          </div>

          {/* Question Types */}
          <div style={{ background: '#FFFFFF', border: '1.5px solid #E8E5F0', borderRadius: 18, padding: '20px', marginBottom: 12, boxShadow: '0 1px 6px rgba(29,27,38,0.06)' }}>
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1.5, textTransform: 'uppercase', color: '#9E9BB0', marginBottom: 12 }}>Question Types</div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {[['mc', 'Multiple Choice'], ['tf', 'True / False'], ['sa', 'Short Answer'], ['essay', 'Essay']].map(([key, label]) => {
                const active = questionTypes.has(key);
                return <button key={key} onClick={() => toggleType(key)} style={{ padding: '8px 16px', borderRadius: 999, border: `1.5px solid ${active ? color : '#E8E5F0'}`, background: active ? color : '#FAFAF8', color: active ? 'white' : '#9E9BB0', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-jakarta)' }}>{label}</button>;
              })}
            </div>
            <div style={{ fontSize: 11, color: '#9E9BB0', marginTop: 10 }}>Select one or more. Questions will be distributed evenly across types.</div>
          </div>

          {/* Resource Library */}
          <div style={{ background: '#FFFFFF', border: '1.5px solid #E8E5F0', borderRadius: 18, padding: '20px', marginBottom: 12, boxShadow: '0 1px 6px rgba(29,27,38,0.06)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
              <div>
                <div style={{ fontSize: 13, fontWeight: 800, color: '#1D1B26', marginBottom: 2, display: 'flex', alignItems: 'center', gap: 8 }}><PaperMark size={22} />Select Resources</div>
                <div style={{ fontSize: 11, color: '#9E9BB0' }}>{totalSelected > 0 ? `${totalSelected} file${totalSelected !== 1 ? 's' : ''} selected` : 'Pick from your uploaded library'}</div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                {totalSelected > 0 && <button onClick={() => { setSelectedIds(new Set()); setNewFiles([]); setNewFileNames({}); }} style={{ padding: '6px 10px', borderRadius: 999, border: '1.5px solid #E8E5F0', background: 'transparent', color: '#9E9BB0', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-jakarta)' }}>Clear</button>}
                <input type="file" accept=".pdf,.pptx,.ppt,.docx,.doc,.jpg,.jpeg,.png,.heic,.heif,.webp,.gif" multiple ref={el => setFileInputRef(el)} onChange={handleNewFileInput} style={{ display: 'none' }} />
                <button onClick={() => fileInputRef?.click()} style={{ padding: '6px 12px', borderRadius: 999, background: light, border: 'none', color, fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-jakarta)' }}>+ Upload</button>
              </div>
            </div>
            {newFiles.length > 0 && (
              <div style={{ marginBottom: 10 }}>
                {newFiles.map((f, i) => {
                  const isImage = f.name.match(/\.(jpg|jpeg|png|heic|heif|webp|gif)$/i);
                  return (
                    <div key={i} style={{ borderRadius: 8, background: light, marginBottom: 4, overflow: 'hidden' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '7px 10px' }}>
                        {f.name.endsWith('.pptx') || f.name.endsWith('.ppt') ? <IconPptx c={color} size={14} /> : isImage ? <IconPhoto c={color} size={14} /> : <IconFile c={color} size={14} />}
                        <span style={{ flex: 1, fontSize: 11, fontWeight: 600, color, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.name}</span>
                        <button onClick={() => { setNewFiles(prev => prev.filter((_, idx) => idx !== i)); setNewFileNames(prev => { const n = { ...prev }; delete n[i]; return n; }); }} aria-label="Remove file" title="Remove file" style={{ fontSize: 11, color: '#C4C1D4', background: 'none', border: 'none', cursor: 'pointer' }}>✕</button>
                      </div>
                      {isImage && (
                        <div style={{ padding: '0 10px 8px' }}>
                          <input
                            value={newFileNames[i] ?? ''}
                            onChange={e => setNewFileNames(prev => ({ ...prev, [i]: e.target.value }))}
                            placeholder='Name this photo, e.g. "Cell Diagram Ch. 4"'
                            style={{ width: '100%', padding: '7px 10px', border: `1.5px solid ${alpha(color, '60')}`, borderRadius: 8, fontFamily: 'var(--font-jakarta)', fontSize: 11, color: '#1D1B26', background: '#FFFFFF', outline: 'none', boxSizing: 'border-box' as const }}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
            {libLoading ? (
              <div style={{ textAlign: 'center', padding: '16px 0', color: '#9E9BB0', fontSize: 12 }}>Loading library...</div>
            ) : library.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '20px', border: '2px dashed #E8E5F0', borderRadius: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 8 }}><IconEmptyFolder size={32} /></div>
                <div style={{ fontSize: 12, color: '#9E9BB0' }}>No uploaded files yet — upload files to your class folders first.</div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {library.map(cls => {
                  const clsIds = cls.folders.flatMap(f => f.resources.map(r => r.id));
                  const clsAllSel = clsIds.length > 0 && clsIds.every(id => selectedIds.has(id));
                  const clsSomeSel = clsIds.some(id => selectedIds.has(id));
                  const clsExp = expandedClasses.has(cls.id);
                  return (
                    <div key={cls.id} style={{ border: '1.5px solid #E8E5F0', borderRadius: 10, overflow: 'hidden' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '9px 12px', background: '#FAFAF8', cursor: 'pointer' }} onClick={() => setExpandedClasses(prev => { const n = new Set(prev); n.has(cls.id) ? n.delete(cls.id) : n.add(cls.id); return n; })}>
                        <span style={{ fontSize: 10, color: '#9E9BB0', width: 10 }}>{clsExp ? '▾' : '▸'}</span>
                        <span style={{ flex: 1, fontSize: 12, fontWeight: 800, color: '#1D1B26' }}>{cls.name}</span>
                        <button onClick={e => { e.stopPropagation(); toggleClass(cls); }} style={{ fontSize: 10, fontWeight: 700, color: clsAllSel || clsSomeSel ? color : '#9E9BB0', background: clsAllSel || clsSomeSel ? light : '#F3F1EC', border: 'none', borderRadius: 999, padding: '2px 8px', cursor: 'pointer', fontFamily: 'var(--font-jakarta)' }}>{clsAllSel ? 'Deselect' : 'Select all'}</button>
                      </div>
                      {clsExp && (
                        <div style={{ padding: '0 12px 8px' }}>
                          {cls.folders.map(folder => {
                            const fIds = folder.resources.map(r => r.id);
                            const fAllSel = fIds.length > 0 && fIds.every(id => selectedIds.has(id));
                            const fSomeSel = fIds.some(id => selectedIds.has(id));
                            const fExp = expandedFolders.has(folder.id);
                            return (
                              <div key={folder.id} style={{ marginTop: 6 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '5px 8px', borderRadius: 7, background: '#F3F1EC', cursor: 'pointer', marginBottom: 3 }} onClick={() => setExpandedFolders(prev => { const n = new Set(prev); n.has(folder.id) ? n.delete(folder.id) : n.add(folder.id); return n; })}>
                                  <span style={{ fontSize: 9, color: '#9E9BB0', width: 8 }}>{fExp ? '▾' : '▸'}</span>
                                  <IconFolder c="#9E9BB0" size={12} />
                                  <span style={{ flex: 1, fontSize: 11, fontWeight: 700, color: '#1D1B26', marginLeft: 2 }}>{folder.name}</span>
                                  <span style={{ fontSize: 9, color: '#9E9BB0' }}>{folder.resources.length} file{folder.resources.length !== 1 ? 's' : ''}</span>
                                  <button onClick={e => { e.stopPropagation(); toggleFolder(folder); }} style={{ fontSize: 9, fontWeight: 700, color: fAllSel || fSomeSel ? color : '#9E9BB0', background: fAllSel || fSomeSel ? light : '#FFFFFF', border: `1px solid ${fAllSel || fSomeSel ? color : '#E8E5F0'}`, borderRadius: 999, padding: '2px 7px', cursor: 'pointer', fontFamily: 'var(--font-jakarta)' }}>{fAllSel ? 'Deselect' : 'Select all'}</button>
                                </div>
                                {fExp && (
                                  <div style={{ paddingLeft: 16, display: 'flex', flexDirection: 'column', gap: 3 }}>
                                    {folder.resources.map(r => {
                                      const isSel = selectedIds.has(r.id);
                                      return (
                                        <div key={r.id} onClick={() => toggleResource(r.id)} data-kind="class" style={paperPick(isSel)}>
                                          <div style={{ width: 16, height: 16, borderRadius: 3, border: `2px solid ${isSel ? PAPER.ink : '#C4C1D4'}`, background: isSel ? PAPER.ink : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{isSel && <span style={{ color: 'white', fontSize: 9 }}>✓</span>}</div>
                                          {r.file_type === 'image' ? <IconPhoto c={PAPER.ink} size={12} /> : r.file_type === 'pptx' ? <IconPptx c={PAPER.ink} size={12} /> : r.file_type === 'audio' ? <IconAudio c={PAPER.ink} size={12} /> : r.file_type === 'youtube' ? <IconYoutube c={PAPER.ink} size={12} /> : <IconFile c={PAPER.ink} size={12} />}
                                          <span style={{ fontSize: 11, fontWeight: isSel ? 700 : 400, color: '#1D1B26', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginLeft: 2 }}>{r.file_name}</span>{r.is_old_exam && <span style={{ fontSize: 9, fontWeight: 700, color: 'white', background: PAPER.ink, padding: '1px 7px', borderRadius: 999, flexShrink: 0, marginLeft: 6 }}>Old exam</span>}
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
            {totalSelected > 0 && (
              <div style={{ marginTop: 10, padding: '9px 12px', borderRadius: 9, background: 'var(--accent-gradient)', color: 'white', fontSize: 11, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
                <IconStack c="rgba(255,255,255,0.8)" size={14} />
                {totalSelected} file{totalSelected !== 1 ? 's' : ''} selected{totalSelected > 1 ? ' — Ascend will cross-reference all materials' : ''}
              </div>
            )}
          </div>

          {/* Topic + Instructions */}
          <div style={{ background: '#FFFFFF', border: '1.5px solid #E8E5F0', borderRadius: 18, padding: '20px', marginBottom: 12, boxShadow: '0 1px 6px rgba(29,27,38,0.06)' }}>
            <label style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1.5, textTransform: 'uppercase', color: '#9E9BB0', marginBottom: 6, display: 'block' }}>{totalSelected > 0 ? 'Refine Focus (optional)' : 'Subject / Topic'}</label>
            <input value={topic} onChange={e => setTopic(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && canGenerate && !generating) generate(); }} placeholder={totalSelected > 0 ? 'e.g. "Focus on enzyme kinetics"' : 'e.g. AP Biology - Cellular Respiration'} style={{ ...inputStyle, marginBottom: 14 }} />
            <label style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1.5, textTransform: 'uppercase', color: '#9E9BB0', marginBottom: 6, display: 'block' }}>Custom Instructions (optional)</label>
            <textarea value={customInstructions} onChange={e => setCustomInstructions(e.target.value)} placeholder='e.g. "Weight toward mechanisms" or "Include calculation questions"' rows={2} style={{ ...inputStyle, resize: 'vertical', lineHeight: 1.5, marginBottom: 14 }} />
            <label style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1.5, textTransform: 'uppercase', color: '#9E9BB0', marginBottom: 8, display: 'block' }}>Number of Questions</label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
              {[10, 25, 50].map(n => (
                <button key={n} onClick={() => { setCountMode('preset'); setCount(n); }} style={{ padding: '6px 16px', borderRadius: 999, border: `1.5px solid ${countMode === 'preset' && count === n ? color : '#E8E5F0'}`, background: countMode === 'preset' && count === n ? color : '#FAFAF8', color: countMode === 'preset' && count === n ? 'white' : '#9E9BB0', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-jakarta)' }}>{n}</button>
              ))}
              <button onClick={() => setCountMode('auto')} style={{ padding: '6px 16px', borderRadius: 999, border: `1.5px solid ${countMode === 'auto' ? color : '#E8E5F0'}`, background: countMode === 'auto' ? color : '#FAFAF8', color: countMode === 'auto' ? 'white' : '#9E9BB0', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-jakarta)' }}>Auto</button>
              <button onClick={() => setCountMode('custom')} style={{ padding: '6px 16px', borderRadius: 999, border: `1.5px solid ${countMode === 'custom' ? color : '#E8E5F0'}`, background: countMode === 'custom' ? color : '#FAFAF8', color: countMode === 'custom' ? 'white' : '#9E9BB0', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-jakarta)' }}>Custom</button>
            </div>
            {countMode === 'auto' && <div style={{ fontSize: 11, color: '#9E9BB0' }}>Ascend will determine the ideal number based on your material.</div>}
            {countMode === 'custom' && <input type="number" value={customCount} onChange={e => setCustomCount(e.target.value)} placeholder="e.g. 100" style={{ ...inputStyle, width: 120, marginTop: 6 }} />}
          </div>

          {/* Timer */}
          <div style={{ background: '#FFFFFF', border: '1.5px solid #E8E5F0', borderRadius: 18, padding: '16px 20px', marginBottom: 12, boxShadow: '0 1px 6px rgba(29,27,38,0.06)', display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ width: 36, height: 36, borderRadius: 10, background: light, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <IconTimer c={color} size={18} />
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 13, fontWeight: 800, color: '#1D1B26', marginBottom: 2 }}>Timer (optional)</div>
              {timerEnabled && (
                <div style={{ display: 'flex', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
                  {[15, 20, 30, 45, 60, 90].map(m => (
                    <button key={m} onClick={() => setTimerMinutes(m)} style={{ padding: '4px 10px', borderRadius: 999, border: `1.5px solid ${timerMinutes === m ? color : '#E8E5F0'}`, background: timerMinutes === m ? color : '#FAFAF8', color: timerMinutes === m ? 'white' : '#9E9BB0', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-jakarta)' }}>{m}m</button>
                  ))}
                </div>
              )}
            </div>
            <div onClick={() => setTimerEnabled(t => !t)} style={{ width: 36, height: 20, borderRadius: 999, background: timerEnabled ? color : '#E8E5F0', transition: 'background 0.2s', position: 'relative', cursor: 'pointer', flexShrink: 0 }}>
              <div style={{ position: 'absolute', top: 2, left: timerEnabled ? 18 : 2, width: 16, height: 16, borderRadius: '50%', background: 'white', transition: 'left 0.2s', boxShadow: '0 1px 4px rgba(0,0,0,0.15)' }} />
            </div>
          </div>

          <div style={{ background: '#FFFFFF', border: '1.5px solid #E8E5F0', borderRadius: 18, padding: '16px 20px', marginBottom: 12, boxShadow: '0 1px 6px rgba(29,27,38,0.06)' }}>
            <div onClick={() => setChemMode(m => !m)} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
              <div>
                <div style={{ fontSize: 13, fontWeight: 800, color: '#1D1B26', marginBottom: 2 }}>Chemistry Mode</div>
                <div style={{ fontSize: 11, color: '#9E9BB0' }}>Include molecular structure diagrams in questions</div>
              </div>
              <div style={{ width: 40, height: 22, borderRadius: 999, background: chemMode ? color : '#E8E5F0', transition: 'background 0.2s', position: 'relative', flexShrink: 0 }}>
                <div style={{ position: 'absolute', top: 3, left: chemMode ? 20 : 3, width: 16, height: 16, borderRadius: '50%', background: 'white', transition: 'left 0.2s', boxShadow: '0 1px 4px rgba(0,0,0,0.15)' }} />
              </div>
            </div>
          </div>

          <div style={{ background: '#FFFFFF', border: '1.5px solid #E8E5F0', borderRadius: 18, padding: '16px 20px', marginBottom: 12, boxShadow: '0 1px 6px rgba(29,27,38,0.06)' }}>
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1.5, textTransform: 'uppercase', color: '#9E9BB0', marginBottom: 10 }}>Save to Folder</div>
            <div onClick={() => setPickingFolder(true)} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', borderRadius: 12, border: `1.5px solid ${selectedFolderId || folderId ? color : '#E8E5F0'}`, background: selectedFolderId || folderId ? light : '#FAFAF8', cursor: 'pointer' }}>
              <svg width="14" height="14" viewBox="0 0 28 28" fill="none"><path d="M3 9a2 2 0 012-2h5l2 2h11a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" stroke={selectedFolderId || folderId ? color : '#9E9BB0'} strokeWidth="1.6" strokeLinejoin="round" fill="none"/></svg>
              <div style={{ flex: 1 }}>
                {selectedFolderId ? (
                  <span style={{ fontSize: 13, fontWeight: 700, color }}>{selectedClassName} · {selectedFolderName}</span>
                ) : folderId && folderName ? (
                  <span style={{ fontSize: 13, fontWeight: 700, color }}>{folderName}</span>
                ) : (
                  <span style={{ fontSize: 13, fontWeight: 500, color: '#9E9BB0' }}>No folder — will be unfiled</span>
                )}
              </div>
              <svg width="12" height="12" viewBox="0 0 28 28" fill="none"><path d="M6 12l8 8 8-8" stroke="#9E9BB0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
            </div>
          </div>

          {pickingFolder && (
            <FolderPicker
              studentId={studentId}
              currentFolderId={selectedFolderId || folderId}
              accentColor={color}
              onClose={() => setPickingFolder(false)}
              onSelect={(fId, fName, cName) => {
                setSelectedFolderId(fId);
                setSelectedFolderName(fName);
                setSelectedClassName(cName);
                setPickingFolder(false);
              }}
            />
          )}

          {error && <p style={{ fontSize: 13, color: '#C47878', marginBottom: 12 }}>{error}</p>}

          {generating ? (
            <div style={{ textAlign: 'center', padding: '24px 0' }}>
              <div style={{ width: 32, height: 32, border: '2.5px solid #E8E5F0', borderTopColor: color, borderRadius: '50%', margin: '0 auto 12px', animation: 'spin 0.75s linear infinite' }} />
              <div style={{ fontSize: 13, color: '#9E9BB0' }}>{stage || (totalSelected > 1 ? `Analyzing ${totalSelected} documents...` : 'Generating your exam...')}</div>
              <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
            </div>
          ) : (
            <button onClick={generate} disabled={!canGenerate} style={{ width: '100%', padding: '14px', borderRadius: 14, border: 'none', background: 'var(--accent-gradient)', color: 'white', fontSize: 14, fontWeight: 800, cursor: 'pointer', fontFamily: 'var(--font-jakarta)', opacity: canGenerate ? 1 : 0.4 }}>
              {canGenerate ? `Generate ${countMode === 'auto' ? 'Auto' : actualCount}-Question Exam` : 'Select resources or enter a topic'}
            </button>
          )}
        </main>
      )}

      {/* ── EXAM SCREEN ── */}
      {screen === 'exam' && questions.length > 0 && (
        <main style={{ maxWidth: 680, margin: '0 auto', padding: '20px 20px 120px' }}>
          {qcNote && (
            <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start', background: /could not|skipped/i.test(qcNote) ? '#FFF8EC' : '#EDF7F2', border: `1px solid ${/could not|skipped/i.test(qcNote) ? '#C8965A55' : '#5FAD8E40'}`, color: /could not|skipped/i.test(qcNote) ? '#8A6420' : '#3F8A6C', borderRadius: 12, padding: '9px 13px', fontSize: 11.5, fontWeight: 700, marginBottom: 14, lineHeight: 1.5 }}>
              <span>{/could not|skipped/i.test(qcNote) ? '⚠' : '✓'}</span><span>{qcNote}</span>
            </div>
          )}
          {/* Resume banner */}
          {Object.keys(responses).length > 0 && (
            <div style={{ background: 'var(--accent-light)', border: `1.5px solid ${alpha('var(--accent)', '40')}`, borderRadius: 12, padding: '10px 16px', marginBottom: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>Resuming — {Object.keys(responses).length} of {questions.length} answered</div>
              <div style={{ fontSize: 11, color: '#9E9BB0' }}>Progress saved</div>
            </div>
          )}

          {/* Header */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
            <div>
              <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: 2, textTransform: 'uppercase', color: '#C4C1D4', marginBottom: 2 }}>{questions.length} Questions</div>
              <div style={{ fontSize: 18, fontWeight: 800, color: '#1D1B26', letterSpacing: '-0.4px' }}>{examTitle}</div>
            </div>
            {(timerEnabled || timerRunning) && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: timeLeft < 300 ? '#FDF2F2' : light, border: `1.5px solid ${alpha(timeLeft < 300 ? '#C47878' : color, '40')}`, borderRadius: 10, padding: '8px 14px' }}>
                <IconTimer c={timeLeft < 300 ? '#C47878' : color} size={14} />
                <span style={{ fontSize: 14, fontWeight: 800, color: timeLeft < 300 ? '#C47878' : color, fontFamily: 'monospace' }}>{formatTime(timeLeft)}</span>
              </div>
            )}
          </div>

          {/* All questions scrollable */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {questions.map((q, i) => (
              <div key={i} style={{ background: '#FFFFFF', border: '1.5px solid #E8E5F0', borderRadius: 18, padding: '22px 24px', boxShadow: '0 1px 6px rgba(29,27,38,0.06)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
                  <div style={{ width: 28, height: 28, borderRadius: 8, background: responses[i] ? color : '#F3F1EC', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <span style={{ fontSize: 11, fontWeight: 800, color: responses[i] ? 'white' : '#9E9BB0' }}>{i + 1}</span>
                  </div>
                  <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1.5, textTransform: 'uppercase', color: '#C4C1D4' }}>
                    {q.type === 'mc' ? 'Multiple Choice' : q.type === 'tf' ? 'True / False' : q.type === 'sa' ? 'Short Answer' : 'Essay'}
                  </span>
                </div>
                <div style={{ fontSize: 15, fontWeight: 600, lineHeight: 1.6, color: '#1D1B26', marginBottom: 16 }}><RichText text={q.question} /></div>

                {/* MC options */}
                {q.type === 'mc' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {Object.entries((q as MCQuestion).options).map(([letter, text]) => {
                      const selected = responses[i] === letter;
                      return (
                        <div key={letter} onClick={() => setResponses(r => ({ ...r, [i]: letter }))} style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '12px 14px', borderRadius: 12, border: `1.5px solid ${selected ? color : '#E8E5F0'}`, background: selected ? light : '#FAFAF8', cursor: 'pointer' }}>
                          <div style={{ width: 22, height: 22, borderRadius: '50%', border: `2px solid ${selected ? color : '#C4C1D4'}`, background: selected ? color : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 1 }}>
                            {selected && <span style={{ color: 'white', fontSize: 10, fontWeight: 800 }}>{letter}</span>}
                            {!selected && <span style={{ color: '#9E9BB0', fontSize: 10, fontWeight: 700 }}>{letter}</span>}
                          </div>
                          <span style={{ fontSize: 13, fontWeight: selected ? 700 : 400, color: selected ? color : '#1D1B26', lineHeight: 1.5 }}><RichText text={text} /></span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* T/F */}
                {q.type === 'tf' && (
                  <div style={{ display: 'flex', gap: 10 }}>
                    {['True', 'False'].map(opt => {
                      const selected = responses[i] === opt;
                      return (
                        <button key={opt} onClick={() => setResponses(r => ({ ...r, [i]: opt }))} style={{ flex: 1, padding: '12px', borderRadius: 12, border: `1.5px solid ${selected ? color : '#E8E5F0'}`, background: selected ? color : '#FAFAF8', color: selected ? 'white' : '#6B6880', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-jakarta)' }}>{opt}</button>
                      );
                    })}
                  </div>
                )}

                {/* Short Answer */}
                {q.type === 'sa' && (
                  <textarea value={responses[i] || ''} onChange={e => setResponses(r => ({ ...r, [i]: e.target.value }))} placeholder="Write your answer here..." rows={4} style={{ width: '100%', padding: '12px 14px', border: '1.5px solid #E8E5F0', borderRadius: 12, fontFamily: 'var(--font-jakarta)', fontSize: 14, color: '#1D1B26', background: '#FAFAF8', outline: 'none', resize: 'vertical', lineHeight: 1.6, boxSizing: 'border-box' }} />
                )}

                {/* Essay */}
                {q.type === 'essay' && (
                  <textarea value={responses[i] || ''} onChange={e => setResponses(r => ({ ...r, [i]: e.target.value }))} placeholder="Write your essay response here..." rows={8} style={{ width: '100%', padding: '12px 14px', border: '1.5px solid #E8E5F0', borderRadius: 12, fontFamily: 'var(--font-jakarta)', fontSize: 14, color: '#1D1B26', background: '#FAFAF8', outline: 'none', resize: 'vertical', lineHeight: 1.6, boxSizing: 'border-box' }} />
                )}
              </div>
            ))}
          </div>

          {/* Submit */}
          <div style={{ marginTop: 24, background: '#FFFFFF', border: '1.5px solid #E8E5F0', borderRadius: 18, padding: '20px', boxShadow: '0 1px 6px rgba(29,27,38,0.06)' }}>
            <div style={{ fontSize: 13, color: '#9E9BB0', marginBottom: 14, textAlign: 'center' }}>
              {Object.keys(responses).length} of {questions.length} questions answered
            </div>
            {saveError && <div role="alert" style={{ background: '#FDF2F2', color: '#A05050', borderRadius: 12, padding: '10px 14px', marginBottom: 12, fontSize: 12, fontWeight: 700, lineHeight: 1.5 }}>{saveError}</div>}
            <button onClick={submitExam} disabled={submitting} style={{ width: '100%', padding: '14px', borderRadius: 14, border: 'none', background: 'var(--accent-gradient)', color: 'white', fontSize: 14, fontWeight: 800, cursor: 'pointer', fontFamily: 'var(--font-jakarta)', opacity: submitting ? 0.7 : 1 }}>
              {submitting ? 'Submitting...' : 'Submit Exam'}
            </button>
          </div>

          {/* Floating save button */}
          <div style={{ position: 'fixed', bottom: 80, right: 20, zIndex: 150 }}>
            <button onClick={saveProgress} disabled={saving} style={{ padding: '10px 16px', borderRadius: 999, background: saveFlash ? '#5FAD8E' : 'var(--accent-gradient)', border: 'none', color: 'white', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-jakarta)', boxShadow: '0 4px 16px rgba(29,27,38,0.2)', display: 'flex', alignItems: 'center', gap: 6 }}>
              <IconSave c="white" size={14} />
              {saveFlash ? 'Saved' : saving ? 'Saving...' : 'Save Progress'}
            </button>
          </div>
        </main>
      )}

      {/* ── RESULTS SCREEN ── */}
      {screen === 'results' && questions.length > 0 && (
        <main style={{ maxWidth: 680, margin: '0 auto', padding: '28px 20px 100px' }}>
          {/* Score summary */}
          <div style={{ background: 'var(--accent-gradient)', borderRadius: 20, padding: '28px 24px', marginBottom: 24, color: 'white', textAlign: 'center' }}>
            <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: 2, textTransform: 'uppercase', opacity: 0.7, marginBottom: 8 }}>{examTitle}</div>
            {displayScore !== null ? (
              <>
                <div style={{ fontSize: 56, fontWeight: 900, marginBottom: 4 }}>{displayScore}%</div>
                <div style={{ fontSize: 13, opacity: 0.8 }}>{correctCount} correct · {objQuestions.length - correctCount} incorrect · {objQuestions.length} objective questions</div>
                {questions.filter(q => q.type === 'sa' || q.type === 'essay').length > 0 && (
                  <div style={{ fontSize: 12, opacity: 0.7, marginTop: 6 }}>{questions.filter(q => q.type === 'sa' || q.type === 'essay').length} open-ended questions — review below</div>
                )}
              </>
            ) : (
              <>
                <div style={{ fontSize: 28, fontWeight: 800, marginBottom: 4 }}>Exam Complete</div>
                <div style={{ fontSize: 13, opacity: 0.8 }}>Review your responses below</div>
              </>
            )}
          </div>

          {/* Retake options */}
          {(() => {
            const missedCount = questions.filter((q, i) => {
              if (q.type !== 'mc' && q.type !== 'tf') return false;
              return (responses[i] || '') !== q.answer;
            }).length;
            return missedCount > 0 ? (
              <div style={{ background: '#FDF2F2', border: '1.5px solid #C4787840', borderRadius: 14, padding: '14px 16px', marginBottom: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 800, color: '#C47878', marginBottom: 2 }}>{missedCount} question{missedCount !== 1 ? 's' : ''} missed</div>
                  <div style={{ fontSize: 11, color: '#9E9BB0' }}>Drill just the ones you got wrong — shuffled.</div>
                </div>
                <button onClick={() => retryMissed()} disabled={retryMissedLoading} style={{ padding: '10px 18px', borderRadius: 999, border: 'none', background: '#C47878', color: 'white', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-jakarta)', flexShrink: 0, opacity: retryMissedLoading ? 0.6 : 1 }}>
                  {retryMissedLoading ? 'Loading...' : 'Retry Missed'}
                </button>
              </div>
            ) : null;
          })()}
          <div style={{ display: 'flex', gap: 10, marginBottom: 24 }}>
            <button onClick={() => retakeExam()} style={{ flex: 1, padding: '12px', borderRadius: 12, border: '1.5px solid #E8E5F0', background: '#F3F1EC', color: '#6B6880', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-jakarta)' }}>Clear & Retake</button>
            <button onClick={() => setScreen('history')} style={{ flex: 1, padding: '12px', borderRadius: 12, border: 'none', background: 'var(--accent-gradient)', color: 'white', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-jakarta)' }}>My Exams</button>
          </div>

          {/* Answer key */}
          <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: 2.5, textTransform: 'uppercase', color: '#C4C1D4', marginBottom: 14 }}>Answer Key</div>
<div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {questions.map((q, i) => {
              const userResp = responses[i] || '';
              const isReviewed = reviewed.has(i);
              const showExp = showExplanation.has(i);
              let isCorrect: boolean | null = null;
              if (q.type === 'mc' || q.type === 'tf') isCorrect = userResp === q.answer;
              return (
                <div key={i} style={{ background: '#FFFFFF', border: `1.5px solid ${isCorrect === true ? '#5FAD8E40' : isCorrect === false ? '#C47878' + '40' : '#E8E5F0'}`, borderRadius: 18, padding: '20px 22px', boxShadow: '0 1px 6px rgba(29,27,38,0.06)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                    <div style={{ width: 28, height: 28, borderRadius: 8, background: isCorrect === true ? '#EDF7F2' : isCorrect === false ? '#FDF2F2' : '#F3F1EC', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <span style={{ fontSize: 11, fontWeight: 800, color: isCorrect === true ? '#5FAD8E' : isCorrect === false ? '#C47878' : '#9E9BB0' }}>
                        {isCorrect === true ? '✓' : isCorrect === false ? '✗' : i + 1}
                      </span>
                    </div>
                    <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1.5, textTransform: 'uppercase' as const, color: '#C4C1D4' }}>
                      {q.type === 'mc' ? 'Multiple Choice' : q.type === 'tf' ? 'True / False' : q.type === 'sa' ? 'Short Answer' : 'Essay'}
                    </span>
                    <div style={{ marginLeft: 'auto' }}>
                      <div onClick={() => setReviewed(r => { const n = new Set(r); n.has(i) ? n.delete(i) : n.add(i); return n; })} style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                        <div style={{ width: 16, height: 16, borderRadius: 4, border: `2px solid ${isReviewed ? color : '#C4C1D4'}`, background: isReviewed ? color : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                          {isReviewed && <span style={{ color: 'white', fontSize: 9 }}>✓</span>}
                        </div>
                        <span style={{ fontSize: 11, fontWeight: 700, color: isReviewed ? color : '#9E9BB0' }}>Reviewed</span>
                      </div>
                    </div>
                  </div>

                  <div style={{ fontSize: 14, fontWeight: 600, lineHeight: 1.6, color: '#1D1B26', marginBottom: 14 }}><RichText text={q.question} /></div>

                  {/* User response */}
                  {userResp && (
                    <div style={{ background: '#F3F1EC', borderRadius: 10, padding: '10px 14px', marginBottom: 10 }}>
                      <div style={{ fontSize: 9, fontWeight: 700, letterSpacing: 1.5, textTransform: 'uppercase' as const, color: '#9E9BB0', marginBottom: 4 }}>Your Answer</div>
                      <div style={{ fontSize: 13, color: '#1D1B26', lineHeight: 1.5 }}>{userResp}</div>
                    </div>
                  )}
                  {!userResp && (
                    <div style={{ background: '#F3F1EC', borderRadius: 10, padding: '10px 14px', marginBottom: 10 }}>
                      <div style={{ fontSize: 12, color: '#C4C1D4', fontStyle: 'italic' }}>No answer provided</div>
                    </div>
                  )}

                  {/* Correct answer for MC/TF */}
                  {(q.type === 'mc' || q.type === 'tf') && (
                    <div style={{ background: '#EDF7F2', border: '1.5px solid #5FAD8E40', borderRadius: 10, padding: '10px 14px', marginBottom: 10 }}>
                      <div style={{ fontSize: 9, fontWeight: 700, letterSpacing: 1.5, textTransform: 'uppercase' as const, color: '#5FAD8E', marginBottom: 4 }}>Correct Answer</div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: '#1D1B26' }}>
                        <RichText text={q.type === 'mc' ? `${q.answer} — ${(q as MCQuestion).options[q.answer as keyof MCQuestion['options']]}` : q.answer} />
                      </div>
                    </div>
                  )}

                  {/* Show explanation toggle for MC/TF */}
                  {(q.type === 'mc' || q.type === 'tf') && (
                    <div>
                      <QuestionNotes source={q.source} flag={q.flag} />
                      <button onClick={() => setShowExplanation(s => { const n = new Set(s); n.has(i) ? n.delete(i) : n.add(i); return n; })} style={{ fontSize: 12, fontWeight: 700, color: color, background: light, border: 'none', borderRadius: 8, padding: '7px 14px', cursor: 'pointer', fontFamily: 'var(--font-jakarta)', marginBottom: showExp ? 10 : 0 }}>
                        {showExp ? 'Hide Explanation' : 'Show Explanation'}
                      </button>
                      {showExp && (
                        <div style={{ background: light, border: `1.5px solid ${alpha(color, '30')}`, borderRadius: 10, padding: '12px 14px' }}>
                          <div style={{ fontSize: 13, color: 'var(--accent-dark)', lineHeight: 1.6 }}><RichText text={(q as MCQuestion | TFQuestion).explanation} /></div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Model answer for SA/Essay */}
                  {(q.type === 'sa' || q.type === 'essay') && (
                    <div style={{ background: light, border: `1.5px solid ${alpha(color, '30')}`, borderRadius: 10, padding: '12px 14px' }}>
                      <div style={{ fontSize: 9, fontWeight: 700, letterSpacing: 1.5, textTransform: 'uppercase' as const, color, marginBottom: 6 }}>
                        {q.type === 'sa' ? 'Model Answer' : 'Key Points'}
                      </div>
                      <div style={{ fontSize: 13, color: 'var(--accent-dark)', lineHeight: 1.6 }}>
                        <RichText text={q.type === 'sa' ? (q as SAQuestion).model_answer : (q as EssayQuestion).key_points} />
                      </div>
                      <div style={{ marginTop: 10 }}><QuestionNotes source={q.source} flag={q.flag} /></div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Review schedule */}
          {!reviewScheduled && (
            <div style={{ background: light, borderRadius: 14, padding: '16px', marginTop: 24 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color, marginBottom: 10 }}>Add to review schedule?</div>
              <div onClick={() => setScheduleReview(s => !s)} style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', marginBottom: scheduleReview ? 12 : 0 }}>
                <div style={{ width: 36, height: 20, borderRadius: 999, background: scheduleReview ? color : '#E8E5F0', transition: 'background 0.2s', position: 'relative', flexShrink: 0 }}>
                  <div style={{ position: 'absolute', top: 2, left: scheduleReview ? 18 : 2, width: 16, height: 16, borderRadius: '50%', background: 'white', transition: 'left 0.2s', boxShadow: '0 1px 4px rgba(0,0,0,0.15)' }} />
                </div>
                <span style={{ fontSize: 11, fontWeight: 700, color: scheduleReview ? color : '#9E9BB0' }}>Review this exam (Day +1, +3, +7)</span>
              </div>
              {scheduleReview && (
                <button onClick={async () => {
                  const today = new Date();
                  const tasks = [1, 3, 7].map(d => { const due = new Date(today); due.setDate(today.getDate() + d); return { student_id: studentId, title: `Review: ${examTitle}`, due_date: localDateStr(due), task_type: 'review', completed: false, resource_id: examId, resource_type: 'practice_exam' }; });
                  await supabase.from('tasks').insert(tasks);
                  setReviewScheduled(true);
                }} style={{ width: '100%', padding: '10px', borderRadius: 10, border: 'none', background: color, color: 'white', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-jakarta)' }}>Confirm Schedule</button>
              )}
            </div>
          )}
          {reviewScheduled && (
            <div style={{ background: '#EDF7F2', borderRadius: 12, padding: '10px 16px', marginTop: 24 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: '#5FAD8E' }}>✅ Review sessions added to your calendar</div>
            </div>
          )}

          {/* Bottom retake */}
          <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
            <button onClick={() => retakeExam()} style={{ flex: 1, padding: '13px', borderRadius: 14, border: '1.5px solid #E8E5F0', background: '#F3F1EC', color: '#6B6880', fontSize: 13, fontWeight: 800, cursor: 'pointer', fontFamily: 'var(--font-jakarta)' }}>Clear & Retake</button>
            <button onClick={() => setScreen('history')} style={{ flex: 1, padding: '13px', borderRadius: 14, border: 'none', background: 'var(--accent-gradient)', color: 'white', fontSize: 13, fontWeight: 800, cursor: 'pointer', fontFamily: 'var(--font-jakarta)' }}>My Exams</button>
          </div>
        </main>
      )}

      <TabBar student={studentId} />
    </div>
  );
}

export default function StudentPracticeExam() {
  return (
    <Suspense fallback={<div style={{ minHeight: '100vh', background: '#FAFAF8', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#9E9BB0', fontSize: 13 }}>Loading...</div>}>
      <StudentPracticeExamInner />
    </Suspense>
  );
}