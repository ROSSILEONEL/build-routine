// Agrupa las fichas del catálogo por grupo muscular, para ofrecer reemplazos de un ejercicio.
// El campo "musculo" de las fichas es texto libre ("Pectoral superior", "Dorsal y bíceps"...):
// el grupo es el del primer músculo que se nombra, que es el que más trabaja.

export const GRUPOS_MUSCULARES = [
  { id: 'pecho', label: 'Pecho', claves: ['pectoral', 'pecho'] },
  { id: 'espalda', label: 'Espalda', claves: ['dorsal', 'espalda', 'trapecio', 'cadena posterior'] },
  { id: 'hombros', label: 'Hombros', claves: ['deltoides', 'hombro'] },
  { id: 'biceps', label: 'Bíceps', claves: ['bíceps', 'biceps', 'braquial', 'braquiorradial', 'antebrazo'] },
  { id: 'triceps', label: 'Tríceps', claves: ['tríceps', 'triceps'] },
  { id: 'piernas', label: 'Piernas', claves: ['cuádriceps', 'cuadriceps', 'isquio', 'gemelo', 'sóleo', 'soleo', 'aductor', 'pierna'] },
  { id: 'gluteos', label: 'Glúteos', claves: ['glúteo', 'gluteo'] },
  { id: 'core', label: 'Core', claves: ['core', 'abdom', 'oblicuo'] },
];

// "Dorsal y bíceps" → 'espalda'. null si no reconoce ningún músculo.
export function grupoDe(musculo) {
  if (typeof musculo !== 'string') return null;
  const texto = musculo.toLowerCase();
  let mejor = null;
  for (const grupo of GRUPOS_MUSCULARES) {
    for (const clave of grupo.claves) {
      const posicion = texto.indexOf(clave);
      if (posicion !== -1 && (mejor === null || posicion < mejor.posicion)) mejor = { id: grupo.id, posicion };
    }
  }
  return mejor?.id ?? null;
}

// Las fichas de un grupo para reemplazar a "actual" (sin incluirla): primero las que trabajan
// exactamente el mismo músculo, después el resto del grupo, cada parte en orden alfabético.
export function alternativas(fichas, actual, grupo = grupoDe(actual?.musculo)) {
  const mismoMusculo = (ficha) => (ficha.musculo === actual?.musculo ? 0 : 1);
  return fichas
    .filter((ficha) => ficha.codigo !== actual?.codigo && grupoDe(ficha.musculo) === grupo)
    .sort((a, b) => mismoMusculo(a) - mismoMusculo(b) || a.nombre.localeCompare(b.nombre, 'es'));
}
