import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ejerciciosPorDia, estadoDe, intensidad, mesActual, nivelDe, semanasDelAnio,
} from '../src/constancia/constancia.js';
import { desafioDe } from '../src/desafio/desafios.js';

const HOY = '2026-12-17'; // jueves

test('el nivel sube justo en cada umbral y dice cuánto falta', () => {
  const casos = [[0, 'huevito'], [9, 'huevito'], [10, 'cascaron'], [99, 'dino'], [100, 'rex'], [200, 'titan'], [365, 'leyenda']];
  for (const [dias, id] of casos) assert.equal(nivelDe(dias).nivel.id, id, `${dias} días`);
  assert.equal(nivelDe(150).faltan, 50);
  assert.equal(nivelDe(150).avance, 0.5);
  assert.equal(nivelDe(365).siguiente, null);
});

test('el estado depende de los días del mes', () => {
  assert.deepEqual([0, 1, 7, 8, 15, 16, 31].map((d) => estadoDe(d).id),
    ['dormido', 'despierto', 'despierto', 'ritmo', 'ritmo', 'fuego', 'fuego']);
});

test('dos sesiones y el desafío del mismo día cuentan como un solo día', () => {
  const sesiones = [
    { fecha: new Date(2026, 11, 16, 8).toISOString(), completados: 3 },
    { fecha: new Date(2026, 11, 16, 23, 30).toISOString(), completados: 2 }, // de noche: sigue siendo el 16 local
  ];
  const dias = ejerciciosPorDia(sesiones, ['2026-12-16'], HOY);
  assert.deepEqual([...dias], [['2026-12-16', 5 + desafioDe('2026-12-16').ejercicios.length]]);
});

test('deja afuera lo de hace más de un año, lo futuro y las fechas rotas', () => {
  const dias = ejerciciosPorDia([], ['2025-12-17', '2025-12-18', '2026-12-18', 'cualquiera'], HOY);
  assert.deepEqual([...dias.keys()], ['2025-12-18']);
});

test('intensidad va de 0 a 4', () => {
  assert.deepEqual([undefined, 1, 2, 3, 5, 7, 20].map(intensidad), [0, 1, 1, 2, 3, 4, 4]);
});

test('la grilla tiene 365 días, de lunes a domingo, y termina hoy', () => {
  const semanas = semanasDelAnio(HOY);
  const dias = semanas.flat().filter(Boolean);
  assert.equal(dias.length, 365);
  assert.equal(dias[0], '2025-12-18');
  assert.equal(dias.at(-1), HOY);
  assert.equal(semanas.at(-1)[0], '2026-12-14'); // lunes
  assert.equal(semanas.at(-1)[3], HOY);
});

test('el mes arranca en el día de semana correcto', () => {
  const diciembre = mesActual(HOY);
  assert.equal(diciembre.vacios, 1); // el 1/12/2026 es martes
  assert.equal(diciembre.dias.length, 31);
  assert.equal(mesActual('2028-02-10').dias.length, 29);
});
