const routes = [
  { match: /calor residual|hornos?|recuperaci[oó]n t[eé]rmica/i, resource: 'calor residual', solutions: [
    ['Mide el calor que se pierde', 'Pide a un técnico que mida la temperatura, cuánto aire sale y cuántas horas funciona el horno. Así puedes saber cuánto calor se podría aprovechar.'],
    ['Reutiliza el calor sin añadir agua', 'Consulta a un técnico si es posible usar el aire caliente que sale del horno para calentar el aire que entra o ayudar a secar materiales.'],
    ['Haz una prueba pequeña', 'Compara consumo energético antes y después del piloto y controla el uso de agua y el efecto en la operación.'],
  ], partners: ['Especialista en eficiencia térmica', 'Fabricante de intercambiadores', 'Operador de mantenimiento industrial'] },
  { match: /org[aá]nic|comida|alimento|caf[eé]|cocina/i, resource: 'residuos orgánicos', solutions: [
    ['Evita que sobre tanta comida', 'Pesa los restos que quedan al cocinar y al servir. Usa ese dato para ajustar lo que compras y el tamaño de las porciones.'],
    ['Convierte los restos en abono', 'Separa las cáscaras y otros restos que se puedan usar. Acuerda la recogida con una organización que los convierta en compost, un tipo de abono.'],
    ['Prueba el abono con un vivero', 'Pregunta a un vivero o agricultor si puede probar una pequeña cantidad de abono y registra qué resultado obtiene.'],
  ], partners: ['Organización que recoge y aprovecha restos de comida', 'Agricultor o productor local', 'Vivero local'] },
  { match: /textil|tela|confecci[oó]n|ropa|retazo/i, resource: 'material textil', solutions: [
    ['Separa los retazos por tipo de tela', 'Agrupa los recortes por tipo de tela, tamaño y estado. Así será más fácil encontrar un uso para cada grupo.'],
    ['Reutilización directa', 'Lleva una muestra de los retazos a un taller de costura y pregunta qué podría hacer con ellos.'],
    ['Reciclaje de fibras', 'Validar requisitos de composición y volúmenes mínimos con un transformador.'],
  ], partners: ['Taller de confección', 'Reparador textil', 'Transformador de fibras'] },
  { match: /agua|lavander|efluente/i, resource: 'agua', solutions: [
    ['Medición del consumo', 'Registrar caudal y consumo por etapa para priorizar pérdidas evitables.'],
    ['Recirculación en piloto', 'Pide a un especialista que revise la calidad del agua y ayude a probar en pequeña escala un uso adecuado.'],
    ['Mantenimiento preventivo', 'Medir pérdidas y evaluar cambios en equipos y rutinas de operación.'],
  ], partners: ['Laboratorio de agua', 'Proveedor de tratamiento', 'Especialista en mantenimiento'] },
  { match: /pl[aá]stic|empaque|envase|cart[oó]n/i, resource: 'envases y empaques', solutions: [
    ['Reducción de material', 'Revisar formatos y ensayar un empaque más liviano con criterios de protección del producto.'],
    ['Envases retornables', 'Probar devolución, limpieza y nueva entrega en una ruta corta.'],
    ['Recuperación por material', 'Separar por composición y negociar requisitos de entrega con un recuperador.'],
  ], partners: ['Proveedor de envases', 'Operador logístico', 'Gestor de materiales'] },
  { match: /electr[oó]nic|computador|equipo|tecnolog/i, resource: 'equipos', solutions: [
    ['Extensión de vida útil', 'Inventariar el estado de los equipos y priorizar reparación según costo y uso previsto.'],
    ['Reacondicionamiento', 'Probar un lote reutilizable con trazabilidad del equipo y borrado seguro cuando corresponda.'],
    ['Recuperación de componentes', 'Separar equipos fuera de servicio y validar entrega a un gestor autorizado.'],
  ], partners: ['Taller de reparación', 'Reacondicionador', 'Gestor de equipos'] },
];

export function analyze(challenge) {
  const resourceContext = challenge.replace(/sin aumentar el consumo de agua/gi, '');
  const matches = routes.filter(route => route.match.test(resourceContext));
  const resource = matches.map(route => route.resource).join(', ');
  return {
    summary: resource
      ? `En este reto aparece ${resource}. Empieza por medir cuánto tienes. Después compara cómo evitar el desperdicio, volver a usarlo o darle un nuevo uso.`
      : 'Anota qué material, equipo o recurso estás desaprovechando, cuánto tienes y cuánto cuesta hoy manejarlo. Con eso puedes preparar una prueba pequeña.',
    questions: ['¿Cuánto material sobra al mes y dónde se produce?', '¿Cuánto gastas hoy y qué límites tendría una primera prueba?'],
    solutions: matches.length ? matches.flatMap(route => route.solutions).slice(0, 6) : [
      ['Identifica dónde se desperdicia', 'Anota qué usas, qué sobra y quién se encarga de cada paso.'],
      ['Prueba con un aliado', 'Busca quién podría usar lo que te sobra. Con una muestra, revisa qué calidad necesita, cómo se entregaría y cuánto costaría.'],
    ],
    partners: matches.length ? [...new Set(matches.flatMap(route => route.partners))].slice(0, 6) : ['Proveedor del material', 'Persona o negocio que podría aprovecharlo', 'Organización que puede recogerlo'],
    mode: 'exploración local',
  };
}

export function project({ volume, rate, saving, cost, participants }) {
  const recovered = volume * rate / 100;
  return { recovered, net: recovered * saving - cost, participants };
}
