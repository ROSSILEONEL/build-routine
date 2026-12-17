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
  test('guarda la sesión con sus series, desmarca los checks y conserva las series', async () => {
    const [primero, segundo] = dia.ejercicios;
    const seriesHechas = [{ pesoKg: 40, reps: 10 }, { pesoKg: 40, reps: 8 }];
    await patch(primero.id, { completado: true, seriesHechas }).expect(200);
    await patch(segundo.id, { completado: true }).expect(200);

    const res = await terminar(dia.id).expect(201);
    assert.equal(res.body.sesion.completados, 2);
    assert.equal(res.body.sesion.total, dia.ejercicios.length);
    assert.equal(res.body.sesion.diaNombre, dia.nombre);

    const ejercicios = res.body.rutina.dias[0].ejercicios;
    assert.ok(ejercicios.every((e) => e.completado === false));
    assert.deepEqual(ejercicios[0].seriesHechas, seriesHechas);

    const [guardada] = repos.seguimientos._todas;
    assert.deepEqual(guardada.checks[0].seriesHechas, seriesHechas);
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
  test('el resumen suma el volumen serie por serie y toma el mejor 1RM de todas', async () => {
    const press = dia.ejercicios[0];
    // Pirámide: cada serie con su peso y sus reps.
    await patch(press.id, {
      completado: true,
      seriesHechas: [{ pesoKg: 60, reps: 10 }, { pesoKg: 65, reps: 8 }, { pesoKg: 70, reps: 5 }],
    }).expect(200);
    await terminar(dia.id).expect(201);

    const { body } = await resumen().expect(200);
    const [fila] = body.progreso;
    // Volumen: 60×10 + 65×8 + 70×5 = 600 + 520 + 350
    assert.equal(fila.volumenKg, 1470);
    assert.equal(body.volumenKg, 1470);
    assert.equal(body.historial[0].volumenKg, 1470);
    // Epley: 60→80 ; 65→82.3 ; 70→81.7 → el mejor es el de la serie de 65 kg, no el de la más pesada
    assert.equal(fila.rmEstimado, 82.3);
    // El gráfico usa la serie más pesada del día.
    assert.equal(fila.ultimo, 70);
    assert.equal(fila.serie[0].repsHechas, 5);
    assert.equal(fila.serie[0].series, 3);
  });

  test('una serie sin reps no suma volumen, pero las demás sí', async () => {
    await patch(dia.ejercicios[0].id, {
      completado: true,
      seriesHechas: [{ pesoKg: 50, reps: 10 }, { pesoKg: 55, reps: null }],
    }).expect(200);
    await terminar(dia.id).expect(201);
    const [fila] = (await resumen().expect(200)).body.progreso;
    assert.equal(fila.volumenKg, 500);
    assert.equal(fila.maximo, 55); // el peso sí cuenta para la evolución
  });

  test('sin reps cargadas no inventa 1RM ni volumen', async () => {
    await patch(dia.ejercicios[0].id, { completado: true, seriesHechas: [{ pesoKg: 50 }] }).expect(200);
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
      await patch(press.id, { completado: true, seriesHechas: [{ pesoKg }] }).expect(200);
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

describe('GET /api/seguimiento/calendario', () => {
  const calendario = (t) => conToken(request(app).get('/api/seguimiento/calendario'), t);

  test('devuelve las sesiones del último año, solo las propias', async () => {
    for (const ejercicio of [dia.ejercicios[0], dia.ejercicios[1]]) {
      await patch(ejercicio.id, { completado: true }).expect(200);
      await terminar(dia.id).expect(201);
    }
    repos.seguimientos._todas[0].fecha = new Date(Date.now() - 400 * 24 * 60 * 60 * 1000);

    const { body } = await calendario().expect(200);
    assert.deepEqual(body, {
      sesiones: [{ fecha: repos.seguimientos._todas[1].fecha.toISOString(), completados: 1 }],
    });

    const otro = await crearUsuario('beto@correo.com');
    assert.deepEqual((await calendario(otro).expect(200)).body, { sesiones: [] });
  });

  test('exige sesión', () => request(app).get('/api/seguimiento/calendario').expect(401));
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

test('resumir sigue leyendo las sesiones guardadas antes del registro por serie', () => {
  // Formato viejo: un solo peso y reps para todo el ejercicio, con 4 series en el plan.
  const vieja = {
    id: 'vieja',
    fecha: new Date('2026-11-01'),
    diaNombre: 'Día',
    checks: [{ ficha: 'press-banca', nombre: 'Press de banca', completado: true, pesoKg: 100, repsHechas: 10, series: 4 }],
  };
  const nueva = {
    id: 'nueva',
    fecha: new Date('2026-11-03'),
    diaNombre: 'Día',
    checks: [{
      ficha: 'press-banca', nombre: 'Press de banca', completado: true, series: 4,
      seriesHechas: [{ pesoKg: 105, reps: 8 }, { pesoKg: 100, reps: 8 }],
    }],
  };
  const { progreso, volumenKg, historial } = resumir([vieja, nueva]);
  assert.equal(historial[1].volumenKg, 4000); // 4 × 10 × 100, como se calculaba antes
  assert.equal(historial[0].volumenKg, 1640); // 105×8 + 100×8
  assert.equal(volumenKg, 5640);
  assert.equal(progreso[0].primero, 100);
  assert.equal(progreso[0].ultimo, 105);
});
