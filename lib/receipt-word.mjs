import { strFromU8, unzipSync } from 'fflate';
import { parseReceiptLayout } from './receipt-text.mjs';
import { readReceiptImage } from './receipt-ocr.mjs';

export async function readReceiptWord(bytes, service) {
  let totalSize = 0;
  let count = 0;
  const parts = unzipSync(new Uint8Array(bytes), {
    filter({name, originalSize}) {
      if (name !== 'word/document.xml' && !/^word\/media\/[^/]+\.(?:jpe?g|png|webp)$/i.test(name)) return false;
      totalSize += originalSize;
      if (totalSize > 12_000_000 || ++count > 5) throw new Error('Word attachment limit');
      return true;
    },
  });
  const document = parts['word/document.xml'];
  if (!document) throw new Error('Invalid DOCX');
  const entities = { amp:'&', lt:'<', gt:'>', quot:'"', apos:"'" };
  const xml = strFromU8(document);
  const text = xml.replace(/<\/w:p>|<w:br\b[^>]*\/>/g, '\n').replace(/<[^>]*>/g, '')
    .replace(/&(amp|lt|gt|quot|apos|#\d{1,7}|#x[\da-f]{1,6});/gi, (whole, key) => {
      if (key[0] !== '#') return entities[key] ?? whole;
      const code = key[1].toLowerCase() === 'x' ? parseInt(key.slice(2), 16) : Number(key.slice(1));
      return code <= 0x10ffff ? String.fromCodePoint(code) : whole;
    });
  const values = parseReceiptLayout(text, null, service);
  const keys = Object.keys(values);
  const sources = {};
  for (const key of keys) if (values[key] != null) sources[key] = {method:'texto del Word'};
  for (const [name, part] of Object.entries(parts).filter(([name]) => name.startsWith('word/media/')).slice(0, 2)) {
    const missing = keys.filter(key => values[key] == null);
    if (!missing.length) break;
    try {
      const found = await readReceiptImage(Buffer.from(part), service);
      for (const key of missing) if (found[key] != null) {
        values[key] = found[key];
        sources[key] = {method:'imagen en Word'};
      }
    } catch {
      // Keep values from text and other compatible images.
    }
  }
  return {values, sources};
}
