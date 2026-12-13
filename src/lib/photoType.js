/** Looks inside the file: its name and type can say "photo" when it is something else. */
export async function isPhoto(file) {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const text = String.fromCharCode(...bytes);
  return text.startsWith('\xff\xd8\xff')                                     // JPG
    || text.startsWith('\x89PNG\r\n\x1a\n')
    || (text.startsWith('RIFF') && text.slice(8) === 'WEBP');
}
