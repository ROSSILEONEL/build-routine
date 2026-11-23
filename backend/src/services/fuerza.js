// Cálculos de fuerza. Funciones puras: entran números, salen números (o null si no se puede calcular).

// Por encima de ~12 repeticiones las fórmulas de 1RM se vuelven poco confiables: preferimos no inventar.
export const MAX_REPS_1RM = 12;

const redondear = (valor) => Math.round(valor * 10) / 10;
const esPositivo = (valor) => typeof valor === 'number' && Number.isFinite(valor) && valor > 0;

// 1RM estimado con la fórmula de Epley: peso × (1 + reps / 30). Con 1 repetición, el 1RM es el peso.
export function estimar1RM(pesoKg, reps) {
  if (!esPositivo(pesoKg) || !Number.isInteger(reps) || reps < 1 || reps > MAX_REPS_1RM) return null;
  return reps === 1 ? pesoKg : redondear(pesoKg * (1 + reps / 30));
}

// Volumen: series × reps × peso, para series iguales (con series = 1 es el volumen de una sola serie).
export function calcularVolumen(pesoKg, reps, series) {
  if (!esPositivo(pesoKg) || !Number.isInteger(reps) || reps < 1) return null;
  return redondear((series ?? 1) * reps * pesoKg);
}

const tieneValor = (valor) => valor !== null && valor !== undefined;

// Resume las series cargadas de un ejercicio ([{ pesoKg, reps }], cada valor puede ser null):
// - pesoKg: el más pesado (la "serie top"), y reps: las de esa serie (si empata el peso, la de más reps).
// - volumenKg: suma de peso × reps de cada serie completa (null si ninguna tiene peso y reps).
// - rmEstimado: el mejor 1RM entre todas las series (null si ninguna sirve para estimarlo).
// Devuelve null si ninguna serie tiene peso.
export function resumirSeries(series) {
  const conPeso = (series ?? []).filter((serie) => tieneValor(serie?.pesoKg));
  if (conPeso.length === 0) return null;

  const top = conPeso.reduce((mejor, serie) => (
    serie.pesoKg > mejor.pesoKg || (serie.pesoKg === mejor.pesoKg && (serie.reps ?? 0) > (mejor.reps ?? 0)) ? serie : mejor
  ));
  const volumenes = conPeso.map((serie) => calcularVolumen(serie.pesoKg, serie.reps, 1)).filter(tieneValor);
  const rms = conPeso.map((serie) => estimar1RM(serie.pesoKg, serie.reps)).filter(tieneValor);

  return {
    pesoKg: top.pesoKg,
    reps: top.reps ?? null,
    volumenKg: volumenes.length ? redondear(volumenes.reduce((total, v) => total + v, 0)) : null,
    rmEstimado: rms.length ? Math.max(...rms) : null,
  };
}
