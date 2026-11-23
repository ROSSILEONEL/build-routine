// Cálculos de fuerza del lado del front (los mismos del backend en src/services/fuerza.js),
// para mostrar resultados al instante mientras escribís, sin esperar al servidor.

export const MAX_REPS_1RM = 12;

const redondear = (valor) => Math.round(valor * 10) / 10;
const esPositivo = (valor) => typeof valor === 'number' && Number.isFinite(valor) && valor > 0;
const repsValidas = (reps) => Number.isInteger(reps) && reps >= 1 && reps <= MAX_REPS_1RM;

// Epley: peso × (1 + reps / 30). Es la que usa el resumen de Progreso.
export function epley(pesoKg, reps) {
  if (!esPositivo(pesoKg) || !repsValidas(reps)) return null;
  return reps === 1 ? pesoKg : redondear(pesoKg * (1 + reps / 30));
}

// Brzycki: peso × 36 / (37 − reps). Da algo menos que Epley con muchas reps; sirve para comparar.
export function brzycki(pesoKg, reps) {
  if (!esPositivo(pesoKg) || !repsValidas(reps)) return null;
  return redondear((pesoKg * 36) / (37 - reps));
}

export function calcularVolumen(pesoKg, reps, series) {
  if (!esPositivo(pesoKg) || !Number.isInteger(reps) || reps < 1) return null;
  return redondear((series ?? 1) * reps * pesoKg);
}

const tieneValor = (valor) => valor !== null && valor !== undefined;

// Igual que resumirSeries del backend: serie top (más pesada), volumen sumado serie por serie y mejor 1RM.
// Devuelve null si ninguna serie tiene peso.
export function resumirSeries(series) {
  const conPeso = (series ?? []).filter((serie) => tieneValor(serie?.pesoKg));
  if (conPeso.length === 0) return null;

  const top = conPeso.reduce((mejor, serie) => (
    serie.pesoKg > mejor.pesoKg || (serie.pesoKg === mejor.pesoKg && (serie.reps ?? 0) > (mejor.reps ?? 0)) ? serie : mejor
  ));
  const volumenes = conPeso.map((serie) => calcularVolumen(serie.pesoKg, serie.reps, 1)).filter(tieneValor);
  const rms = conPeso.map((serie) => epley(serie.pesoKg, serie.reps)).filter(tieneValor);

  return {
    pesoKg: top.pesoKg,
    reps: top.reps ?? null,
    volumenKg: volumenes.length ? redondear(volumenes.reduce((total, v) => total + v, 0)) : null,
    rmEstimado: rms.length ? Math.max(...rms) : null,
  };
}

// Tabla clásica de % del 1RM y las repeticiones aproximadas que se pueden hacer con esa carga.
export const ZONAS_CARGA = [
  { porcentaje: 100, reps: '1', zona: 'Máximo' },
  { porcentaje: 95, reps: '2', zona: 'Fuerza' },
  { porcentaje: 90, reps: '3-4', zona: 'Fuerza' },
  { porcentaje: 85, reps: '5-6', zona: 'Fuerza' },
  { porcentaje: 80, reps: '7-8', zona: 'Hipertrofia' },
  { porcentaje: 75, reps: '9-10', zona: 'Hipertrofia' },
  { porcentaje: 70, reps: '11-12', zona: 'Hipertrofia' },
  { porcentaje: 65, reps: '13-15', zona: 'Resistencia' },
  { porcentaje: 60, reps: '16-20', zona: 'Resistencia' },
];

// Redondea a 2,5 kg: el salto más chico con discos comunes.
export const aDiscos = (kg) => Math.round(kg / 2.5) * 2.5;

export const formatoKg = (kg) => `${new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 }).format(kg)} kg`;
