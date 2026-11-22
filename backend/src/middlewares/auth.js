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
