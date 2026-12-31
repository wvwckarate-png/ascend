// Keeps lecture sound on the device (IndexedDB) until it is safely uploaded, so a crash, a closed app or a dead spot in the
// lecture hall doesn't lose it. If the browser won't store it, it is held in memory for this visit instead.
export type LectureJob = {
  id: string; studentId: string; folderId: string; classId: string; title: string; oldExam: boolean; ext: string;
  total: number | null;                                                    // null while it is still being recorded
  rowSaved: boolean; where: string; newFolder?: { id: string; class_id: string; name: string };
};
export type LecturePiece = { key: string; id: string; index: number; blob: Blob; ext: string; mime: string };
const jobs = new Map<string, LectureJob>(), pieces = new Map<string, LecturePiece>();
let opening: Promise<IDBDatabase | null> | null = null;
const db = () => (opening ??= new Promise(resolve => {
  try {
    const r = indexedDB.open('ascend-lectures', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('jobs', { keyPath: 'id' }); r.result.createObjectStore('pieces', { keyPath: 'key' }); };
    r.onsuccess = () => resolve(r.result); r.onerror = () => resolve(null); r.onblocked = () => resolve(null);
  } catch { resolve(null); }
}));
async function run<T>(store: 'jobs' | 'pieces', mode: IDBTransactionMode, act: (s: IDBObjectStore) => IDBRequest): Promise<T | null> {
  const d = await db(); if (!d) return null;
  return new Promise(resolve => {
    try {
      const tx = d.transaction(store, mode), req = act(tx.objectStore(store));
      tx.oncomplete = () => resolve(req.result as T); tx.onerror = tx.onabort = () => resolve(null);
    } catch { resolve(null); }
  });
}
const keyOf = (id: string, index: number) => `${id}/${String(index).padStart(3, '0')}`;

export async function saveJob(j: LectureJob) { jobs.set(j.id, j); await run('jobs', 'readwrite', s => s.put(j)); }
export async function allJobs(): Promise<LectureJob[]> {
  for (const j of (await run<LectureJob[]>('jobs', 'readonly', s => s.getAll())) || []) if (!jobs.has(j.id)) jobs.set(j.id, j);
  return [...jobs.values()];
}
export async function savePiece(p: Omit<LecturePiece, 'key'>) { const row = { ...p, key: keyOf(p.id, p.index) }; pieces.set(row.key, row); await run('pieces', 'readwrite', s => s.put(row)); }
export async function piecesOf(id: string): Promise<LecturePiece[]> {
  const kept = (await run<LecturePiece[]>('pieces', 'readonly', s => s.getAll(IDBKeyRange.bound(`${id}/`, `${id}/\uffff`)))) || [];
  const all = new Map(kept.map(p => [p.key, p])); for (const p of pieces.values()) if (p.id === id) all.set(p.key, p);
  return [...all.values()].sort((a, b) => a.index - b.index);
}
export async function dropPiece(id: string, index: number) { const k = keyOf(id, index); pieces.delete(k); await run('pieces', 'readwrite', s => s.delete(k)); }
export async function dropJob(id: string) { for (const p of await piecesOf(id)) await dropPiece(id, p.index); jobs.delete(id); await run('jobs', 'readwrite', s => s.delete(id)); }
