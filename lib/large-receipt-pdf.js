import { parseReceiptLayout } from './receipt-text.mjs';

const keys = ['consumption', 'days', 'tariff', 'total'];
export const largePdfLimit = 30_000_000;

async function readPageImage(page, service, signal) {
  const original = page.getViewport({scale:1});
  const viewport = page.getViewport({scale:2850 / Math.max(original.width, original.height)});
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  const render = page.render({canvas, viewport});
  const cancel = () => render.cancel();
  signal.addEventListener('abort', cancel, {once:true});
  try {
    await render.promise;
    signal.throwIfAborted();
    const highQuality = canvas.toDataURL('image/jpeg', .92);
    let image = highQuality;
    for (const quality of [.86, .76, .66]) {
      if (image.length <= 3_200_000) break;
      image = canvas.toDataURL('image/jpeg', quality);
    }
    const response = await fetch('/api/recibos', {
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({image, service, mode:'pdf-page'}),
      signal:AbortSignal.any([signal, AbortSignal.timeout(39000)]),
    });
    if (!response.ok) throw new Error('No se pudo analizar la página');
    return await response.json();
  } finally {
    signal.removeEventListener('abort', cancel);
    canvas.width = canvas.height = 0;
  }
}

export async function readLargeReceiptPdf(file, service, signal, onProgress) {
  if (file.size > largePdfLimit) throw new Error('El PDF supera 30 MB. Selecciona la factura de un solo período.');
  const { getDocument, GlobalWorkerOptions } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  signal.throwIfAborted();
  GlobalWorkerOptions.workerSrc = '/api/recibos/pdf-worker?v=5.4.296';
  const data = new Uint8Array(await file.arrayBuffer());
  signal.throwIfAborted();
  const task = getDocument({data, isEvalSupported:false, maxImageSize:16_000_000});
  let closing;
  const close = () => { closing ??= task.destroy().catch(() => {}); };
  signal.addEventListener('abort', close, {once:true});
  try {
    const pdf = await task.promise;
    if (pdf.numPages > 3) throw new Error('Selecciona un PDF de hasta tres páginas que contenga una sola factura.');
    const found = Object.fromEntries(keys.map(key => [key, new Map()]));
    const record = (fields, page, method) => {
      for (const key of keys) if (Number.isFinite(fields[key]) && !found[key].has(fields[key])) {
        found[key].set(fields[key], {page, method});
      }
    };
    for (let index = 1; index <= pdf.numPages; index++) {
      signal.throwIfAborted();
      onProgress('Leyendo texto de la página ' + index + ' de ' + pdf.numPages);
      const page = await pdf.getPage(index);
      const {items} = await page.getTextContent();
      const text = items.map(item => item.str === undefined ? '' : item.str + (item.hasEOL ? '\n' : ' ')).join('');
      record(parseReceiptLayout(text, null, service), index, 'texto');
    }
    let unreadPages = 0;
    if (found.consumption.size !== 1 || found.days.size !== 1) {
      for (let index = 1; index <= pdf.numPages; index++) {
        signal.throwIfAborted();
        onProgress('Analizando imagen de la página ' + index + ' de ' + pdf.numPages);
        try {
          const result = await readPageImage(await pdf.getPage(index), service, signal);
          record(result, index, 'imagen');
        } catch {
          signal.throwIfAborted();
          unreadPages++;
        }
      }
    }
    const values = {}, sources = {};
    for (const key of keys) if (found[key].size === 1) {
      const [value, source] = found[key].entries().next().value;
      values[key] = value;
      sources[key] = source;
    }
    if (!Object.keys(sources).length) throw new Error(unreadPages > 0
      ? 'El PDF abrió, pero el lector no pudo procesar todas sus páginas. Puedes volver a leer el mismo archivo.'
      : 'El lector analizó el PDF, pero no pudo identificar los campos de la factura.');
    return { values, sources };
  } finally {
    signal.removeEventListener('abort', close);
    close();
    await closing;
  }
}
