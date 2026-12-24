import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '../../../lib/supabaseAdmin';
import { requireSameOrigin, rateLimit, clientKey } from '../../../lib/apiGuard';
import { getCaller } from '../../../lib/authServer';

export const dynamic = 'force-dynamic';

// Pictures pulled from lecture slides into a study guide. While a guide is being made they sit in a temporary folder
// (temp-…) that the nightly clean-up removes after a day. When the guide is SAVED they must move to a permanent folder,
// or the saved guide loses its figures. Browsers can't touch this storage directly, so it happens here.
//   { action: 'keep',    guideId }  — move the saved guide's pictures to guides/<guideId>/ and update the guide
//   { action: 'delete',  guideId }  — remove the guide's pictures (called just before the guide itself is deleted)
//   { action: 'discard', urls }     — drop an unsaved guide's temporary pictures
const BUCKET = 'slide-images';
const marker = `/storage/v1/object/public/${BUCKET}/`;
const nameOf = (url: unknown) => (typeof url === 'string' && url.includes(marker) ? decodeURIComponent(url.split(marker)[1].split('?')[0]) : '');
const isTemp = (name: string) => /^temp-\d+(-[a-z0-9]+)?\/[^/]+$/.test(name);

export async function POST(req: NextRequest) {
  const blocked = requireSameOrigin(req) || rateLimit(`guide-images:${clientKey(req)}`, 60, 10 * 60 * 1000);
  if (blocked) return blocked;
  const caller = await getCaller(req);
  if (!caller) return NextResponse.json({ error: 'Please sign in again.' }, { status: 401 });
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Bad request' }, { status: 400 }); }

  if (body.action === 'discard') {
    const names = (Array.isArray(body.urls) ? body.urls : []).map(nameOf).filter(isTemp).slice(0, 200);
    if (names.length) await supabaseAdmin.storage.from(BUCKET).remove(names);
    return NextResponse.json({ removed: names.length });
  }

  const guideId = typeof body.guideId === 'string' && /^[0-9a-f-]{36}$/i.test(body.guideId) ? body.guideId : '';
  if (!guideId) return NextResponse.json({ error: 'Bad request' }, { status: 400 });
  const { data: guide } = await supabaseAdmin.from('study_guides').select('id, student_id, content, slide_image_paths').eq('id', guideId).maybeSingle();
  if (!guide) return NextResponse.json({ error: 'Study guide not found' }, { status: 404 });
  if (caller.role !== 'parent' && caller.studentId !== guide.student_id) return NextResponse.json({ error: 'Not allowed' }, { status: 403 });
  const urls: string[] = Array.isArray(guide.slide_image_paths) ? guide.slide_image_paths : [];

  if (body.action === 'delete') {
    const names = urls.map(nameOf).filter(Boolean);
    if (names.length) await supabaseAdmin.storage.from(BUCKET).remove(names);
    return NextResponse.json({ removed: names.length });
  }

  if (body.action === 'keep') {
    let content: string = guide.content || '';
    const kept: string[] = [];
    let moved = 0, missing = 0;
    for (const url of urls) {
      const from = nameOf(url);
      if (!isTemp(from)) { kept.push(url); continue; }                         // already permanent
      // Keep each deck's folder name in the file name: PowerPoint calls the first picture in every deck "image1".
      const to = `guides/${guideId}/${from.replace('/', '-')}`;
      const { error } = await supabaseAdmin.storage.from(BUCKET).move(from, to);
      if (error && !/exists/i.test(error.message)) { missing++; kept.push(url); continue; }  // already gone: nothing to save
      const next = supabaseAdmin.storage.from(BUCKET).getPublicUrl(to).data.publicUrl;
      content = content.split(url).join(next);
      kept.push(next); moved++;
    }
    if (moved) {
      const { error } = await supabaseAdmin.from('study_guides').update({ content, slide_image_paths: kept }).eq('id', guideId);
      if (error) { console.error('guide-images keep: update failed', error.message); return NextResponse.json({ error: 'Could not save the slide pictures' }, { status: 500 }); }
    }
    return NextResponse.json({ moved, missing, content, slide_image_paths: kept });
  }
  return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
}
