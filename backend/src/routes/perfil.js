import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { ErrorHttp } from '../middlewares/errores.js';
import { requiereAuth } from '../middlewares/auth.js';
import { validarPasswordNueva, validarPerfil } from '../validaciones/usuario.js';
import { RONDAS_BCRYPT } from './auth.js';

// El perfil del usuario logueado. El correo no se edita; la contraseña tiene su propia ruta.
export function perfilRouter(usuarios, secreto) {
  const router = Router();
  router.use(requiereAuth(secreto));

  // GET /api/perfil → { usuario }
  router.get('/', async (request, response) => {
    const usuario = await usuarios.buscarPorId(request.usuarioId);
    if (!usuario) throw new ErrorHttp(401, 'La cuenta ya no existe. Volvé a registrarte.');
    response.json({ usuario });
  });

  // PATCH /api/perfil  { name?, age?, weight?, goal? } → { usuario }
  // Solo cambia los campos que vienen; cualquier otro (email, passwordHash...) se ignora.
  router.patch('/', async (request, response) => {
    const cambios = validarPerfil(request.body ?? {}, { parcial: true });
    const usuario = await usuarios.actualizar(request.usuarioId, cambios);
    if (!usuario) throw new ErrorHttp(401, 'La cuenta ya no existe. Volvé a registrarte.');
    response.json({ usuario });
  });

  // POST /api/perfil/password  { actual, nueva } → 204
  // Pide la contraseña actual aunque haya sesión: así nadie que agarre tu celular desbloqueado te la cambia.
  router.post('/password', async (request, response) => {
    const { actual, nueva } = request.body ?? {};
    if (typeof actual !== 'string' || !actual) throw new ErrorHttp(400, 'Ingresá tu contraseña actual');
    validarPasswordNueva(nueva);

    const usuario = await usuarios.buscarPorId(request.usuarioId);
    if (!usuario) throw new ErrorHttp(401, 'La cuenta ya no existe. Volvé a registrarte.');
    const conHash = await usuarios.buscarPorEmail(usuario.email, { conPassword: true });
    if (!(await bcrypt.compare(actual, conHash.passwordHash))) {
      // 400 y no 401: la sesión es válida, lo que está mal es el dato (y el front no debe cerrar la sesión).
      throw new ErrorHttp(400, 'La contraseña actual no es correcta');
    }
    if (actual === nueva) throw new ErrorHttp(400, 'La contraseña nueva tiene que ser distinta de la actual');

    await usuarios.actualizar(request.usuarioId, { passwordHash: await bcrypt.hash(nueva, RONDAS_BCRYPT) });
    response.status(204).end();
  });

  return router;
}
