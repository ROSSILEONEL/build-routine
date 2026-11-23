import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { crearReposEnMemoria } from './helpers/memoriaRepos.js';

const SECRETO = 'secreto-de-test-con-mas-de-32-caracteres';
let app;
let token;

const editar = (body, t = token) => request(app).patch('/api/perfil').set('Authorization', `Bearer ${t}`).send(body);

beforeEach(async () => {
  app = createApp({ ...(await crearReposEnMemoria()), jwtSecret: SECRETO });
  const res = await request(app).post('/api/auth/registro').send({
    name: 'Ana', email: 'ana@correo.com', password: 'clave-segura-1', age: 28, weight: 68, goal: 'muscle',
  }).expect(201);
  token = res.body.token;
});

test('GET /api/perfil devuelve el usuario de la sesión', async () => {
  const res = await request(app).get('/api/perfil').set('Authorization', `Bearer ${token}`).expect(200);
  assert.equal(res.body.usuario.name, 'Ana');
  assert.equal(res.body.usuario.passwordHash, undefined);
});

test('PATCH /api/perfil cambia solo los campos enviados', async () => {
  const res = await editar({ weight: 70.5, goal: 'strength' }).expect(200);
  assert.equal(res.body.usuario.weight, 70.5);
  assert.equal(res.body.usuario.goal, 'strength');
  assert.equal(res.body.usuario.name, 'Ana');
  assert.equal(res.body.usuario.age, 28);

  // Persistió: /auth/yo devuelve lo mismo.
  const yo = await request(app).get('/api/auth/yo').set('Authorization', `Bearer ${token}`).expect(200);
  assert.deepEqual(yo.body.usuario, res.body.usuario);
});

test('PATCH /api/perfil no permite cambiar el correo ni la contraseña', async () => {
  const res = await editar({ name: 'Ana P.', email: 'otro@correo.com', passwordHash: 'x' }).expect(200);
  assert.equal(res.body.usuario.email, 'ana@correo.com');
  assert.equal(res.body.usuario.passwordHash, undefined);
  // La contraseña original sigue funcionando.
  await request(app).post('/api/auth/login').send({ email: 'ana@correo.com', password: 'clave-segura-1' }).expect(200);
});

test('PATCH /api/perfil valida los datos', async () => {
  await editar({}).expect(400);
  await editar({ email: 'solo@esto.com' }).expect(400); // ningún campo editable
  await editar({ name: '  ' }).expect(400);
  await editar({ age: 12 }).expect(400);
  await editar({ age: null }).expect(400);
  await editar({ weight: 'mucho' }).expect(400);
  await editar({ weight: '' }).expect(400);
  await editar({ goal: 'volar' }).expect(400);
});

test('PATCH /api/perfil exige sesión', async () => {
  await request(app).patch('/api/perfil').send({ weight: 70 }).expect(401);
});

const cambiarPassword = (body, t = token) => request(app).post('/api/perfil/password').set('Authorization', `Bearer ${t}`).send(body);
const login = (password) => request(app).post('/api/auth/login').send({ email: 'ana@correo.com', password });

test('POST /api/perfil/password cambia la contraseña con la actual correcta', async () => {
  await cambiarPassword({ actual: 'clave-segura-1', nueva: 'otra-clave-segura' }).expect(204);
  await login('clave-segura-1').expect(401);
  await login('otra-clave-segura').expect(200);
  // La sesión abierta sigue funcionando.
  await request(app).get('/api/perfil').set('Authorization', `Bearer ${token}`).expect(200);
});

test('POST /api/perfil/password rechaza la actual incorrecta sin cerrar la sesión', async () => {
  const res = await cambiarPassword({ actual: 'no-es-esta', nueva: 'otra-clave-segura' }).expect(400);
  assert.match(res.body.error, /actual no es correcta/);
  await login('clave-segura-1').expect(200);
});

test('POST /api/perfil/password valida los datos y exige sesión', async () => {
  await cambiarPassword({ nueva: 'otra-clave-segura' }).expect(400);
  await cambiarPassword({ actual: 'clave-segura-1', nueva: 'corta' }).expect(400);
  await cambiarPassword({ actual: 'clave-segura-1', nueva: 'x'.repeat(73) }).expect(400);
  await cambiarPassword({ actual: 'clave-segura-1', nueva: 'clave-segura-1' }).expect(400);
  await request(app).post('/api/perfil/password').send({ actual: 'clave-segura-1', nueva: 'otra-clave-segura' }).expect(401);
  await login('clave-segura-1').expect(200);
});
