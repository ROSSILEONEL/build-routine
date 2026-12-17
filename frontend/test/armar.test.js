import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import {
  aPedido, ajustarReps, conZona, deducirZona, diaNuevo, diasDesdeRutina, ejercicioNuevo, grillaDe, loQueFalta, musculosDe,
  planInicial, textoReps,
} from '../src/armar/armar.js';

const fichas = JSON.parse(await readFile(new URL('../../recursos/ejercicios.json', import.meta.url), 'utf8'))
  .map(({ id, ...ficha }) => ({ codigo: id, ...ficha }));
const ficha = (codigo) => fichas.find((f) => f.codigo === codigo);

test('musculosDe trae todos los que nombra la ficha, primero el principal', () => {
  assert.deepEqual(musculosDe('Dorsal y bíceps'), ['espalda', 'biceps']);
  assert.deepEqual(musculosDe('Glúteos, aductores e isquios'), ['gluteos', 'aductores', 'isquios']);
  assert.deepEqual(musculosDe('Bíceps femoral'), ['isquios']);
  assert.deepEqual(musculosDe('Algo raro'), ['otros']);
});

test('ninguna ficha del catálogo queda en "Otros" y todas aparecen en full body', () => {
  assert.deepEqual(fichas.filter((f) => musculosDe(f.musculo)[0] === 'otros'), []);
  const mostradas = new Set(grillaDe('full', fichas).flatMap((m) => m.fichas.map((f) => f.codigo)));
  assert.equal(mostradas.size, fichas.length);
});

test('la grilla de cada zona muestra sus músculos y, en cada uno, primero los principales', () => {
  const superior = grillaDe('superior', fichas);
  assert.deepEqual(superior.map((m) => m.id), ['pecho', 'espalda', 'hombros', 'biceps', 'triceps', 'core']);
  const triceps = superior.find((m) => m.id === 'triceps').fichas;
  assert.equal(triceps.at(-1).codigo, 'flexiones'); // pectoral y tríceps: también lo trabaja
  assert.ok(!grillaDe('inferior', fichas).some((m) => m.id === 'hombros'));
});

test('ajustarReps entiende números, rangos y segundos', () => {
  assert.equal(ajustarReps('10', 1), '11');
  assert.equal(ajustarReps('1', -1), '1');
  assert.equal(ajustarReps('8-12', -1), '7-11');
  assert.equal(ajustarReps('30 seg', 1), '35 seg');
  assert.equal(ajustarReps('máximas reps', 1), null);
  assert.deepEqual(['10', '8-12', '30 seg', 'máximas reps'].map(textoReps), ['10 reps', '8-12 reps', '30 seg', 'máximas reps']);
});

test('un ejercicio nuevo copia el plan del anterior; las planchas van por tiempo', () => {
  assert.equal(planInicial(ficha('press-banca'), [], 'strength').repeticiones, '6');
  const previos = [{ series: 5, repeticiones: '8', descanso: '2 min' }, { series: 3, repeticiones: '30 seg', descanso: null }];
  assert.deepEqual(planInicial(ficha('press-banca'), previos, 'muscle'), { series: 5, repeticiones: '8', descanso: '2 min' });
  assert.equal(planInicial(ficha('plancha'), previos, 'muscle').repeticiones, '30 seg');
});

test('la zona se deduce de los ejercicios y no pisa un nombre propio', () => {
  const de = (...codigos) => deducirZona(codigos.map((codigo) => ({ codigo })), fichas);
  assert.equal(de('press-banca', 'plancha'), 'superior');
  assert.equal(de('prensa'), 'inferior');
  assert.equal(de('press-banca', 'prensa'), 'full');
  assert.equal(conZona(conZona(diaNuevo(), 'superior'), 'full').nombre, 'Full body');
  assert.equal(conZona({ ...diaNuevo(), nombre: 'Lunes' }, 'full').nombre, 'Lunes');
});

test('loQueFalta avisa el primer problema y aPedido conserva los ids', () => {
  assert.equal(loQueFalta([diaNuevo()]).indice, 0);
  const nuevo = ejercicioNuevo(ficha('prensa'), { series: 3, repeticiones: ' ', descanso: null });
  assert.match(loQueFalta([{ ...conZona(diaNuevo(), 'inferior'), ejercicios: [nuevo] }]).mensaje, /repeticiones/);

  const prensa = { id: 'e', nombre: 'Prensa', ejercicioId: 'prensa', series: 4, repeticiones: '8', descanso: '1 min' };
  const dias = diasDesdeRutina({ dias: [{ id: 'd', nombre: 'A', ejercicios: [prensa] }] }, fichas);
  assert.equal(loQueFalta(dias), null);
  assert.deepEqual(aPedido(dias), [
    { id: 'd', nombre: 'A', ejercicios: [{ id: 'e', ejercicio: 'prensa', series: 4, repeticiones: '8', descanso: '1 min' }] },
  ]);
});
