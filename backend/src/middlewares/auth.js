import jwt from 'jsonwebtoken';
import { ErrorHttp } from './errores.js';

const DURACION_SESION = '7d';

// El token solo guarda el id del usuario ("sub"). Nada sensible: un JWT se puede leer, solo no se puede falsificar.
export function firmarToken(usuarioId, secreto) {
  return jwt.sign({ sub: usuarioId }, secreto, { expiresIn: DURACION_SESION });
}

// Protege una ruta: exige "Authorization: Bearer <token>" y deja el id en request.usuarioId.
export function requiereAuth(secreto) {
  return (request, _response, next) => {
    const [tipo, token] = (request.headers.authorization ?? '').split(' ');
    if (tipo !== 'Bearer' || !token) throw new ErrorHttp(401, 'Tenés que iniciar sesión');

    try {
      const { sub } = jwt.verify(token, secreto, { algorithms: ['HS256'] });
      request.usuarioId = sub;
    } catch {
      throw new ErrorHttp(401, 'La sesión venció o no es válida. Volvé a iniciar sesión.');
    }
    next();
  };
}

// Protege una ruta de administración: además del token, la cuenta tiene que tener rol "admin".
// El rol se lee de la base en cada pedido (no va en el token): si se le quita a alguien, deja de valer al instante.
// Se usa después de requiereAuth. Express 5 manda al manejador de errores lo que tire un middleware async.
export function requiereAdmin(usuarios) {
  return async (request, _response, next) => {
    const usuario = await usuarios.buscarPorId(request.usuarioId);
    if (!usuario) throw new ErrorHttp(401, 'La cuenta ya no existe. Volvé a registrarte.');
    if (usuario.rol !== 'admin') throw new ErrorHttp(403, 'Esta sección es solo para administradores');
    next();
  };
}
