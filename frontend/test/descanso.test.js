import assert from 'node:assert/strict';
import test from 'node:test';
import { formatoReloj, parseDescanso } from '../src/utils/descanso.js';

test('parseDescanso entiende los formatos del catálogo', () => {
  assert.equal(parseDescanso('40 seg'), 40);
  assert.equal(parseDescanso('50 seg'), 50);
  assert.equal(parseDescanso('1 min'), 60);
  assert.equal(parseDescanso('5 min'), 300);
});

test('parseDescanso acepta otras formas de escribirlo', () => {
  assert.equal(parseDescanso('1 min 30 seg'), 90);
  assert.equal(parseDescanso('1:30'), 90);
  assert.equal(parseDescanso('90s'), 90);
  assert.equal(parseDescanso('1,5 min'), 90);
  assert.equal(parseDescanso('2 Minutos'), 120);
  assert.equal(parseDescanso('45'), 45);
  assert.equal(parseDescanso('60-90 seg'), 60); // rango: el mínimo
  assert.equal(parseDescanso('1 a 2 min'), 60);
});

test('parseDescanso devuelve null si no hay descanso o no se entiende', () => {
  assert.equal(parseDescanso(null), null);
  assert.equal(parseDescanso(''), null);
  assert.equal(parseDescanso('lo que necesites'), null);
  assert.equal(parseDescanso('3 vueltas'), null);
  assert.equal(parseDescanso('0 seg'), null);
});

test('formatoReloj muestra minutos y segundos', () => {
  assert.equal(formatoReloj(65), '1:05');
  assert.equal(formatoReloj(9), '0:09');
  assert.equal(formatoReloj(0), '0:00');
  assert.equal(formatoReloj(-3), '0:00');
  assert.equal(formatoReloj(39.2), '0:40'); // redondea hacia arriba: no muestra 0:00 antes de tiempo
});
