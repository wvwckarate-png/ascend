// Phone photos are several MB each. A copy 2200 px on its long side still reads clearly (for people and the AI) at a tenth of the size.
const LONGEST = 2200, SMALL_ENOUGH = 700 * 1024;

/** A smaller JPEG of the photo, or the photo itself when it is already small or this browser can't open it. */
export async function shrinkPhoto(file: File): Promise<File> {
  if (file.size <= SMALL_ENOUGH) return file;
  try {
    const pic = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, LONGEST / Math.max(pic.width, pic.height)), canvas = document.createElement('canvas');
    canvas.width = Math.round(pic.width * scale); canvas.height = Math.round(pic.height * scale);
    const ctx = canvas.getContext('2d'); if (!ctx) return file;
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);   // see-through screenshots stay readable
    ctx.drawImage(pic, 0, 0, canvas.width, canvas.height); pic.close();
    const blob = await new Promise<Blob | null>(done => canvas.toBlob(done, 'image/jpeg', 0.85));
    return blob && blob.size < file.size ? new File([blob], file.name.replace(/\.[^/.]+$/, '') + '.jpg', { type: 'image/jpeg' }) : file;
  } catch { return file; }
}
