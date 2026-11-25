import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test, { after, beforeEach, describe } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { aCodigo } from '../src/validaciones/ejercicio.js';
import { crearReposEnMemoria } from './helpers/memoriaRepos.js';

const SECRETO = 'secreto-de-test-con-mas-de-32-caracteres';
const mediosDir = await mkdtemp(path.join(tmpdir(), 'build-routine-medios-'));
after(() => rm(mediosDir, { recursive: true, force: true }));

// Los primeros bytes de un WebM y de un MP4 de verdad (alcanza para reconocer el formato).
const WEBM = Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.alloc(60, 1)]);
const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypisom'), Buffer.alloc(60, 2)]);

const NUEVO = {
  nombre: 'Remo con mancuerna a una mano',
  musculo: 'Dorsal',
  tips: ['Rodilla y mano apoyadas en el banco.', '  Llevá el codo hacia la cadera. ', ''],
  errorComun: 'Girar el torso para subir más peso.',
};

let app;
let repos;
let admin;
let alumno;

async function registrar(email) {
  const res = await request(app).post('/api/auth/registro').send({
    name: 'Persona', email, password: 'clave-segura-1', age: 30, weight: 75, goal: 'muscle',
  }).expect(201);
  return res.body;
}

const comoAdmin = (pedido) => pedido.set('Authorization', `Bearer ${admin}`);

beforeEach(async () => {
  repos = await crearReposEnMemoria();
  app = createApp({ ...repos, jwtSecret: SECRETO, mediosDir });
  const deAdmin = await registrar('admin@correo.com');
  await repos.usuarios.actualizar(deAdmin.usuario.id, { rol: 'admin' });
  admin = deAdmin.token;
  alumno = (await registrar('alumno@correo.com')).token;
});

describe('permisos', () => {
  test('sin sesión responde 401', async () => {
    await request(app).get('/api/admin/ejercicios').expect(401);
    await request(app).post('/api/admin/ejercicios').send(NUEVO).expect(401);
  });

  test('un alumno recibe 403 y no puede crear ni editar', async () => {
    const res = await request(app).get('/api/admin/ejercicios').set('Authorization', `Bearer ${alumno}`).expect(403);
    assert.match(res.body.error, /administradores/);
    await request(app).post('/api/admin/ejercicios').set('Authorization', `Bearer ${alumno}`).send(NUEVO).expect(403);
    await request(app).patch('/api/admin/ejercicios/plancha').set('Authorization', `Bearer ${alumno}`)
      .send({ nombre: 'Hackeada' }).expect(403);
    const plancha = await request(app).get('/api/ejercicios/plancha').expect(200);
    assert.notEqual(plancha.body.nombre, 'Hackeada');
  });

  test('el registro y el perfil no dejan asignarse el rol', async () => {
    const res = await request(app).post('/api/auth/registro').send({
      name: 'Pícaro', email: 'picaro@correo.com', password: 'clave-segura-1', age: 30, weight: 75, goal: 'muscle', rol: 'admin',
    }).expect(201);
    assert.equal(res.body.usuario.rol, 'alumno');
    await request(app).patch('/api/perfil').set('Authorization', `Bearer ${res.body.token}`)
      .send({ name: 'Pícaro', rol: 'admin' }).expect(200);
    await request(app).get('/api/admin/ejercicios').set('Authorization', `Bearer ${res.body.token}`).expect(403);
  });

  test('/auth/yo devuelve el rol, así el front sabe si mostrar el panel', async () => {
    const res = await comoAdmin(request(app).get('/api/auth/yo')).expect(200);
    assert.equal(res.body.usuario.rol, 'admin');
  });
});

describe('alta y edición de ejercicios', () => {
  test('crea un ejercicio con código sacado del nombre y lo muestra en el catálogo', async () => {
    const res = await comoAdmin(request(app).post('/api/admin/ejercicios')).send(NUEVO).expect(201);
    assert.equal(res.body.codigo, 'remo-con-mancuerna-a-una-mano');
    assert.deepEqual(res.body.tips, ['Rodilla y mano apoyadas en el banco.', 'Llevá el codo hacia la cadera.']);
    assert.equal(res.body.activo, true);
    assert.equal(res.body.video, null);

    const catalogo = await request(app).get('/api/ejercicios').expect(200);
    assert.ok(catalogo.body.some((e) => e.codigo === 'remo-con-mancuerna-a-una-mano'));
  });

  test('acepta un código propio y rechaza uno repetido o inválido', async () => {
    await comoAdmin(request(app).post('/api/admin/ejercicios')).send({ ...NUEVO, codigo: 'remo-unilateral' }).expect(201);
    const repetido = await comoAdmin(request(app).post('/api/admin/ejercicios')).send({ ...NUEVO, codigo: 'remo-unilateral' }).expect(409);
    assert.match(repetido.body.error, /remo-unilateral/);
    await comoAdmin(request(app).post('/api/admin/ejercicios')).send({ ...NUEVO, codigo: 'plancha' }).expect(409);
    await comoAdmin(request(app).post('/api/admin/ejercicios')).send({ ...NUEVO, codigo: 'Con Espacios' }).expect(400);
    await comoAdmin(request(app).post('/api/admin/ejercicios')).send({ ...NUEVO, codigo: '../../etc' }).expect(400);
  });

  test('valida los datos obligatorios', async () => {
    await comoAdmin(request(app).post('/api/admin/ejercicios')).send({ ...NUEVO, nombre: '  ' }).expect(400);
    await comoAdmin(request(app).post('/api/admin/ejercicios')).send({ ...NUEVO, musculo: '' }).expect(400);
    await comoAdmin(request(app).post('/api/admin/ejercicios')).send({ ...NUEVO, tips: [] }).expect(400);
    await comoAdmin(request(app).post('/api/admin/ejercicios')).send({ ...NUEVO, tips: ['  '] }).expect(400);
    await comoAdmin(request(app).post('/api/admin/ejercicios')).send({ ...NUEVO, tips: 'uno solo' }).expect(400);
    await comoAdmin(request(app).post('/api/admin/ejercicios')).send({ ...NUEVO, tips: Array(9).fill('tip') }).expect(400);
  });

  test('edita solo los campos enviados y no deja cambiar el código ni el video', async () => {
    const res = await comoAdmin(request(app).patch('/api/admin/ejercicios/plancha'))
      .send({ tips: ['Cuerpo en línea recta.'], codigo: 'otro', video: '/malicioso.webm' })
      .expect(200);
    assert.equal(res.body.codigo, 'plancha');
    assert.deepEqual(res.body.tips, ['Cuerpo en línea recta.']);
    assert.equal(res.body.video, '/ejercicios/plancha.webm');
    assert.equal(res.body.nombre, repos.datos.ejercicios.find((e) => e.codigo === 'plancha').nombre);

    await comoAdmin(request(app).patch('/api/admin/ejercicios/plancha')).send({ codigo: 'otro' }).expect(400);
    await comoAdmin(request(app).patch('/api/admin/ejercicios/no-existe')).send({ nombre: 'X' }).expect(404);
  });

  test('desactivar saca la ficha del catálogo pero la técnica se sigue viendo', async () => {
    await comoAdmin(request(app).patch('/api/admin/ejercicios/plancha')).send({ activo: false }).expect(200);

    const catalogo = await request(app).get('/api/ejercicios').expect(200);
    assert.ok(!catalogo.body.some((e) => e.codigo === 'plancha'));
    const ficha = await request(app).get('/api/ejercicios/plancha').expect(200);
    assert.equal(ficha.body.activo, false);
    const todas = await comoAdmin(request(app).get('/api/admin/ejercicios')).expect(200);
    assert.equal(todas.body.length, repos.datos.ejercicios.length);

    await comoAdmin(request(app).patch('/api/admin/ejercicios/plancha')).send({ activo: 'no' }).expect(400);
  });

  test('un ejercicio desactivado no se puede elegir como reemplazo en la rutina', async () => {
    await request(app).put('/api/rutina').set('Authorization', `Bearer ${alumno}`)
      .send({ plantillas: [repos.datos.plantillas[0].codigo] }).expect(200);
    const { body } = await request(app).get('/api/rutina').set('Authorization', `Bearer ${alumno}`);
    const ejercicio = body.rutina.dias[0].ejercicios.find((e) => e.ejercicioId !== 'plancha');

    await comoAdmin(request(app).patch('/api/admin/ejercicios/plancha')).send({ activo: false }).expect(200);
    await request(app).post(`/api/rutina/ejercicios/${ejercicio.id}/reemplazar`).set('Authorization', `Bearer ${alumno}`)
      .send({ ejercicio: 'plancha' }).expect(400);
  });
});

describe('videos', () => {
  const subir = (codigo, tipo, cuerpo) => comoAdmin(request(app).put(`/api/admin/ejercicios/${codigo}/video`))
    .set('Content-Type', tipo)
    .send(cuerpo);

  test('sube un WebM, lo guarda y se puede descargar desde /media', async () => {
    const res = await subir('plancha', 'video/webm', WEBM).expect(200);
    assert.match(res.body.video, /^\/media\/ejercicios\/plancha-\d+\.webm$/);
    const archivo = await request(app).get(res.body.video).expect(200);
    assert.ok(Buffer.compare(archivo.body, WEBM) === 0);
  });

  test('reemplazar el video borra el subido antes', async () => {
    const primero = await subir('plancha', 'video/webm', WEBM).expect(200);
    await new Promise((listo) => { setTimeout(listo, 5); });
    const segundo = await subir('plancha', 'video/mp4', MP4).expect(200);
    assert.match(segundo.body.video, /\.mp4$/);
    assert.ok(!existsSync(path.join(mediosDir, 'ejercicios', path.basename(primero.body.video))));
    assert.ok(existsSync(path.join(mediosDir, 'ejercicios', path.basename(segundo.body.video))));
  });

  test('rechaza archivos que no son video', async () => {
    await subir('plancha', 'image/png', Buffer.from('png falso')).expect(415);
    await subir('plancha', 'video/webm', Buffer.from('esto no es un webm')).expect(400);
    await subir('plancha', 'video/mp4', WEBM).expect(400);
    await subir('no-existe', 'video/webm', WEBM).expect(404);
  });

  test('un alumno no puede subir videos', async () => {
    await request(app).put('/api/admin/ejercicios/plancha/video').set('Authorization', `Bearer ${alumno}`)
      .set('Content-Type', 'video/webm').send(WEBM).expect(403);
  });

  test('quitar el video deja la ficha sin animación y borra el archivo subido', async () => {
    const { body } = await subir('plancha', 'video/webm', WEBM).expect(200);
    const res = await comoAdmin(request(app).delete('/api/admin/ejercicios/plancha/video')).expect(200);
    assert.equal(res.body.video, null);
    const restantes = await readdir(path.join(mediosDir, 'ejercicios'));
    assert.ok(!restantes.includes(path.basename(body.video)));
  });

  test('sin carpeta de medios, subir responde 503', async () => {
    const sinMedios = createApp({ ...repos, jwtSecret: SECRETO });
    await request(sinMedios).put('/api/admin/ejercicios/plancha/video').set('Authorization', `Bearer ${admin}`)
      .set('Content-Type', 'video/webm').send(WEBM).expect(503);
  });
});

test('aCodigo arma un código limpio desde el nombre', () => {
  assert.equal(aCodigo('Press de banca (agarre neutro)'), 'press-de-banca-agarre-neutro');
  assert.equal(aCodigo('  Elevación   de talones  '), 'elevacion-de-talones');
  assert.equal(aCodigo('Ñandú 2x'), 'nandu-2x');
});
