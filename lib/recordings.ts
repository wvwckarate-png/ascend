// Lecture recordings reach Claude as their written transcript, never as the sound file itself (it can't read audio).
export const isAudioFile = (nameOrPath: string, mime = ''): boolean =>
  /\.(mp3|m4a|wav|ogg|oga|opus|webm|aac|flac)$/i.test(nameOrPath) || mime.startsWith('audio/');

/** Names of picked recordings that have no written transcript, so nothing in them could be used. */
export function withoutTranscript(picked: { file_name: string; file_type: string }[], transcripts: { name: string; text: string }[]): string[] {
  const heard = new Set(transcripts.filter(t => t.text?.trim()).map(t => t.name));
  return picked.filter(r => r.file_type === 'audio' && !heard.has(r.file_name)).map(r => r.file_name);
}
export const noTranscriptMessage = (names: string[]): string =>
  `${names.map(n => `“${n}”`).join(', ')} ${names.length === 1 ? 'has' : 'have'} no written transcript, so Ascend can’t study from ${names.length === 1 ? 'it' : 'them'}. Unselect ${names.length === 1 ? 'it' : 'them'} to continue, or open the recording in its exam folder and tap Write it out.`;
