const routes = [
  { match: /calor residual|hornos?|recuperaci[oó]n t[eé]rmica/i, resource: 'calor residual', solutions: [
    ['Medición del flujo térmico', 'Registra temperatura, caudal y horas de operación para estimar la energía recuperable.'],
    ['Recuperación en circuito seco', 'Evalúa con un especialista un intercambiador aire-aire para precalentar el aire de entrada o apoyar el secado.'],
    ['Piloto de aprovechamiento', 'Compara consumo energético antes y después del piloto y controla el uso de agua y el efecto en la operación.'],
  ], partners: ['Especialista en eficiencia térmica', 'Fabricante de intercambiadores', 'Operador de mantenimiento industrial'] },
  { match: /org[aá]nic|comida|alimento|caf[eé]|cocina/i, resource: 'residuos orgánicos', solutions: [
    ['Prevención en origen', 'Pesar las mermas por proceso y ajustar compras, porciones e inventario.'],
    ['Compostaje compartido', 'Separar los orgánicos aprovechables y acordar recolección y pruebas de calidad con un gestor.'],
    ['Uso agrícola', 'Probar el compost con un vivero o productor y documentar aceptación y demanda.'],
  ], partners: ['Gestor de orgánicos', 'Productor agrícola', 'Vivero local'] },
  { match: /textil|tela|confecci[oó]n|ropa|retazo/i, resource: 'material textil', solutions: [
    ['Separación por fibra', 'Clasificar recortes por composición, tamaño y estado para evitar mezclas que limiten su uso.'],
    ['Reutilización directa', 'Probar lotes de retazos con talleres de reparación o confección.'],
    ['Reciclaje de fibras', 'Validar requisitos de composición y volúmenes mínimos con un transformador.'],
  ], partners: ['Taller de confección', 'Reparador textil', 'Transformador de fibras'] },
  { match: /agua|lavander|efluente/i, resource: 'agua', solutions: [
    ['Medición del consumo', 'Registrar caudal y consumo por etapa para priorizar pérdidas evitables.'],
    ['Recirculación en piloto', 'Caracterizar la calidad del agua y diseñar con un especialista un piloto para un uso compatible.'],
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
      ? `El reto involucra ${resource}. Cuantifica cada flujo y compara opciones de prevención, reutilización y aprovechamiento.`
      : 'Identifica el insumo, residuo o capacidad sin aprovechar, su volumen y el costo actual. Usa esos datos para diseñar un piloto medible.',
    questions: ['¿Qué volumen se genera por mes y en qué ubicación?', '¿Cuál es el costo actual y qué restricciones debe cumplir el piloto?'],
    solutions: matches.length ? matches.flatMap(route => route.solutions).slice(0, 6) : [
      ['Mapa del proceso', 'Registra entradas, salidas, pérdidas y responsables del proceso descrito.'],
      ['Prueba de intercambio', 'Identifica quién podría usar un flujo disponible y valida calidad, logística y costo con una muestra.'],
    ],
    partners: matches.length ? [...new Set(matches.flatMap(route => route.partners))].slice(0, 6) : ['Proveedor del insumo', 'Usuario potencial del recurso', 'Operador de logística inversa'],
    mode: 'exploración local',
  };
}

export function project({ volume, rate, saving, cost, participants }) {
  const recovered = volume * rate / 100;
  return { recovered, net: recovered * saving - cost, participants };
}
