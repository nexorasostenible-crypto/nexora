const categories = [
  ['orgánicos', /organico|comida|alimento|cascara|compost|abono|merma/],
  ['reciclaje', /recicl|empaque|plastico|carton|envase|papel/],
  ['equipos', /computador|electronico|\braee\b|periferico/],
  ['prototipos', /calor|horno|energia|agua|textil|tela|retazo|prototipo/],
];

const catalog = [
  {
    id: 'ecoplanet',
    name: 'Ecoplanet Soluciones Integrales',
    location: 'Bayunca, Cartagena, Bolívar',
    categories: ['orgánicos'],
    role: 'Manejo de restos orgánicos y producción de abono',
    evidence: 'La empresa publica servicios de manejo de residuos orgánicos y elaboración de abonos en Bayunca y Cartagena.',
    next: 'Pregunta qué restos de cocina acepta, cómo deben separarse y si ofrece recogida en tu zona.',
    source: 'Ecoplanet',
    url: 'https://ecoplanetsi.com/servicios/',
  },
  {
    id: 'unidos-hacia-el-futuro',
    name: 'Cooperativa Unidos Hacia el Futuro Protegiendo el Medio Ambiente',
    location: 'Cartagena, Bolívar',
    categories: ['orgánicos'],
    role: 'Explorar el tratamiento de residuos orgánicos',
    evidence: 'La Alcaldía identifica a esta cooperativa como proponente de un estudio para tratar residuos orgánicos en Cartagena.',
    next: 'Pregunta si el proyecto ya funciona y si recibe los restos de comida de tu negocio.',
    source: 'Alcaldía de Cartagena',
    url: 'https://www.cartagena.gov.co/sites/default/files/transparencia/documentos/2026-11/ANEXO_2_EVALUACION_COMPONENTE_TECNICO_VF.pdf#page=3',
  },
  {
    id: 'sena-mamonal',
    name: 'SENA · Tecnoparque Mamonal',
    location: 'Cartagena, Bolívar',
    categories: ['orgánicos', 'prototipos'],
    role: 'Apoyo técnico para probar una solución',
    evidence: 'El SENA presenta este Tecnoparque como un espacio de Cartagena para desarrollar prototipos y soluciones de economía circular y energía.',
    next: 'Consulta cómo presentar tu reto y qué apoyo ofrecen para una prueba pequeña.',
    source: 'SENA',
    url: 'https://historico.sena.edu.co/es-co/Noticias/Paginas/noticia.aspx?IdNoticia=6419',
  },
  {
    id: 'geofuturo',
    name: 'Geofuturo',
    location: 'Cartagena, Bolívar',
    categories: ['reciclaje'],
    role: 'Aprovechamiento de materiales reciclables',
    evidence: 'La empresa publica servicios de gestión externa de reciclables y aprovechamiento de plásticos.',
    next: 'Confirma qué materiales recibe, en qué cantidades y cómo sería la entrega.',
    source: 'Geofuturo',
    url: 'https://www.geofuturo.com.co/gesti%C3%B3n-externa',
  },
  {
    id: 'ecocomputo',
    name: 'EcoCómputo',
    location: 'Cartagena y otras ciudades de Colombia',
    categories: ['equipos'],
    role: 'Recogida o entrega de equipos electrónicos en desuso',
    evidence: 'El programa publica opciones de entrega y recogida para empresas, con condiciones específicas para Cartagena.',
    next: 'Consulta si reciben tus equipos y si te corresponde recogida o entrega en un punto.',
    source: 'EcoCómputo',
    url: 'https://ecocomputo.com/empresas/',
  },
  {
    id: 'camara-rumbo',
    name: 'Cámara de Comercio de Cartagena · Rumbo Cartagena',
    location: 'Cartagena, Bolívar',
    categories: [],
    role: 'Orientación para conectar con el ecosistema empresarial',
    evidence: 'La Alcaldía documenta esta alianza con la Cámara de Comercio para fomentar innovación abierta y desarrollo sostenible.',
    next: 'Pregunta por iniciativas y contactos empresariales relacionados con tu reto.',
    source: 'Alcaldía de Cartagena',
    url: 'https://www.cartagena.gov.co/noticias/rumbo-cartagena-20-camara-comercio-distrito-cartagena-lideran-alianza-innovacion-el-desarrollo-sostenible',
  },
];

const normalize = value => (value || '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

export function findPartners(initiative, { query = '', location = '', all = false } = {}) {
  const challenge = normalize(initiative.challenge);
  const solution = normalize(initiative.solution?.title);
  const city = normalize(location.trim());
  const words = normalize(query.trim()).split(/\s+/).filter(Boolean);
  return catalog
    .map(partner => ({
      ...partner,
      score: categories.reduce((score, [category, matcher]) => partner.categories.includes(category)
        ? score + (matcher.test(challenge) ? 2 : 0) + (matcher.test(solution) ? 3 : 0)
        : score, 0),
    }))
    .filter(partner => (all || partner.score > 0 || partner.categories.length === 0)
      && (!city || normalize(partner.location).includes(city))
      && words.every(word => normalize([partner.name, partner.role, partner.location, ...partner.categories].join(' ')).includes(word)))
    .sort((left, right) => right.score - left.score);
}
