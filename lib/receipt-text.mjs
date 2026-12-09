const amountPattern = String.raw`(\d+(?:[.,]\d+)*(?:[ \u00a0]\d{3}(?=[.,\s]|$))*)`;

function parseNumber(value) {
  const compact = value.replace(/\s/g, '');
  if (compact.includes(',') && compact.includes('.')) {
    return compact.lastIndexOf(',') > compact.lastIndexOf('.')
      ? Number(compact.replaceAll('.', '').replace(',', '.'))
      : Number(compact.replaceAll(',', ''));
  }
  if (/^\d+(?:\.\d{3})+$/.test(compact)) return Number(compact.replaceAll('.', ''));
  return Number(compact.replace(',', '.'));
}

export function parseReceiptText(text, service) {
  const lines = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replaceAll('³', '3').toLowerCase().split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const candidates = lines.flatMap((line, index) => {
    const next = lines[index + 1];
    return next && /^\$?\s*\d[\d.,\s]*(?:k\s*w\s*h|m\s*\^?\s*3|cop)?\s*$/.test(next)
      ? [line, line + ' ' + next] : [line];
  });
  const unit = service === 'luz' ? 'k\\s*w\\s*h' : 'm\\s*\\^?\\s*3';
  const lookup = (...patterns) => {
    for (const pattern of patterns) {
      const matching = candidates.flatMap(line => {
        const match = line.match(new RegExp(pattern));
        return match ? [parseNumber(match[1])] : [];
      });
      const unique = [...new Set(matching.filter(Number.isFinite))];
      if (unique.length === 1) return unique[0];
      if (unique.length > 1) return null;
    }
    return null;
  };
  const sep = '\\s*[:=]?\\s*';
  const consumptionLabel = '(?:consumo\\s+(?:facturado|del\\s+periodo|actual|medido|total|de\\s+energia|de\\s+acueducto)|consumo)';
  const days = lookup('(?:dias\\s+(?:facturados|de\\s+(?:consumo|facturacion)|del\\s+periodo|periodo))' + sep + '(\\d{1,3})\\b', '(\\d{1,3})\\s+dias\\s+(?:facturados|de\\s+consumo)\\b');
  return {
    consumption: lookup(
      '^' + consumptionLabel + sep + amountPattern + '\\s*' + unit + '\\b',
      '^' + consumptionLabel + '\\s*\\(?\\s*' + unit + '\\s*\\)?' + sep + amountPattern + '\\s*$'
    ),
    days: Number.isInteger(days) && days > 0 && days <= 366 ? days : null,
    tariff: lookup('^(?:tarifa\\s+(?:variable\\s+)?(?:por\\s+(?:unidad|' + unit + ')|unitaria)|cargo\\s+por\\s+unidad)' + sep + '\\$?\\s*' + amountPattern + '(?:\\s*cop)?\\s*$'),
    total: lookup('^(?:total\\s+a\\s+pagar|total\\s+facturado|valor\\s+(?:total\\s+)?a\\s+pagar)' + sep + '\\$?\\s*' + amountPattern + '(?:\\s*cop)?\\s*$')
  };
}

export function parseReceiptLayout(text, tsv, service) {
  const values = parseReceiptText(text, service);
  if (service !== 'luz') return values;

  const words = (tsv || '').split('\n').flatMap(row => {
    const cells = row.split('\t');
    if (cells[0] !== '5' || !cells[11]) return [];
    return [{
      line: cells.slice(1, 5).join('/'), x: Number(cells[6]), y: Number(cells[7]),
      width: Number(cells[8]), height: Number(cells[9]), text: cells[11].toLowerCase(),
    }];
  });
  const historical = words.find(word => word.text === 'consumo'
    && words.some(label => label.line === word.line && /meses/.test(label.text)));
  const header = words.find(word => {
    if (!/^[ao]ctu[a-z]{2}$/.test(word.text)) return false;
    return words.some(unit => unit.line === word.line && /\bkwh\b/.test(unit.text))
      || (historical && word.x > historical.x && Math.abs(word.y - historical.y) < word.height * 3
        && words.some(unit => unit.line === historical.line && /\bkwh\b/.test(unit.text)));
  });
  if (header && values.consumption == null) {
    const numbers = words.filter(word => /^\d{1,6}$/.test(word.text)
      && word.x + word.width / 2 >= header.x - header.height
      && word.x + word.width / 2 <= header.x + header.width * 1.5
      && word.y - header.y >= header.height * 2
      && word.y - header.y <= header.height * 17
      && word.width >= word.height * .8);
    if (numbers.length === 1) values.consumption = Number(numbers[0].text);
  }

  // The itemized summary shows four charges followed by their total.
  const summaries = text.split(/\r?\n/).flatMap(line => {
    const items = [...line.matchAll(/\$\s*(\d+(?:[.,]\d+)*)/g)].map(match => parseNumber(match[1]));
    if (items.length !== 5 || !items.every(Number.isFinite) || items[4] <= 0) return [];
    const sum = items.slice(0, 4).reduce((total, amount) => total + amount, 0);
    return Math.abs(sum - items[4]) < .01 ? [items[4]] : [];
  });
  if (summaries.length === 1 && values.total == null) values.total = summaries[0];
  if ((header || summaries.length === 1) && values.days == null) {
    const intervals = [...text.matchAll(/\b(\d{2})\/(\d{2})\/(\d{4})\s*[-–—]\s*(\d{2})\/(\d{2})\/(\d{4})\b/g)].flatMap(match => {
      const toDate = (day, month, year) => {
        const value = new Date(Date.UTC(year, month - 1, day));
        return value.getUTCDate() === day && value.getUTCMonth() + 1 === month ? value.getTime() : NaN;
      };
      const parts = match.slice(1).map(Number);
      const days = (toDate(...parts.slice(3)) - toDate(...parts.slice(0, 3))) / 86400000;
      return days >= 1 && days <= 70 ? [days] : [];
    });
    if (intervals.length === 1) values.days = intervals[0];
  }
  return values;
}
