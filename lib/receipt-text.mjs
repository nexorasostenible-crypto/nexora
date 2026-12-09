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
