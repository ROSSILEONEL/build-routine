import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { alternativas, grupoDe } from '../src/utils/musculos.js';

test('grupoDe usa el primer músculo que se nombra', () => {
  assert.equal(grupoDe('Pectoral superior'), 'pecho');
  assert.equal(grupoDe('Pectoral y tríceps'), 'pecho');
  assert.equal(grupoDe('Tríceps y pectoral'), 'triceps');
  assert.equal(grupoDe('Dorsal y bíceps'), 'espalda');
  assert.equal(grupoDe('Cuádriceps y glúteos'), 'piernas');
  assert.equal(grupoDe('Glúteos e isquios (potencia)'), 'gluteos');
  assert.equal(grupoDe('Deltoides posterior'), 'hombros');
  assert.equal(grupoDe('Oblicuos y recto abdominal'), 'core');
  assert.equal(grupoDe('Braquiorradial y antebrazo'), 'biceps');
  assert.equal(grupoDe('Algo raro'), null);
  assert.equal(grupoDe(undefined), null);
});

test('todas las fichas del catálogo caen en algún grupo', async () => {
  const fichas = JSON.parse(await readFile(new URL('../../recursos/ejercicios.json', import.meta.url), 'utf8'));
  const sinGrupo = fichas.filter((ficha) => !grupoDe(ficha.musculo)).map((ficha) => ficha.musculo);
  // "Piernas (potencia)" sí entra por "pierna"; lo que quede acá es un músculo nuevo para sumar a GRUPOS_MUSCULARES.
  assert.deepEqual(sinGrupo, []);
});

test('alternativas: mismo grupo, sin la actual, primero el mismo músculo', () => {
  const fichas = [
    { codigo: 'press-banca', nombre: 'Press banca', musculo: 'Pectoral' },
    { codigo: 'aperturas', nombre: 'Aperturas', musculo: 'Pectoral' },
    { codigo: 'press-inclinado', nombre: 'Press inclinado', musculo: 'Pectoral superior' },
    { codigo: 'fondos', nombre: 'Fondos', musculo: 'Pectoral inferior' },
    { codigo: 'remo', nombre: 'Remo', musculo: 'Espalda media' },
  ];
  const lista = alternativas(fichas, fichas[0]).map((f) => f.codigo);
  assert.deepEqual(lista, ['aperturas', 'fondos', 'press-inclinado']);
  assert.deepEqual(alternativas(fichas, fichas[0], 'espalda').map((f) => f.codigo), ['remo']);
});
