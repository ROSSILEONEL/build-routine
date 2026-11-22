import { Router } from 'express';
import { ErrorHttp } from '../middlewares/errores.js';
import { requiereAuth } from '../middlewares/auth.js';
import { validarPerfil } from '../validaciones/usuario.js';

// El perfil del usuario logueado. El correo y la contraseña no se editan acá.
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

  return router;
}
