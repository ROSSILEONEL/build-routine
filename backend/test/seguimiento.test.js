import assert from 'node:assert/strict';
import test, { beforeEach, describe } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { resumir } from '../src/services/resumen.js';
import { crearReposEnMemoria } from './helpers/memoriaRepos.js';

const SECRETO = 'secreto-de-test-con-mas-de-32-caracteres';
const PECHO = 'hipertrofia-pectoral-avanzado';

let app;
let repos;
let token;
let dia;

const conToken = (req, t = token) => req.set('Authorization', `Bearer ${t}`);
const patch = (id, body) => conToken(request(app).patch(`/api/rutina/ejercicios/${id}`).send(body));
const terminar = (diaId, t) => conToken(request(app).post(`/api/rutina/dias/${diaId}/terminar`), t);
const resumen = (query = '') => conToken(request(app).get(`/api/seguimiento/resumen${query}`));

async function crearUsuario(email) {
  const res = await request(app).post('/api/auth/registro').send({
    name: 'Ana', email, password: 'clave-segura-1', age: 28, weight: 68, goal: 'muscle',
  }).expect(201);
  return res.body.token;
}

beforeEach(async () => {
  repos = await crearReposEnMemoria();
  app = createApp({ ...repos, jwtSecret: SECRETO });
  token = await crearUsuario('ana@correo.com');
  const res = await conToken(request(app).put('/api/rutina').send({ plantillas: [PECHO] })).expect(200);
  [dia] = res.body.rutina.dias;
});

describe('POST /api/rutina/dias/:diaId/terminar', () => {
  test('guarda la sesión, desmarca los checks y conserva el peso', async () => {
    const [primero, segundo] = dia.ejercicios;
    await patch(primero.id, { completado: true, pesoKg: 40 }).expect(200);
    await patch(segundo.id, { completado: true }).expect(200);

    const res = await terminar(dia.id).expect(201);
    assert.equal(res.body.sesion.completados, 2);
    assert.equal(res.body.sesion.total, dia.ejercicios.length);
    assert.equal(res.body.sesion.diaNombre, dia.nombre);

    const ejercicios = res.body.rutina.dias[0].ejercicios;
    assert.ok(ejercicios.every((e) => e.completado === false));
    assert.equal(ejercicios[0].pesoKg, 40);
  });

  test('sin ningún ejercicio marcado responde 400', async () => {
    const res = await terminar(dia.id).expect(400);
    assert.match(res.body.error, /al menos un ejercicio/);
  });

  test('un día que no es de tu rutina responde 404', async () => {
    await patch(dia.ejercicios[0].id, { completado: true }).expect(200);
    const otro = await crearUsuario('beto@correo.com');
    await terminar(dia.id, otro).expect(404);
    await terminar('no-existe').expect(404);
  });
});

describe('repeticiones, volumen y 1RM', () => {
  test('el PATCH guarda repsHechas y valida que sea entero entre 1 y 100', async () => {
    const id = dia.ejercicios[0].id;
    const res = await patch(id, { repsHechas: 8 }).expect(200);
    assert.equal(res.body.ejercicio.repsHechas, 8);
    await patch(id, { repsHechas: null }).expect(200);
    await patch(id, { repsHechas: 0 }).expect(400);
    await patch(id, { repsHechas: 7.5 }).expect(400);
    await patch(id, { repsHechas: '8' }).expect(400);
  });

  test('el resumen calcula volumen (series × reps × peso) y el mejor 1RM estimado', async () => {
    const press = dia.ejercicios[0];
    const series = press.series ?? 1;
    await patch(press.id, { completado: true, pesoKg: 60, repsHechas: 10 }).expect(200);
    await terminar(dia.id).expect(201);
    await patch(press.id, { completado: true, pesoKg: 70, repsHechas: 5 }).expect(200);
    const fin = await terminar(dia.id).expect(201);
    // Las reps quedan como referencia para la próxima, igual que el peso.
    assert.equal(fin.body.rutina.dias[0].ejercicios[0].repsHechas, 5);

    const { body } = await resumen().expect(200);
    const [fila] = body.progreso;
    // Epley: 60 × (1 + 10/30) = 80 ; 70 × (1 + 5/30) = 81.7 → el mejor es 81.7
    assert.equal(fila.rmEstimado, 81.7);
    assert.equal(fila.volumenKg, series * 10 * 60 + series * 5 * 70);
    assert.equal(body.volumenKg, fila.volumenKg);
    assert.equal(body.historial[0].volumenKg, series * 5 * 70);
  });

  test('sin reps cargadas no inventa 1RM ni volumen', async () => {
    await patch(dia.ejercicios[0].id, { completado: true, pesoKg: 50 }).expect(200);
    await terminar(dia.id).expect(201);
    const [fila] = (await resumen().expect(200)).body.progreso;
    assert.equal(fila.rmEstimado, null);
    assert.equal(fila.volumenKg, 0);
  });
});

describe('GET /api/seguimiento/resumen', () => {
  test('sin sesiones devuelve todo en cero', async () => {
    const res = await resumen().expect(200);
    assert.deepEqual(res.body, { dias: 7, sesiones: 0, ejerciciosCompletados: 0, volumenKg: 0, progreso: [], historial: [] });
  });

  test('suma las sesiones y muestra la evolución del peso', async () => {
    const press = dia.ejercicios[0];
    for (const pesoKg of [40, 42.5, 45]) {
      await patch(press.id, { completado: true, pesoKg }).expect(200);
      await terminar(dia.id).expect(201);
    }

    const res = await resumen('?dias=30').expect(200);
    assert.equal(res.body.dias, 30);
    assert.equal(res.body.sesiones, 3);
    assert.equal(res.body.ejerciciosCompletados, 3);
    assert.equal(res.body.historial.length, 3);

    const [fila] = res.body.progreso;
    assert.equal(fila.nombre, press.nombre);
    assert.equal(fila.primero, 40);
    assert.equal(fila.ultimo, 45);
    assert.equal(fila.maximo, 45);
    assert.equal(fila.serie.length, 3);
  });

  test('no cuenta sesiones fuera del período ni de otros usuarios', async () => {
    await patch(dia.ejercicios[0].id, { completado: true }).expect(200);
    await terminar(dia.id).expect(201);
    // Movemos esa sesión 10 días atrás.
    repos.seguimientos._todas[0].fecha = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000);

    assert.equal((await resumen('?dias=7').expect(200)).body.sesiones, 0);
    assert.equal((await resumen('?dias=30').expect(200)).body.sesiones, 1);

    const otro = await crearUsuario('beto@correo.com');
    const deOtro = await conToken(request(app).get('/api/seguimiento/resumen?dias=30'), otro).expect(200);
    assert.equal(deOtro.body.sesiones, 0);
  });

  test('valida el período y exige sesión', async () => {
    await resumen('?dias=15').expect(400);
    await request(app).get('/api/seguimiento/resumen').expect(401);
  });
});

test('resumir une el mismo ejercicio entre rutinas distintas por su ficha', () => {
  const sesion = (fecha, nombre, pesoKg) => ({
    id: fecha, fecha: new Date(fecha), diaNombre: 'Día', checks: [{ ficha: 'press-banca', nombre, completado: true, pesoKg }],
  });
  const { progreso } = resumir([
    sesion('2026-11-01', 'Press de banca', 50),
    sesion('2026-11-03', 'Press banca plano', 55), // otro nombre, misma ficha
  ]);
  assert.equal(progreso.length, 1);
  assert.equal(progreso[0].registros, 2);
  assert.equal(progreso[0].ultimo, 55);
});
