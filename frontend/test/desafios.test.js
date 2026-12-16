import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { DESAFIOS, calcularRacha, desafioDe, fechaDelLink, fechaLocal, textoParaCompartir } from '../src/desafio/desafios.js';

const dia = (n) => new Date(Date.UTC(2026, 11, 16 + n)).toISOString().slice(0, 10);

test('todos los ejercicios del mazo existen en el catálogo y tienen video', async () => {
  const fichas = JSON.parse(await readFile(new URL('../../recursos/ejercicios.json', import.meta.url), 'utf8'));
  const conVideo = new Set(fichas.filter((f) => f.video).map((f) => f.id));
  for (const desafio of DESAFIOS) {
    for (const { codigo } of desafio.ejercicios) assert.ok(conVideo.has(codigo), `${desafio.id}: ${codigo}`);
  }
  assert.equal(new Set(DESAFIOS.map((d) => d.id)).size, DESAFIOS.length);
});

test('en 31 días salen las 31 cartas, sin repetir, y la del día es siempre la misma', () => {
  const ids = Array.from({ length: 31 }, (_, i) => desafioDe(dia(i)).id);
  assert.equal(new Set(ids).size, 31);
  assert.equal(desafioDe(dia(0)).id, desafioDe(dia(31)).id);
});

test('fechaLocal usa el día local, con ceros', () => {
  assert.equal(fechaLocal(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
});

test('fechaDelLink acepta fechas pasadas y descarta las futuras o inválidas', () => {
  const hoy = '2026-12-16';
  assert.equal(fechaDelLink('2026-12-10', hoy), '2026-12-10');
  assert.equal(fechaDelLink('2026-12-17', hoy), '2026-12-17');
  for (const mala of ['2026-12-18', '2026-02-31', 'hola', '', null]) assert.equal(fechaDelLink(mala, hoy), hoy);
});

test('calcularRacha cuenta días seguidos y no se corta hasta que pasa el día', () => {
  const hoy = '2027-01-01';
  assert.equal(calcularRacha([], hoy), 0);
  assert.equal(calcularRacha(['2027-01-01', '2026-12-31', '2026-12-30', '2026-12-28'], hoy), 3);
  assert.equal(calcularRacha(['2026-12-31', '2026-12-30'], hoy), 2);
  assert.equal(calcularRacha(['2026-12-30'], hoy), 0);
});

test('el texto para compartir nombra la carta y cada ejercicio', () => {
  const desafio = DESAFIOS.find((d) => d.id === 'piernas-de-fuego');
  const texto = textoParaCompartir(desafio, true);
  assert.match(texto, /Ya hice.*Piernas de fuego/);
  assert.match(texto, /Superserie · 4 rondas/);
  assert.match(texto, /Sentadilla con salto: 10 reps/);
});
