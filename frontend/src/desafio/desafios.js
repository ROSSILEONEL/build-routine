// El mazo de desafíos. Cada día toca una carta y es la misma para todos, así se puede comparar con amigos.
// Todos se pueden hacer en casa: sin equipo o con un par de mancuernas.
// Un ejercicio = serie; dos o más = superserie (se hacen seguidos, sin descanso entre medio).
// "codigo" es la ficha del catálogo (técnica y video); "cantidad" es lo que se hace en cada ronda.

const ej = (codigo, nombre, cantidad) => ({ codigo, nombre, cantidad });
const SIN_EQUIPO = 'Sin equipo';
const MANCUERNAS = 'Mancuernas';

export const DESAFIOS = [
  { id: 'cien-flexiones', titulo: 'Las cien', equipo: SIN_EQUIPO, dificultad: 3, rondas: 5, descanso: 60, remate: 'Cien flexiones. Cortalas como quieras, pero llegá.',
    ejercicios: [ej('flexiones', 'Flexiones', '20 reps')] },
  { id: 'piernas-de-fuego', titulo: 'Piernas de fuego', equipo: SIN_EQUIPO, dificultad: 3, rondas: 4, descanso: 75, remate: 'Cuando pienses en parar, falta un salto.',
    ejercicios: [ej('sentadilla-peso-corporal', 'Sentadilla', '20 reps'), ej('sentadilla-salto', 'Sentadilla con salto', '10 reps')] },
  { id: 'estatua', titulo: 'Modo estatua', equipo: SIN_EQUIPO, dificultad: 2, rondas: 3, descanso: 45, remate: 'No se mueve nada. Ni la cara.',
    ejercicios: [ej('plancha', 'Plancha', '60 seg')] },
  { id: 'brazos-de-acero', titulo: 'Brazos de acero', equipo: MANCUERNAS, dificultad: 2, rondas: 4, descanso: 60, remate: 'Bíceps y tríceps, sin soltar las mancuernas.',
    ejercicios: [ej('curl-martillo', 'Curl martillo', '12 reps'), ej('triceps-mancuernas', 'Tríceps con mancuernas', '12 reps')] },
  { id: 'cien-pasos', titulo: 'Cien pasos', equipo: SIN_EQUIPO, dificultad: 2, rondas: 5, descanso: 45, remate: 'Diez por pierna, cinco veces. Mañana te acordás.',
    ejercicios: [ej('zancadas', 'Zancadas', '20 pasos')] },
  { id: 'nucleo', titulo: 'Núcleo', equipo: SIN_EQUIPO, dificultad: 2, rondas: 4, descanso: 45, remate: 'Fuego de costado a costado.',
    ejercicios: [ej('bicicleta', 'Bicicleta', '30 reps'), ej('russian-twist', 'Russian twist', '30 reps')] },
  { id: 'empuje-total', titulo: 'Empuje total', equipo: SIN_EQUIPO, dificultad: 3, rondas: 4, descanso: 75, remate: 'Pecho y tríceps hasta que tiemblen.',
    ejercicios: [ej('flexiones', 'Flexiones', '15 reps'), ej('fondos-banco', 'Fondos en banco', '15 reps')] },
  { id: 'despegue', titulo: 'Despegue', equipo: SIN_EQUIPO, dificultad: 2, rondas: 5, descanso: 60, remate: 'Explotá arriba, aterrizá en silencio.',
    ejercicios: [ej('sentadilla-salto', 'Sentadilla con salto', '12 reps')] },
  { id: 'hombros-3d', titulo: 'Hombros 3D', equipo: MANCUERNAS, dificultad: 3, rondas: 4, descanso: 60, remate: 'Elegí menos peso del que pensás.',
    ejercicios: [ej('press-militar-mancuernas', 'Press militar', '10 reps'), ej('elevaciones-laterales', 'Elevaciones laterales', '12 reps')] },
  { id: 'puente', titulo: 'El puente', equipo: SIN_EQUIPO, dificultad: 1, rondas: 4, descanso: 45, remate: 'Dos segundos arriba en cada una. Contalos.',
    ejercicios: [ej('puente-gluteos', 'Puente de glúteos', '25 reps')] },
  { id: 'navaja', titulo: 'La navaja', equipo: SIN_EQUIPO, dificultad: 3, rondas: 4, descanso: 60, remate: 'Manos a los pies. Sin trampa.',
    ejercicios: [ej('v-ups', 'V-ups', '12 reps')] },
  { id: 'cuerpo-completo', titulo: 'Todo o nada', equipo: SIN_EQUIPO, dificultad: 3, rondas: 5, descanso: 90, remate: 'Tres ejercicios, cero excusas.',
    ejercicios: [ej('sentadilla-peso-corporal', 'Sentadilla', '15 reps'), ej('flexiones', 'Flexiones', '10 reps'), ej('crunch', 'Crunch', '15 reps')] },
  { id: 'remo', titulo: 'A remar', equipo: MANCUERNAS, dificultad: 2, rondas: 4, descanso: 60, remate: 'El codo va al bolsillo, no al techo.',
    ejercicios: [ej('remo-mancuerna', 'Remo con mancuerna', '12 por lado')] },
  { id: 'reloj', titulo: 'Contra el reloj', equipo: SIN_EQUIPO, dificultad: 2, rondas: 4, descanso: 45, remate: 'Frente y costados. El reloj no negocia.',
    ejercicios: [ej('plancha', 'Plancha', '40 seg'), ej('plancha-lateral', 'Plancha lateral', '20 seg por lado')] },
  { id: 'peso-pesado', titulo: 'Peso pesado', equipo: MANCUERNAS, dificultad: 2, rondas: 5, descanso: 75, remate: 'Bajá en tres segundos. Subí con todo.',
    ejercicios: [ej('sentadilla-mancuernas', 'Sentadilla con mancuernas', '12 reps')] },
  { id: 'cadena-posterior', titulo: 'Cara oculta', equipo: MANCUERNAS, dificultad: 3, rondas: 4, descanso: 75, remate: 'Lo que no ves en el espejo también se entrena.',
    ejercicios: [ej('peso-muerto-mancuernas', 'Peso muerto con mancuernas', '12 reps'), ej('puente-gluteos', 'Puente de glúteos', '20 reps')] },
  { id: 'sumo', titulo: 'Sumo', equipo: SIN_EQUIPO, dificultad: 1, rondas: 4, descanso: 45, remate: 'Pies anchos, pecho arriba, sin apuro.',
    ejercicios: [ej('sentadilla-sumo', 'Sentadilla sumo', '20 reps')] },
  { id: 'bomba', titulo: 'La bomba', equipo: MANCUERNAS, dificultad: 2, rondas: 4, descanso: 60, remate: 'Del curl al suelo, sin respirar mucho.',
    ejercicios: [ej('curl-mancuernas', 'Curl con mancuernas', '12 reps'), ej('flexiones', 'Flexiones', '12 reps')] },
  { id: 'cien-bicicletas', titulo: 'Vuelta completa', equipo: SIN_EQUIPO, dificultad: 2, rondas: 4, descanso: 40, remate: 'Pedaleá lento: duele más y sirve más.',
    ejercicios: [ej('bicicleta', 'Bicicleta', '40 reps')] },
  { id: 'doble-filo', titulo: 'Doble filo', equipo: SIN_EQUIPO, dificultad: 3, rondas: 4, descanso: 75, remate: 'Zancada, salto, repetir.',
    ejercicios: [ej('zancadas', 'Zancadas', '16 pasos'), ej('sentadilla-salto', 'Sentadilla con salto', '10 reps')] },
  { id: 'fondo', titulo: 'Tocar fondo', equipo: SIN_EQUIPO, dificultad: 2, rondas: 5, descanso: 60, remate: 'Una silla firme alcanza.',
    ejercicios: [ej('fondos-banco', 'Fondos en banco', '15 reps')] },
  { id: 'espalda-brazos', titulo: 'Tirón', equipo: MANCUERNAS, dificultad: 2, rondas: 4, descanso: 60, remate: 'Espalda primero, bíceps al final.',
    ejercicios: [ej('remo-mancuerna', 'Remo con mancuerna', '10 por lado'), ej('curl-alterno', 'Curl alterno', '10 por lado')] },
  { id: 'elevador', titulo: 'El elevador', equipo: SIN_EQUIPO, dificultad: 2, rondas: 4, descanso: 45, remate: 'La espalda baja no se despega del piso.',
    ejercicios: [ej('elevacion-piernas', 'Elevación de piernas', '15 reps')] },
  { id: 'pecho-abierto', titulo: 'Pecho abierto', equipo: MANCUERNAS, dificultad: 3, rondas: 4, descanso: 75, remate: 'Abrí, cerrá y al piso.',
    ejercicios: [ej('aperturas', 'Aperturas', '12 reps'), ej('flexiones', 'Flexiones', 'al fallo')] },
  { id: 'doscientas', titulo: 'Doscientas', equipo: SIN_EQUIPO, dificultad: 3, rondas: 5, descanso: 60, remate: 'Doscientas sentadillas. Sí, leíste bien.',
    ejercicios: [ej('sentadilla-peso-corporal', 'Sentadilla', '40 reps')] },
  { id: 'abdomen-infernal', titulo: 'Infierno abdominal', equipo: SIN_EQUIPO, dificultad: 3, rondas: 3, descanso: 60, remate: 'Si hablás entre ejercicios, vas muy lento.',
    ejercicios: [ej('crunch', 'Crunch', '20 reps'), ej('elevacion-piernas', 'Elevación de piernas', '12 reps'), ej('plancha', 'Plancha', '30 seg')] },
  { id: 'alas', titulo: 'Alas', equipo: MANCUERNAS, dificultad: 2, rondas: 4, descanso: 45, remate: 'Livianas, lentas y hasta la altura del hombro.',
    ejercicios: [ej('elevaciones-laterales', 'Elevaciones laterales', '15 reps')] },
  { id: 'tren-inferior', titulo: 'Tren bala', equipo: MANCUERNAS, dificultad: 3, rondas: 4, descanso: 90, remate: 'Cuádriceps y cadena posterior, de una.',
    ejercicios: [ej('sentadilla-mancuernas', 'Sentadilla con mancuernas', '12 reps'), ej('peso-muerto-mancuernas', 'Peso muerto con mancuernas', '12 reps')] },
  { id: 'costados', titulo: 'De costado', equipo: SIN_EQUIPO, dificultad: 2, rondas: 3, descanso: 40, remate: 'La cadera arriba. Más arriba.',
    ejercicios: [ej('plancha-lateral', 'Plancha lateral', '40 seg por lado')] },
  { id: 'empuje-hombro', titulo: 'Techo', equipo: MANCUERNAS, dificultad: 2, rondas: 5, descanso: 60, remate: 'Empujá el techo, no arquees la espalda.',
    ejercicios: [ej('press-militar-mancuernas', 'Press militar', '10 reps')] },
  { id: 'gran-final', titulo: 'Jefe final', equipo: SIN_EQUIPO, dificultad: 3, rondas: 4, descanso: 90, remate: 'La carta más brava del mazo. Suerte.',
    ejercicios: [ej('flexiones', 'Flexiones', '12 reps'), ej('sentadilla-salto', 'Sentadilla con salto', '12 reps'), ej('v-ups', 'V-ups', '10 reps')] },
];

export const esSuperserie = (desafio) => desafio.ejercicios.length > 1;

// --- Fechas ("2026-12-16", siempre en la hora local del que mira) ---

const UN_DIA_MS = 24 * 60 * 60 * 1000;
const FORMATO = /^(\d{4})-(\d{2})-(\d{2})$/;

export function fechaLocal(fecha = new Date()) {
  const dos = (n) => String(n).padStart(2, '0');
  return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}`;
}

// Número de día corrido. Se calcula en UTC para que los cambios de horario no salteen ni repitan días.
// null si el texto no es una fecha que exista.
export function numeroDeDia(texto) {
  const partes = FORMATO.exec(texto ?? '');
  if (!partes) return null;
  const [anio, mes, dia] = partes.slice(1).map(Number);
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  if (fecha.getUTCMonth() !== mes - 1 || fecha.getUTCDate() !== dia) return null;
  return Math.round(fecha.getTime() / UN_DIA_MS);
}

export const aTexto = (numero) => new Date(numero * UN_DIA_MS).toISOString().slice(0, 10);

// El link compartido trae la fecha de la carta: así tu amigo ve la misma aunque lo abra al otro día.
// Una fecha inválida o futura no vale: se muestra la de hoy. (Se tolera un día por las zonas horarias.)
export function fechaDelLink(texto, hoy = fechaLocal()) {
  const pedida = numeroDeDia(texto);
  return pedida !== null && pedida <= numeroDeDia(hoy) + 1 ? texto : hoy;
}

// La carta de un día. El mazo tiene 31 (número primo): avanzando de a 12 se recorre entero antes de repetir,
// sin que dos días seguidos salgan en el orden del archivo.
const PASO = 12;
export function desafioDe(fecha) {
  const largo = DESAFIOS.length;
  const indice = (((numeroDeDia(fecha) * PASO) % largo) + largo) % largo;
  return { ...DESAFIOS[indice], numero: indice + 1, total: largo };
}

// Días seguidos cumplidos hasta hoy. Si hoy todavía no lo hiciste, la racha de ayer sigue viva.
export function calcularRacha(fechasHechas, hoy = fechaLocal()) {
  const hechas = new Set(fechasHechas);
  let dia = numeroDeDia(hoy);
  if (!hechas.has(hoy)) dia -= 1;
  let racha = 0;
  while (hechas.has(aTexto(dia))) { racha += 1; dia -= 1; }
  return racha;
}

// Texto para mandar por WhatsApp y demás.
export function textoParaCompartir(desafio, hecho) {
  const detalle = desafio.ejercicios.map((e) => `• ${e.nombre}: ${e.cantidad}`).join('\n');
  const tipo = esSuperserie(desafio) ? 'Superserie' : 'Serie';
  return `${hecho ? 'Ya hice' : 'Me tocó'} el desafío "${desafio.titulo}" en Build Routine.\n${tipo} · ${desafio.rondas} rondas\n${detalle}\n¿Te animás?`;
}
