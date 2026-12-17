// Cálculos de la sección "Constancia": qué días entrenaste, la grilla del año y el nivel del personaje.
// Funciones puras con fechas "2026-12-16" en la hora local del que mira.
import { aTexto, desafioDe, fechaLocal, numeroDeDia } from '../desafio/desafios.js';

const DIAS_VENTANA = 365;

// El personaje crece con los días entrenados en los últimos 12 meses.
export const NIVELES = [
  { id: 'huevito', nombre: 'Huevito', desde: 0 },
  { id: 'cascaron', nombre: 'Cascarón', desde: 10 },
  { id: 'bebe', nombre: 'Dino bebé', desde: 30 },
  { id: 'dino', nombre: 'Dino de gimnasio', desde: 60 },
  { id: 'rex', nombre: 'Rex fuerte', desde: 100 },
  { id: 'titan', nombre: 'Rex titán', desde: 200 },
  { id: 'leyenda', nombre: 'Rex leyenda', desde: 300 },
];

// Los días del mes no lo agrandan: le cambian el estado. Cada mes arranca dormido.
export const ESTADOS = [
  { id: 'dormido', nombre: 'Dormido', desde: 0, texto: 'Se despierta con tu primer entrenamiento del mes.' },
  { id: 'despierto', nombre: 'Despierto', desde: 1, texto: 'Con 8 días en el mes se pone la vincha.' },
  { id: 'ritmo', nombre: 'Con ritmo', desde: 8, texto: 'Con 16 días en el mes se prende fuego.' },
  { id: 'fuego', nombre: 'En llamas', desde: 16, texto: 'Este mes no te frena nadie.' },
];

const alcanzado = (escala, dias) => escala.findLast((paso) => dias >= paso.desde);
export const estadoDe = (diasDelMes) => alcanzado(ESTADOS, diasDelMes);

// { nivel, siguiente (null en el último), faltan, avance: 0 a 1 hacia el siguiente }
export function nivelDe(diasDelAnio) {
  const nivel = alcanzado(NIVELES, diasDelAnio);
  const siguiente = NIVELES[NIVELES.indexOf(nivel) + 1] ?? null;
  if (!siguiente) return { nivel, siguiente, faltan: 0, avance: 1 };
  return {
    nivel,
    siguiente,
    faltan: siguiente.desde - diasDelAnio,
    avance: (diasDelAnio - nivel.desde) / (siguiente.desde - nivel.desde),
  };
}

// Junta sesiones terminadas y desafíos cumplidos → Map fecha → ejercicios hechos ese día.
// Solo los últimos 12 meses y nada posterior a hoy.
export function ejerciciosPorDia(sesiones, desafiosHechos, hoy = fechaLocal()) {
  const ultimo = numeroDeDia(hoy);
  const dias = new Map();
  const sumar = (fecha, cantidad) => {
    const numero = numeroDeDia(fecha);
    if (numero === null || numero > ultimo || numero <= ultimo - DIAS_VENTANA) return;
    dias.set(fecha, (dias.get(fecha) ?? 0) + cantidad);
  };
  sesiones.forEach((sesion) => sumar(fechaLocal(new Date(sesion.fecha)), sesion.completados));
  new Set(desafiosHechos).forEach((fecha) => {
    if (numeroDeDia(fecha) !== null) sumar(fecha, desafioDe(fecha).ejercicios.length);
  });
  return dias;
}

// Tono del cuadradito, de 0 (nada) a 4, según los ejercicios de ese día.
export function intensidad(ejercicios) {
  if (!ejercicios) return 0;
  return Math.min(4, Math.ceil(ejercicios / 2));
}

// Lunes = 0. El día 0 (1/1/1970) fue jueves.
const diaDeSemana = (numero) => (numero + 3) % 7;

// Columnas de 7 días (lunes a domingo) con los últimos 12 meses; null donde no hay día que mostrar.
export function semanasDelAnio(hoy = fechaLocal()) {
  const ultimo = numeroDeDia(hoy);
  const primero = ultimo - DIAS_VENTANA + 1;
  const semanas = [];
  for (let lunes = primero - diaDeSemana(primero); lunes <= ultimo; lunes += 7) {
    semanas.push(Array.from({ length: 7 }, (_, i) => {
      const numero = lunes + i;
      return numero >= primero && numero <= ultimo ? aTexto(numero) : null;
    }));
  }
  return semanas;
}

// El mes de hoy: cuántos lugares vacíos van antes del 1 y la fecha de cada día.
export function mesActual(hoy = fechaLocal()) {
  const [anio, mes] = hoy.split('-').map(Number);
  const primero = numeroDeDia(`${hoy.slice(0, 8)}01`);
  const cantidad = new Date(Date.UTC(anio, mes, 0)).getUTCDate();
  return { vacios: diaDeSemana(primero), dias: Array.from({ length: cantidad }, (_, i) => aTexto(primero + i)) };
}
