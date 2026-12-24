// Real-storage check (needs a local build on :3112 started with CRON_SECRET=testcron): saved study guides keep their
// slide pictures, the nightly clean-up spares pictures in use, and nobody can touch another student's. Uses throwaway
// test accounts and files, all deleted at the end.
const fs = require('fs'); const path = require('path'); const crypto = require('crypto'); const root = '/Users/gregorypeters/ascend';
const { createClient } = require(path.join(root, 'node_modules/@supabase/supabase-js'));
for (const l of fs.readFileSync(path.join(root, '.env.local'), 'utf8').split('\n')) { const m = l.match(/^([A-Z0-9_]+)=(.*)$/); if (m) process.env[m[1]] = m[2].replace(/^"|"$/g, ''); }
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL, ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, BASE = 'http://localhost:3112';
const admin = createClient(URL_, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const B = admin.storage.from('slide-images');
let pass = 0, fail = 0; const ok = (n, c, x = '') => { if (c) { pass++; console.log('  ✓', n); } else { fail++; console.log('  ✗', n, typeof x === 'string' ? x : JSON.stringify(x)); } };
const JPG = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64');
const users = [], guides = [], files = [];
const mkUser = async (role, student) => { const email = `ascend-selftest-${role}-${Date.now()}@example.com`, pw = 'T-' + crypto.randomBytes(9).toString('hex'); const { data } = await admin.auth.admin.createUser({ email, password: pw, email_confirm: true }); users.push({ id: data.user.id, email }); await admin.from('accounts').insert({ email, role, student_id: student || null, user_id: data.user.id, password_set_at: new Date().toISOString() }); const c = createClient(URL_, ANON, { auth: { persistSession: false } }); const { data: s } = await c.auth.signInWithPassword({ email, password: pw }); return s.session.access_token; };
const call = (token, body) => fetch(BASE + '/api/guide-images', { method: 'POST', headers: { origin: BASE, 'content-type': 'application/json', authorization: 'Bearer ' + token }, body: JSON.stringify(body) }).then(async r => ({ status: r.status, body: await r.json().catch(() => null) }));
const exists = async name => { const dir = name.split('/').slice(0, -1).join('/'), f = name.split('/').pop(); const { data } = await B.list(dir, { search: f }); return (data || []).some(x => x.name === f); };
const put = async name => { await B.upload(name, JPG, { contentType: 'image/jpeg', upsert: true }); files.push(name); return B.getPublicUrl(name).data.publicUrl; };
(async () => {
  try {
    const parent = await mkUser('parent'), brynne = await mkUser('student', 'brynne');
    const tf = `temp-${Date.now()}-selftst`;
    const u1 = await put(`${tf}/slide1_image1.jpg`), u2 = await put(`${tf}/slide2_image1.jpg`);
    const { data: g } = await admin.from('study_guides').insert({ student_id: 'matthew', title: 'SELFTEST guide (safe to delete)', content: `<p>Fig</p><img src="${u1}"><img src="${u2}"><img src="${u1}">`, source_filename: 'x', slide_image_paths: [u1, u2] }).select('id').single(); guides.push(g.id);
    ok('not signed in -> refused', (await fetch(BASE + '/api/guide-images', { method: 'POST', headers: { origin: BASE, 'content-type': 'application/json' }, body: JSON.stringify({ action: 'keep', guideId: g.id }) })).status === 401);
    ok('another student cannot touch this guide', (await call(brynne, { action: 'keep', guideId: g.id })).status === 403 && (await call(brynne, { action: 'delete', guideId: g.id })).status === 403 && await exists(`${tf}/slide1_image1.jpg`));
    const k = await call(parent, { action: 'keep', guideId: g.id });
    const { data: after } = await admin.from('study_guides').select('content, slide_image_paths').eq('id', g.id).single();
    const perm = [`guides/${g.id}/${tf}-slide1_image1.jpg`, `guides/${g.id}/${tf}-slide2_image1.jpg`]; files.push(...perm);
    ok('saving moves the pictures to a permanent folder', k.status === 200 && k.body.moved === 2 && await exists(perm[0]) && await exists(perm[1]) && !(await exists(`${tf}/slide1_image1.jpg`)), k);
    ok('the saved guide now points at the permanent pictures, everywhere they appear', !after.content.includes('temp-') && (after.content.match(/\/guides\//g) || []).length === 3 && after.slide_image_paths.every(u => u.includes(`/guides/${g.id}/`)), after);
    const r = await fetch(after.slide_image_paths[0]); ok('the moved picture loads by its link', r.ok && (r.headers.get('content-type') || '').includes('image'), r.status);
    const k2 = await call(parent, { action: 'keep', guideId: g.id }); ok('saving again changes nothing', k2.status === 200 && k2.body.moved === 0);
    // nightly clean-up: an old temp folder still used by a saved guide survives; an unused one goes
    const oldUsed = `temp-1700000000000-oldused`, oldFree = `temp-1700000000001-oldfree`;
    const ou = await put(`${oldUsed}/a.jpg`); await put(`${oldFree}/b.jpg`);
    const { data: g2 } = await admin.from('study_guides').insert({ student_id: 'matthew', title: 'SELFTEST old guide (safe to delete)', content: `<img src="${ou}">`, source_filename: 'x', slide_image_paths: [ou] }).select('id').single(); guides.push(g2.id);
    const cl = await fetch(BASE + '/api/cleanup-temp-images', { headers: { authorization: 'Bearer testcron' } }).then(r => r.json());
    ok('nightly clean-up keeps pictures a saved guide uses, deletes unused old ones', await exists(`${oldUsed}/a.jpg`) && !(await exists(`${oldFree}/b.jpg`)) && (cl.paths || []).includes(`${oldFree}/b.jpg`) && !(cl.paths || []).some(p => p.startsWith(oldUsed) || p.startsWith('guides/')), cl);
    // discard: only temporary pictures can be dropped this way
    const du = await put(`temp-${Date.now()}-discard/c.jpg`);
    const d = await call(brynne, { action: 'discard', urls: [du, after.slide_image_paths[0], 'https://evil.example.com/x'] });
    ok('leaving an unsaved guide drops its temporary pictures, and nothing else', d.status === 200 && d.body.removed === 1 && !(await exists(du.split('/slide-images/')[1])) && await exists(perm[0]), d);
    const del = await call(parent, { action: 'delete', guideId: g.id });
    ok('deleting a guide removes its pictures', del.status === 200 && del.body.removed === 2 && !(await exists(perm[0])) && !(await exists(perm[1])), del);
  } catch (e) { fail++; console.log('  ✗ crashed:', e.message); }
  finally {
    if (guides.length) await admin.from('study_guides').delete().in('id', guides);
    await B.remove(files);
    for (const u of users) { await admin.from('accounts').delete().eq('email', u.email); await admin.auth.admin.deleteUser(u.id); }
    const { data: left } = await admin.auth.admin.listUsers({ page: 1, perPage: 50 }); const { count } = await admin.from('study_guides').select('id', { count: 'exact', head: true }).like('title', 'SELFTEST%');
    console.log(`  cleanup: logins ${left.users.length} (should be 4), test guides left ${count}`);
    console.log(`slide pictures: ${pass} passed, ${fail} failed`);
  }
})();
