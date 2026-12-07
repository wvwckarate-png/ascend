import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '../../../lib/supabaseAdmin';

export async function GET(req: NextRequest) {
  // Vercel Cron sends `Authorization: Bearer <CRON_SECRET>`; keep x-cron-secret for manual calls.
  const expected = process.env.CRON_SECRET;
  const bearer = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  const secret = bearer || req.headers.get('x-cron-secret');
  if (!expected || secret !== expected) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { data: topLevel, error: listError } = await supabaseAdmin.storage
      .from('slide-images')
      .list('', { limit: 200 });

    if (listError) {
      return NextResponse.json({ error: listError.message }, { status: 500 });
    }

    const tempFolders = (topLevel || []).filter(item => item.name.startsWith('temp-'));
    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
    const pathsToDelete: string[] = [];
    // Never delete a folder a saved study guide still points at (older guides were saved before pictures were moved
    // to a permanent folder).
    const { data: guides } = await supabaseAdmin.from('study_guides').select('slide_image_paths');
    const inUse = new Set((guides || []).flatMap(g => (Array.isArray(g.slide_image_paths) ? g.slide_image_paths : []) as string[]).map(u => (u.split('/slide-images/')[1] || '').split('/')[0]).filter(Boolean));

    for (const folder of tempFolders) {
      const timestamp = parseInt(folder.name.replace('temp-', ''), 10);
      if (isNaN(timestamp) || timestamp > cutoff || inUse.has(folder.name)) continue;

      const { data: files } = await supabaseAdmin.storage
        .from('slide-images')
        .list(folder.name);

      if (files && files.length > 0) {
        files.forEach(f => pathsToDelete.push(`${folder.name}/${f.name}`));
      }
    }

    if (pathsToDelete.length > 0) {
      await supabaseAdmin.storage.from('slide-images').remove(pathsToDelete);
    }

    return NextResponse.json({
      deleted: pathsToDelete.length,
      paths: pathsToDelete,
    });
  } catch (err) {
    console.error('Cleanup error:', err);
    return NextResponse.json({ error: 'Cleanup failed' }, { status: 500 });
  }
}