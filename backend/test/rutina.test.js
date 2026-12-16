import assert from 'node:assert/strict';
import test, { beforeEach, describe } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';
import Routine from '../src/models/Routine.js';
import { armarDias } from '../src/services/dias.js';
import { crearReposEnMemoria } from './helpers/memoriaRepos.js';

const SECRETO = 'secreto-de-test-con-mas-de-32-caracteres';
const PECHO = 'hipertrofia-pectoral-avanzado';

let app;
let repos;
let token;

// Registra un usuario nuevo y devuelve su token.
async function crearUsuario(email) {
  const res = await request(app).post('/api/auth/registro').send({
    name: 'Ana', email, password: 'clave-segura-1', age: 28, weight: 68, goal: 'muscle',
  }).expect(201);
  return res.body.token;
}

const conToken = (req, t = token) => req.set('Authorization', `Bearer ${t}`);
const elegir = (plantillas, t) => conToken(request(app).put('/api/rutina').send({ plantillas }), t);

beforeEach(async () => {
  repos = await crearReposEnMemoria();
  app = createApp({ ...repos, jwtSecret: SECRETO });
  token = await crearUsuario('ana@correo.com');
});

describe('GET /api/rutina', () => {
  test('sin token responde 401', async () => {
    await request(app).get('/api/rutina').expect(401);
  });

  test('un usuario nuevo todavía no tiene rutina', async () => {
    const res = await conToken(request(app).get('/api/rutina')).expect(200);
    assert.equal(res.body.rutina, null);
  });
});

describe('PUT /api/rutina', () => {
  test('copia las plantillas elegidas como días, en orden y sin checks', async () => {
    const codigos = repos.datos.plantillas.filter((p) => p.dias.length === 1).slice(0, 3).map((p) => p.codigo);
    const res = await elegir(codigos).expect(200);
    const { dias } = res.body.rutina;

    assert.deepEqual(dias.map((d) => d.plantilla), codigos);
    assert.equal(dias[0].nombre, repos.datos.plantillas.find((p) => p.codigo === codigos[0]).nombre);
    assert.ok(dias.every((d) => d.id && d.ejercicios.length > 0));
    assert.ok(dias.flatMap((d) => d.ejercicios).every((e) => e.id && e.completado === false && e.seriesHechas.length === 0));

    // Queda guardada: el GET devuelve lo mismo.
    const guardada = await conToken(request(app).get('/api/rutina')).expect(200);
    assert.deepEqual(guardada.body.rutina, res.body.rutina);
  });

  test('una plantilla de varios días los agrega todos, con nombre "Plantilla · Día"', async () => {
    const multi = repos.datos.plantillas.find((p) => p.dias.length > 1);
    const res = await elegir([multi.codigo]).expect(200);
    assert.equal(res.body.rutina.dias.length, multi.dias.length);
    assert.equal(res.body.rutina.dias[0].nombre, `${multi.nombre} · ${multi.dias[0].nombre}`);
  });

  test('elegir de nuevo reemplaza la rutina anterior', async () => {
    await elegir([PECHO, PECHO]).expect(200);
    const res = await elegir([PECHO]).expect(200);
    assert.equal(res.body.rutina.dias.length, 1);
  });

  test('valida lo que se manda', async () => {
    await elegir([]).expect(400);
    await elegir('pecho').expect(400);
    await elegir([123]).expect(400);
    await elegir(Array(8).fill(PECHO)).expect(400);
    const res = await elegir([PECHO, 'no-existe']).expect(400);
    assert.match(res.body.error, /no-existe/);
  });

  test('cada usuario tiene su propia rutina', async () => {
    const otro = await crearUsuario('beto@correo.com');
    await elegir([PECHO]).expect(200);
    const res = await conToken(request(app).get('/api/rutina'), otro).expect(200);
    assert.equal(res.body.rutina, null);
  });
});

describe('PATCH /api/rutina/ejercicios/:id', () => {
  let ejercicioId;
  beforeEach(async () => {
    const res = await elegir([PECHO]).expect(200);
    ejercicioId = res.body.rutina.dias[0].ejercicios[0].id;
  });

  const patch = (id, body, t) => conToken(request(app).patch(`/api/rutina/ejercicios/${id}`).send(body), t);

  test('marca completado y guarda peso y reps de cada serie', async () => {
    const seriesHechas = [{ pesoKg: 40, reps: 12 }, { pesoKg: 42.5, reps: 10 }, { pesoKg: 45, reps: 8 }];
    const res = await patch(ejercicioId, { completado: true, seriesHechas }).expect(200);
    assert.equal(res.body.ejercicio.completado, true);
    assert.deepEqual(res.body.ejercicio.seriesHechas, seriesHechas);

    const { body } = await conToken(request(app).get('/api/rutina')).expect(200);
    const guardado = body.rutina.dias[0].ejercicios[0];
    assert.equal(guardado.completado, true);
    assert.deepEqual(guardado.seriesHechas, seriesHechas);
  });

  test('cada serie puede tener solo peso o solo reps; las vacías del final se descartan', async () => {
    const res = await patch(ejercicioId, {
      seriesHechas: [{ pesoKg: 30 }, { pesoKg: null, reps: null }, { reps: 10 }, { pesoKg: null, reps: null }, {}],
    }).expect(200);
    assert.deepEqual(res.body.ejercicio.seriesHechas, [
      { pesoKg: 30, reps: null },
      { pesoKg: null, reps: null }, // la del medio queda, para no correr el orden
      { pesoKg: null, reps: 10 },
    ]);
    const vacia = await patch(ejercicioId, { seriesHechas: [] }).expect(200);
    assert.deepEqual(vacia.body.ejercicio.seriesHechas, []);
  });

  test('rechaza valores inválidos', async () => {
    await patch(ejercicioId, {}).expect(400);
    await patch(ejercicioId, { completado: 'si' }).expect(400);
    await patch(ejercicioId, { seriesHechas: 'muchas' }).expect(400);
    await patch(ejercicioId, { seriesHechas: [42] }).expect(400);
    await patch(ejercicioId, { seriesHechas: [{ pesoKg: -5 }] }).expect(400);
    await patch(ejercicioId, { seriesHechas: [{ pesoKg: '40' }] }).expect(400);
    await patch(ejercicioId, { seriesHechas: [{ reps: 0 }] }).expect(400);
    await patch(ejercicioId, { seriesHechas: [{ reps: 7.5 }] }).expect(400);
    await patch(ejercicioId, { seriesHechas: Array.from({ length: 21 }, () => ({ pesoKg: 10 })) }).expect(400);
    // El formato anterior (un solo peso para todo el ejercicio) ya no se acepta.
    await patch(ejercicioId, { pesoKg: 40 }).expect(400);
  });

  test('no se puede tocar un ejercicio de la rutina de otro usuario', async () => {
    const otro = await crearUsuario('beto@correo.com');
    await patch(ejercicioId, { completado: true }, otro).expect(404);
    await patch('no-existe', { completado: true }).expect(404);
  });
});

describe('POST /api/rutina/ejercicios/:id/reemplazar', () => {
  let original;
  let otraFicha;
  beforeEach(async () => {
    const res = await elegir([PECHO]).expect(200);
    original = res.body.rutina.dias[0].ejercicios.find((e) => e.ejercicioId);
    otraFicha = repos.datos.ejercicios.find((e) => e.codigo !== original.ejercicioId);
  });

  const reemplazar = (id, body, t) => conToken(request(app).post(`/api/rutina/ejercicios/${id}/reemplazar`).send(body), t);
  const patch = (id, body) => conToken(request(app).patch(`/api/rutina/ejercicios/${id}`).send(body));

  test('cambia el ejercicio, conserva el plan, borra lo cargado y recuerda el original', async () => {
    await patch(original.id, { completado: true, seriesHechas: [{ pesoKg: 40, reps: 10 }] }).expect(200);

    const res = await reemplazar(original.id, { ejercicio: otraFicha.codigo }).expect(200);
    const { ejercicio } = res.body;
    assert.equal(ejercicio.id, original.id);
    assert.equal(ejercicio.nombre, otraFicha.nombre);
    assert.equal(ejercicio.ejercicioId, otraFicha.codigo);
    assert.equal(ejercicio.series, original.series);
    assert.equal(ejercicio.repeticiones, original.repeticiones);
    assert.equal(ejercicio.descanso, original.descanso);
    assert.equal(ejercicio.completado, false);
    assert.deepEqual(ejercicio.seriesHechas, []);
    assert.deepEqual(ejercicio.reemplazaA, { nombre: original.nombre, ejercicioId: original.ejercicioId });

    // Queda guardado.
    const { body } = await conToken(request(app).get('/api/rutina')).expect(200);
    assert.equal(body.rutina.dias[0].ejercicios.find((e) => e.id === original.id).ejercicioId, otraFicha.codigo);
  });

  test('un segundo cambio sigue recordando el del plan, y volver a él lo restaura', async () => {
    const tercera = repos.datos.ejercicios.find((e) => ![original.ejercicioId, otraFicha.codigo].includes(e.codigo));
    await reemplazar(original.id, { ejercicio: otraFicha.codigo }).expect(200);
    const segundo = await reemplazar(original.id, { ejercicio: tercera.codigo }).expect(200);
    assert.deepEqual(segundo.body.ejercicio.reemplazaA, { nombre: original.nombre, ejercicioId: original.ejercicioId });

    const vuelta = await reemplazar(original.id, { ejercicio: original.ejercicioId }).expect(200);
    assert.equal(vuelta.body.ejercicio.nombre, original.nombre); // el nombre del plan, no el de la ficha
    assert.equal(vuelta.body.ejercicio.ejercicioId, original.ejercicioId);
    assert.equal(vuelta.body.ejercicio.reemplazaA, null);
  });

  test('elegir el mismo ejercicio no borra lo cargado', async () => {
    await patch(original.id, { seriesHechas: [{ pesoKg: 40, reps: 10 }] }).expect(200);
    const res = await reemplazar(original.id, { ejercicio: original.ejercicioId }).expect(200);
    assert.deepEqual(res.body.ejercicio.seriesHechas, [{ pesoKg: 40, reps: 10 }]);
  });

  test('valida el código y que el ejercicio sea tuyo', async () => {
    await reemplazar(original.id, {}).expect(400);
    await reemplazar(original.id, { ejercicio: 42 }).expect(400);
    const noExiste = await reemplazar(original.id, { ejercicio: 'no-existe' }).expect(400);
    assert.match(noExiste.body.error, /no-existe/);

    const otro = await crearUsuario('beto@correo.com');
    await reemplazar(original.id, { ejercicio: otraFicha.codigo }, otro).expect(404);
    await reemplazar('no-existe', { ejercicio: otraFicha.codigo }).expect(404);
    await request(app).post(`/api/rutina/ejercicios/${original.id}/reemplazar`).send({ ejercicio: otraFicha.codigo }).expect(401);
  });
});

test('los días armados desde cualquier plantilla del catálogo pasan la validación de Mongo', async () => {
  const usuario = '507f1f77bcf86cd799439011';
  for (const plantilla of repos.datos.plantillas) {
    await new Routine({ usuario, dias: armarDias([plantilla]) }).validate();
  }
});
