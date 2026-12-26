// Quality checks, recordings, slide pictures, cut-off guides and countdown reminders. Every network call is faked, so
// nothing real is read, written or paid for.   Run: npx -y tsx e2e/unit/fixes.test.ts
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://fake.supabase.co'; process.env.SUPABASE_SERVICE_ROLE_KEY = 'fake'; process.env.ANTHROPIC_API_KEY = 'fake';
import { readFileSync } from 'fs';
import { NextRequest } from 'next/server';
import { normalizeQuestion, findDuplicates } from '../../lib/quizChecks';
import { parseJSONObject } from '../../lib/parseAI';
import { nudgesFor, oldNudgeIds } from '../../lib/examNudges';

let pass = 0, fail = 0;
const ok = (name: string, cond: unknown, extra: unknown = '') => { if (cond) pass++; else { fail++; console.log('  ✗', name, JSON.stringify(extra)); } };

// ── fake Supabase + Claude ──
const PUB = 'https://fake.supabase.co/storage/v1/object/public/slide-images/', GID = '00000000-0000-4000-8000-000000000001';
const store = new Map<string, string>(); let guide: Record<string, unknown> = {}; let stop: string | null = 'end_turn'; let claudeCalls: { max_tokens: number; messages: { content: { type: string }[] }[] }[] = []; let fetched: string[] = [];
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'content-type': 'application/json' } });
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const u = String(input instanceof Request ? input.url : input), m = init?.method || 'GET', body = typeof init?.body === 'string' ? JSON.parse(init.body) : null;
  if (u.includes('/auth/v1/user')) return json({ id: 'u1', email: 'p@example.com', aud: 'authenticated' });
  if (u.includes('/rest/v1/accounts')) return json([{ email: 'p@example.com', user_id: 'u1', role: 'parent', student_id: null, password_set_at: 'x' }]);
  if (u.includes('/rest/v1/study_guides')) { if (m === 'PATCH') { guide = { ...guide, ...body }; return new Response(null, { status: 204 }); } return json([guide]); }
  if (u.includes('/object/move')) {
    if (store.has(body.destinationKey)) return json({ statusCode: '409', error: 'Duplicate', message: 'The resource already exists' }, 400);
    if (!store.has(body.sourceKey)) return json({ statusCode: '404', error: 'not_found', message: 'Object not found' }, 400);
    store.set(body.destinationKey, store.get(body.sourceKey)!); store.delete(body.sourceKey); return json({ message: 'ok' });
  }
  if (u.includes('api.anthropic.com')) {
    claudeCalls.push(body);
    if (!body.stream) return json({ stop_reason: stop || 'end_turn', content: [{ type: 'thinking', thinking: '', signature: 'x' }, { type: 'text', text: 'words on the page' }] });
    const ev = [{ type: 'content_block_delta', delta: { type: 'text_delta', text: '<p>Hi</p>' } }, ...(stop ? [{ type: 'message_delta', delta: { stop_reason: stop } }] : [])];
    return new Response(ev.map(e => `data: ${JSON.stringify(e)}\n\n`).join(''), { status: 200 });
  }
  fetched.push(u); const fx = u.match(/(slides\.pptx|handout\.docx)$/)?.[1]; if (fx) return new Response(new Uint8Array(readFileSync(`e2e/fixtures/${fx}`)), { status: 200 });
  return new Response(new Uint8Array(100), { status: 200 });
}) as typeof fetch;
const headers = { 'sec-fetch-site': 'same-origin', authorization: 'Bearer t' };

async function main() {
  // ── duplicates ──
  const dups = (...q: string[]) => findDuplicates(q).length;
  ok('Na / Mg / Cl are different questions', dups('What is the electron configuration of a neutral Na atom?', 'What is the electron configuration of a neutral Mg atom?', 'What is the electron configuration of a neutral Cl atom?') === 0);
  ok('0.1 M / 0.01 M are different questions', dups('What is the pH of a 0.1 M solution of hydrochloric acid at equilibrium?', 'What is the pH of a 0.01 M solution of hydrochloric acid at equilibrium?') === 0);
  ok('Type I / Type II and 10^{-3} / 10^{3} differ', dups('Which patients develop type I hypersensitivity reactions quickly?', 'Which patients develop type II hypersensitivity reactions quickly?') === 0 && dups('Convert the measured concentration 10^{-3} molar into millimolar units', 'Convert the measured concentration 10^{3} molar into millimolar units') === 0);
  ok('real repeats are still caught', dups('What is the electron configuration of a neutral Na atom?', 'What is the electron configuration of the neutral Na atom?') === 1 && dups('In eukaryotes, where does the Krebs cycle take place within cells?', 'Where does the Krebs cycle take place within cells in eukaryotes?') === 1);

  // ── answer options ──
  const opts = (o: string[]) => { const q = normalizeQuestion({ type: 'mc', question: 'Q?', options: o, answer: 'A', explanation: 'e' }); return q?.type === 'mc' ? Object.values(q.options).join('|') : null; };
  ok('species names keep their initial', opts(['C. difficile', 'E. coli', 'B. subtilis', 'A. thaliana']) === 'C. difficile|E. coli|B. subtilis|A. thaliana', opts(['C. difficile', 'E. coli', 'B. subtilis', 'A. thaliana']));
  ok('real letter labels are still removed', opts(['A. one', 'B. two', 'C. three', 'D. four']) === 'one|two|three|four' && opts(['A) one', 'two', '(C) three', 'four']) === 'one|two|three|four');
  ok('a labelled species keeps its own initial', opts(['A. C. difficile', 'B. E. coli', 'C. B. subtilis', 'D. S. aureus']) === 'C. difficile|E. coli|B. subtilis|S. aureus');

  // ── notation in the checker's reply ──
  const p = (s: string) => parseJSONObject<{ q: string }>(s).q;
  ok('fractions, Greek and chemistry survive', p('{"q":"$\\frac{1}{2}$ $\\beta$ $\\ce{H2O}$ $\\underline{x}$"}') === '$\\frac{1}{2}$ $\\beta$ $\\ce{H2O}$ $\\underline{x}$');
  ok('properly written JSON is untouched', p(JSON.stringify({ q: 'line\none\t"two" $\\frac12$ \\\\ é \u0007' })) === 'line\none\t"two" $\\frac12$ \\\\ é \u0007');

  // ── slide pictures from two decks ──
  const { POST: pictures } = await import('../../app/api/guide-images/route');
  const a = 'temp-1700000000001-aaa/image1-png.jpg', b = 'temp-1700000000002-bbb/image1-png.jpg';
  store.set(a, 'deck A'); store.set(b, 'deck B');
  guide = { id: GID, student_id: 'matthew', content: `<img src="${PUB + a}"><img src="${PUB + b}">`, slide_image_paths: [PUB + a, PUB + b] };
  const keep = () => pictures(new NextRequest('http://localhost/api/guide-images', { method: 'POST', headers, body: JSON.stringify({ action: 'keep', guideId: GID }) })).then(r => r.json());
  const k = await keep(); const shown = [...String(guide.content).matchAll(/src="([^"]+)"/g)].map(x => store.get(x[1].replace(PUB, '')));
  ok('each deck keeps its own picture', k.moved === 2 && shown.join() === 'deck A,deck B', { k, shown });
  ok('saving again changes nothing', (await keep()).moved === 0);

  // ── recordings + cut-off guides ──
  const { POST: generate } = await import('../../app/api/generate-study-guide/route');
  const rec = (path: string) => ({ name: 'Lecture 5', url: `https://fake.supabase.co/storage/v1/object/public/resources/m/f/${path}` });
  const ask = async (resources: unknown[], transcripts: unknown[]) => {
    claudeCalls = []; fetched = [];
    const fd = new FormData(); fd.set('prompt', 'Make a guide'); fd.set('resources', JSON.stringify(resources)); fd.set('transcripts', JSON.stringify(transcripts));
    const res = await generate(new NextRequest('http://localhost/api/generate-study-guide', { method: 'POST', headers, body: fd })); return { status: res.status, text: await res.text() };
  };
  for (const ext of ['m4a', 'webm', 'mp3']) {
    const r = await ask([rec(`x.${ext}`)], [{ name: 'Lecture 5', text: 'spoken words', kind: 'audio' }]);
    ok(`a .${ext} recording goes as its transcript only`, r.status === 200 && claudeCalls.length === 1 && claudeCalls[0].messages[0].content.every(c => c.type === 'text') && /spoken words/.test(JSON.stringify(claudeCalls[0])) && fetched.length === 0, r);
  }
  const silent = await ask([rec('x.m4a')], []); ok('a recording with no transcript is refused, not guessed from', silent.status === 422 && /Lecture 5/.test(silent.text) && claudeCalls.length === 0, silent);
  await ask([rec('x.pdf')], []); ok('PDFs still go as documents', claudeCalls[0]?.messages[0].content.some(c => c.type === 'document'));
  const T = [{ name: 'n', text: 'words' }];

  // ── slides and Word files arrive as clean text ──
  const sent = () => (claudeCalls[0]?.messages[0].content as { type: string; text?: string }[] ?? []).map(c => c.text || '').join('\n');
  await ask([rec('slides.pptx')], []); const deck = sent();
  ok('slide text, table and symbols are sent', /Glycolysis & ATP/.test(deck) && /Hexokinase/.test(deck) && /ΔG = −16\.7/.test(deck), deck.slice(0, 600));
  ok('speaker notes are sent', /Professor note 2: this WILL be on the exam/.test(deck));
  ok('no parser internals are sent', !/"config"|newlineDelimiter|"metadata"/.test(deck) && deck.length < 2000, deck.length);
  await ask([rec('handout.docx')], []); ok('a short Word handout is read', /Quiz on Friday — chapters 3–5/.test(sent()) && !/"config"/.test(sent()), sent());
  const broken = await ask([{ ...rec('broken.pptx'), oldExam: true }], []); ok('an unreadable slide file is named, not guessed from', broken.status === 422 && /Lecture 5/.test(broken.text) && claudeCalls.length === 0, broken);
  stop = 'end_turn'; ok('a finished guide is not marked cut off', /"cutOff":false/.test((await ask([], T)).text));
  stop = 'max_tokens'; ok('a guide that ran out of room is marked cut off', /"cutOff":true/.test((await ask([], T)).text));
  stop = null; ok('a dropped connection is marked cut off', /"cutOff":true/.test((await ask([], T)).text));

  // ── photos: the answer is found even when the model thinks first ──
  stop = 'end_turn';
  const { POST: photo } = await import('../../app/api/extract-image-text/route');
  const { default: sharp } = await import('sharp');
  const png = await sharp({ create: { width: 8, height: 8, channels: 3, background: '#fff' } }).png().toBuffer();
  const pf = new FormData(); pf.set('file', new File([new Uint8Array(png)], 'board.png', { type: 'image/png' }));
  const read = await photo(new NextRequest('http://localhost/api/extract-image-text', { method: 'POST', headers, body: pf })).then(r => r.json());
  ok('text read from a photo survives a thinking block', read.transcript === 'words on the page', read);

  // ── nothing cut off is passed on as if it were complete ──
  const { claudeText, CUT_OFF_MESSAGE } = await import('../../lib/claude');
  stop = 'max_tokens'; claudeCalls = [];
  ok('a cut-off answer is refused, without paying for a retry', await claudeText({ content: [] }).then(() => false, e => e.message === CUT_OFF_MESSAGE) && claudeCalls.length === 1);
  const pf2 = new FormData(); pf2.set('file', new File([new Uint8Array(png)], 'board.png', { type: 'image/png' }));
  const part = await photo(new NextRequest('http://localhost/api/extract-image-text', { method: 'POST', headers, body: pf2 })).then(r => r.json());
  ok('a cut-off photo keeps its text and says so', /^words on the page/.test(part.transcript) && /could not be read/.test(part.transcript), part);
  stop = 'end_turn'; ok('a finished answer is returned', await claudeText({ content: [] }) === 'words on the page');

  // ── countdown reminders ──
  const n = nudgesFor('Exam 1', '2027-01-15'); ok('reminders fall 14, 7, 3 and 1 days before', n.map(x => x.due_date).join() === '2027-01-01,2027-01-08,2027-01-12,2027-01-14', n);
  const rows = [{ id: 'mine', title: 'Exam 1 tomorrow', due_date: '2027-01-14' }, { id: 'twin', title: 'Exam 1 tomorrow', due_date: '2027-01-14' }, { id: 'other', title: 'Exam 1 tomorrow', due_date: '2027-02-01' }];
  ok('older reminders: same wording and day, one only (another class may have a twin)', oldNudgeIds(rows, 'Exam 1', '2027-01-15').join() === 'mine');
  console.log(`fixes: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
}
main().catch(e => { console.error(e); process.exit(1); });
