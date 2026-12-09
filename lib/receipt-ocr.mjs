import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import sharp from 'sharp';
import { createWorker, PSM } from 'tesseract.js';
import { parseReceiptLayout } from './receipt-text.mjs';

const require = createRequire(import.meta.url);
const languagePath = () => join(dirname(require.resolve('@tesseract.js-data/spa')), '4.0.0_best_int');

export async function readReceiptImage(image, service) {
  const source = sharp(image, { limitInputPixels: 12_000_000 }).rotate()
    .resize({ width: 2200, height: 2200, fit: 'inside', withoutEnlargement: true });
  const { width, height } = await source.metadata();
  if (!width || !height || width * height > 12_000_000) throw new Error('Invalid receipt dimensions');
  const original = image;
  const worker = await createWorker('spa', 1, { langPath: languagePath(), cacheMethod: 'none' });
  try {
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT });
    const { data } = await worker.recognize(original, {}, { text: true, tsv: true });
    const first = parseReceiptLayout(data.text, data.tsv, service);
    if (first.consumption != null && first.days != null && first.total != null) return first;
    const adjusted = await source.clone().grayscale().normalize().sharpen().png().toBuffer();
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK });
    const alternate = await worker.recognize(adjusted, {}, { text: true, tsv: true });
    const second = parseReceiptLayout(alternate.data.text, alternate.data.tsv, service);
    return Object.fromEntries(Object.keys(first).map(key => [key, first[key] ?? second[key]]));
  } finally {
    await worker.terminate();
  }
}
