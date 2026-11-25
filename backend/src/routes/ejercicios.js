import { Router } from 'express';
import { ErrorHttp } from '../middlewares/errores.js';

export function ejerciciosRouter(repo) {
  const router = Router();

  // GET /api/ejercicios → las fichas activas (las que se pueden elegir para una rutina).
  router.get('/', async (_request, response) => {
    response.json(await repo.listar({ soloActivos: true }));
  });

  // GET /api/ejercicios/sentadilla-barra
  // También devuelve las desactivadas: una rutina vieja puede seguir usándolas y tiene que poder ver la técnica.
  router.get('/:codigo', async (request, response) => {
    const ejercicio = await repo.buscar(request.params.codigo);
    if (!ejercicio) throw new ErrorHttp(404, 'No existe un ejercicio con ese código');
    response.json(ejercicio);
  });

  return router;
}
