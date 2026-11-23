import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { ErrorHttp } from '../middlewares/errores.js';
import { firmarToken, requiereAuth } from '../middlewares/auth.js';
import { validarEmail, validarPasswordNueva, validarPerfil } from '../validaciones/usuario.js';

export const RONDAS_BCRYPT = 10;

// Si el correo no existe igual comparamos contra un hash, así la respuesta tarda lo mismo
// y nadie puede averiguar qué correos están registrados midiendo el tiempo.
const HASH_FALSO = bcrypt.hashSync('usuario-inexistente', RONDAS_BCRYPT);

function validarCredenciales(body) {
  const email = validarEmail(body.email);
  const password = typeof body.password === 'string' ? body.password : '';
  if (!password) throw new ErrorHttp(400, 'Ingresá tu contraseña');
  return { email, password };
}

function validarRegistro(body) {
  const { email, password } = validarCredenciales(body);
  validarPasswordNueva(password);
  return { email, password, ...validarPerfil(body) };
}

export function authRouter(repo, secreto) {
  const router = Router();

  // POST /api/auth/registro  { name, email, password, age, weight, goal }
  router.post('/registro', async (request, response) => {
    const { password, ...datos } = validarRegistro(request.body ?? {});
    if (await repo.buscarPorEmail(datos.email)) {
      throw new ErrorHttp(409, 'Ya existe una cuenta con ese correo. Iniciá sesión.');
    }
    const passwordHash = await bcrypt.hash(password, RONDAS_BCRYPT);
    const usuario = await repo.crear({ ...datos, passwordHash });
    response.status(201).json({ token: firmarToken(usuario.id, secreto), usuario });
  });

  // POST /api/auth/login  { email, password }
  router.post('/login', async (request, response) => {
    const { email, password } = validarCredenciales(request.body ?? {});
    const encontrado = await repo.buscarPorEmail(email, { conPassword: true });
    const coincide = await bcrypt.compare(password, encontrado?.passwordHash ?? HASH_FALSO);
    // Mismo mensaje si falla el correo o la contraseña: no damos pistas.
    if (!encontrado || !coincide) throw new ErrorHttp(401, 'El correo o la contraseña no son correctos.');

    const { passwordHash: _oculto, ...usuario } = encontrado;
    response.json({ token: firmarToken(usuario.id, secreto), usuario });
  });

  // GET /api/auth/yo  (con token) → el usuario de la sesión. El front lo usa al recargar la página.
  router.get('/yo', requiereAuth(secreto), async (request, response) => {
    const usuario = await repo.buscarPorId(request.usuarioId);
    if (!usuario) throw new ErrorHttp(401, 'La cuenta ya no existe. Volvé a registrarte.');
    response.json({ usuario });
  });

  return router;
}
