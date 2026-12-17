import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';
import Routine from '../src/models/Routine.js';
import { crearReposEnMemoria } from './helpers/memoriaRepos.js';

let app;
let repos;
let token;

const guardar = (body) => request(app).put('/api/rutina').set('Authorization', `Bearer ${token}`).send(body);
const ejercicio = (cambios = {}) => ({ ejercicio: 'press-militar-barra', series: 4, repeticiones: '8-12', descanso: '1 min', ...cambios });
const dia = (ejercicios = [ejercicio()], cambios = {}) => ({ nombre: 'Tren superior', ejercicios, ...cambios });
// Lo que manda el front al editar: los mismos días, con sus ids.
const comoPedido = (d) => ({
  id: d.id,
  nombre: d.nombre,
  ejercicios: d.ejercicios.map((e) => ({
    id: e.id, ejercicio: e.ejercicioId, series: e.series, repeticiones: e.repeticiones, descanso: e.descanso,
  })),
});

beforeEach(async () => {
  repos = await crearReposEnMemoria();
  app = createApp({ ...repos, jwtSecret: 'secreto-de-test-con-mas-de-32-caracteres' });
  const res = await request(app).post('/api/auth/registro').send({
    name: 'Ana', email: 'ana@correo.com', password: 'clave-segura-1', age: 28, weight: 68, goal: 'muscle',
  }).expect(201);
  token = res.body.token;
});

test('arma la rutina con los ejercicios elegidos, en orden y con sus series y reps', async () => {
  const res = await guardar({ dias: [dia([ejercicio(), ejercicio({ ejercicio: 'curl-barra', series: 3, repeticiones: '10', descanso: null })])] }).expect(200);
  const [guardado] = res.body.rutina.dias;
  assert.equal(guardado.nombre, 'Tren superior');
  assert.equal(guardado.plantilla, 'propia');
  const [militar, curl] = guardado.ejercicios;
  assert.equal(militar.nombre, repos.datos.ejercicios.find((e) => e.codigo === 'press-militar-barra').nombre);
  assert.deepEqual([militar.orden, militar.series, militar.repeticiones, militar.descanso], [1, 4, '8-12', '1 min']);
  assert.deepEqual([curl.orden, curl.ejercicioId, curl.descanso, curl.completado], [2, 'curl-barra', null, false]);
  // El modelo real de Mongo también la acepta.
  const modelo = new Routine({ usuario: '507f1f77bcf86cd799439011', dias: [{ ...guardado, ejercicios: guardado.ejercicios.map(({ id, ...e }) => e) }] });
  assert.equal(modelo.validateSync(), undefined);
});

test('editar conserva los pesos, los checks y el calentamiento de lo que ya estaba', async () => {
  const codigo = repos.datos.plantillas.find((p) => p.dias.length === 1 && p.calentamiento?.length).codigo;
  const { body } = await guardar({ plantillas: [codigo] }).expect(200);
  const [original] = body.rutina.dias;
  const seriesHechas = [{ pesoKg: 40, reps: 10 }];
  await request(app).patch(`/api/rutina/ejercicios/${original.ejercicios[1].id}`)
    .set('Authorization', `Bearer ${token}`).send({ completado: true, seriesHechas }).expect(200);

  // Se invierte el orden, se suma uno y se cambian las series del que tenía pesos.
  const pedido = comoPedido(original);
  pedido.ejercicios[1].series = 6;
  pedido.ejercicios = [...pedido.ejercicios.reverse(), ejercicio()];
  const [editado] = (await guardar({ dias: [pedido] }).expect(200)).body.rutina.dias;

  assert.equal(editado.plantilla, codigo);
  assert.deepEqual(editado.calentamiento, original.calentamiento);
  assert.equal(editado.ejercicios.length, original.ejercicios.length + 1);
  const conPesos = editado.ejercicios[original.ejercicios.length - 2];
  assert.equal(conPesos.nombre, original.ejercicios[1].nombre);
  assert.deepEqual([conPesos.series, conPesos.completado, conPesos.seriesHechas], [6, true, seriesHechas]);
});

test('toda plantilla del catálogo se puede abrir y volver a guardar', async () => {
  for (const { codigo } of repos.datos.plantillas) {
    const { body } = await guardar({ plantillas: [codigo] }).expect(200);
    await guardar({ dias: body.rutina.dias.map(comoPedido) }).expect(200);
  }
});

test('un id ajeno no sirve para saltear el catálogo', async () => {
  await guardar({ dias: [dia([ejercicio({ id: 'de-otro', ejercicio: 'inventado' })])] }).expect(400);
});

test('valida lo que se manda', async () => {
  const invalidos = [
    [], 'nada', Array(8).fill(dia()), [null], [dia([])], [dia(undefined, { nombre: ' ' })], [dia(undefined, { nombre: 'x'.repeat(61) })],
    [dia(Array(31).fill(ejercicio()))], [dia([null])], [dia([ejercicio({ ejercicio: 'no-existe' })])],
    ...[0, 21, 2.5, '3', null].map((series) => [dia([ejercicio({ series })])]),
    [dia([ejercicio({ repeticiones: '' })])], [dia([ejercicio({ repeticiones: 'x'.repeat(21) })])],
  ];
  for (const dias of invalidos) await guardar({ dias }).expect(400);
  repos.datos.ejercicios.find((e) => e.codigo === 'curl-barra').activo = false;
  await guardar({ dias: [dia([ejercicio({ ejercicio: 'curl-barra' })])] }).expect(400);
});
