import assert from 'node:assert/strict';
import test, { beforeEach, describe } from 'node:test';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { crearReposEnMemoria } from './helpers/memoriaRepos.js';

const SECRETO = 'secreto-de-test-con-mas-de-32-caracteres';

const datosValidos = {
  name: 'Ana Pérez',
  email: 'Ana@Correo.com ',
  password: 'clave-segura-1',
  age: 28,
  weight: 68.5,
  goal: 'muscle',
};

// Cada test arranca con una base de usuarios vacía.
let app;
beforeEach(async () => {
  app = createApp({ ...(await crearReposEnMemoria()), jwtSecret: SECRETO });
});

const registrar = (datos = datosValidos) => request(app).post('/api/auth/registro').send(datos);

describe('POST /api/auth/registro', () => {
  test('crea la cuenta y devuelve token + usuario sin la contraseña', async () => {
    const res = await registrar().expect(201);
    assert.ok(res.body.token);
    assert.equal(res.body.usuario.email, 'ana@correo.com'); // normaliza mayúsculas y espacios
    assert.equal(res.body.usuario.name, 'Ana Pérez');
    assert.equal(res.body.usuario.password, undefined);
    assert.equal(res.body.usuario.passwordHash, undefined);
    assert.equal(jwt.verify(res.body.token, SECRETO).sub, res.body.usuario.id);
  });

  test('no permite dos cuentas con el mismo correo', async () => {
    await registrar().expect(201);
    const res = await registrar({ ...datosValidos, email: 'ana@correo.com' }).expect(409);
    assert.match(res.body.error, /Ya existe/);
  });

  test('rechaza datos inválidos con 400 y un mensaje claro', async () => {
    const casos = [
      [{ email: 'sin-arroba' }, /correo/],
      [{ password: 'corta' }, /8 caracteres/],
      [{ password: 'x'.repeat(73) }, /demasiado larga/],
      [{ name: '   ' }, /nombre/],
      [{ age: 12 }, /edad/],
      [{ age: 'veinte' }, /edad/],
      [{ weight: 5 }, /peso/],
      [{ goal: 'volar' }, /goal/],
    ];
    for (const [cambio, mensaje] of casos) {
      const res = await registrar({ ...datosValidos, ...cambio }).expect(400);
      assert.match(res.body.error, mensaje, JSON.stringify(cambio));
    }
  });

  test('un cuerpo que no es JSON responde 400, no 500', async () => {
    await request(app)
      .post('/api/auth/registro')
      .set('Content-Type', 'application/json')
      .send('{ esto no es json')
      .expect(400);
  });
});

describe('POST /api/auth/login', () => {
  beforeEach(async () => { await registrar().expect(201); });

  test('con datos correctos devuelve token y usuario', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ANA@correo.com', password: datosValidos.password })
      .expect(200);
    assert.ok(res.body.token);
    assert.equal(res.body.usuario.name, 'Ana Pérez');
    assert.equal(res.body.usuario.passwordHash, undefined);
  });

  test('contraseña incorrecta y correo inexistente dan el mismo error', async () => {
    const mala = await request(app).post('/api/auth/login')
      .send({ email: 'ana@correo.com', password: 'otra-clave' }).expect(401);
    const inexistente = await request(app).post('/api/auth/login')
      .send({ email: 'nadie@correo.com', password: 'otra-clave' }).expect(401);
    assert.equal(mala.body.error, inexistente.body.error);
  });

  test('sin contraseña responde 400', async () => {
    await request(app).post('/api/auth/login').send({ email: 'ana@correo.com' }).expect(400);
  });
});

describe('GET /api/auth/yo', () => {
  test('con token válido devuelve el usuario de la sesión', async () => {
    const { body } = await registrar().expect(201);
    const res = await request(app).get('/api/auth/yo')
      .set('Authorization', `Bearer ${body.token}`).expect(200);
    assert.deepEqual(res.body.usuario, body.usuario);
  });

  test('sin token, con token falso o vencido responde 401', async () => {
    const { body } = await registrar().expect(201);
    const falso = jwt.sign({ sub: body.usuario.id }, 'otro-secreto');
    const vencido = jwt.sign({ sub: body.usuario.id, exp: Math.floor(Date.now() / 1000) - 10 }, SECRETO);

    await request(app).get('/api/auth/yo').expect(401);
    await request(app).get('/api/auth/yo').set('Authorization', `Bearer ${falso}`).expect(401);
    await request(app).get('/api/auth/yo').set('Authorization', `Bearer ${vencido}`).expect(401);
    await request(app).get('/api/auth/yo').set('Authorization', body.token).expect(401); // falta "Bearer"
  });

  test('si la cuenta ya no existe responde 401', async () => {
    const token = jwt.sign({ sub: 'id-que-no-existe' }, SECRETO);
    await request(app).get('/api/auth/yo').set('Authorization', `Bearer ${token}`).expect(401);
  });
});
