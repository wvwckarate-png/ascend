// Recording a lecture the way a student does it: one tap to start, one to stop, and nothing lost when things go wrong.
const h = require('./lib');
const path = require('path'), fs = require('fs'), os = require('os');
const PNG = path.join(os.tmpdir(), 'board.png'); fs.writeFileSync(PNG, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64'));
const WAV = path.join(os.tmpdir(), 'New Recording 7.wav');
{ const n = 8000 * 1000, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(16000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); fs.writeFileSync(WAV, b); }
const ID = '00000000-0000-4000-8000-0000000000aa';
const SAVED = '=== LECTURE NOTES ===\n## Overview\nHow buffers hold pH steady.\n## Buffers\n- A **buffer** resists change\n  - needs a weak acid\n## What the professor stressed\n- “This will be on the exam” [4:00]\n\n=== FULL TRANSCRIPT ===\n[0:00] So today, buffers.';

async function open(s, url, { mocks = {}, init, pieceMs = 600000 } = {}) {
  const page = await h.newPage({ width: 400, height: 900 }); await h.fakeClock(page, '2026-11-16T10:05:00-05:00');   // a Monday
  await page.evaluateOnNewDocument(ms => { window.__lecturePieceMs = ms; const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); navigator.mediaDevices.getUserMedia = async c => { const st = await real(c); window.__track = st.getAudioTracks()[0]; return st; }; }, pieceMs);
  if (init) await page.evaluateOnNewDocument(init);
  const t = page.t;
  const classes = [{ id: 'c2', student_id: s, name: 'Hist 152', semester: 'Fall', professor: '', class_time: 'Tue/Thu', is_active: true, grade_only: false }, { id: 'c1', student_id: s, name: 'BIO 115', semester: 'Fall', professor: 'Dr Smith', class_time: 'Mon/Wed/Fri', is_active: true, grade_only: false }, { id: 'c3', student_id: s, name: 'PHYS 101', semester: 'Fall', professor: '', class_time: 'Mon/Wed/Fri', is_active: true, grade_only: false }];
  t.mocks.classes = q => { const id = (q.get('id') || '').replace('eq.', ''); return id ? classes.filter(c => c.id === id) : classes; };
  const folders = [{ id: 'f-old', class_id: 'c1', name: 'Exam 1', exam_date: '2026-09-01' }, { id: 'f-far', class_id: 'c1', name: 'Final', exam_date: '2026-12-20' }, { id: 'f-next', class_id: 'c1', name: 'Exam 2', exam_date: '2026-11-30' }, { id: 'f-h', class_id: 'c2', name: 'Midterm', exam_date: null }];
  t.mocks.exam_folders = q => { const id = (q.get('id') || '').replace('eq.', ''), c = (q.get('class_id') || '').replace('eq.', ''); return id ? folders.filter(f => f.id === id) : c && !c.startsWith('in.') ? folders.filter(f => f.class_id === c) : folders; };
  // files saved during the test show up on the shelves, as they would for real
  t.mocks.resources = q => t.writes.filter(w => w.table === 'resources' && w.method === 'POST' && (!q.get('file_name') || / · photo /.test(w.body.file_name))).map(w => ({ created_at: '2026-11-16T15:05:00Z', ...w.body }));
  t.apiMocks['/api/study-days'] = { json: { days: [] } }; t.apiMocks['/api/extract-image-text'] = { json: { transcript: 'text on the board' } };
  t.apiMocks['/api/lecture'] = ({ bodyText }) => ({ json: JSON.parse(bodyText).action === 'finish' ? { state: 'done', title: 'Lecture Nov 16: Buffers' } : { state: 'done' } });
  Object.assign(t.mocks, mocks);
  await h.go(page, url, 1300);
  return page;
}
const bar = page => page.$eval('[data-recording]', e => `${e.dataset.recording}|${e.innerText.replace(/\n/g, ' ')}`).catch(() => '');
const work = page => page.$eval('[data-lecture-work]', e => `${e.dataset.lectureWork}|${e.innerText.replace(/\n/g, ' ')}`).catch(() => '');
const until = async (f, ms = 12000) => { const end = Date.now() + ms; for (;;) { const v = await f(); if (v || Date.now() > end) return v; await h.sleep(200); } };
const becomes = (page, phase, ms) => until(async () => (await work(page)).startsWith(phase), ms);
const tap = (page, sel) => page.$eval(sel, e => e.click());
const row = page => page.t.writes.find(w => w.table === 'resources' && w.method === 'POST' && w.body.file_type === 'audio');
const sent = page => page.t.writes.filter(w => w.table === 'storage' && /\/p\d{3}\./.test(w.query)).map(w => w.query.split('?')[0]);
const asks = page => page.t.apiCalls.filter(c => c.path === '/api/lecture').map(c => JSON.parse(c.bodyText));
const left = page => page.evaluate(() => new Promise(r => { const q = indexedDB.open('ascend-lectures', 1); q.onsuccess = () => { const tx = q.result.transaction(['jobs', 'pieces']); const a = tx.objectStore('jobs').count(), b = tx.objectStore('pieces').count(); tx.oncomplete = () => { r(a.result + b.result); q.result.close(); }; }; }));

h.run('lecture', async () => {
  await Promise.all(h.STUDENTS.map(async s => {
    const ck = (n, c, x) => h.check(`${s}: ${n}`, c, x);

    // ── home: visible without a menu, one tap, survives moving around ──
    let page = await open(s, `/${s}`, { pieceMs: 5000 });
    const card = await page.$eval('[data-record-home]', e => ({ top: e.getBoundingClientRect().top, names: [...e.querySelectorAll('[data-record]')].map(b => b.innerText.trim()) }));
    ck('home shows Record a lecture near the top, no menu needed, today’s classes first', card.top < 400 && card.names.join() === 'BIO 115,PHYS 101,Hist 152', JSON.stringify(card));
    await tap(page, '[data-record="c1"]');
    ck('one tap on the class starts recording, filed under its next exam', await until(async () => /^on\|0:0\d BIO 115 · Exam 2 Photo Stop/.test(await bar(page)), 4000), await bar(page));
    await page.evaluate(() => [...document.querySelectorAll('nav a')].find(a => /Classes/.test(a.innerText)).click()); await h.sleep(5500);
    ck('it keeps recording while he moves to another page', /\/classes$/.test(page.url()) && /^on\|0:(0[5-9]|1\d)/.test(await bar(page)), page.url() + await bar(page));
    ck('finished pieces are uploaded and written out while still recording', await until(async () => sent(page).length >= 1 && asks(page).some(a => a.action === 'piece' && a.index === 0) && !asks(page).some(a => a.action === 'finish'), 8000), JSON.stringify(sent(page)));
    await h.clickText(page, 'Photo', { tag: 'button', exact: true }); await h.sleep(400);
    ck('a photo during the lecture asks nothing about where to file it', /Add a photo to this lecture/.test(await h.text(page)) && !(await page.$('[data-capture] select')));
    await (await page.$('[data-capture] input[type=file]')).uploadFile(PNG); await h.sleep(300); await h.clickText(page, 'Save 1 photo', { tag: 'button' }); await h.sleep(1200);
    const ph = page.t.writes.find(w => w.table === 'resources' && w.body?.file_type === 'image')?.body;
    ck('and it is saved with that lecture, still recording', ph && ph.file_name === 'Lecture Nov 16, 10:05 AM · photo 1' && ph.folder_id === 'f-next' && /^on/.test(await bar(page)), JSON.stringify(ph));
    await tap(page, '[data-stop]');
    ck('one tap stops: no naming, no saving, and the notes get made', await becomes(page, 'done'), await work(page));
    const r = row(page).body, up = sent(page);
    ck('it is one class file, its pieces in one folder, in order', r.file_name === 'Lecture Nov 16, 10:05 AM' && r.folder_id === 'f-next' && page.t.writes.filter(w => w.table === 'resources' && w.body?.file_type === 'audio').length === 1 && up.length >= 2 && up.every((u, i) => u.includes(`resources/${s}/f-next/lecture-${r.id}/p00${i}.`)) && r.storage_url.endsWith(up[0].split('/resources/')[1]), JSON.stringify(up));
    ck('it takes its name from the topic, and nothing stays behind on the device', /Lecture Nov 16: Buffers Your notes are ready/.test(await work(page)) && (await left(page)) === 0, await work(page));
    page.t.mocks.resources = [{ ...r, transcript: SAVED, file_name: 'Lecture Nov 16: Buffers', created_at: '2026-11-16T15:05:00Z' }];
    await h.clickText(page, 'Open', { tag: 'a', exact: true }); await h.sleep(1500);
    ck('Open goes to the notes', /What the professor stressed/.test(await h.text(page)) && !(await page.$('[data-lecture-work]')));
    ck('recording from home: no errors', page.t.errors.length === 0, page.t.errors.join('|')); await page.close();

    // ── inside an exam folder; and the app closing mid-lecture ──
    page = await open(s, `/${s}/classes/c1/f-far`);
    const b = await page.$eval('[data-record]', e => ({ top: e.getBoundingClientRect().top, w: e.getBoundingClientRect().width, t: e.innerText }));
    ck('the exam folder has one big Record button at the top', b.top < 420 && b.w > 280 && /Record lecture/.test(b.t) && /saved in Final/.test(b.t), JSON.stringify(b));
    await tap(page, '[data-record]'); await h.sleep(6800);
    ck('one tap records into the folder he is in', /^on\|0:0[5-9] BIO 115 · Final/.test(await bar(page)) && !(await page.$('[data-capture]')), await bar(page));
    await page.reload({ waitUntil: 'networkidle2' });
    ck('if Ascend closes mid-lecture, what was recorded is saved when it opens again', (await becomes(page, 'done')) && row(page)?.body.folder_id === 'f-far' && sent(page).length === 1, await work(page));
    ck('and it appears on the shelf', await until(async () => (await page.$$('[data-shelf="class"] [data-file-card]')).length === 1 && /Open notes/.test(await h.text(page)), 4000));
    page.t.storageList = [{ name: 'p000.webm' }, { name: 'p000.json' }];
    await page.$eval('[data-file-card] button[aria-label="Delete"]', e => e.click()); await h.sleep(900);
    ck('deleting a lecture removes every piece of it', page.t.writes.some(w => w.table === 'storage' && w.method === 'DELETE' && /p000\.webm/.test(w.files) && /p000\.json/.test(w.files)));
    await page.close();

    // ── a class with no exam folder; no signal; a failure on the server ──
    page = await open(s, `/${s}/classes/c3`);
    ck('the class page has the button too', /Record today’s lecture/.test(await page.$eval('[data-record]', e => e.innerText)));
    await tap(page, '[data-record]'); await h.sleep(2500);
    await h.clickText(page, 'Photo', { tag: 'button', exact: true }); await h.sleep(300); await (await page.$('[data-capture] input[type=file]')).uploadFile(PNG); await h.sleep(300); await h.clickText(page, 'Save 1 photo', { tag: 'button' }); await h.sleep(1800);
    const ws = page.t.writes.filter(w => w.method === 'POST' && ['exam_folders', 'resources'].includes(w.table));
    ck('an early photo in a class with no exam folder makes the folder first', ws.length === 2 && ws[0].table === 'exam_folders' && ws[1].body.folder_id === ws[0].body.id, JSON.stringify(ws)); page.t.offline = true; await tap(page, '[data-stop]');
    ck('with no signal the lecture stays safe on the device', (await becomes(page, 'offline')) && /Safe on this device/.test(await work(page)) && (await left(page)) >= 2, await work(page));
    let n = 0; page.t.apiMocks['/api/lecture'] = ({ bodyText }) => (JSON.parse(bodyText).action === 'finish' && n++ === 0 ? { status: 502, json: { error: 'The recording is saved, but part of it could not be written out yet.' } } : { json: { state: 'done' } });
    page.t.offline = false; await page.evaluate(() => { window.dispatchEvent(new Event('online')); });
    ck('back online it uploads by itself; a server problem is said plainly', (await becomes(page, 'failed')) && /could not be written out yet/.test(await work(page)), await work(page));
    const made = page.t.writes.find(w => w.table === 'exam_folders' && w.method === 'POST')?.body;
    ck('a class with no exam folder gets one instead of an error', made && made.name === 'Exam 1' && made.class_id === 'c3' && row(page).body.folder_id === made.id, JSON.stringify(made));
    await h.clickText(page, 'Try again', { tag: 'button' }); ck('Try again finishes it without uploading twice', (await becomes(page, 'done')) && sent(page).length === 1);
    ck('trouble along the way: no page errors', page.t.errors.filter(e => /pageerror/.test(e)).length === 0, page.t.errors.join('|')); await page.close();

    // ── a phone call; a tap by mistake; a blocked microphone ──
    page = await open(s, `/${s}/classes/c1/f-next`);
    await tap(page, '[data-record]'); await h.sleep(5600); await page.evaluate(() => { window.__track.dispatchEvent(new Event('ended')); }); await h.sleep(500);
    ck('an interruption is announced, with a way to carry on', /^interrupted\|Recording stopped .*safe.* Keep recording Finish/.test(await bar(page)), await bar(page));
    await h.clickText(page, 'Keep recording', { tag: 'button' }); await h.sleep(3500);
    ck('Keep recording continues the same lecture', /^on\|0:0[6-9]|^on\|0:1/.test(await bar(page)), await bar(page));
    await tap(page, '[data-capture-open="photo"]'); await h.sleep(300); ck('the folder’s own Photo button also adds to the lecture being recorded', /Add a photo to this lecture/.test(await h.text(page))); await tap(page, '[data-capture] [aria-label="Close"]');
    await tap(page, '[data-stop]'); await becomes(page, 'done');
    ck('both halves end up in one lecture', sent(page).length === 2 && page.t.writes.filter(w => w.table === 'resources' && w.method === 'POST').length === 1, JSON.stringify(sent(page)));
    page.t.writes.length = 0; await tap(page, '[data-record]'); await h.sleep(900); await tap(page, '[data-stop]'); await h.sleep(900);
    ck('a tap by mistake leaves nothing behind', /too short to keep/.test(await h.text(page)) && page.t.writes.length === 0 && (await left(page)) === 0);
    await page.evaluate(() => { navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('no', 'NotAllowedError'); }; }); await tap(page, '[data-record]'); await h.sleep(500);
    ck('a blocked microphone says what to do', /isn’t allowed to use the microphone/.test(await h.text(page)) && !(await page.$('[data-recording]')));
    // ── a Voice Memo through + Upload ──
    await h.clickText(page, '+ Upload', { tag: 'button', exact: true }); await h.sleep(300); await page.evaluate(() => [...document.querySelectorAll('div')].filter(d => d.innerText.trim() === 'Audio').pop().click()); await h.sleep(300);
    await (await page.$('input[type=file][accept*=".m4a"]')).uploadFile(WAV); await h.sleep(400);
    page.t.writes.length = 0; await page.evaluate(() => [...document.querySelectorAll('button')].filter(x => /add resource|upload|save/i.test(x.innerText)).pop().click());
    ck('a long uploaded recording is split up and written out in the background', (await until(async () => sent(page).length === 3, 9000)) && (await becomes(page, 'done')) && row(page).body.file_name === 'New Recording 7', JSON.stringify(sent(page)));
    await page.close();

    // ── the + menu, and the lecture page ──
    page = await open(s, `/${s}/calendar`);
    await page.evaluate(() => [...document.querySelectorAll('button')].find(x => x.querySelector('svg line[x1="10"]')).click()); await h.sleep(900);
    await tap(page, '[data-record="c1"]'); ck('the + menu also starts on one tap', (await until(async () => /^on/.test(await bar(page)), 4000)) && !/Quick Add Task/.test(await h.text(page)));
    await h.sleep(3200); await tap(page, '[data-stop]'); await becomes(page, 'done'); await page.close();
    const base = { id: ID, folder_id: 'f-next', file_name: 'Lecture Nov 16: Buffers', file_type: 'audio', storage_url: `https://${h.SB}/storage/v1/object/public/resources/${s}/f-next/lecture-${ID}/p000.m4a`, created_at: '2026-11-16T15:05:00Z' };
    page = await open(s, `/${s}/lecture/${ID}`, { mocks: { resources: [{ ...base, transcript: SAVED }] } });
    ck('the lecture page shows the notes tidily, transcript tucked away', (await page.$$eval('[data-notes] h2', e => e.map(x => x.innerText).join())) === 'Overview,Buffers,What the professor stressed' && (await page.$$('[data-notes] b')).length === 1 && !/\*\*|===/.test(await h.text(page)) && !(await page.$('details[open]')));
    ck('a finished lecture offers no sound to play, and says why', !/Listen to the recording/.test(await h.text(page)) && !!(await page.$('[data-cleared]')));
    await page.select('select[aria-label="Filed under"]', 'f-far'); await h.sleep(600);
    ck('a lecture can be moved to another exam', page.t.writes.some(w => w.table === 'resources' && w.method === 'PATCH' && w.body.folder_id === 'f-far'));
    ck('lecture page: no errors', page.t.errors.length === 0, page.t.errors.join('|')); await page.close();
    let written = false; page = await open(s, `/${s}/lecture/${ID}`, { mocks: { resources: () => [{ ...base, transcript: written ? SAVED : null }] } });
    page.t.apiMocks['/api/lecture'] = () => { written = true; return { json: { state: 'done' } }; };
    ck('one not written out yet can still be played', /Listen to the recording/.test(await h.text(page)));
    await h.clickText(page, 'Write it out', { tag: 'button' }); ck('a recording that was never written out can be, from its page', await until(async () => /What the professor stressed/.test(await h.text(page)), 5000)); await page.close();

    // ── photos are stored small ──
    page = await open(s, `/${s}/classes/c1/f-next`); await h.clickText(page, 'Photo', { tag: 'button', exact: true }); await h.sleep(300);
    const sizes = await page.evaluate(async () => {
      const c = document.createElement('canvas'); c.width = 4032; c.height = 3024; const x = c.getContext('2d'), d = x.createImageData(4032, 3024);
      for (let i = 0; i < d.data.length; i += 4) { const v = 200 + Math.random() * 40; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } x.putImageData(d, 0, 0);
      const b = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.95)), dt = new DataTransfer(); dt.items.add(new File([b], 'IMG_1.jpeg', { type: 'image/jpeg' }));
      const real = window.fetch; window.__sent = []; window.fetch = (u, o) => { if (String(u?.url || u).includes('/storage/v1/object/') && o?.body) { const f = o.body instanceof FormData ? [...o.body.values()].find(v => v instanceof Blob) : o.body; if (f instanceof Blob) createImageBitmap(f).then(p => window.__sent.push([f.size, p.width, p.height])); } return real(u, o); };
      const input = document.querySelector('[data-capture] input[type=file]'); input.files = dt.files; input.dispatchEvent(new Event('change', { bubbles: true })); return b.size;
    });
    await h.sleep(300); await h.clickText(page, 'Save 1 photo', { tag: 'button' }); await until(() => page.evaluate(() => window.__sent.length > 0), 6000);
    const [size, w0, h0] = (await page.evaluate(() => window.__sent[0])) || [];
    await until(async () => page.t.writes.some(w => w.table === 'storage' && /\.jpg/.test(w.query)), 6000);
    ck('a full-size phone photo is shrunk before it is stored, shape kept', w0 === 2200 && h0 === 1650 && size < sizes / 3 && page.t.writes.some(w => w.table === 'storage' && /\.jpg/.test(w.query)), JSON.stringify([sizes, size, w0, h0, page.t.writes.map(w => w.query)])); await page.close();

    // ── it knows which class he is in ──
    const timed = [{ id: 'c2', name: 'Hist 152', semester: 'Fall', class_time: 'Tue/Thu 10:00 AM-10:50 AM' }, { id: 'c3', name: 'PHYS 101', semester: 'Fall', class_time: 'Mon/Wed/Fri' }, { id: 'c1', name: 'BIO 115', semester: 'Fall', class_time: 'Mon/Wed/Fri 10:00 AM-10:50 AM' }].map(c => ({ ...c, student_id: s, is_active: true, grade_only: false }));
    page = await open(s, `/${s}`, { mocks: { classes: q => { const id = (q.get('id') || '').replace('eq.', ''); return id ? timed.filter(c => c.id === id) : timed; } } });
    ck('Monday 10:05 puts the Monday 10:00 class first, large; the others stay one tap away', /^Record BIO 115\s+Started at 10:00 AM$/.test(await page.$eval('[data-likely]', e => e.innerText)) && (await page.$$eval('[data-record-home] [data-record]', e => e.map(x => x.dataset.record).join())) === 'c1,c3,c2', await page.$eval('[data-record-home]', e => e.innerText));
    await tap(page, '[data-set-times]'); await h.sleep(400);
    ck('class times show what is already saved', (await page.$eval('[aria-label="BIO 115 starts"]', e => e.value)) === '10:00' && (await page.$eval('[aria-label="BIO 115 Monday"]', e => e.getAttribute('aria-pressed'))) === 'true' && (await page.$eval('[aria-label="BIO 115 Tuesday"]', e => e.getAttribute('aria-pressed'))) === 'false');
    await h.setInput(page, '[aria-label="PHYS 101 starts"]', '13:00'); await h.setInput(page, '[aria-label="PHYS 101 ends"]', '13:50'); page.t.writes.length = 0;
    await h.clickText(page, 'Save times', { tag: 'button' }); await h.sleep(700);
    const tw = page.t.writes.filter(w => w.table === 'classes');
    ck('and only the class he changed is saved', tw.length === 1 && tw[0].query.includes('c3') && tw[0].body.class_time === 'Mon/Wed/Fri 1:00 PM-1:50 PM' && !(await page.$('[data-class-times]')), JSON.stringify(tw));
    await tap(page, '[data-likely]'); ck('one tap records the suggested class', await until(async () => /^on.*BIO 115 · Exam 2/.test(await bar(page)), 4000), await bar(page));
    await h.sleep(600); await tap(page, '[data-stop]'); await h.sleep(600); ck('suggestion: no errors', page.t.errors.length === 0, page.t.errors.join('|')); await page.close();
    page = await open(s, `/${s}`, { mocks: { resources: [{ id: 'x', folder_id: 'f-h', file_name: 'Lecture Nov 9: Rome', file_type: 'audio', created_at: '2026-11-09T15:08:00Z' }] } });
    ck('with no times entered, it learns from when he recorded before', /Record Hist 152\s+You usually record it around now/.test(await page.$eval('[data-likely]', e => e.innerText).catch(() => '')));
    await page.close();
    page = await open(s, `/${s}/classes/c1`); await h.clickText(page, 'Edit', { tag: 'button', exact: true }); await h.sleep(400);
    await tap(page, '[aria-label="class Tuesday"]'); await h.clickText(page, 'Lab or another time', { tag: 'button' }); await h.sleep(200); await tap(page, '[aria-label="class Thursday (time 2)"]'); await h.setInput(page, '[aria-label="class starts (time 2)"]', '14:00'); await h.clickText(page, 'Save Changes', { tag: 'button' }); await h.sleep(500);
    ck('Edit class can change times and add a lab', page.t.writes.some(w => w.table === 'classes' && w.body.class_time === 'Mon/Tue/Wed/Fri; Thu 2:00 PM'), JSON.stringify(page.t.writes));
    await page.close();
  }));
});
