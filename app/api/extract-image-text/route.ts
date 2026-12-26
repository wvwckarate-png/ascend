import { NextRequest, NextResponse } from 'next/server';
import { getSharp } from '../../../lib/optionalDeps';
import { CLAUDE_MODEL } from '../../../lib/models';
import { guardAI } from '../../../lib/apiGuard';
import { requireSignedIn } from '../../../lib/authServer';

export const maxDuration = 120;

export async function POST(req: NextRequest) {
  const blocked = guardAI(req, 'ocr', 30);
  if (blocked) return blocked;
  const signedOut = await requireSignedIn(req);
  if (signedOut) return signedOut;

  try {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No image provided' }, { status: 400 });
    }

    // Phone photos are often HEIC or several MB: normalise to a reasonably sized JPEG Claude accepts.
    const bytes = Buffer.from(await file.arrayBuffer());
    const sharp = await getSharp();
    let jpeg: Buffer = bytes;
    let mediaType = file.type;
    if (sharp) {
      jpeg = await sharp(bytes).rotate().resize({ width: 2000, height: 2000, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();
      mediaType = 'image/jpeg';
    } else if (!['image/jpeg', 'image/png', 'image/gif', 'image/webp'].includes(mediaType)) {
      return NextResponse.json({ error: 'This image format needs conversion, which is unavailable right now. Try a JPG or PNG.' }, { status: 415 });
    }

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY!,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: CLAUDE_MODEL,
        max_tokens: 8000,
        messages: [{ role: 'user', content: [
          { type: 'image', source: { type: 'base64', media_type: mediaType, data: jpeg.toString('base64') } },
          { type: 'text', text: 'Extract all text from this image exactly as written. If it contains handwritten notes, diagrams, or printed text, transcribe everything you can read. Output only the extracted text, no commentary.' }
        ]}]
      }),
    });

    const data = await response.json().catch(() => null);
    const extractedText = data?.content?.find?.((b: { type: string }) => b.type === 'text')?.text;   // a thinking block can come first

    if (!response.ok || !extractedText) {
      return NextResponse.json({ error: data?.error?.message || 'Could not extract text from image' }, { status: 500 });
    }

    // A very full page can run out of room: keep what was read, but say so where the student and the AI will both see it.
    const cutOff = data?.stop_reason === 'max_tokens';
    return NextResponse.json({ transcript: cutOff ? `${extractedText}\n\n[The rest of this page could not be read. Photograph it in two halves to get all of it.]` : extractedText });

  } catch (err) {
    return NextResponse.json({ error: err instanceof Error && err.message ? err.message : 'Extraction failed' }, { status: 500 });
  }
}
