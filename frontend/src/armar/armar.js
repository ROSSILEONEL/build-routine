// Lógica para armar la rutina a mano: zonas, músculos y los días que se están editando. Sin React.

// Los músculos de la grilla, más finos que GRUPOS_MUSCULARES (utils/musculos.js): acá "piernas" se divide.
export const MUSCULOS = [
  { id: 'pecho', label: 'Pecho', claves: ['pectoral', 'pecho'] },
  { id: 'espalda', label: 'Espalda', claves: ['dorsal', 'espalda', 'trapecio', 'lumbar', 'cadena posterior'] },
  { id: 'hombros', label: 'Hombros', claves: ['deltoides', 'hombro'] },
  { id: 'biceps', label: 'Bíceps', claves: ['biceps', 'braquial', 'braquiorradial', 'antebrazo'] },
  { id: 'triceps', label: 'Tríceps', claves: ['triceps'] },
  { id: 'cuadriceps', label: 'Cuádriceps', claves: ['cuadriceps', 'pierna'] },
  { id: 'isquios', label: 'Isquios', claves: ['isquio', 'femoral', 'cadena posterior'] },
  { id: 'gluteos', label: 'Glúteos', claves: ['gluteo', 'cadena posterior'] },
  { id: 'aductores', label: 'Aductores', claves: ['aductor'] },
  { id: 'gemelos', label: 'Gemelos', claves: ['gemelo', 'soleo', 'pantorrilla'] },
  { id: 'core', label: 'Core', claves: ['core', 'abdom', 'oblicuo'] },
];
const OTROS = { id: 'otros', label: 'Otros' };

const SUPERIOR = ['pecho', 'espalda', 'hombros', 'biceps', 'triceps'];
const INFERIOR = ['cuadriceps', 'isquios', 'gluteos', 'aductores', 'gemelos'];
export const ZONAS = [
  { id: 'superior', nombre: 'Tren superior', detalle: 'Pecho, espalda, hombros y brazos', musculos: [...SUPERIOR, 'core'] },
  { id: 'inferior', nombre: 'Tren inferior', detalle: 'Piernas, glúteos y gemelos', musculos: [...INFERIOR, 'core'] },
  { id: 'full', nombre: 'Full body', detalle: 'Todo el cuerpo en un día', musculos: MUSCULOS.map((m) => m.id) },
];
const zonaDe = (id) => ZONAS.find((zona) => zona.id === id);

// Todos los músculos que nombra una ficha, primero el principal: "Dorsal y bíceps" → ['espalda', 'biceps'].
export function musculosDe(musculo) {
  const texto = (musculo ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace('biceps femoral', 'femoral');
  const encontrados = MUSCULOS
    .map(({ id, claves }) => ({ id, posicion: Math.min(...claves.map((c) => texto.indexOf(c)).filter((p) => p >= 0)) }))
    .filter(({ posicion }) => Number.isFinite(posicion))
    .sort((a, b) => a.posicion - b.posicion)
    .map(({ id }) => id);
  return encontrados.length ? encontrados : [OTROS.id];
}

// Las tarjetas de una zona con sus ejercicios: primero los que tienen a ese músculo como principal.
export function grillaDe(zonaId, fichas) {
  const conMusculos = fichas.map((ficha) => ({ ficha, musculos: musculosDe(ficha.musculo) }));
  const ids = [...zonaDe(zonaId).musculos, OTROS.id];
  return [...MUSCULOS, OTROS]
    .filter(({ id }) => ids.includes(id))
    .map(({ id, label }) => ({
      id,
      label,
      fichas: conMusculos
        .filter(({ musculos }) => musculos.includes(id))
        .sort((a, b) => a.musculos.indexOf(id) - b.musculos.indexOf(id) || a.ficha.nombre.localeCompare(b.ficha.nombre, 'es'))
        .map(({ ficha }) => ficha),
    }))
    .filter((musculo) => musculo.fichas.length > 0);
}

// --- Series y repeticiones ---

// Las repeticiones son texto: "10", "8-12", "30 seg", "máximas reps". Suma o resta a los números que tenga
// (de a 5 si son segundos). null si no tiene ninguno.
export function ajustarReps(texto, sentido) {
  if (!/\d/.test(texto ?? '')) return null;
  const paso = /seg/i.test(texto) ? 5 : 1;
  return texto.replace(/\d+/g, (numero) => Math.min(100, Math.max(paso, Number(numero) + sentido * paso)));
}

// "10" → "10 reps"; "30 seg" y "máximas reps" ya dicen qué son.
export const textoReps = (texto) => (/^[\d\s-]+$/.test(texto) ? `${texto} reps` : texto);

const PLAN_POR_OBJETIVO = {
  strength: { series: 4, repeticiones: '6', descanso: '2 min' },
  muscle: { series: 4, repeticiones: '10', descanso: '1 min' },
};
const PLAN = { series: 3, repeticiones: '12', descanso: '45 seg' };

// Con qué arranca un ejercicio nuevo: lo mismo que el último que agregaste ese día, o lo típico de tu objetivo.
export function planInicial(ficha, ejercicios, objetivo) {
  const ultimo = ejercicios.findLast((e) => e.series && /^[\d\s-]+$/.test(e.repeticiones ?? ''));
  const { series, repeticiones, descanso } = ultimo ?? PLAN_POR_OBJETIVO[objetivo] ?? PLAN;
  return { series, descanso, repeticiones: /^plancha/i.test(ficha.nombre) ? '30 seg' : repeticiones };
}

// --- Días en edición ---

const clave = () => crypto.randomUUID();
export const diaNuevo = () => ({ clave: clave(), nombre: '', zona: null, ejercicios: [] });
export const ejercicioNuevo = (ficha, plan) => ({ clave: clave(), codigo: ficha.codigo, nombre: ficha.nombre, ...plan });

// La zona no se guarda: se deduce de los músculos principales. El core solo no define ninguna.
export function deducirZona(ejercicios, fichas) {
  const principales = ejercicios
    .map((e) => fichas.find((ficha) => ficha.codigo === e.codigo))
    .filter(Boolean)
    .map((ficha) => musculosDe(ficha.musculo)[0]);
  const arriba = principales.some((m) => SUPERIOR.includes(m));
  const abajo = principales.some((m) => INFERIOR.includes(m));
  if (arriba === abajo) return 'full';
  return arriba ? 'superior' : 'inferior';
}

export function diasDesdeRutina(rutina, fichas) {
  if (!rutina) return [diaNuevo()];
  return rutina.dias.map((dia) => {
    const ejercicios = dia.ejercicios.map((e) => ({
      clave: clave(),
      id: e.id,
      codigo: e.ejercicioId ?? null,
      nombre: e.nombre,
      series: e.series ?? null,
      repeticiones: e.repeticiones ?? '',
      descanso: e.descanso ?? null,
    }));
    return { clave: clave(), id: dia.id, nombre: dia.nombre, zona: deducirZona(ejercicios, fichas), ejercicios };
  });
}

// Al elegir la zona el día toma su nombre, salvo que ya le hayas puesto uno propio.
export function conZona(dia, zonaId) {
  const sinNombrePropio = !dia.nombre.trim() || ZONAS.some((zona) => zona.nombre === dia.nombre.trim());
  return { ...dia, zona: zonaId, nombre: sinNombrePropio ? zonaDe(zonaId).nombre : dia.nombre };
}

// → el cuerpo de PUT /api/rutina
export function aPedido(dias) {
  return dias.map((dia) => ({
    id: dia.id,
    nombre: dia.nombre,
    ejercicios: dia.ejercicios.map((e) => ({
      id: e.id, ejercicio: e.codigo, series: e.series, repeticiones: e.repeticiones, descanso: e.descanso,
    })),
  }));
}

// Qué falta para poder guardar: { indice, mensaje }, o null si está todo.
export function loQueFalta(dias) {
  for (const [indice, dia] of dias.entries()) {
    if (dia.ejercicios.length === 0) return { indice, mensaje: `El día ${indice + 1} no tiene ejercicios: sumale uno o quitalo.` };
    if (!dia.nombre.trim()) return { indice, mensaje: `Ponele un nombre al día ${indice + 1}.` };
    const sinReps = dia.ejercicios.find((e) => !e.id && !e.repeticiones.trim());
    if (sinReps) return { indice, mensaje: `Faltan las repeticiones de ${sinReps.nombre}.` };
  }
  return null;
}
