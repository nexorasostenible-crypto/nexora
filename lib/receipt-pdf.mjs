import { PDFParse } from 'pdf-parse';
import { readReceiptImage } from './receipt-ocr.mjs';
import { parseReceiptLayout } from './receipt-text.mjs';

export const maxReceiptPdfBytes = 3_500_000;

export async function readReceiptPdf(bytes, service) {
  const parser = new PDFParse({ data: new Uint8Array(bytes) });
  try {
    const result = await parser.getText({ first: 3 });
    if (result.total > 3) return { error: 'Selecciona un PDF de hasta tres páginas que contenga una sola factura.', status: 422 };

    const pages = result.pages.map(page => ({
      number: page.num,
      values: parseReceiptLayout(page.text, null, service),
      methods: {},
    }));
    const keys = ['consumption', 'days', 'tariff', 'total'];
    const seen = (key) => pages.some(page => page.values[key] != null);

    if (keys.some(key => !seen(key))) {
      for (const page of pages) {
        const missing = keys.filter(key => !seen(key));
        if (!missing.length) break;
        try {
          const screenshot = await parser.getScreenshot({ partial: [page.number], desiredWidth: 1750, imageDataUrl: false });
          const image = screenshot.pages[0]?.data;
          if (!image) continue;
          const found = await readReceiptImage(Buffer.from(image), service);
          for (const key of missing) {
            if (found[key] == null) continue;
            page.values[key] = found[key];
            page.methods[key] = 'imagen';
          }
        } catch {
          // Keep any fields already extracted from the PDF.
        }
      }
    }

    const values = {};
    const sources = {};
    for (const key of keys) {
      const matches = pages.filter(page => page.values[key] != null);
      const unique = new Set(matches.map(page => page.values[key]));
      values[key] = unique.size === 1 ? matches[0].values[key] : null;
      if (unique.size === 1) sources[key] = {page: matches[0].number, method: matches[0].methods[key] || 'texto'};
    }
    return { values, sources };
  } finally {
    await parser.destroy();
  }
}
