'use client';
import Link from 'next/link';
import { useState, useEffect, useRef, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import TabBar from '../../components/TabBar';
import { noTranscriptMessage, withoutTranscript } from '../../../lib/recordings';
import { supabase } from '../../../lib/supabase';
import { localDateStr } from '../../../lib/dates';
import { parseJSONArray } from '../../../lib/parseAI';
import { MoleculeStructure } from '../../components/MoleculeStructure';
import { KaTeXRenderer } from '../../components/KaTeXRenderer';
import { parseContent } from '../../../lib/parseContent';
import FolderPicker from '../../components/FolderPicker';
import { MATH_FORMAT_RULES_JSON, CLASS_RULES } from '../../../lib/prompts';
import { gradeShort } from '../../../lib/students';
import { generateChecked, contextFrom } from '../../../lib/checkedGeneration';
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
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
      <path d="M6 4h10l6 6v14a2 2 0 01-2 2H6a2 2 0 01-2-2V6a2 2 0 012-2z" stroke={c} strokeWidth="1.6" strokeLinejoin="round" fill="none"/>
      <path d="M16 4v6h6" stroke={c} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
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
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
      <path d="M3 9a2 2 0 012-2h5l2 2h11a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" stroke={c} strokeWidth="1.6" strokeLinejoin="round" fill="none"/>
    </svg>
  );
}

function IconEmptyFolder({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none">
      <path d="M4 11a2 2 0 012-2h6l3 3h14a2 2 0 012 2v12a2 2 0 01-2 2H6a2 2 0 01-2-2V11z" stroke="#C4C1D4" strokeWidth="1.6" strokeLinejoin="round" fill="none"/>
      <line x1="12" y1="20" x2="24" y2="20" stroke="#E8E5F0" strokeWidth="1.4" strokeLinecap="round"/>
      <line x1="12" y1="24" x2="19" y2="24" stroke="#E8E5F0" strokeWidth="1.4" strokeLinecap="round"/>
    </svg>
  );
}

function IconCards({ c, size = 40 }: { c: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
      <rect x="5" y="8" width="16" height="12" rx="2" stroke={c} strokeWidth="1.6" fill="none"/>
      <rect x="8" y="5" width="16" height="12" rx="2" stroke={c} strokeWidth="1.6" fill="var(--accent-light)" strokeOpacity="0.7"/>
      <line x1="11" y1="11" x2="21" y2="11" stroke={c} strokeWidth="1.2" strokeOpacity="0.5"/>
    </svg>
  );
}

function IconStack({ c, size = 14 }: { c: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
      <rect x="4" y="14" width="20" height="10" rx="2" stroke={c} strokeWidth="1.5" fill="none"/>
      <rect x="6" y="9"  width="16" height="8"  rx="2" stroke={c} strokeWidth="1.4" fill="none" opacity="0.6"/>
      <rect x="8" y="4"  width="12" height="8"  rx="2" stroke={c} strokeWidth="1.3" fill="none" opacity="0.35"/>
    </svg>
  );
}

function IconLightbulb({ c, size = 14 }: { c: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
      <path d="M14 4a8 8 0 016 13.2V19a2 2 0 01-2 2h-8a2 2 0 01-2-2v-1.8A8 8 0 0114 4z" stroke={c} strokeWidth="1.6" strokeLinejoin="round" fill="none"/>
      <line x1="10" y1="22" x2="18" y2="22" stroke={c} strokeWidth="1.4" strokeLinecap="round"/>
      <line x1="11" y1="25" x2="17" y2="25" stroke={c} strokeWidth="1.4" strokeLinecap="round"/>
      <line x1="14" y1="8" x2="14" y2="13" stroke={c} strokeWidth="1.4" strokeLinecap="round"/>
    </svg>
  );
}

function IconDone({ size = 64 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
      <circle cx="32" cy="32" r="28" stroke="var(--accent)" strokeWidth="2" fill="var(--accent-light)"/>
      <path d="M20 33l8 8 16-16" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}

type Block       = { x: number; y: number; w: number; h: number; };
type Card        = { id?: string; deck_id?: string; front: string; back: string; front_image_url?: string | null; back_image_url?: string | null; front_blocks?: Block[] | null; back_blocks?: Block[] | null; };
type Deck        = { id: string; title: string; source_files: string | null; card_count: number; created_at: string; class_name?: string | null; folder_name?: string | null; folder_id?: string | null; };
type LibResource = { id: string; file_name: string; file_type: string; storage_url: string; folder_id: string; is_old_exam?: boolean; };
type LibFolder   = { id: string; name: string; class_id: string; resources: LibResource[]; };
type LibClass         = { id: string; name: string; folders: LibFolder[]; };
type FlashcardItem    = { id: string; card_id: string; times_seen: number; times_correct: number; times_missed: number; interval_days: number; is_retired: boolean; is_flagged?: boolean; next_review?: string; };

function requeue(q: Card[], idx: number, correct: boolean): Card[] {
  const card = q[idx];
  const rest = q.filter((_, i) => i !== idx);
  if (correct) return rest;
  const pos = Math.min(3, rest.length);
  rest.splice(pos, 0, card);
  return rest;
}


function StudentFlashcardsInner() {
  const me = useStudent();
  const studentId = me.id;
  const studentName = me.name;
  const searchParams = useSearchParams();
  const folderId      = searchParams.get('folderId');
  const folderName    = searchParams.get('folderName');
  const deckIdParam   = searchParams.get('deckId');
  const weakSpotsRaw  = searchParams.get('weakSpots');
  const drillParam    = searchParams.get('drill');
  const drillFolder   = searchParams.get('drillFolder');
  const weakSpotsList: string[] = weakSpotsRaw ? (() => { try { return JSON.parse(decodeURIComponent(weakSpotsRaw)); } catch { return []; } })() : [];

  const [screen, setScreen] = useState<'decks' | 'generate' | 'study' | 'done' | 'deck-detail' | 'build'>('decks');

  const [decks,        setDecks]        = useState<Deck[]>([]);
  const [decksLoading, setDecksLoading] = useState(true);
  const [activeDeck,   setActiveDeck]   = useState<Deck | null>(null);
  const [deckCards,    setDeckCards]    = useState<Card[]>([]);
  const [deckLoading,  setDeckLoading]  = useState(false);

  const [lightboxUrl,     setLightboxUrl]     = useState<string | null>(null);
  const [lightboxBlocks,  setLightboxBlocks]  = useState<Block[]>([]);
  const [lightboxCard,    setLightboxCard]    = useState<Card | null>(null);
  const [lightboxSide,    setLightboxSide]    = useState<'front' | 'back'>('front');
  const [lightboxFlipped, setLightboxFlipped] = useState(false);
  const [blockEditor,     setBlockEditor]     = useState<{ side: 'front' | 'back'; imageUrl: string; blocks: Block[] } | null>(null);
  const [frontBlocks,     setFrontBlocks]     = useState<Block[]>([]);
  const [backBlocks,      setBackBlocks]      = useState<Block[]>([]);
  const [drawing,         setDrawing]         = useState(false);
  const [drawStart,       setDrawStart]       = useState<{ x: number; y: number } | null>(null);
  const [drawCurrent,     setDrawCurrent]     = useState<{ x: number; y: number } | null>(null);
  const blockEditorRef = useRef<HTMLDivElement>(null);
  const [showAddCard,     setShowAddCard]     = useState(false);
  const [editCardId,      setEditCardId]      = useState<string | null>(null);
  const [newFront,        setNewFront]        = useState('');
  const [newBack,         setNewBack]         = useState('');
  const [frontImageFile,  setFrontImageFile]  = useState<File | null>(null);
  const [backImageFile,   setBackImageFile]   = useState<File | null>(null);
  const [frontImageUrl,   setFrontImageUrl]   = useState<string | null>(null);
  const [backImageUrl,    setBackImageUrl]    = useState<string | null>(null);
  const [cardSaving,      setCardSaving]      = useState(false);
  const [renamingId,      setRenamingId]      = useState<string | null>(null);
  const [renameValue,     setRenameValue]     = useState('');
  const [movingId,        setMovingId]        = useState<string | null>(null);
  const [pickingFolder,   setPickingFolder]   = useState(false);
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [selectedFolderName, setSelectedFolderName] = useState<string>('');
  const [selectedClassName, setSelectedClassName] = useState<string>('');

  const [library,         setLibrary]         = useState<LibClass[]>([]);
  const [libLoading,      setLibLoading]       = useState(true);
  const [selectedIds,     setSelectedIds]      = useState<Set<string>>(new Set());
  const [expandedClasses, setExpandedClasses]  = useState<Set<string>>(new Set());
  const [expandedFolders, setExpandedFolders]  = useState<Set<string>>(new Set());
  const [newFiles,        setNewFiles]         = useState<File[]>([]);
  const [newFileNames,    setNewFileNames]      = useState<Record<number, string>>({});
  const [fileInputRef,    setFileInputRef]     = useState<HTMLInputElement | null>(null);

  const [buildDeckName,   setBuildDeckName]    = useState('');
  const [buildCards,      setBuildCards]       = useState<{ front: string; back: string }[]>([{ front: '', back: '' }]);
  const [buildFolderId,   setBuildFolderId]    = useState<string | null>(null);
  const [buildFolderName, setBuildFolderName]  = useState('');
  const [buildClassName,  setBuildClassName]   = useState('');
  const [buildPickingFolder, setBuildPickingFolder] = useState(false);
  const [bulkImportText,  setBulkImportText]   = useState('');
  const [showBulkImport,  setShowBulkImport]   = useState(false);
  const [buildSaving,     setBuildSaving]      = useState(false);

  const [topic,              setTopic]              = useState('');
  const [count,              setCount]              = useState(15);
  const [autoCount,          setAutoCount]          = useState(false);
  const [mode,               setMode]               = useState<'basic' | 'smart'>('smart');
  const [customInstructions, setCustomInstructions] = useState('');
  const [chemMode,           setChemMode]           = useState(false);

  const [loading,     setLoading]     = useState(false);
  const [saving,      setSaving]      = useState(false);
  const [error,       setError]       = useState('');
  const [stage, setStage] = useState('');
  const [qcNote, setQcNote] = useState('');
  const classMetaAsk = useRef(0);
  const [classMeta, setClassMeta] = useState<{ className: string; professor: string; notes: string; folderName: string; examDate: string | null; studentName: string; studentGrade: string; studentTrack: string; studentSchool: string; studentProgram: string; studentGradYear: string; generationProfile: string; } | null>(null);
  const [cards,       setCards]       = useState<Card[]>([]);
  const [queue,       setQueue]       = useState<Card[]>([]);
  const [qi,          setQi]          = useState(0);
  const [flipped,     setFlipped]     = useState(false);
  const [ratings,     setRatings]     = useState<Record<number, number>>({});
  const [deckName,    setDeckName]    = useState('');
  const [showSave,    setShowSave]    = useState(false);
  const [saved,       setSaved]       = useState(false);
  const [savedDeckId,     setSavedDeckId]     = useState<string | null>(null);
  const [scheduleReview,  setScheduleReview]  = useState(false);
  const [flashcardItems,  setFlashcardItems]  = useState<Record<string, FlashcardItem>>({});
  const [deckExamDate,    setDeckExamDate]    = useState<string | null>(null);
  const [deckIsRetired,   setDeckIsRetired]   = useState(false);
  const [flaggedCards,    setFlaggedCards]    = useState<Set<string>>(new Set());
  const [studyMode,       setStudyMode]       = useState<'due' | 'full'>('full');
  const [dueCount,        setDueCount]        = useState<number>(0);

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

  // ── Weak-spot drill: only the cards this student keeps missing (seen 3+ times, missed 40%+), worst first. No AI involved. ──
  const [weakCount, setWeakCount] = useState(0);
  const [drilling,  setDrilling]  = useState(false);
  const [drillNote, setDrillNote] = useState('');
  const findWeakCards = async (onlyFolder?: string | null): Promise<Card[]> => {
    let deckQuery = supabase.from('flashcard_decks').select('id').eq('student_id', studentId);
    if (onlyFolder) deckQuery = deckQuery.eq('folder_id', onlyFolder);
    const { data: deckRows } = await deckQuery;
    const deckIds = (deckRows || []).map(d => d.id);
    if (deckIds.length === 0) return [];
    const { data: items } = await supabase.from('flashcard_items').select('*').eq('student_id', studentId).in('deck_id', deckIds).gte('times_seen', 3).eq('is_retired', false);
    const weak = ((items || []) as (FlashcardItem & { deck_id: string })[]).filter(it => it.times_missed / it.times_seen >= 0.4).sort((a, b) => b.times_missed / b.times_seen - a.times_missed / a.times_seen).slice(0, 30);
    if (weak.length === 0) return [];
    const { data: cardRows } = await supabase.from('flashcard_cards').select('*').in('id', weak.map(w => w.card_id));
    const byId = new Map((cardRows || []).map((c: Card) => [c.id, c]));
    const itemMap: Record<string, FlashcardItem> = {};
    weak.forEach(w => { itemMap[w.card_id] = w; });
    setFlashcardItems(itemMap);
    return weak.map(w => byId.get(w.card_id)).filter((c): c is Card => !!c);
  };
  const startDrill = async (onlyFolder?: string | null) => {
    setDrillNote('');
    const weak = await findWeakCards(onlyFolder);
    if (weak.length === 0) { setDrillNote('No weak spots right now. Cards land here once you have seen them a few times and keep missing them.'); setScreen('decks'); return; }
    setQcNote(''); setActiveDeck(null); setSavedDeckId(null); setSaved(true); setShowSave(false); setStudyMode('full'); setDeckIsRetired(false); setDeckExamDate(null);
    setCards(weak); setQueue([...weak]); setQi(0); setFlipped(false); setRatings({}); setDrilling(true); setScreen('study');
  };
  useEffect(() => {
    if (drillParam === 'weak') { startDrill(drillFolder); return; }
    supabase.rpc('study_plan_decks', { p_student: studentId, p_day_start: new Date().toISOString() }, { get: true })
      .then(({ data }) => { if (Array.isArray(data)) setWeakCount(data.reduce((n: number, d: { weak: number }) => n + (Number(d.weak) || 0), 0)); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drillParam, drillFolder]);

  useEffect(() => { loadDecks(); loadLibrary(); }, []);
  useEffect(() => { if (folderId) { setScreen('generate'); fetchClassMeta(folderId); } }, [folderId]);
  useEffect(() => {
    if (deckIdParam) {
      const loadDeck = async () => {
        const { data: deck } = await supabase.from('flashcard_decks').select('*').eq('id', deckIdParam).single();
        if (deck) {
          const { data: cards } = await supabase.from('flashcard_cards').select('*').eq('deck_id', deckIdParam).order('position', { ascending: true });
          if (cards && cards.length > 0) studyDeck(deck, cards);
        }
      };
      loadDeck();
    }
  }, [deckIdParam]);

  const loadDecks = async () => {
    setDecksLoading(true);
    const { data } = await supabase.from('flashcard_decks').select('*').eq('student_id', studentId).order('created_at', { ascending: false });
    if (data) {
      const folderIds = data.map(d => d.folder_id).filter(Boolean);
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
      setDecks(data.map(d => ({
        ...d,
        folder_name: d.folder_id ? folderMap[d.folder_id]?.name : undefined,
        class_name:  d.folder_id ? classMap[folderMap[d.folder_id]?.class_id] : undefined,
      })));
    }
    setDecksLoading(false);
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
      if (folder) {
        setExpandedClasses(new Set([folder.class_id]));
        setExpandedFolders(new Set([folderId]));
        setSelectedIds(new Set());
        if (folderName) setTopic(folderName);
      }
    }
    setLibLoading(false);
  };

  const openDeck = async (deck: Deck) => {
    setActiveDeck(deck);
    setDeckLoading(true);
    setScreen('deck-detail');
    const { data } = await supabase.from('flashcard_cards').select('*').eq('deck_id', deck.id).order('position', { ascending: true });
    if (data) {
      setDeckCards(data);
      const cardIds = data.map((c: any) => c.id).filter(Boolean);
      if (cardIds.length > 0) {
        const { data: items } = await supabase.from('flashcard_items').select('*').in('card_id', cardIds).eq('student_id', studentId);
        const itemMap: Record<string, FlashcardItem> = {};
        (items || []).forEach((item: FlashcardItem) => { itemMap[item.card_id] = item; });
        setFlashcardItems(itemMap);
        const now = new Date();
        const due = data.filter((c: any) => {
          const item = itemMap[c.id];
          if (!item) return true;
          if (item.is_retired) return false;   // "Mark as Mastered" -> spaced repetition stops
          if (!item.next_review) return true;
          return new Date(item.next_review) <= now;
        });
        setDueCount(due.length);
      } else {
        setDueCount(0);
      }
    }
    setDeckLoading(false);
  };

  const studyDeck = async (deck: Deck, cards: Card[], dueOnly: boolean = false) => {
    setQcNote(''); setDrilling(false);
    setCards(cards); setQi(0); setFlipped(false); setRatings({});
    setSaved(true); setSavedDeckId(deck.id); setShowSave(false);
    setStudyMode(dueOnly ? 'due' : 'full');

    // Check exam date for retirement
    let isRetired = false;
    let examDate: string | null = null;
    if (deck.folder_id) {
      const { data: folder } = await supabase.from('exam_folders').select('exam_date').eq('id', deck.folder_id).single();
      if (folder?.exam_date) {
        examDate = folder.exam_date;
        isRetired = new Date(folder.exam_date + 'T00:00:00') < new Date(new Date().toDateString());
      }
    }
    setDeckExamDate(examDate);
    setDeckIsRetired(isRetired);

    // Load existing flashcard_items for this deck
    const cardIds = cards.map(c => c.id).filter(Boolean);
    const itemMap: Record<string, FlashcardItem> = {};
    if (cardIds.length > 0) {
      const { data: items } = await supabase.from('flashcard_items').select('*').in('card_id', cardIds).eq('student_id', studentId);
      if (items) {
        items.forEach(item => { itemMap[item.card_id] = item; });
        setFlashcardItems(itemMap);
      }
    }

    // Calculate due cards
    const now = new Date();
    const dueCards = cards.filter(c => {
      if (!c.id) return true;
      const item = itemMap[c.id];
      if (!item) return true;
      if (item.is_retired) return false;   // "Mark as Mastered" -> spaced repetition stops
      if (!item.next_review) return true;
      return new Date(item.next_review) <= now;
    });
    setDueCount(dueCards.length);

    // Build smart queue: prioritize missed cards, skip retired
    const cardsToStudy = dueOnly ? dueCards : cards;
    if (!isRetired) {
      const sorted = [...cardsToStudy].sort((a, b) => {
        const aItem = a.id ? itemMap[a.id] : null;
        const bItem = b.id ? itemMap[b.id] : null;
        const aMissRate = aItem && aItem.times_seen > 0 ? aItem.times_missed / aItem.times_seen : 0.5;
        const bMissRate = bItem && bItem.times_seen > 0 ? bItem.times_missed / bItem.times_seen : 0.5;
        return bMissRate - aMissRate;
      });
      setQueue(sorted);
    } else {
      setQueue([...cardsToStudy]);
    }

    setScreen('study');
  };

  const recordRating = async (cardId: string, deckId: string, correct: boolean) => {
    const existing = flashcardItems[cardId];
    const now = new Date().toISOString();
    if (existing) {
      const newInterval = correct ? Math.min(existing.interval_days * 2, 365) : 1;
      const nextReview = new Date(); nextReview.setDate(nextReview.getDate() + newInterval); nextReview.setHours(0, 0, 0, 0);
      const updated = { ...existing, times_seen: existing.times_seen + 1, times_correct: correct ? existing.times_correct + 1 : existing.times_correct, times_missed: correct ? existing.times_missed : existing.times_missed + 1, last_seen: now, next_review: nextReview.toISOString(), interval_days: newInterval };
      setFlashcardItems(prev => ({ ...prev, [cardId]: updated }));
      await supabase.from('flashcard_items').update({ times_seen: updated.times_seen, times_correct: updated.times_correct, times_missed: updated.times_missed, last_seen: now, next_review: updated.next_review, interval_days: newInterval }).eq('id', existing.id);
    } else {
      const newInterval = correct ? 2 : 1;
      const nextReview = new Date(); nextReview.setDate(nextReview.getDate() + newInterval); nextReview.setHours(0, 0, 0, 0);
      const { data } = await supabase.from('flashcard_items').insert({ card_id: cardId, deck_id: deckId, student_id: studentId, times_seen: 1, times_correct: correct ? 1 : 0, times_missed: correct ? 0 : 1, last_seen: now, next_review: nextReview.toISOString(), interval_days: newInterval, is_retired: false }).select().single();
      if (data) setFlashcardItems(prev => ({ ...prev, [cardId]: data }));
    }
  };

  const flagCard = async (cardId: string) => {
    const isFlagged = flaggedCards.has(cardId);
    const newFlagged = new Set(flaggedCards);
    if (isFlagged) { newFlagged.delete(cardId); } else { newFlagged.add(cardId); }
    setFlaggedCards(newFlagged);
    const existing = flashcardItems[cardId];
    if (existing) {
      await supabase.from('flashcard_items').update({ is_flagged: !isFlagged }).eq('id', existing.id);
    }
  };

  const markAsMastered = async (deckId: string, deckCards: Card[]) => {
    if (!confirm('Mark this deck as mastered? Spaced repetition will stop for these cards.')) return;
    const cardIds = deckCards.map(c => c.id).filter(Boolean);
    await supabase.from('flashcard_items').update({ is_retired: true }).in('card_id', cardIds).eq('student_id', studentId);
    setDeckIsRetired(true);
  };

  const renameDeck = async (deckId: string, title: string) => {
    await supabase.from('flashcard_decks').update({ title: title.trim() }).eq('id', deckId);
    setDecks(prev => prev.map(d => d.id === deckId ? { ...d, title: title.trim() } : d));
    setRenamingId(null);
  };

  const deleteDeck = async (deckId: string) => {
    // Clear the deck's cards, study history and scheduled reviews first so nothing is left behind (and the dashboard
    // doesn't keep nagging about a deck that's gone).
    await supabase.from('flashcard_items').delete().eq('deck_id', deckId);
    await supabase.from('flashcard_cards').delete().eq('deck_id', deckId);
    await supabase.from('tasks').delete().eq('resource_id', deckId).eq('resource_type', 'flashcard_deck');
    const { error: deckError } = await supabase.from('flashcard_decks').delete().eq('id', deckId);
    if (deckError) { console.error('Deck delete failed:', deckError.message); return; }
    setDecks(prev => prev.filter(d => d.id !== deckId));
    if (activeDeck?.id === deckId) setScreen('decks');
  };

  const compressImage = async (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const img = new window.Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        const maxDim = 800;
        let w = img.width, h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) { h = Math.round(h * maxDim / w); w = maxDim; }
          else { w = Math.round(w * maxDim / h); h = maxDim; }
        }
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) { reject(new Error('Canvas failed')); return; }
        ctx.drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        resolve(canvas.toDataURL('image/jpeg', 0.7));
      };
      img.onerror = reject;
      img.src = url;
    });
  };

  const uploadCardImage = async (file: File, cardId: string, side: 'front' | 'back'): Promise<string | null> => {
    try {
      const compressed = await compressImage(file);
      const base64 = compressed.split(',')[1];
      const byteArray = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
      const blob = new Blob([byteArray], { type: 'image/jpeg' });
      const path = `${studentId}/${cardId}_${side}.jpg`;
      const { error } = await supabase.storage.from('card-images').upload(path, blob, { upsert: true, contentType: 'image/jpeg' });
      if (error) return null;
      const { data } = supabase.storage.from('card-images').getPublicUrl(path);
      return data.publicUrl;
    } catch { return null; }
  };

  const saveCard = async () => {
    if ((!newFront.trim() && !frontImageFile && !frontImageUrl) || (!newBack.trim() && !backImageFile && !backImageUrl) || !activeDeck) return;
    setCardSaving(true);
    if (editCardId) {
      let newFrontUrl = frontImageUrl;
      let newBackUrl  = backImageUrl;
      if (frontImageFile) newFrontUrl = await uploadCardImage(frontImageFile, editCardId, 'front');
      if (backImageFile)  newBackUrl  = await uploadCardImage(backImageFile,  editCardId, 'back');
      await supabase.from('flashcard_cards').update({ front: newFront.trim(), back: newBack.trim(), front_image_url: newFrontUrl, back_image_url: newBackUrl, front_blocks: frontBlocks.length > 0 ? frontBlocks : null, back_blocks: backBlocks.length > 0 ? backBlocks : null }).eq('id', editCardId);
      setDeckCards(prev => prev.map(c => c.id === editCardId ? { ...c, front: newFront.trim(), back: newBack.trim(), front_image_url: newFrontUrl, back_image_url: newBackUrl, front_blocks: frontBlocks, back_blocks: backBlocks } : c));
    } else {
      const { data } = await supabase.from('flashcard_cards').insert({ deck_id: activeDeck.id, front: newFront.trim(), back: newBack.trim(), front_image_url: null, back_image_url: null, front_blocks: null, back_blocks: null, position: deckCards.length }).select().single();
      if (data) {
        let newFrontUrl = null;
        let newBackUrl  = null;
        if (frontImageFile) newFrontUrl = await uploadCardImage(frontImageFile, data.id, 'front');
        if (backImageFile)  newBackUrl  = await uploadCardImage(backImageFile,  data.id, 'back');
        if (newFrontUrl || newBackUrl || frontBlocks.length > 0 || backBlocks.length > 0) {
          await supabase.from('flashcard_cards').update({ front_image_url: newFrontUrl, back_image_url: newBackUrl, front_blocks: frontBlocks.length > 0 ? frontBlocks : null, back_blocks: backBlocks.length > 0 ? backBlocks : null }).eq('id', data.id);
        }
        setDeckCards(prev => [...prev, { ...data, front_image_url: newFrontUrl, back_image_url: newBackUrl, front_blocks: frontBlocks, back_blocks: backBlocks }]);
        await supabase.from('flashcard_decks').update({ card_count: deckCards.length + 1 }).eq('id', activeDeck.id);
        setDecks(prev => prev.map(d => d.id === activeDeck.id ? { ...d, card_count: deckCards.length + 1 } : d));
      }
    }
    setNewFront(''); setNewBack(''); setFrontImageFile(null); setBackImageFile(null); setFrontImageUrl(null); setBackImageUrl(null); setFrontBlocks([]); setBackBlocks([]); setEditCardId(null); setShowAddCard(false);
    setCardSaving(false);
  };

  const deleteCard = async (cardId: string) => {
    await supabase.from('flashcard_cards').delete().eq('id', cardId);
    const updated = deckCards.filter(c => c.id !== cardId);
    setDeckCards(updated);
    if (activeDeck) {
      await supabase.from('flashcard_decks').update({ card_count: updated.length }).eq('id', activeDeck.id);
      setDecks(prev => prev.map(d => d.id === activeDeck.id ? { ...d, card_count: updated.length } : d));
    }
  };

  const startEdit = (card: Card) => {
    setEditCardId(card.id || null);
    setNewFront(card.front);
    setNewBack(card.back);
    setFrontImageUrl(card.front_image_url || null);
    setBackImageUrl(card.back_image_url || null);
    setFrontImageFile(null);
    setBackImageFile(null);
    setFrontBlocks(card.front_blocks || []);
    setBackBlocks(card.back_blocks || []);
    setShowAddCard(true);
  };

  const getRelativePos = (clientX: number, clientY: number) => {
    if (!blockEditorRef.current) return { x: 0, y: 0 };
    const rect = blockEditorRef.current.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100)),
      y: Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100)),
    };
  };

  const getDrawRect = (start: { x: number; y: number }, current: { x: number; y: number }): Block => ({
    x: Math.min(start.x, current.x),
    y: Math.min(start.y, current.y),
    w: Math.abs(current.x - start.x),
    h: Math.abs(current.y - start.y),
  });

  const handleBlockMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    const pos = getRelativePos(e.clientX, e.clientY);
    setDrawing(true); setDrawStart(pos); setDrawCurrent(pos);
  };

  const handleBlockMouseMove = (e: React.MouseEvent) => {
    if (!drawing) return;
    setDrawCurrent(getRelativePos(e.clientX, e.clientY));
  };

  const handleBlockMouseUp = () => {
    if (!drawing || !drawStart || !drawCurrent) { setDrawing(false); return; }
    const rect = getDrawRect(drawStart, drawCurrent);
    if (rect.w > 1 && rect.h > 1) {
      setBlockEditor(prev => prev ? { ...prev, blocks: [...prev.blocks, rect] } : null);
    }
    setDrawing(false); setDrawStart(null); setDrawCurrent(null);
  };

  const handleBlockTouchStart = (e: React.TouchEvent) => {
    e.preventDefault();
    const t = e.touches[0];
    const pos = getRelativePos(t.clientX, t.clientY);
    setDrawing(true); setDrawStart(pos); setDrawCurrent(pos);
  };

  const handleBlockTouchMove = (e: React.TouchEvent) => {
    if (!drawing) return;
    const t = e.touches[0];
    setDrawCurrent(getRelativePos(t.clientX, t.clientY));
  };

  const toggleResource = (id: string) => setSelectedIds(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const toggleFolder   = (folder: LibFolder) => { const ids = folder.resources.map(r => r.id); const allSel = ids.length > 0 && ids.every(id => selectedIds.has(id)); setSelectedIds(prev => { const n = new Set(prev); allSel ? ids.forEach(id => n.delete(id)) : ids.forEach(id => n.add(id)); return n; }); };
  const toggleClass    = (cls: LibClass)    => { const ids = cls.folders.flatMap(f => f.resources.map(r => r.id)); const allSel = ids.length > 0 && ids.every(id => selectedIds.has(id)); setSelectedIds(prev => { const n = new Set(prev); allSel ? ids.forEach(id => n.delete(id)) : ids.forEach(id => n.add(id)); return n; }); };
  const handleNewFileInput = (e: React.ChangeEvent<HTMLInputElement>) => { const imageExts = ['.jpg', '.jpeg', '.png', '.heic', '.heif', '.webp', '.gif']; const selected = Array.from(e.target.files || []).filter(f => f.type === 'application/pdf' || ['.pdf', '.pptx', '.ppt', '.docx', '.doc', ...imageExts].some(ext => f.name.toLowerCase().endsWith(ext))); setNewFiles(prev => [...prev, ...selected]); e.target.value = ''; };

  const totalSelected = selectedIds.size + newFiles.length;
  const canGenerate   = totalSelected > 0 || topic.trim().length > 0;

  const generate = async () => {
    if (!canGenerate) return;
    setLoading(true); setError(''); setStage(''); setQcNote('');
    try {
      const allResources = library.flatMap(c => c.folders.flatMap(f => f.resources));
      const selectedResources = allResources.filter(r => selectedIds.has(r.id));

      // Fetch transcripts from selected folders
      const selectedResourceIds = selectedResources.map(r => r.id);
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

      const unheard = withoutTranscript(selectedResources, transcripts);
      if (unheard.length > 0) { setError(noTranscriptMessage(unheard)); return; }

      // Library files are fetched by the server straight from storage (no download + re-upload through the browser,
      // which also avoids the ~4.5 MB request-size cap). Name-only stand-ins keep the file counts and labels below working.
      const storedResources = selectedResources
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
      const countPhrase = autoCount
        ? 'as many flashcards as needed to comprehensively cover all key concepts (determine the ideal number yourself)'
        : `${count} flashcards`;
      const studentCtx = classMeta
      ? `You are building flashcards for ${classMeta.studentName}. Calibrate depth and vocabulary to match the level of the uploaded materials.${classMeta.generationProfile ? ` Additional context: ${classMeta.generationProfile}` : ''}`
      : `You are building flashcards. Calibrate depth and vocabulary to match the level of the uploaded materials.`;
      const classCtx   = classMeta
        ? `Class: ${classMeta.className}. Exam: ${classMeta.folderName}. Professor: ${classMeta.professor || 'unknown'}.${classMeta.notes ? ` Professor notes: "${classMeta.notes}"` : ''}`
        : '';
      const goalCtx = classMeta
        ? `Your ONLY goal is to help ${classMeta.studentName} earn an A on ${classMeta.folderName}${classMeta.professor ? ` with ${classMeta.professor}` : ''} in ${classMeta.className}. Think exactly like this professor: what concepts do they emphasize, what will they test. STRICT RULES: (1) Every card must be based strictly on the uploaded materials — no outside knowledge, no career framing. (2) If a concept appears across multiple sources, prioritize it — it is high-yield and likely tested.`
        : `Your ONLY goal is exam preparation. STRICT RULES: (1) Every card must come strictly from the uploaded materials — no outside knowledge. (2) If a concept appears across multiple sources, prioritize it as high-yield.`;
      const chemInject = chemMode
        ? ' CHEMISTRY MODE — For common, stable molecules only (not reaction intermediates or charged species), include their SMILES string formatted exactly as [SMILES: xxx | Molecule Name] at the END of the answer text, after the explanation. Always include the molecule name after the pipe character. Only use SMILES for simple recognizable molecules like reactants and products. Use standard neutral SMILES notation only. Keep card text concise — one clear concept per card.'
        : '';
      const weakSpotsInject = weakSpotsList.length > 0
        ? ` PRIORITY FOCUS — These are ${studentName}'s confirmed weak spots from prior study sessions: ${weakSpotsList.map((w, i) => `${i + 1}. ${w}`).join('; ')}. Generate at least half of the flashcards targeting these specific concepts. Phrase them differently from how they were previously seen to reinforce learning from a new angle.`
        : '';
      const baseInstruction = totalSelected > 1
        ? `You are Ascend, an expert flashcard generator. ${studentCtx} ${classCtx}\n\n${goalCtx}\n\nAnalyze these ${allFiles.length} documents and identify the highest-yield concepts — topics that appear repeatedly, are emphasized, or are most likely to be tested. Generate ${countPhrase} focused strictly on these high-yield concepts. Do not go deeper than what the professor's materials cover.${topic.trim() ? ` Additional focus: ${topic.trim()}.` : ''}${weakSpotsInject}`
        : `You are Ascend, an expert flashcard generator. ${studentCtx} ${classCtx}\n\n${goalCtx}\n\nGenerate ${countPhrase}${topic.trim() ? ` focused on: ${topic.trim()}` : ' from the uploaded material'}. Focus only on the most testable concepts from what was actually taught. Do not expand beyond the scope of the provided material.${weakSpotsInject}`;
      const custom = customInstructions.trim() ? ` Additional instructions: ${customInstructions.trim()}` : '';
      const prompt = baseInstruction + custom + chemInject + CLASS_RULES + MATH_FORMAT_RULES_JSON + ' Return ONLY a JSON array with no markdown, no backticks, no explanation. Format: [{"front":"question","back":"answer"}]';
      const formData = new FormData();
      renamedFiles.forEach(f => formData.append('files', f)); formData.append('resources', JSON.stringify(storedResources));
      formData.append('student', studentId);
      formData.append('prompt', prompt);
      formData.append('type', 'flashcards');
      if (transcripts.length > 0) formData.append('transcripts', JSON.stringify(transcripts));
      const checked = await generateChecked({ kind: 'flashcards', formData, onStage: setStage, target: autoCount ? undefined : count, context: contextFrom(classMeta) });
      setQcNote(checked.report.summary);
      const parsed = parseJSONArray<Card>(checked.text);
      setCards(parsed); setQueue([...parsed]); setQi(0); setFlipped(false); setRatings({}); setDrilling(false);
      setSaved(false); setSavedDeckId(null); setShowSave(true);
      if (!deckName) setDeckName(topic.trim() || (newFiles[0]?.name.replace('.pdf', '')) || 'New Deck');
      setScreen('study');
    } catch { setError('Could not generate flashcards. Please try again.'); }
    finally { setLoading(false); }
  };

  const saveDeck = async () => {
    if (!deckName.trim() || saved) return;
    setSaving(true); setError('');
    try {
      const { data: deck, error: deckError } = await supabase.from('flashcard_decks').insert({ student_id: studentId, title: deckName.trim(), card_count: cards.length, folder_id: selectedFolderId || folderId || null, source_resource_ids: [...selectedIds] }).select().single();
      if (deckError || !deck) throw new Error(deckError?.message || 'Deck not saved');
      {
        const { data: rows, error: cardsError } = await supabase.from('flashcard_cards').insert(cards.map((c, i) => ({ deck_id: deck.id, front: c.front, back: c.back, position: i, topic: (c as { topic?: string }).topic || null }))).select('id, position');
        if (cardsError || !rows) { await supabase.from('flashcard_decks').delete().eq('id', deck.id); throw new Error(cardsError?.message || 'Cards not saved'); }   // no empty deck left behind
        setSavedDeckId(deck.id);
        // The cards on screen take on their saved ids, so studying them counts from now on, and so do ratings already given.
        const idAt = new Map(rows.map(r => [r.position as number, r.id as string]));
        const savedAs = new Map(cards.map((c, i) => [c, { ...c, id: idAt.get(i), deck_id: deck.id } as Card]));
        setCards(prev => prev.map(c => savedAs.get(c) ?? c)); setQueue(prev => prev.map(c => savedAs.get(c) ?? c));
        Object.entries(ratings).forEach(([i, r]) => { const id = idAt.get(Number(i)); if (id) recordRating(id, deck.id, r === 1); });
        setDecks(prev => [deck, ...prev]);
        if (scheduleReview) {
          const today = new Date();
          const reviewDays = [1, 3, 7];
          const reviewTasks = reviewDays.map(d => {
            const due = new Date(today);
            due.setDate(today.getDate() + d);
            return { student_id: studentId, title: `Review: ${deckName.trim()} flashcards`, due_date: localDateStr(due), task_type: 'review', completed: false, resource_id: deck.id, resource_type: 'flashcard_deck' };
          });
          await supabase.from('tasks').insert(reviewTasks);
        }
        setSaved(true); setShowSave(false);
      }
    } catch (e) { console.error('Deck save failed:', e); setError('Your deck is not saved yet. Check your connection and tap Save Deck again.'); }
    finally { setSaving(false); }
  };

  const saveBuildDeck = async () => {
    if (!buildDeckName.trim() || buildCards.filter(c => c.front.trim() || c.back.trim()).length === 0) return;
    setBuildSaving(true);
    try {
      const validCards = buildCards.filter(c => c.front.trim() || c.back.trim());
      const { data: deck } = await supabase.from('flashcard_decks').insert({ student_id: studentId, title: buildDeckName.trim(), card_count: validCards.length, folder_id: buildFolderId || null }).select().single();
      if (deck) {
        await supabase.from('flashcard_cards').insert(validCards.map((c, i) => ({ deck_id: deck.id, front: c.front.trim(), back: c.back.trim(), position: i })));
        setDecks(prev => [{ ...deck }, ...prev]);
        setBuildDeckName(''); setBuildCards([{ front: '', back: '' }]); setBuildFolderId(null); setBuildFolderName(''); setBuildClassName(''); setBulkImportText(''); setShowBulkImport(false);
        setScreen('decks');
      }
    } catch { }
    finally { setBuildSaving(false); }
  };

  const parseBulkImport = () => {
    if (!bulkImportText.trim()) return;
    const lines = bulkImportText.split('\n').filter(l => l.trim());
    const parsed = lines.map(line => {
      const sep = line.includes('|') ? '|' : line.includes('\t') ? '\t' : ',';
      const parts = line.split(sep);
      return { front: (parts[0] || '').trim(), back: (parts[1] || '').trim() };
    }).filter(c => c.front || c.back);
    if (parsed.length > 0) {
      setBuildCards(prev => {
        const existing = prev.filter(c => c.front.trim() || c.back.trim());
        return [...existing, ...parsed, { front: '', back: '' }];
      });
      setBulkImportText('');
      setShowBulkImport(false);
    }
  };

  const next    = () => { setFlipped(false); const isLast = mode === 'smart' ? qi + 1 >= queue.length : qi + 1 >= cards.length; if (isLast) { setScreen('done'); return; } setQi(i => i + 1); };
  const prev    = () => { if (qi > 0) { setQi(i => i - 1); setFlipped(false); } };
  const rate    = (correct: boolean) => {
    const card = mode === 'smart' ? queue[qi] : cards[qi];
    if (!card) return;
    const ratedDeck = card.deck_id || savedDeckId;   // a weak-spot drill mixes cards from several decks
    if (card.id && ratedDeck) recordRating(card.id, ratedDeck, correct);
    // Kept per card (its place in the deck). In smart mode a missed card comes back until it's known, so a miss is remembered.
    const at = cards.indexOf(card);
    setRatings(r => ({ ...r, [at]: mode === 'smart' && r[at] === 0 ? 0 : correct ? 1 : 0 }));
    if (mode === 'smart') { const nq = requeue(queue, qi, correct); if (nq.length === 0) { setScreen('done'); return; } setQueue(nq); setQi(i => Math.min(i, nq.length - 1)); setFlipped(false); } else { next(); }
  };
  const restart = () => { setQueue([...cards]); setQi(0); setFlipped(false); setRatings({}); setScreen('study'); };

  const curCard  = mode === 'smart' ? queue[qi] : cards[qi];
  const total    = mode === 'smart' ? queue.length : cards.length;
  const progress = total > 0 ? ((qi / total) * 100) : 0;
  const knewWell = Object.values(ratings).filter(r => r === 1).length;
  const needWork = Object.values(ratings).filter(r => r === 0).length;

  useEffect(() => {
    if (screen !== 'study') return;
    const handleKey = (e: KeyboardEvent) => {
      if (lightboxUrl) {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); setLightboxFlipped(f => !f); }
        if (e.key === 'Escape') { setLightboxUrl(null); setLightboxBlocks([]); setLightboxCard(null); setLightboxFlipped(false); }
        return;
      }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); setFlipped(f => !f); }
      if (e.key === 'ArrowUp')   { e.preventDefault(); next(); }
      if (e.key === 'ArrowDown') { e.preventDefault(); prev(); }
      if (e.key === '1') rate(false); if (e.key === '2') rate(true);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, qi, flipped, queue, cards, lightboxUrl, mode, savedDeckId, ratings]);

  const formatDate = (d: string) => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

  return (
    <div style={{ minHeight: '100vh', background: '#FAFAF8' }}>
      <nav style={{ height: 58, display: 'flex', alignItems: 'center', padding: '0 20px', gap: 10, background: 'rgba(250,250,248,0.95)', backdropFilter: 'blur(16px)', borderBottom: '1px solid #E8E5F0', position: 'sticky', top: 0, zIndex: 90 }}>
        <Link href={`/${studentId}`} style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 8 }}>
          <Mountain />
          <span style={{ fontSize: 18, fontWeight: 800, color: '#1D1B26', letterSpacing: '-0.5px' }}>Ascend</span>
          <span style={{ fontSize: 9, fontWeight: 700, color: '#C4C1D4', letterSpacing: 1.5, textTransform: 'uppercase', fontStyle: 'italic', marginLeft: 4 }}>Forged in Focus</span>
        </Link>
      </nav>

      {/* ── DECKS SCREEN ── */}
      {screen === 'decks' && (
        <main style={{ maxWidth: 600, margin: '0 auto', padding: '28px 20px 80px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
            <div>
              <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: 2.5, textTransform: 'uppercase', color: '#C4C1D4', marginBottom: 4 }}>{studentName}</div>
              <div style={{ fontSize: 28, fontWeight: 800, color: '#1D1B26', letterSpacing: '-0.8px' }}>Flashcard Decks</div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
  <button onClick={() => setScreen('generate')} style={{ padding: '10px 18px', borderRadius: 999, background: 'var(--accent-gradient)', border: 'none', color: 'white', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-jakarta)' }}>+ Generate</button>
  <button onClick={() => setScreen('build')} style={{ padding: '10px 18px', borderRadius: 999, background: light, border: 'none', color, fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-jakarta)' }}>+ Build</button>
</div>
          </div>

          {drillNote && <div style={{ background: '#F3F1EC', borderRadius: 12, padding: '12px 14px', marginBottom: 14, fontSize: 12, color: '#6B6880', lineHeight: 1.5 }}>{drillNote}</div>}
          {weakCount > 0 && (
            <div data-weak-drill style={{ display: 'flex', alignItems: 'center', gap: 12, background: '#FDF2F2', border: '1.5px solid rgba(196,120,120,0.25)', borderRadius: 16, padding: '14px 16px', marginBottom: 16 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 800, color: '#1D1B26', marginBottom: 2 }}>{weakCount} weak spot{weakCount === 1 ? '' : 's'}</div>
                <div style={{ fontSize: 11, color: '#9E9BB0', lineHeight: 1.4 }}>Cards you keep missing, from all your decks. Worst first.</div>
              </div>
              <button onClick={() => startDrill(null)} style={{ padding: '10px 16px', borderRadius: 999, border: 'none', background: '#C47878', color: 'white', fontSize: 12, fontWeight: 800, cursor: 'pointer', fontFamily: 'var(--font-jakarta)', flexShrink: 0 }}>Drill them</button>
            </div>
          )}
          {decksLoading ? (
            <div style={{ textAlign: 'center', padding: '40px 0', color: '#9E9BB0', fontSize: 13 }}>Loading decks...</div>
          ) : decks.length === 0 ? (
            <div style={{ background: '#FFFFFF', border: '1.5px dashed #C4C1D4', borderRadius: 18, padding: '48px 20px', textAlign: 'center' }}>
              <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 16 }}>
                <div style={{ width: 72, height: 72, borderRadius: 20, background: light, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <IconCards c={color} size={40} />
                </div>
              </div>
              <div style={{ fontSize: 16, fontWeight: 800, color: '#1D1B26', marginBottom: 8 }}>No decks yet</div>
              <div style={{ fontSize: 13, color: '#9E9BB0', marginBottom: 24 }}>Generate a deck from your uploaded materials to get started.</div>
              <button onClick={() => setScreen('generate')} style={{ padding: '12px 24px', borderRadius: 999, background: 'var(--accent-gradient)', border: 'none', color: 'white', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-jakarta)' }}>Generate First Deck</button>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              {decks.map(deck => (
                <div key={deck.id} data-kind="made" style={madeCardFrame}>
                  <MadeTag kind="deck" />
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
                    <div onClick={() => openDeck(deck)} style={{ flex: 1, cursor: 'pointer', minWidth: 0 }}>
                      {renamingId === deck.id ? (
                        <div style={{ marginBottom: 4 }}>
                          <input value={renameValue} onChange={e => setRenameValue(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && renameValue.trim()) renameDeck(deck.id, renameValue); if (e.key === 'Escape') setRenamingId(null); }} autoFocus style={{ width: '100%', padding: '4px 8px', border: `1.5px solid ${color}`, borderRadius: 7, fontFamily: 'var(--font-jakarta)', fontSize: 12, fontWeight: 700, color: '#1D1B26', background: '#FAFAF8', outline: 'none', boxSizing: 'border-box' as const }} />
                          <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>
                            <button onClick={() => { if (renameValue.trim()) renameDeck(deck.id, renameValue); }} style={{ flex: 1, fontSize: 10, fontWeight: 700, color: 'white', background: color, border: 'none', borderRadius: 6, padding: '4px 0', cursor: 'pointer', fontFamily: 'var(--font-jakarta)' }}>Save</button>
                            <button onClick={() => setRenamingId(null)} style={{ flex: 1, fontSize: 10, fontWeight: 700, color: '#9E9BB0', background: '#F3F1EC', border: 'none', borderRadius: 6, padding: '4px 0', cursor: 'pointer', fontFamily: 'var(--font-jakarta)' }}>Cancel</button>
                          </div>
                        </div>
                      ) : (
                        <div style={{ fontSize: 13, fontWeight: 800, color: '#1D1B26', marginBottom: 4, lineHeight: 1.3, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{deck.title}</div>
                      )}
                      {(deck.class_name || deck.folder_name) && (
                        <div style={{ fontSize: 10, fontWeight: 700, color, background: light, padding: '2px 7px', borderRadius: 999, display: 'inline-block', marginBottom: 4 }}>
                          {deck.class_name}{deck.folder_name ? ` · ${deck.folder_name}` : ''}
                        </div>
                      )}
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        <span style={{ fontSize: 10, fontWeight: 700, color, background: light, padding: '2px 6px', borderRadius: 999 }}>{deck.card_count} cards</span>
                        <span style={{ fontSize: 10, color: '#9E9BB0' }}>{formatDate(deck.created_at)}</span>
                      </div>
                    </div>
                    <button onClick={() => { setRenamingId(deck.id); setRenameValue(deck.title); }} style={{ color: '#9E9BB0', background: '#F3F1EC', border: 'none', borderRadius: 6, padding: '5px 6px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <svg width="11" height="11" viewBox="0 0 28 28" fill="none"><path d="M4 24l4-1 13-13-3-3L5 20l-1 4z" stroke="#9E9BB0" strokeWidth="1.6" strokeLinejoin="round" fill="none"/><path d="M18 8l3 3" stroke="#9E9BB0" strokeWidth="1.6" strokeLinecap="round"/></svg>
                    </button>
                    <button onClick={() => setMovingId(deck.id)} style={{ color: '#9E9BB0', background: '#F3F1EC', border: 'none', borderRadius: 6, padding: '5px 6px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <svg width="11" height="11" viewBox="0 0 28 28" fill="none"><path d="M5 14h18M14 5l9 9-9 9" stroke="#9E9BB0" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
                    </button>
                    <button onClick={() => { if (confirm('Delete this deck?')) deleteDeck(deck.id); }} aria-label="Delete" title="Delete" style={{ fontSize: 11, fontWeight: 700, color: '#C47878', background: '#FDF2F2', border: 'none', borderRadius: 8, padding: '5px 8px', cursor: 'pointer', fontFamily: 'var(--font-jakarta)', flexShrink: 0 }}>✕</button>
                  </div>
                  <button onClick={() => openDeck(deck)} style={{ width: '100%', padding: '8px', borderRadius: 10, background: 'var(--accent-gradient)', border: 'none', color: 'white', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-jakarta)' }}>Study</button>
                </div>
              ))}
            </div>
          )}
        </main>
      )}

      {/* ── DECK DETAIL SCREEN ── */}
      {screen === 'deck-detail' && activeDeck && (
        <main style={{ maxWidth: 600, margin: '0 auto', padding: '28px 20px 80px' }}>
          <button onClick={() => setScreen('decks')} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 700, color: '#6B6880', fontFamily: 'var(--font-jakarta)', marginBottom: 20, padding: 0 }}>← Decks</button>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 20 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 24, fontWeight: 800, color: '#1D1B26', letterSpacing: '-0.6px', marginBottom: 4 }}>{activeDeck.title}</div>
              <div style={{ fontSize: 12, color: '#9E9BB0' }}>{activeDeck.card_count} cards · Created {formatDate(activeDeck.created_at)}</div>
            </div>
            <button onClick={() => { if (confirm('Delete this deck?')) deleteDeck(activeDeck.id); }} style={{ fontSize: 11, fontWeight: 700, color: '#C47878', background: '#FDF2F2', border: 'none', borderRadius: 8, padding: '6px 12px', cursor: 'pointer', fontFamily: 'var(--font-jakarta)', flexShrink: 0, marginLeft: 12 }}>Delete</button>
          </div>

          {dueCount > 0 && (
            <div style={{ background: light, borderRadius: 12, padding: '10px 14px', marginBottom: 12, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ fontSize: 13, fontWeight: 700, color }}>{dueCount} card{dueCount !== 1 ? 's' : ''} due today</div>
              <button onClick={() => { if (deckCards.length > 0) studyDeck(activeDeck, deckCards, true); }} style={{ padding: '8px 16px', borderRadius: 999, border: 'none', background: color, color: 'white', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-jakarta)' }}>Study Due</button>
            </div>
          )}
          <div style={{ display: 'flex', gap: 10, marginBottom: 12 }}>
            <button onClick={() => { if (deckCards.length > 0) studyDeck(activeDeck, deckCards, false); }} disabled={deckCards.length === 0} style={{ flex: 1, padding: '13px', borderRadius: 14, border: 'none', background: 'var(--accent-gradient)', color: 'white', fontSize: 13, fontWeight: 800, cursor: 'pointer', fontFamily: 'var(--font-jakarta)', opacity: deckCards.length === 0 ? 0.4 : 1 }}>Study Full Deck</button>
            <button onClick={() => { setShowAddCard(true); setEditCardId(null); setNewFront(''); setNewBack(''); }} style={{ padding: '13px 18px', borderRadius: 14, border: '1.5px solid #E8E5F0', background: '#FFFFFF', color, fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-jakarta)' }}>+ Add Card</button>
          </div>
          {deckIsRetired ? (
            <div style={{ background: '#EDF7F2', borderRadius: 12, padding: '10px 14px', marginBottom: 20, fontSize: 12, fontWeight: 700, color: '#5FAD8E' }}>✅ Deck mastered — spaced repetition retired</div>
          ) : (
            <button onClick={() => markAsMastered(activeDeck.id, deckCards)} style={{ width: '100%', padding: '10px', borderRadius: 12, border: '1.5px solid #E8E5F0', background: '#FAFAF8', color: '#9E9BB0', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-jakarta)', marginBottom: 20 }}>Mark as Mastered</button>
          )}

          {deckLoading ? (
            <div style={{ textAlign: 'center', padding: '40px 0', color: '#9E9BB0', fontSize: 13 }}>Loading cards...</div>
          ) : deckCards.length === 0 ? (
            <div style={{ background: '#FFFFFF', border: '1.5px dashed #C4C1D4', borderRadius: 14, padding: '32px 20px', textAlign: 'center' }}>
              <div style={{ fontSize: 13, color: '#9E9BB0' }}>No cards yet. Add your first card above.</div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {deckCards.map((card, i) => (
                <div key={card.id || i} style={{ background: '#FFFFFF', border: '1.5px solid #E8E5F0', borderRadius: 14, padding: '14px 16px', boxShadow: '0 1px 4px rgba(29,27,38,0.05)' }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                        <div style={{ fontSize: 9, fontWeight: 700, letterSpacing: 1.5, textTransform: 'uppercase', color: '#C4C1D4' }}>Q</div>
                        {flashcardItems[card.id || '']?.is_flagged && <span style={{ fontSize: 9, color: '#C8965A' }}>🚩</span>}
                      </div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: '#1D1B26', marginBottom: 8, lineHeight: 1.4 }}>{card.front}</div>
                      <div style={{ fontSize: 9, fontWeight: 700, letterSpacing: 1.5, textTransform: 'uppercase', color, marginBottom: 4 }}>A</div>
                      <div style={{ fontSize: 13, color: 'var(--accent-dark)', lineHeight: 1.4 }}>{card.back}</div>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flexShrink: 0 }}>
                      <button onClick={() => startEdit(card)} style={{ fontSize: 11, fontWeight: 700, color: '#9E9BB0', background: '#F3F1EC', border: 'none', borderRadius: 7, padding: '5px 10px', cursor: 'pointer', fontFamily: 'var(--font-jakarta)' }}>Edit</button>
                      <button onClick={() => { if (card.id) deleteCard(card.id); }} style={{ fontSize: 11, fontWeight: 700, color: '#C47878', background: '#FDF2F2', border: 'none', borderRadius: 7, padding: '5px 10px', cursor: 'pointer', fontFamily: 'var(--font-jakarta)' }}>Delete</button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Add/Edit Card Modal — centered */}
          {showAddCard && (
            <div onClick={e => { if (e.target === e.currentTarget) { setShowAddCard(false); setEditCardId(null); setNewFront(''); setNewBack(''); setFrontImageFile(null); setBackImageFile(null); setFrontImageUrl(null); setBackImageUrl(null); }}} style={{ position: 'fixed', inset: 0, background: 'rgba(29,27,38,0.5)', backdropFilter: 'blur(4px)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
              <div style={{ background: '#FFFFFF', borderRadius: 22, padding: '28px 24px', width: '100%', maxWidth: 540, boxShadow: '0 8px 40px rgba(29,27,38,0.18)', maxHeight: '90vh', overflowY: 'auto' }}>
                <div style={{ fontSize: 18, fontWeight: 800, color: '#1D1B26', marginBottom: 16 }}>{editCardId ? 'Edit Card' : 'Add Card'}</div>

                {/* FRONT */}
                <div style={{ marginBottom: 12 }}>
                  <label style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1.5, textTransform: 'uppercase' as const, color: '#9E9BB0', marginBottom: 6, display: 'block' }}>Front (Question)</label>
                  <textarea autoFocus value={newFront} onChange={e => setNewFront(e.target.value)} rows={2} placeholder="Enter the question or term..." style={{ width: '100%', padding: '11px 13px', border: '1.5px solid #E8E5F0', borderRadius: 10, fontFamily: 'var(--font-jakarta)', fontSize: 14, color: '#1D1B26', background: '#FAFAF8', outline: 'none', resize: 'vertical', lineHeight: 1.5, boxSizing: 'border-box' as const, marginBottom: 8 }} />
                  {frontImageUrl && (
                    <div style={{ marginBottom: 8 }}>
                      <div style={{ position: 'relative', marginBottom: 6 }}>
                        <img src={frontImageUrl} alt="Front" style={{ width: '100%', borderRadius: 10, objectFit: 'contain', maxHeight: 180 }} />
                        <button onClick={() => { setFrontImageUrl(null); setFrontImageFile(null); setFrontBlocks([]); }} aria-label="Remove image" title="Remove image" style={{ position: 'absolute', top: 6, right: 6, background: 'rgba(29,27,38,0.6)', border: 'none', borderRadius: 999, color: 'white', width: 24, height: 24, cursor: 'pointer', fontSize: 12, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>✕</button>
                      </div>
                      <button onClick={() => setBlockEditor({ side: 'front', imageUrl: frontImageUrl, blocks: [...frontBlocks] })} style={{ width: '100%', padding: '7px', borderRadius: 8, border: `1.5px solid ${color}`, background: light, color, fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-jakarta)' }}>
                        ✎ Block Labels {frontBlocks.length > 0 ? `(${frontBlocks.length} block${frontBlocks.length !== 1 ? 's' : ''})` : ''}
                      </button>
                    </div>
                  )}
                  {frontImageFile && !frontImageUrl && (
                    <div style={{ fontSize: 11, color, background: light, padding: '6px 10px', borderRadius: 8, marginBottom: 8 }}>📷 {frontImageFile.name}</div>
                  )}
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, fontWeight: 700, color: '#9E9BB0', cursor: 'pointer', padding: '6px 10px', borderRadius: 8, border: '1.5px dashed #E8E5F0', background: '#FAFAF8' }}>
                    <svg width="14" height="14" viewBox="0 0 28 28" fill="none"><rect x="3" y="6" width="22" height="16" rx="2" stroke="#9E9BB0" strokeWidth="1.6" fill="none"/><circle cx="9" cy="12" r="2" stroke="#9E9BB0" strokeWidth="1.4" fill="none"/><path d="M3 20l6-5 4 4 3-3 6 5" stroke="#9E9BB0" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/></svg>
                    Add image to front
                    <input type="file" accept="image/*" style={{ display: 'none' }} onChange={e => { const f = e.target.files?.[0]; if (f) { setFrontImageFile(f); setFrontImageUrl(URL.createObjectURL(f)); } e.target.value = ''; }} />
                  </label>
                </div>

                {/* BACK */}
                <div style={{ marginBottom: 20 }}>
                  <label style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1.5, textTransform: 'uppercase' as const, color: '#9E9BB0', marginBottom: 6, display: 'block' }}>Back (Answer)</label>
                  <textarea value={newBack} onChange={e => setNewBack(e.target.value)} rows={2} placeholder="Enter the answer or definition..." style={{ width: '100%', padding: '11px 13px', border: '1.5px solid #E8E5F0', borderRadius: 10, fontFamily: 'var(--font-jakarta)', fontSize: 14, color: '#1D1B26', background: '#FAFAF8', outline: 'none', resize: 'vertical', lineHeight: 1.5, boxSizing: 'border-box' as const, marginBottom: 8 }} />
                  {backImageUrl && (
                    <div style={{ marginBottom: 8 }}>
                      <div style={{ position: 'relative', marginBottom: 6 }}>
                        <img src={backImageUrl} alt="Back" style={{ width: '100%', borderRadius: 10, objectFit: 'contain', maxHeight: 180 }} />
                        <button onClick={() => { setBackImageUrl(null); setBackImageFile(null); setBackBlocks([]); }} aria-label="Remove image" title="Remove image" style={{ position: 'absolute', top: 6, right: 6, background: 'rgba(29,27,38,0.6)', border: 'none', borderRadius: 999, color: 'white', width: 24, height: 24, cursor: 'pointer', fontSize: 12, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>✕</button>
                      </div>
                      <button onClick={() => setBlockEditor({ side: 'back', imageUrl: backImageUrl, blocks: [...backBlocks] })} style={{ width: '100%', padding: '7px', borderRadius: 8, border: `1.5px solid ${color}`, background: light, color, fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-jakarta)' }}>
                        ✎ Block Labels {backBlocks.length > 0 ? `(${backBlocks.length} block${backBlocks.length !== 1 ? 's' : ''})` : ''}
                      </button>
                    </div>
                  )}
                  {backImageFile && !backImageUrl && (
                    <div style={{ fontSize: 11, color, background: light, padding: '6px 10px', borderRadius: 8, marginBottom: 8 }}>📷 {backImageFile.name}</div>
                  )}
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, fontWeight: 700, color: '#9E9BB0', cursor: 'pointer', padding: '6px 10px', borderRadius: 8, border: '1.5px dashed #E8E5F0', background: '#FAFAF8' }}>
                    <svg width="14" height="14" viewBox="0 0 28 28" fill="none"><rect x="3" y="6" width="22" height="16" rx="2" stroke="#9E9BB0" strokeWidth="1.6" fill="none"/><circle cx="9" cy="12" r="2" stroke="#9E9BB0" strokeWidth="1.4" fill="none"/><path d="M3 20l6-5 4 4 3-3 6 5" stroke="#9E9BB0" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/></svg>
                    Add image to back
                    <input type="file" accept="image/*" style={{ display: 'none' }} onChange={e => { const f = e.target.files?.[0]; if (f) { setBackImageFile(f); setBackImageUrl(URL.createObjectURL(f)); } e.target.value = ''; }} />
                  </label>
                </div>

                <div style={{ display: 'flex', gap: 10 }}>
                  <button onClick={() => { setShowAddCard(false); setEditCardId(null); setNewFront(''); setNewBack(''); setFrontImageFile(null); setBackImageFile(null); setFrontImageUrl(null); setBackImageUrl(null); }} style={{ flex: 1, padding: '13px', borderRadius: 12, border: '1.5px solid #E8E5F0', background: 'transparent', color: '#6B6880', fontFamily: 'var(--font-jakarta)', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>Cancel</button>
                  <button onClick={saveCard} disabled={cardSaving} style={{ flex: 2, padding: '13px', borderRadius: 12, border: 'none', background: 'var(--accent-gradient)', color: 'white', fontSize: 13, fontWeight: 800, cursor: 'pointer', fontFamily: 'var(--font-jakarta)', opacity: cardSaving ? 0.7 : 1 }}>
                    {cardSaving ? 'Saving...' : editCardId ? 'Save Changes' : 'Add Card'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>
      )}

      {movingId && (
        <FolderPicker
          studentId={studentId}
          currentFolderId={decks.find(d => d.id === movingId)?.folder_id}
          accentColor={color}
          onClose={() => setMovingId(null)}
          onSelect={async (folderId, folderName, className) => {
            await supabase.from('flashcard_decks').update({ folder_id: folderId }).eq('id', movingId);
            setDecks(prev => prev.map(d => d.id === movingId ? { ...d, folder_id: folderId, folder_name: folderName, class_name: className } : d));
            setMovingId(null);
          }}
        />
      )}

      {/* ── BUILD SCREEN ── */}
      {screen === 'build' && (
        <main style={{ maxWidth: 600, margin: '0 auto', padding: '28px 20px 80px' }}>
          <button onClick={() => { setBuildDeckName(''); setBuildCards([{ front: '', back: '' }]); setBuildFolderId(null); setBuildFolderName(''); setBuildClassName(''); setBulkImportText(''); setShowBulkImport(false); setScreen('decks'); }} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 700, color: '#6B6880', fontFamily: 'var(--font-jakarta)', marginBottom: 20, padding: 0 }}>← Decks</button>
          <div style={{ marginBottom: 24 }}>
            <div style={{ fontSize: 28, fontWeight: 800, color: '#1D1B26', letterSpacing: '-0.8px', marginBottom: 4 }}>Build a Deck</div>
            <div style={{ fontSize: 13, color: '#9E9BB0' }}>Create cards manually or paste a list to import.</div>
          </div>

          <div style={{ background: '#FFFFFF', border: '1.5px solid #E8E5F0', borderRadius: 18, padding: '20px', marginBottom: 12, boxShadow: '0 1px 6px rgba(29,27,38,0.06)' }}>
            <label style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1.5, textTransform: 'uppercase' as const, color: '#9E9BB0', marginBottom: 6, display: 'block' }}>Deck Name</label>
            <input value={buildDeckName} onChange={e => setBuildDeckName(e.target.value)} placeholder='e.g. "Cardiac Physiology Terms"' style={{ width: '100%', padding: '11px 13px', border: '1.5px solid #E8E5F0', borderRadius: 10, fontFamily: 'var(--font-jakarta)', fontSize: 14, color: '#1D1B26', background: '#FAFAF8', outline: 'none', boxSizing: 'border-box' as const }} />
          </div>

          <div style={{ background: '#FFFFFF', border: '1.5px solid #E8E5F0', borderRadius: 18, padding: '16px 20px', marginBottom: 12, boxShadow: '0 1px 6px rgba(29,27,38,0.06)' }}>
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1.5, textTransform: 'uppercase' as const, color: '#9E9BB0', marginBottom: 10 }}>Save to Folder</div>
            <div onClick={() => setBuildPickingFolder(true)} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', borderRadius: 12, border: `1.5px solid ${buildFolderId ? color : '#E8E5F0'}`, background: buildFolderId ? light : '#FAFAF8', cursor: 'pointer' }}>
              <svg width="14" height="14" viewBox="0 0 28 28" fill="none"><path d="M3 9a2 2 0 012-2h5l2 2h11a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" stroke={buildFolderId ? color : '#9E9BB0'} strokeWidth="1.6" strokeLinejoin="round" fill="none"/></svg>
              <div style={{ flex: 1 }}>
                {buildFolderId ? (
                  <span style={{ fontSize: 13, fontWeight: 700, color }}>{buildClassName} · {buildFolderName}</span>
                ) : (
                  <span style={{ fontSize: 13, fontWeight: 500, color: '#9E9BB0' }}>No folder — will be unfiled</span>
                )}
              </div>
              <svg width="12" height="12" viewBox="0 0 28 28" fill="none"><path d="M6 12l8 8 8-8" stroke="#9E9BB0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
            </div>
          </div>

          {buildPickingFolder && (
            <FolderPicker
              studentId={studentId}
              currentFolderId={buildFolderId}
              accentColor={color}
              onClose={() => setBuildPickingFolder(false)}
              onSelect={(fId, fName, cName) => { setBuildFolderId(fId); setBuildFolderName(fName); setBuildClassName(cName); setBuildPickingFolder(false); }}
            />
          )}

          <div style={{ background: '#FFFFFF', border: '1.5px solid #E8E5F0', borderRadius: 18, padding: '20px', marginBottom: 12, boxShadow: '0 1px 6px rgba(29,27,38,0.06)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
              <div style={{ fontSize: 13, fontWeight: 800, color: '#1D1B26' }}>Cards <span style={{ fontSize: 11, fontWeight: 600, color: '#9E9BB0' }}>{buildCards.filter(c => c.front.trim() || c.back.trim()).length} so far</span></div>
              <button onClick={() => setShowBulkImport(s => !s)} style={{ fontSize: 11, fontWeight: 700, color, background: light, border: 'none', borderRadius: 999, padding: '6px 12px', cursor: 'pointer', fontFamily: 'var(--font-jakarta)' }}>Bulk Import</button>
            </div>

            {showBulkImport && (
              <div style={{ background: '#FAFAF8', border: '1.5px solid #E8E5F0', borderRadius: 12, padding: '14px', marginBottom: 14 }}>
                <div style={{ fontSize: 11, color: '#9E9BB0', marginBottom: 8 }}>Paste one card per line. Separate front and back with <strong>|</strong>, tab, or comma.</div>
                <div style={{ fontSize: 11, color: '#C4C1D4', marginBottom: 8, fontFamily: 'monospace' }}>Cardiac output | Heart rate × Stroke volume</div>
                <textarea value={bulkImportText} onChange={e => setBulkImportText(e.target.value)} placeholder="Paste your list here..." rows={6} style={{ width: '100%', padding: '10px 12px', border: '1.5px solid #E8E5F0', borderRadius: 10, fontFamily: 'var(--font-jakarta)', fontSize: 13, color: '#1D1B26', background: '#FFFFFF', outline: 'none', resize: 'vertical', lineHeight: 1.5, boxSizing: 'border-box' as const, marginBottom: 10 }} />
                <button onClick={parseBulkImport} disabled={!bulkImportText.trim()} style={{ width: '100%', padding: '10px', borderRadius: 10, border: 'none', background: color, color: 'white', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-jakarta)', opacity: !bulkImportText.trim() ? 0.4 : 1 }}>Import Cards</button>
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {buildCards.map((card, i) => (
                <div key={i} style={{ background: '#FAFAF8', border: '1.5px solid #E8E5F0', borderRadius: 12, padding: '14px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                    <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1.5, textTransform: 'uppercase' as const, color: '#C4C1D4' }}>Card {i + 1}</span>
                    {buildCards.length > 1 && <button onClick={() => setBuildCards(prev => prev.filter((_, idx) => idx !== i))} style={{ fontSize: 11, color: '#C47878', background: '#FDF2F2', border: 'none', borderRadius: 6, padding: '3px 8px', cursor: 'pointer', fontFamily: 'var(--font-jakarta)', fontWeight: 700 }}>Remove</button>}
                  </div>
                  <input value={card.front} onChange={e => setBuildCards(prev => prev.map((c, idx) => idx === i ? { ...c, front: e.target.value } : c))} placeholder="Front (question or term)" style={{ width: '100%', padding: '9px 12px', border: '1.5px solid #E8E5F0', borderRadius: 8, fontFamily: 'var(--font-jakarta)', fontSize: 13, color: '#1D1B26', background: '#FFFFFF', outline: 'none', marginBottom: 8, boxSizing: 'border-box' as const }} />
                  <input value={card.back} onChange={e => setBuildCards(prev => prev.map((c, idx) => idx === i ? { ...c, back: e.target.value } : c))} placeholder="Back (answer or definition)" style={{ width: '100%', padding: '9px 12px', border: '1.5px solid #E8E5F0', borderRadius: 8, fontFamily: 'var(--font-jakarta)', fontSize: 13, color: '#1D1B26', background: '#FFFFFF', outline: 'none', boxSizing: 'border-box' as const }} />
                </div>
              ))}
            </div>

            <button onClick={() => setBuildCards(prev => [...prev, { front: '', back: '' }])} style={{ width: '100%', marginTop: 10, padding: '10px', borderRadius: 10, border: `1.5px dashed ${color}`, background: 'transparent', color, fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-jakarta)' }}>+ Add Card</button>
          </div>

          <button onClick={saveBuildDeck} disabled={!buildDeckName.trim() || buildCards.filter(c => c.front.trim() || c.back.trim()).length === 0 || buildSaving} style={{ width: '100%', padding: '14px', borderRadius: 14, border: 'none', background: 'var(--accent-gradient)', color: 'white', fontSize: 14, fontWeight: 800, cursor: 'pointer', fontFamily: 'var(--font-jakarta)', opacity: !buildDeckName.trim() || buildCards.filter(c => c.front.trim() || c.back.trim()).length === 0 ? 0.4 : 1 }}>
            {buildSaving ? 'Saving...' : `Save Deck (${buildCards.filter(c => c.front.trim() || c.back.trim()).length} cards)`}
          </button>
        </main>
      )}

      {/* ── GENERATE SCREEN ── */}

      {screen === 'generate' && (
        <main style={{ maxWidth: 600, margin: '0 auto', padding: '28px 20px 80px' }}>
          <button onClick={() => setScreen('decks')} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 700, color: '#6B6880', fontFamily: 'var(--font-jakarta)', marginBottom: 20, padding: 0 }}>← Decks</button>
          <div style={{ marginBottom: 24 }}>
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: 2.5, textTransform: 'uppercase', color: '#C4C1D4', marginBottom: 4 }}>{studentName}</div>
            <div style={{ fontSize: 28, fontWeight: 800, color: '#1D1B26', letterSpacing: '-0.8px', marginBottom: 4 }}>Generate Deck</div>
            <div style={{ fontSize: 13, color: '#9E9BB0' }}>Select materials from your library to generate a deck.</div>
          </div>

          <div style={{ background: '#F3F1EC', borderRadius: 12, padding: 3, display: 'flex', gap: 2, marginBottom: 20 }}>
            {(['smart', 'basic'] as const).map(m => (
              <button key={m} onClick={() => setMode(m)} style={{ flex: 1, padding: '9px', borderRadius: 9, border: 'none', fontFamily: 'var(--font-jakarta)', fontSize: 12, fontWeight: 700, cursor: 'pointer', background: mode === m ? '#FFFFFF' : 'transparent', color: mode === m ? color : '#9E9BB0', boxShadow: mode === m ? '0 1px 4px rgba(29,27,38,0.08)' : 'none' }}>
                {m === 'smart' ? 'Smart Deck' : 'Basic Deck'}
              </button>
            ))}
          </div>
          <div style={{ fontSize: 11, color: '#9E9BB0', marginBottom: 20, textAlign: 'center' }}>
            {mode === 'smart' ? 'Adaptive — cards repeat until mastered' : 'Linear — card 1 to end, no algorithm'}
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
                  const clsIds     = cls.folders.flatMap(f => f.resources.map(r => r.id));
                  const clsAllSel  = clsIds.length > 0 && clsIds.every(id => selectedIds.has(id));
                  const clsSomeSel = clsIds.some(id => selectedIds.has(id));
                  const clsExp     = expandedClasses.has(cls.id);
                  return (
                    <div key={cls.id} style={{ border: '1.5px solid #E8E5F0', borderRadius: 10, overflow: 'hidden' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '9px 12px', background: '#FAFAF8', cursor: 'pointer' }} onClick={() => setExpandedClasses(prev => { const n = new Set(prev); n.has(cls.id) ? n.delete(cls.id) : n.add(cls.id); return n; })}>
                        <span style={{ fontSize: 10, color: '#9E9BB0', width: 10 }}>{clsExp ? '▾' : '▸'}</span>
                        <span style={{ flex: 1, fontSize: 12, fontWeight: 800, color: '#1D1B26' }}>{cls.name}</span>
                        <button onClick={e => { e.stopPropagation(); toggleClass(cls); }} style={{ fontSize: 10, fontWeight: 700, color: clsAllSel || clsSomeSel ? color : '#9E9BB0', background: clsAllSel || clsSomeSel ? light : '#F3F1EC', border: 'none', borderRadius: 999, padding: '2px 8px', cursor: 'pointer', fontFamily: 'var(--font-jakarta)' }}>
                          {clsAllSel ? 'Deselect' : 'Select all'}
                        </button>
                      </div>
                      {clsExp && (
                        <div style={{ padding: '0 12px 8px' }}>
                          {cls.folders.map(folder => {
                            const fIds     = folder.resources.map(r => r.id);
                            const fAllSel  = fIds.length > 0 && fIds.every(id => selectedIds.has(id));
                            const fSomeSel = fIds.some(id => selectedIds.has(id));
                            const fExp     = expandedFolders.has(folder.id);
                            return (
                              <div key={folder.id} style={{ marginTop: 6 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '5px 8px', borderRadius: 7, background: '#F3F1EC', cursor: 'pointer', marginBottom: 3 }} onClick={() => setExpandedFolders(prev => { const n = new Set(prev); n.has(folder.id) ? n.delete(folder.id) : n.add(folder.id); return n; })}>
                                  <span style={{ fontSize: 9, color: '#9E9BB0', width: 8 }}>{fExp ? '▾' : '▸'}</span>
                                  <IconFolder c="#9E9BB0" size={12} />
                                  <span style={{ flex: 1, fontSize: 11, fontWeight: 700, color: '#1D1B26', marginLeft: 2 }}>{folder.name}</span>
                                  <span style={{ fontSize: 9, color: '#9E9BB0' }}>{folder.resources.length} file{folder.resources.length !== 1 ? 's' : ''}</span>
                                  <button onClick={e => { e.stopPropagation(); toggleFolder(folder); }} style={{ fontSize: 9, fontWeight: 700, color: fAllSel || fSomeSel ? color : '#9E9BB0', background: fAllSel || fSomeSel ? light : '#FFFFFF', border: `1px solid ${fAllSel || fSomeSel ? color : '#E8E5F0'}`, borderRadius: 999, padding: '2px 7px', cursor: 'pointer', fontFamily: 'var(--font-jakarta)' }}>
                                    {fAllSel ? 'Deselect' : 'Select all'}
                                  </button>
                                </div>
                                {fExp && (
                                  <div style={{ paddingLeft: 16, display: 'flex', flexDirection: 'column', gap: 3 }}>
                                    {folder.resources.map(r => {
                                      const isSel = selectedIds.has(r.id);
                                      return (
                                        <div key={r.id} onClick={() => toggleResource(r.id)} data-kind="class" style={paperPick(isSel)}>
                                          <div style={{ width: 16, height: 16, borderRadius: 3, border: `2px solid ${isSel ? PAPER.ink : '#C4C1D4'}`, background: isSel ? PAPER.ink : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                            {isSel && <span style={{ color: 'white', fontSize: 9 }}>✓</span>}
                                          </div>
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
                {totalSelected} file{totalSelected !== 1 ? 's' : ''} selected{totalSelected > 1 ? ' — Ascend will find common themes' : ''}
              </div>
            )}
          </div>

          <div style={{ background: '#FFFFFF', border: '1.5px solid #E8E5F0', borderRadius: 18, padding: '20px', marginBottom: 12, boxShadow: '0 1px 6px rgba(29,27,38,0.06)' }}>
            <label style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1.5, textTransform: 'uppercase', color: '#9E9BB0', marginBottom: 6, display: 'block' }}>
              {totalSelected > 0 ? 'Refine Focus (optional)' : 'Topic or Subject'}
            </label>
            <input value={topic} onChange={e => setTopic(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && canGenerate && !loading) generate(); }} placeholder={totalSelected > 0 ? 'e.g. "Focus on enzymatic reactions"' : 'e.g. AP Biology - Cellular Respiration'} style={{ width: '100%', padding: '11px 13px', border: '1.5px solid #E8E5F0', borderRadius: 10, fontFamily: 'var(--font-jakarta)', fontSize: 14, color: '#1D1B26', background: '#FAFAF8', outline: 'none', marginBottom: 14 }} />
            <label style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1.5, textTransform: 'uppercase', color: '#9E9BB0', marginBottom: 6, display: 'block' }}>Custom Instructions (optional)</label>
            <textarea value={customInstructions} onChange={e => setCustomInstructions(e.target.value)} placeholder='e.g. "Emphasize definitions" or "Focus on mechanisms"' rows={2} style={{ width: '100%', padding: '11px 13px', border: '1.5px solid #E8E5F0', borderRadius: 10, fontFamily: 'var(--font-jakarta)', fontSize: 13, color: '#1D1B26', background: '#FAFAF8', outline: 'none', resize: 'vertical', lineHeight: 1.5, marginBottom: 14 }} />
            <label style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1.5, textTransform: 'uppercase', color: '#9E9BB0', marginBottom: 8, display: 'block' }}>Number of Cards</label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                onClick={() => setAutoCount(true)}
                style={{ padding: '6px 16px', borderRadius: 999, border: `1.5px solid ${autoCount ? color : '#E8E5F0'}`, background: autoCount ? color : '#FAFAF8', color: autoCount ? 'white' : '#9E9BB0', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-jakarta)' }}
              >
                Auto
              </button>
              {[10, 15, 20, 30].map(n => (
                <button key={n} onClick={() => { setCount(n); setAutoCount(false); }} style={{ padding: '6px 16px', borderRadius: 999, border: `1.5px solid ${!autoCount && count === n ? color : '#E8E5F0'}`, background: !autoCount && count === n ? color : '#FAFAF8', color: !autoCount && count === n ? 'white' : '#9E9BB0', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-jakarta)' }}>{n}</button>
              ))}
            </div>
            {autoCount && <div style={{ fontSize: 11, color: '#9E9BB0', marginTop: 8 }}>Ascend will decide the ideal number based on your material.</div>}
          </div>

          <div style={{ background: '#FFFFFF', border: '1.5px solid #E8E5F0', borderRadius: 18, padding: '16px 20px', marginBottom: 12, boxShadow: '0 1px 6px rgba(29,27,38,0.06)' }}>
            <div onClick={() => setChemMode(m => !m)} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#1D1B26', marginBottom: 2 }}>Chemistry Mode</div>
                <div style={{ fontSize: 11, color: '#9E9BB0' }}>Include molecular structure diagrams in cards</div>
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

          {loading ? (
            <div style={{ textAlign: 'center', padding: '24px 0' }}>
              <div style={{ width: 32, height: 32, border: '2.5px solid #E8E5F0', borderTopColor: color, borderRadius: '50%', margin: '0 auto 12px', animation: 'spin 0.75s linear infinite' }} />
              <div style={{ fontSize: 13, color: '#9E9BB0' }}>{stage || (totalSelected > 1 ? `Analyzing ${totalSelected} documents...` : 'Generating your deck...')}</div>
              <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
            </div>
          ) : (
            <button onClick={generate} disabled={!canGenerate} style={{ width: '100%', padding: '14px', borderRadius: 14, border: 'none', background: 'var(--accent-gradient)', color: 'white', fontSize: 14, fontWeight: 800, cursor: 'pointer', fontFamily: 'var(--font-jakarta)', opacity: canGenerate ? 1 : 0.4 }}>
              {canGenerate
                ? totalSelected > 1
                  ? `Generate ${autoCount ? 'Auto' : count} Cards from ${totalSelected} Files`
                  : `Generate ${autoCount ? 'Auto' : count} Cards`
                : 'Select resources or enter a topic'}
            </button>
          )}
        </main>
      )}

      {/* ── STUDY SCREEN ── */}
      {screen === 'study' && curCard && (
        <main style={{ maxWidth: 600, margin: '0 auto', padding: '20px 20px 220px' }}>
          {drilling && (
            <div data-drill-banner style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#FDF2F2', border: '1px solid rgba(196,120,120,0.25)', color: '#A05050', borderRadius: 12, padding: '9px 13px', marginBottom: 14, fontSize: 12, fontWeight: 700 }}>
              Weak-spot drill · {cards.length} card{cards.length === 1 ? '' : 's'} you keep missing
            </div>
          )}
          {qcNote && (
            <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start', background: /could not|skipped/i.test(qcNote) ? '#FFF8EC' : '#EDF7F2', border: `1px solid ${/could not|skipped/i.test(qcNote) ? '#C8965A55' : '#5FAD8E40'}`, color: /could not|skipped/i.test(qcNote) ? '#8A6420' : '#3F8A6C', borderRadius: 12, padding: '9px 13px', fontSize: 11.5, fontWeight: 700, marginBottom: 14, lineHeight: 1.5 }}>
              <span>{/could not|skipped/i.test(qcNote) ? '⚠' : '✓'}</span><span>{qcNote}</span>
            </div>
          )}
          {showSave && !saved && (
            <div style={{ background: light, border: `1.5px solid ${alpha(color, '40')}`, borderRadius: 14, padding: '14px 16px', marginBottom: 16 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color, marginBottom: 8 }}>Save this deck?</div>
              <input value={deckName} onChange={e => setDeckName(e.target.value)} placeholder="Deck name..." style={{ width: '100%', padding: '8px 11px', border: '1.5px solid #E8E5F0', borderRadius: 8, fontFamily: 'var(--font-jakarta)', fontSize: 13, color: '#1D1B26', background: '#FFFFFF', outline: 'none', marginBottom: 10 }} />
              <div onClick={() => setScheduleReview(s => !s)} style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', marginBottom: 10 }}>
                <div style={{ width: 36, height: 20, borderRadius: 999, background: scheduleReview ? color : '#E8E5F0', transition: 'background 0.2s', position: 'relative', flexShrink: 0 }}>
                  <div style={{ position: 'absolute', top: 2, left: scheduleReview ? 18 : 2, width: 16, height: 16, borderRadius: '50%', background: 'white', transition: 'left 0.2s', boxShadow: '0 1px 4px rgba(0,0,0,0.15)' }} />
                </div>
                <span style={{ fontSize: 11, fontWeight: 700, color: scheduleReview ? color : '#9E9BB0' }}>Add to review schedule (Day +1, +3, +7)</span>
              </div>
              {error && <div role="alert" style={{ background: '#FDF2F2', color: '#A05050', borderRadius: 10, padding: '9px 12px', marginBottom: 10, fontSize: 12, fontWeight: 700, lineHeight: 1.5 }}>{error}</div>}
              <button onClick={saveDeck} disabled={!deckName.trim() || saving} style={{ width: '100%', padding: '10px', borderRadius: 10, border: 'none', background: color, color: 'white', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-jakarta)', opacity: !deckName.trim() ? 0.4 : 1 }}>
                {saving ? 'Saving...' : 'Save Deck'}
              </button>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 10 }}>
                <IconLightbulb c={color} size={13} />
                <span style={{ fontSize: 11, color, fontWeight: 600, opacity: 0.7 }}>Save to add, edit, or remove cards later</span>
              </div>
            </div>
          )}
          {saved && (
            <div style={{ background: '#EDF7F2', borderRadius: 12, padding: '10px 14px', marginBottom: 16, fontSize: 12, fontWeight: 700, color: '#5FAD8E' }}>
              ✅ Deck saved — find it in your deck library
            </div>
          )}
          {!saved && (
            <div style={{ background: 'var(--accent-light)', border: '1.5px solid #C4B8E8', borderRadius: 14, padding: '14px 16px', marginBottom: 16, display: 'flex', gap: 12, alignItems: 'flex-start' }}>
              <div style={{ width: 32, height: 32, borderRadius: 10, background: 'var(--accent-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 1 }}>
                <IconLightbulb c="var(--accent)" size={16} />
              </div>
              <div>
                <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--accent)', letterSpacing: 0.3, marginBottom: 3 }}>Did you know?</div>
                <div style={{ fontSize: 12, color: '#6B6880', lineHeight: 1.5 }}>Once saved, you can add new cards, edit any card&apos;s front or back, or remove cards — all from your deck library.</div>
              </div>
            </div>
          )}

          {mode === 'basic' && (
            <div style={{ height: 3, background: '#E8E5F0', borderRadius: 99, overflow: 'hidden', marginBottom: 16 }}>
              <div style={{ height: '100%', background: color, width: `${progress}%`, transition: 'width 0.4s' }} />
            </div>
          )}
          {mode === 'smart' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
              <span style={{ fontSize: 9, fontWeight: 700, color, letterSpacing: 1, textTransform: 'uppercase' }}>Smart</span>
              <div style={{ flex: 1, display: 'flex', gap: 2 }}>
                {Array.from({ length: Math.min(total, 20) }).map((_, i) => (
                  <div key={i} style={{ flex: 1, height: 4, borderRadius: 99, background: i < qi ? '#5FAD8E' : i === qi ? color : '#E8E5F0' }} />
                ))}
              </div>
              <span style={{ fontSize: 12, fontWeight: 700, color: '#9E9BB0' }}>{qi + 1}/{total}</span>
            </div>
          )}

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
            <button onClick={prev} style={{ width: 38, height: 38, borderRadius: '50%', border: '1.5px solid #E8E5F0', background: '#FFFFFF', cursor: 'pointer', fontSize: 16, color: '#9E9BB0' }}>{'<'}</button>
            <span style={{ fontSize: 13, fontWeight: 700, color: '#9E9BB0' }}>{qi + 1} of {total}</span>
            <button onClick={next} style={{ width: 38, height: 38, borderRadius: '50%', border: '1.5px solid #E8E5F0', background: '#FFFFFF', cursor: 'pointer', fontSize: 16, color: '#9E9BB0' }}>{'>'}</button>
          </div>

          <div onClick={() => setFlipped(f => !f)} style={{ width: '100%', perspective: 1400, cursor: 'pointer', marginBottom: 140 }}>
            <div style={{ position: 'relative', width: '100%', minHeight: 240, maxHeight: 380, transformStyle: 'preserve-3d', transition: 'transform 0.35s', transform: flipped ? 'rotateY(180deg)' : 'rotateY(0deg)' }}>
              <div style={{ position: 'relative', width: '100%', minHeight: 240, overflowY: 'auto', backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden', borderRadius: 20, padding: '36px 32px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', background: '#FFFFFF', border: '1.5px solid #E8E5F0', boxShadow: '0 6px 28px rgba(29,27,38,0.08)' }}>
                <div style={{ fontSize: 9, fontWeight: 700, letterSpacing: 2.5, textTransform: 'uppercase', color: '#C4C1D4', marginBottom: 16 }}>Question</div>
                {curCard.front_image_url && (
                  <div style={{ position: 'relative', marginBottom: 12 }}>
                    <img src={curCard.front_image_url} alt="Front" onClick={e => { e.stopPropagation(); setLightboxUrl(curCard.front_image_url!); setLightboxBlocks(curCard.front_blocks || []); setLightboxCard(curCard); setLightboxSide('front'); setLightboxFlipped(false); }} style={{ maxWidth: '100%', maxHeight: 160, objectFit: 'contain', borderRadius: 10, cursor: 'zoom-in', display: 'block' }} />
                    {curCard.front_blocks && curCard.front_blocks.length > 0 && (
                      <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', borderRadius: 10 }}>
                        {curCard.front_blocks.map((b, i) => <rect key={i} x={`${b.x}%`} y={`${b.y}%`} width={`${b.w}%`} height={`${b.h}%`} fill="var(--accent)" />)}
                      </svg>
                    )}
                    <div onClick={e => { e.stopPropagation(); setLightboxUrl(curCard.front_image_url!); setLightboxBlocks(curCard.front_blocks || []); setLightboxCard(curCard); setLightboxSide('front'); setLightboxFlipped(false); }} style={{ position: 'absolute', top: 6, right: 6, background: 'rgba(29,27,38,0.5)', borderRadius: 6, width: 24, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                    </div>
                  </div>
                )}
                {curCard.front && (() => {
                  const segments = parseContent(curCard.front);
                  const textSegs = segments.filter(s => s.type !== 'smiles');
                  const smileSegs = segments.filter(s => s.type === 'smiles');
                  return (
                    <div>
                      <div style={{ fontSize: 17, fontWeight: 600, lineHeight: 1.5, color: '#1D1B26', marginBottom: smileSegs.length > 0 ? 16 : 0 }}>
                        {textSegs.map((seg, i) =>
                          seg.type === 'katex-inline'
                            ? <KaTeXRenderer key={i} expression={seg.value} />
                            : seg.type === 'katex-block'
                            ? <KaTeXRenderer key={i} expression={seg.value} displayMode />
                            : <span key={i}>{seg.value}</span>
                        )}
                      </div>
                      {smileSegs.length > 0 && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
                          {smileSegs.map((seg, i) => (
                            <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                              <MoleculeStructure smiles={seg.value} width={120} height={90} />
                              {seg.label && <span style={{ fontSize: 10, fontWeight: 700, color: '#9E9BB0', letterSpacing: 0.5 }}>{seg.label}</span>}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })()}
                <div style={{ marginTop: 20, fontSize: 11, color: '#C4C1D4' }}>tap · left/right arrow to flip</div>
              </div>
              <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', minHeight: '100%', overflowY: 'auto', backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden', borderRadius: 20, padding: '36px 32px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', background: light, border: `1.5px solid color-mix(in srgb, var(--accent) 20%, transparent)`, transform: 'rotateY(180deg)' }}>
                <div style={{ fontSize: 9, fontWeight: 700, letterSpacing: 2.5, textTransform: 'uppercase', color, opacity: 0.7, marginBottom: 16 }}>Answer</div>
                {curCard.back_image_url && (
                  <div style={{ position: 'relative', marginBottom: 12 }}>
                    <img src={curCard.back_image_url} alt="Back" onClick={e => { e.stopPropagation(); setLightboxUrl(curCard.back_image_url!); setLightboxBlocks(curCard.back_blocks || []); setLightboxCard(curCard); setLightboxSide('back'); setLightboxFlipped(false); }} style={{ maxWidth: '100%', maxHeight: 160, objectFit: 'contain', borderRadius: 10, cursor: 'zoom-in', display: 'block' }} />
                    <div onClick={e => { e.stopPropagation(); setLightboxUrl(curCard.back_image_url!); setLightboxBlocks(curCard.back_blocks || []); setLightboxCard(curCard); setLightboxSide('back'); setLightboxFlipped(false); }} style={{ position: 'absolute', top: 6, right: 6, background: 'rgba(29,27,38,0.5)', borderRadius: 6, width: 24, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                    </div>
                  </div>
                )}
                {curCard.back && (() => {
                  const segments = parseContent(curCard.back);
                  const textSegs = segments.filter(s => s.type !== 'smiles');
                  const smileSegs = segments.filter(s => s.type === 'smiles');
                  return (
                    <div>
                      <div style={{ fontSize: 17, fontWeight: 600, lineHeight: 1.5, color: 'var(--accent-dark)', marginBottom: smileSegs.length > 0 ? 16 : 0 }}>
                        {textSegs.map((seg, i) =>
                          seg.type === 'katex-inline'
                            ? <KaTeXRenderer key={i} expression={seg.value} />
                            : seg.type === 'katex-block'
                            ? <KaTeXRenderer key={i} expression={seg.value} displayMode />
                            : <span key={i}>{seg.value}</span>
                        )}
                      </div>
                      {smileSegs.length > 0 && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
                          {smileSegs.map((seg, i) => (
                            <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                              <MoleculeStructure smiles={seg.value} width={120} height={90} />
                              {seg.label && <span style={{ fontSize: 10, fontWeight: 700, color: '#9E9BB0', letterSpacing: 0.5 }}>{seg.label}</span>}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>

          <div style={{ position: 'fixed', bottom: 72, left: 0, right: 0, padding: '0 20px', zIndex: 80 }}>
            <div style={{ maxWidth: 600, margin: '0 auto', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <button onClick={() => rate(false)} style={{ padding: '14px', borderRadius: 14, border: '1.5px solid #FDF2F2', background: '#FDF2F2', cursor: 'pointer', fontFamily: 'var(--font-jakarta)', textAlign: 'center' }}>
                <div style={{ fontSize: 15, fontWeight: 800, color: '#C47878', marginBottom: 2 }}>Missed It</div>
                <div style={{ fontSize: 9, color: '#C4C1D4' }}>press 1</div>
              </button>
              <button onClick={() => rate(true)} style={{ padding: '14px', borderRadius: 14, border: '1.5px solid #EDF7F2', background: '#EDF7F2', cursor: 'pointer', fontFamily: 'var(--font-jakarta)', textAlign: 'center' }}>
                <div style={{ fontSize: 15, fontWeight: 800, color: '#5FAD8E', marginBottom: 2 }}>Got It</div>
                <div style={{ fontSize: 9, color: '#C4C1D4' }}>press 2</div>
              </button>
            </div>
            <div style={{ maxWidth: 600, margin: '8px auto 0', display: 'flex', gap: 8 }}>
              <button onClick={() => { setFlipped(false); const card = mode === 'smart' ? queue[qi] : cards[qi]; if (card.id) flagCard(card.id); }} style={{ flex: 1, padding: '10px', borderRadius: 12, border: `1.5px solid ${curCard.id && flaggedCards.has(curCard.id) ? '#C8965A' : '#E8E5F0'}`, background: curCard.id && flaggedCards.has(curCard.id) ? '#FDF6EE' : '#FAFAF8', cursor: 'pointer', fontFamily: 'var(--font-jakarta)', textAlign: 'center' }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: curCard.id && flaggedCards.has(curCard.id) ? '#C8965A' : '#9E9BB0' }}>{curCard.id && flaggedCards.has(curCard.id) ? '🚩 Flagged' : '🏳 Flag Card'}</div>
              </button>
              <button onClick={() => { setFlipped(false); if (mode === 'smart') { const nq = [...queue]; const card = nq.splice(qi, 1)[0]; nq.push(card); setQueue(nq); } else { next(); } }} style={{ flex: 1, padding: '10px', borderRadius: 12, border: '1.5px solid #E8E5F0', background: '#FAFAF8', cursor: 'pointer', fontFamily: 'var(--font-jakarta)', textAlign: 'center' }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#9E9BB0' }}>Skip →</div>
              </button>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 16, justifyContent: 'center', marginTop: 16 }}>
            {[['←/→', 'flip'], ['↑', 'next'], ['↓', 'back'], ['1', 'missed'], ['2', 'got it']].map(([key, label]) => (
              <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 10, color: '#C4C1D4' }}>
                <span style={{ background: '#F3F1EC', border: '1px solid #E8E5F0', borderRadius: 4, padding: '1px 5px', fontFamily: 'monospace', fontSize: 9 }}>{key}</span>
                {label}
              </div>
            ))}
          </div>
        </main>
      )}

      {/* ── DONE SCREEN ── */}
      {screen === 'done' && (
        <main style={{ maxWidth: 500, margin: '0 auto', padding: '40px 20px 80px', textAlign: 'center' }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 16 }}>
            <IconDone size={72} />
          </div>
          <div style={{ fontSize: 26, fontWeight: 800, color: '#1D1B26', letterSpacing: '-0.5px', marginBottom: 8 }}>Session Complete</div>
          <div style={{ fontSize: 14, color: '#9E9BB0', lineHeight: 1.6, marginBottom: 28 }}>You reviewed <strong>{Object.keys(ratings).length} cards</strong>.</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10, maxWidth: 340, margin: '0 auto 28px' }}>
            {[{ n: Object.keys(ratings).length, l: 'Reviewed', c: color }, { n: knewWell, l: 'Knew Well', c: '#5FAD8E' }, { n: needWork, l: 'Needs Work', c: '#C47878' }, { n: cards.length, l: 'Total Cards', c: '#C8965A' }].map((s, i) => (
              <div key={i} style={{ background: '#FFFFFF', border: '1.5px solid #E8E5F0', borderRadius: 16, padding: '16px', textAlign: 'center', boxShadow: '0 1px 6px rgba(29,27,38,0.06)' }}>
                <div style={{ fontSize: 26, fontWeight: 800, color: s.c, marginBottom: 4 }}>{s.n}</div>
                <div style={{ fontSize: 11, color: '#9E9BB0', fontWeight: 600 }}>{s.l}</div>
              </div>
            ))}
          </div>

          {!saved && (
            <div style={{ background: light, borderRadius: 14, padding: '16px', marginBottom: 20, maxWidth: 340, margin: '0 auto 20px' }}>
              <div style={{ fontSize: 12, fontWeight: 700, color, marginBottom: 8 }}>Save this deck to study again later</div>
              <input value={deckName} onChange={e => setDeckName(e.target.value)} placeholder="Deck name..." style={{ width: '100%', padding: '9px 12px', border: '1.5px solid #E8E5F0', borderRadius: 9, fontFamily: 'var(--font-jakarta)', fontSize: 13, color: '#1D1B26', background: '#FFFFFF', outline: 'none', marginBottom: 10 }} />
              <div onClick={() => setScheduleReview(s => !s)} style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', marginBottom: 10 }}>
                <div style={{ width: 36, height: 20, borderRadius: 999, background: scheduleReview ? color : '#E8E5F0', transition: 'background 0.2s', position: 'relative', flexShrink: 0 }}>
                  <div style={{ position: 'absolute', top: 2, left: scheduleReview ? 18 : 2, width: 16, height: 16, borderRadius: '50%', background: 'white', transition: 'left 0.2s', boxShadow: '0 1px 4px rgba(0,0,0,0.15)' }} />
                </div>
                <span style={{ fontSize: 11, fontWeight: 700, color: scheduleReview ? color : '#9E9BB0' }}>Add to review schedule (Day +1, +3, +7)</span>
              </div>
              {error && <div role="alert" style={{ background: '#FDF2F2', color: '#A05050', borderRadius: 10, padding: '9px 12px', marginBottom: 10, fontSize: 12, fontWeight: 700, lineHeight: 1.5 }}>{error}</div>}
              <button onClick={saveDeck} disabled={!deckName.trim() || saving} style={{ width: '100%', padding: '11px', borderRadius: 10, border: 'none', background: color, color: 'white', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-jakarta)', opacity: !deckName.trim() ? 0.4 : 1 }}>
                {saving ? 'Saving...' : 'Save Deck'}
              </button>
            </div>
          )}
          {saved && (
            <div style={{ background: '#EDF7F2', borderRadius: 12, padding: '12px 16px', marginBottom: 20, maxWidth: 340, margin: '0 auto 20px' }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: '#5FAD8E' }}>✅ Deck saved to your library</div>
            </div>
          )}

          {studyMode === 'due' && activeDeck && (
            <div style={{ background: light, borderRadius: 14, padding: '16px', marginBottom: 16, maxWidth: 340, margin: '0 auto 16px' }}>
              <div style={{ fontSize: 13, fontWeight: 800, color, marginBottom: 6 }}>Due cards done — nice work.</div>
              <div style={{ fontSize: 12, color: '#6B6880', marginBottom: 12, lineHeight: 1.5 }}>Ready to run the full deck? You&apos;ll see today&apos;s cards again in the mix.</div>
              <button onClick={() => { if (activeDeck) studyDeck(activeDeck, deckCards, false); }} style={{ width: '100%', padding: '12px', borderRadius: 12, border: 'none', background: 'var(--accent-gradient)', color: 'white', fontSize: 13, fontWeight: 800, cursor: 'pointer', fontFamily: 'var(--font-jakarta)' }}>Study Full Deck</button>
            </div>
          )}
          <div style={{ display: 'flex', gap: 10, maxWidth: 340, margin: '0 auto' }}>
            <button onClick={restart} style={{ flex: 1, padding: '13px', borderRadius: 14, border: '1.5px solid #E8E5F0', background: '#F3F1EC', color: '#6B6880', fontSize: 13, fontWeight: 800, cursor: 'pointer', fontFamily: 'var(--font-jakarta)' }}>Study Again</button>
            <button onClick={() => setScreen('decks')} style={{ flex: 1, padding: '13px', borderRadius: 14, border: 'none', background: 'var(--accent-gradient)', color: 'white', fontSize: 13, fontWeight: 800, cursor: 'pointer', fontFamily: 'var(--font-jakarta)' }}>My Decks</button>
          </div>
        </main>
      )}

      {blockEditor && (
        <div style={{ position: 'fixed', inset: 0, background: '#000000', zIndex: 400, display: 'flex', flexDirection: 'column' }}>
          <div style={{ padding: '16px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.1)', flexShrink: 0 }}>
            <div>
              <div style={{ fontSize: 16, fontWeight: 800, color: 'white', marginBottom: 2 }}>Block Labels</div>
              <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.45)' }}>Drag to draw rectangles over labels to hide them</div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button onClick={() => { setBlockEditor(null); setDrawing(false); setDrawStart(null); setDrawCurrent(null); }} style={{ padding: '8px 14px', borderRadius: 999, border: '1.5px solid rgba(255,255,255,0.2)', background: 'transparent', color: 'rgba(255,255,255,0.7)', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-jakarta)' }}>Cancel</button>
              <button onClick={() => { if (blockEditor.side === 'front') setFrontBlocks(blockEditor.blocks); else setBackBlocks(blockEditor.blocks); setBlockEditor(null); setDrawing(false); setDrawStart(null); setDrawCurrent(null); }} style={{ padding: '8px 14px', borderRadius: 999, border: 'none', background: color, color: 'white', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-jakarta)' }}>Done</button>
            </div>
          </div>
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px', overflow: 'hidden' }}>
            <div
              ref={blockEditorRef}
              style={{ position: 'relative', display: 'inline-block', cursor: 'crosshair', userSelect: 'none', maxWidth: '100%', maxHeight: 'calc(100vh - 160px)' }}
              onMouseDown={handleBlockMouseDown}
              onMouseMove={handleBlockMouseMove}
              onMouseUp={handleBlockMouseUp}
              onMouseLeave={handleBlockMouseUp}
              onTouchStart={handleBlockTouchStart}
              onTouchMove={handleBlockTouchMove}
              onTouchEnd={handleBlockMouseUp}
            >
              <img src={blockEditor.imageUrl} alt="Edit" style={{ display: 'block', maxWidth: '100%', maxHeight: 'calc(100vh - 160px)', objectFit: 'contain', pointerEvents: 'none' }} />
              <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
                {blockEditor.blocks.map((b, i) => <rect key={i} x={`${b.x}%`} y={`${b.y}%`} width={`${b.w}%`} height={`${b.h}%`} fill="color-mix(in srgb, var(--accent) 75%, transparent)" stroke="var(--accent)" strokeWidth="2" />)}
                {drawing && drawStart && drawCurrent && (() => { const r = getDrawRect(drawStart, drawCurrent); return <rect x={`${r.x}%`} y={`${r.y}%`} width={`${r.w}%`} height={`${r.h}%`} fill="color-mix(in srgb, var(--accent) 40%, transparent)" stroke="var(--accent)" strokeWidth="2" strokeDasharray="4" />; })()}
              </svg>
              {blockEditor.blocks.map((b, i) => (
                <button key={i} onClick={() => setBlockEditor(prev => prev ? { ...prev, blocks: prev.blocks.filter((_, idx) => idx !== i) } : null)} style={{ position: 'absolute', left: `calc(${b.x + b.w / 2}% - 10px)`, top: `calc(${b.y + b.h / 2}% - 10px)`, width: 20, height: 20, background: 'rgba(0,0,0,0.7)', border: 'none', borderRadius: 999, color: 'white', cursor: 'pointer', fontSize: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1 }}>✕</button>
              ))}
            </div>
          </div>
          <div style={{ padding: '12px 20px', textAlign: 'center', fontSize: 11, color: 'rgba(255,255,255,0.35)', flexShrink: 0 }}>
            {blockEditor.blocks.length === 0 ? 'Drag over a label to block it out' : `${blockEditor.blocks.length} block${blockEditor.blocks.length !== 1 ? 's' : ''} · tap ✕ on a block to remove it`}
          </div>
        </div>
      )}

      {lightboxUrl && lightboxCard && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.92)', zIndex: 300, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
          <div style={{ perspective: 1400, cursor: 'pointer', maxWidth: '100%', maxHeight: '80vh', width: '100%', display: 'flex', justifyContent: 'center' }} onClick={() => setLightboxFlipped(f => !f)}>
            <div style={{ position: 'relative', width: '100%', maxWidth: 700, transformStyle: 'preserve-3d', transition: 'transform 0.4s', transform: lightboxFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)' }}>
              {/* Front face */}
              <div style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden', display: 'flex', justifyContent: 'center' }}>
                {lightboxSide === 'front' && lightboxCard.front_image_url ? (
                  <div style={{ position: 'relative' }}>
                    <img src={lightboxCard.front_image_url} alt="Front" style={{ maxWidth: '100%', maxHeight: '75vh', objectFit: 'contain', borderRadius: 12, display: 'block' }} />
                    {(lightboxCard.front_blocks || []).length > 0 && (
                      <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', borderRadius: 12 }}>
                        {(lightboxCard.front_blocks || []).map((b, i) => <rect key={i} x={`${b.x}%`} y={`${b.y}%`} width={`${b.w}%`} height={`${b.h}%`} fill="var(--accent)" />)}
                      </svg>
                    )}
                  </div>
                ) : lightboxSide === 'back' && lightboxCard.back_image_url ? (
                  <div style={{ position: 'relative' }}>
                    <img src={lightboxCard.back_image_url} alt="Back" style={{ maxWidth: '100%', maxHeight: '75vh', objectFit: 'contain', borderRadius: 12, display: 'block' }} />
                    {(lightboxCard.back_blocks || []).length > 0 && (
                      <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', borderRadius: 12 }}>
                        {(lightboxCard.back_blocks || []).map((b, i) => <rect key={i} x={`${b.x}%`} y={`${b.y}%`} width={`${b.w}%`} height={`${b.h}%`} fill="var(--accent)" />)}
                      </svg>
                    )}
                  </div>
                ) : null}
              </div>
              {/* Back face — the other side */}
              <div style={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden', transform: 'rotateY(180deg)', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                {lightboxSide === 'front' && lightboxCard.back_image_url ? (
                  <img src={lightboxCard.back_image_url} alt="Back revealed" style={{ maxWidth: '100%', maxHeight: '75vh', objectFit: 'contain', borderRadius: 12, display: 'block' }} />
                ) : lightboxSide === 'back' && lightboxCard.front_image_url ? (
                  <img src={lightboxCard.front_image_url} alt="Front revealed" style={{ maxWidth: '100%', maxHeight: '75vh', objectFit: 'contain', borderRadius: 12, display: 'block' }} />
                ) : (
                  <div style={{ color: 'white', fontSize: 18, fontWeight: 700, textAlign: 'center', padding: 20 }}>
                    {lightboxSide === 'front' ? lightboxCard.back : lightboxCard.front}
                  </div>
                )}
              </div>
            </div>
          </div>
          <div style={{ marginTop: 16, fontSize: 12, color: 'rgba(255,255,255,0.45)' }}>
            {lightboxFlipped ? 'Tap to flip back' : 'Tap to reveal answer'}
          </div>
          <button onClick={() => { setLightboxUrl(null); setLightboxBlocks([]); setLightboxCard(null); setLightboxFlipped(false); }} aria-label="Close" title="Close" style={{ position: 'absolute', top: 20, right: 20, background: 'rgba(255,255,255,0.15)', border: 'none', borderRadius: 999, color: 'white', width: 36, height: 36, fontSize: 18, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>✕</button>
        </div>
      )}
      <TabBar student={studentId} />
    </div>
  );
}

export default function StudentFlashcards() {
  return (
    <Suspense fallback={<div style={{ minHeight: '100vh', background: '#FAFAF8', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#9E9BB0', fontSize: 13 }}>Loading...</div>}>
      <StudentFlashcardsInner />
    </Suspense>
  );
}