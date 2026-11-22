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

// Volumen de un ejercicio: series × reps × peso. Asume el mismo peso y reps en todas las series.
export function calcularVolumen(pesoKg, reps, series) {
  if (!esPositivo(pesoKg) || !Number.isInteger(reps) || reps < 1) return null;
  return redondear((series ?? 1) * reps * pesoKg);
}
