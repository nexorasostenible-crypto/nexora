const number = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 });
const money = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
const present = value => value != null && value !== '' && Number.isFinite(Number(value));

export function receiptReport({ service, profile, consumption, days, total, tariff, target }, tips) {
  const unit = service === 'luz' ? 'kWh' : 'm³';
  const usage = value => number.format(value) + ' ' + unit;
  const reduction = present(target) ? consumption - target : null;
  const values = [
    ['Consumo del recibo', usage(consumption)],
    ['Días facturados', String(days)],
    ['Consumo promedio por día', usage(consumption / days)],
  ];
  if (present(total)) values.push(['Total facturado', money.format(Number(total))]);
  if (present(tariff)) values.push(['Tarifa usada por ' + unit, number.format(Number(tariff)) + ' COP']);
  if (reduction !== null) {
    values.push(['Meta para ' + days + ' días', usage(target)], ['Cuánto necesitas reducir', usage(reduction)]);
    if (present(tariff)) values.push(['Ahorro estimado en el cargo por consumo', money.format(reduction * Number(tariff))]);
  }
  return {
    subtitle: (service === 'luz' ? 'Energía eléctrica' : 'Agua') + ' · ' + profile,
    values,
    tips,
    followUp: 'Cuando llegue el siguiente recibo, compáralo con este en NEXORA. Si tienen distinta duración, revisa el consumo por día.',
    note: 'El ahorro en pesos, cuando aparece, se estima con la tarifa registrada. El total del próximo recibo puede variar por otros cobros.',
  };
}

function safeXml(text) {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

async function makeWord(report) {
  const { strToU8, zipSync } = await import('fflate');
  const paragraph = (text, { bold = false, color = '171C17', size = 22 } = {}) =>
    '<w:p><w:pPr><w:spacing w:after="135"/></w:pPr><w:r><w:rPr>' + (bold ? '<w:b/>' : '')
    + '<w:color w:val="' + color + '"/><w:sz w:val="' + size + '"/></w:rPr><w:t xml:space="preserve">'
    + safeXml(text) + '</w:t></w:r></w:p>';
  const heading = text => paragraph(text, {bold:true,color:'355D35',size:27});
  const body = [
    heading('NEXORA'),
    paragraph('Informe de consumo y ahorro',{bold:true,size:36}),
    paragraph(report.subtitle),
    heading('Datos del recibo y meta'),
    ...report.values.map(([label,value]) => paragraph(label + '  ·  ' + value)),
    heading('Consejos para esta semana'),
    ...report.tips.map((tip,index) => paragraph(String(index+1) + '. ' + tip)),
    heading('Cómo saber si funcionó'),
    paragraph(report.followUp),
    paragraph(report.note,{size:19}),
  ].join('');
  return zipSync({
    '[Content_Types].xml': strToU8('<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'),
    '_rels/.rels': strToU8('<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'),
    'word/document.xml': strToU8('<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' + body + '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="950" w:right="950" w:bottom="950" w:left="950"/></w:sectPr></w:body></w:document>'),
  });
}

async function makePdf(report) {
  const {PDFDocument, StandardFonts, rgb} = await import('pdf-lib');
  const pdf = await PDFDocument.create();
  const normal = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const green = rgb(.21,.36,.21);
  const dark = rgb(.10,.13,.10);
  let page, y;
  const next = () => {
    page = pdf.addPage([595,842]);
    page.drawRectangle({x:0,y:830,width:595,height:12,color:green});
    y = 790;
  };
  const write = (text, {size=11, font=normal, color=dark, gap=9}={}) => {
    let lines = [''];
    for (const word of text.replace(/\s+/g, ' ').trim().split(' ')) {
      const combined = (lines.at(-1) + ' ' + word).trim();
      if (font.widthOfTextAtSize(combined,size) > 491 && lines.at(-1)) lines.push(word);
      else lines[lines.length-1] = combined;
    }
    for (const line of lines) {
      if (y < 64) next();
      page.drawText(line,{x:52,y,size,font,color});
      y -= size * 1.42;
    }
    y -= gap;
  };
  const heading = text => write(text,{size:14,font:bold,color:green,gap:8});
  next();
  write('NEXORA',{size:13,font:bold,color:green});
  write('Informe de consumo y ahorro',{size:23,font:bold});
  write(report.subtitle,{gap:16});
  heading('Datos del recibo y meta');
  for (const [label,value] of report.values) write(label + '  ·  ' + value,{gap:4});
  y -= 10;
  heading('Consejos para esta semana');
  report.tips.forEach((tip,index) => write(String(index+1) + '. ' + tip));
  heading('Cómo saber si funcionó');
  write(report.followUp);
  write(report.note,{size:9});
  return pdf.save();
}

export async function buildReceiptReport(report, format) {
  if (format === 'pdf') return {
    bytes:await makePdf(report), type:'application/pdf', extension:'pdf',
  };
  return {
    bytes:await makeWord(report),
    type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    extension:'docx',
  };
}
