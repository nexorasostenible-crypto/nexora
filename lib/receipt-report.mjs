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
    visual: {
      current:usage(consumption),
      canCompare:consumption > 0 && reduction !== null,
      target:reduction === null ? null : usage(target),
      reduction:reduction === null ? null : usage(reduction),
      period:days,
      ratio:consumption > 0 && reduction !== null ? Math.min(1, Math.max(0, target / consumption)) : 0,
      billTotal:present(total) ? money.format(Number(total)) : null,
      avoidedCharge:reduction !== null && present(tariff) ? money.format(reduction * Number(tariff)) : null,
    },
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
  pdf.setTitle('NEXORA | Informe de consumo y ahorro');
  pdf.setAuthor('NEXORA');
  const normal = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(.11,.15,.12);
  const muted = rgb(.31,.37,.32);
  const green = rgb(.23,.36,.23);
  const forest = rgb(.11,.20,.14);
  const black = rgb(.09,.11,.10);
  const copper = rgb(.85,.58,.41);
  const ivory = rgb(.99,.96,.91);
  const paper = rgb(.985,.98,.96);
  const softGreen = rgb(.91,.94,.90);
  const line = rgb(.85,.87,.83);
  const box = (x,y,w,h,color) => page.drawRectangle({x,y,width:w,height:h,color});
  let page, y;
  const label = (text,x,at,size=11,font=normal,color=ink) =>
    page.drawText(text.replace(/\s+/g,' '),{x,y:at,size,font,color});
  const right = (text,x,at,size=11,font=normal,color=ink) => {
    const clean = text.replace(/\s+/g,' ');
    label(clean,x-font.widthOfTextAtSize(clean,size),at,size,font,color);
  };
  function addPage(first = false) {
    page = pdf.addPage([595,842]);
    const height = first ? 158 : 78;
    box(0,0,595,842,paper);
    box(0,842-height,595,height,black);
    box(0,842-height,595,3,copper);
    const leaf = 'M 0 0 C 45 -2 84 28 108 105 C 50 95 14 58 0 0 Z';
    page.drawSvgPath(leaf,{x:458,y:827,scale:1.1,color:forest});
    page.drawSvgPath(leaf,{x:497,y:834,scale:.77,color:green,opacity:.62});
    const mark = [
      'M 0 0 L 27 0 L 100 73 L 100 100 L 73 100 L 0 27 Z',
      'M 0 44 L 27 71 L 27 100 L 0 100 Z',
      'M 73 0 L 100 0 L 100 56 L 73 29 Z',
    ];
    mark.forEach(path => page.drawSvgPath(path,{x:43,y:813,scale:.28,color:copper}));
    label('NEXORA',83,793,19,bold,ivory);
    if (first) {
      label('Informe de consumo y ahorro',43,738,28,bold,ivory);
      label(report.subtitle,44,711,12,normal,ivory);
    }
    y = 842-height-26;
  }
  const need = points => {if (y-points < 56) addPage();};
  function wrap(text,size=10.5,max=505,font=normal) {
    const lines = [''];
    for (const word of text.trim().split(/\s+/)) {
      const next = (lines.at(-1) + ' ' + word).trim();
      if (font.widthOfTextAtSize(next,size) > max && lines.at(-1)) lines.push(word);
      else lines[lines.length-1] = next;
    }
    return lines;
  }
  function paragraph(text,{x=44,size=10.5,color=ink,width=505,after=6}={}) {
    const lines = wrap(text,size,width);
    need(lines.length * 14 + after);
    for (const textLine of lines) {
      label(textLine,x,y,size,normal,color);
      y -= 14;
    }
    y -= after;
  }
  function section(text) {
    need(34);
    label(text,44,y,15,bold,green);
    y -= 20;
  }

  const {current, target, reduction, period, billTotal, avoidedCharge} = report.visual;
  addPage(true);
  const cards = [['Consumo del recibo',current],['Meta para ' + period + ' días',target],['Ahorro estimado en consumo',avoidedCharge]];
  const available = cards.filter(([,value]) => value);
  const cardWidth = (507-(available.length-1)*10)/available.length;
  available.forEach(([name,value],index) => {
    const x = 44+index*(cardWidth+10);
    box(x,y-55,cardWidth,62,index===1 ? softGreen : rgb(.95,.93,.89));
    label(name,x+11,y-10,9,normal,muted);
    label(value,x+11,y-35,21,bold,ink);
  });
  y -= 77;

  if (report.visual.canCompare) {
    section('Tu consumo frente a la meta');
    const trackWidth = 341;
    const targetRatio = report.visual.ratio;
    for (const [name,value,ratio,color] of [['Este recibo',current,1,copper],['Tu meta',target,targetRatio,green]]) {
      label(name,44,y,10,bold,ink);
      right(value,551,y,10,bold,ink);
      box(147,y-1,trackWidth,10,line);
      if (ratio > 0) box(147,y-1,trackWidth*ratio,10,color);
      y -= 22;
    }
    paragraph('Para llegar a la meta, busca reducir ' + reduction + ' en un período de ' + period + ' días.',{color:muted,after:9});
  }

  section('Datos del recibo');
  const particulars = report.values.filter(([name]) => name === 'Días facturados' ||
    name === 'Consumo promedio por día' || name.startsWith('Tarifa usada'));
  if (billTotal) particulars.push(['Total facturado',billTotal]);
  particulars.forEach(([name,value],index) => {
    const x = 44+(index%2)*259;
    const rowY = y-Math.floor(index/2)*19;
    label(name,x,rowY,9,normal,muted);
    right(value,x+244,rowY,10,bold,ink);
  });
  y -= Math.ceil(particulars.length/2)*19+11;

  section('Consejos para esta semana');
  report.tips.forEach((tip,index) => {
    const lines = wrap(tip,11,448);
    const height = lines.length * 15 + 18;
    need(height+10);
    box(44,y-height+13,507,height,softGreen);
    box(55,y-5,18,18,forest);
    label(String(index+1),61,y,10,bold,ivory);
    lines.forEach((tipLine,row)=>label(tipLine,84,y-row*15,11));
    y -= height+4;
  });
  y -= 3;
  section('Cómo saber si funcionó');
  paragraph(report.followUp,{after:3});
  if (avoidedCharge) paragraph(report.note,{size:9,color:muted,after:0});

  pdf.getPages().forEach((sheet,index) => {
    page = sheet;
    box(44,43,507,1,line);
    label('NEXORA · Escanea y ahorra',44,28,9,bold,green);
    right(String(index+1) + ' / ' + pdf.getPageCount(),551,28,9,normal,muted);
  });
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
