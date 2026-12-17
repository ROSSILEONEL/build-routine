import { resumirSeries } from './fuerza.js';

// Arma el resumen de progreso a partir de las sesiones terminadas (ordenadas de la más vieja a la más nueva).
// Es una función pura: no toca la base, así se testea fácil y se puede usar con Mongo o con datos en memoria.

const MAX_HISTORIAL = 10;
const redondear = (valor) => Math.round(valor * 10) / 10;
const tieneValor = (valor) => valor !== null && valor !== undefined;

// Clave para reconocer "el mismo ejercicio" aunque el usuario haya cambiado de rutina:
// el código de la ficha del catálogo, o el nombre si no tiene ficha.
const claveDe = (check) => check.ficha ?? check.nombre.trim().toLowerCase();

// Las series de un check. Las sesiones anteriores al registro por serie guardaban un solo peso y reps
// para todo el ejercicio: las tratamos como N series iguales, que es lo que se asumía en ese momento.
function seriesDe(check) {
  if (check.seriesHechas?.length) return check.seriesHechas;
  if (!tieneValor(check.pesoKg)) return [];
  return Array.from({ length: check.series ?? 1 }, () => ({ pesoKg: check.pesoKg, reps: check.repsHechas ?? null }));
}

// Mayor valor de una lista ignorando los null; null si no hay ninguno.
function maximo(valores) {
  const conValor = valores.filter(tieneValor);
  return conValor.length ? Math.max(...conValor) : null;
}

// Para el calendario de constancia: cuándo fue cada sesión y cuántos ejercicios se hicieron.
// El día lo decide el front con su hora local: una sesión de las 22 h en Argentina ya es "mañana" en UTC.
export function resumirCalendario(sesiones) {
  return {
    sesiones: sesiones.map(({ fecha, checks }) => ({ fecha, completados: checks.filter((c) => c.completado).length })),
  };
}

export function resumir(sesiones) {
  const progreso = new Map();
  let ejerciciosCompletados = 0;
  let volumenKg = 0;

  const historial = sesiones.map((sesion) => {
    let volumenSesion = 0;
    for (const check of sesion.checks) {
      if (!check.completado) continue;
      ejerciciosCompletados += 1;
      const series = seriesDe(check);
      const datos = resumirSeries(series);
      if (!datos) continue;

      volumenSesion += datos.volumenKg ?? 0;

      const clave = claveDe(check);
      if (!progreso.has(clave)) progreso.set(clave, { clave, nombre: check.nombre, serie: [] });
      // Un punto por sesión: la serie más pesada representa el día (es lo que se grafica).
      progreso.get(clave).serie.push({
        fecha: sesion.fecha,
        pesoKg: datos.pesoKg,
        repsHechas: datos.reps,
        series: series.length,
        rmEstimado: datos.rmEstimado,
        volumenKg: datos.volumenKg,
      });
    }
    volumenKg += volumenSesion;
    return {
      id: sesion.id,
      fecha: sesion.fecha,
      diaNombre: sesion.diaNombre,
      completados: sesion.checks.filter((c) => c.completado).length,
      total: sesion.checks.length,
      volumenKg: redondear(volumenSesion),
    };
  });

  return {
    sesiones: sesiones.length,
    ejerciciosCompletados,
    volumenKg: redondear(volumenKg),
    // Un ejercicio por fila: primer peso, último y máximo del período, 1RM estimado y volumen.
    // Primero los que más se repitieron.
    progreso: [...progreso.values()]
      .map(({ serie, ...ejercicio }) => ({
        ...ejercicio,
        registros: serie.length,
        primero: serie[0].pesoKg,
        ultimo: serie.at(-1).pesoKg,
        maximo: maximo(serie.map((punto) => punto.pesoKg)),
        // El mejor 1RM estimado del período (null si nunca cargó reps entre 1 y 12).
        rmEstimado: maximo(serie.map((punto) => punto.rmEstimado)),
        volumenKg: redondear(serie.reduce((total, punto) => total + (punto.volumenKg ?? 0), 0)),
        serie,
      }))
      .sort((a, b) => b.registros - a.registros || a.nombre.localeCompare(b.nombre)),
    historial: historial.slice(-MAX_HISTORIAL).reverse(),
  };
}
