import { Router } from 'express';
import { ErrorHttp } from '../middlewares/errores.js';
import { requiereAuth } from '../middlewares/auth.js';
import { resumir } from '../services/resumen.js';

const PERIODOS = ['7', '30', '90'];
const UN_DIA_MS = 24 * 60 * 60 * 1000;

export function seguimientoRouter(seguimientos, secreto) {
  const router = Router();
  router.use(requiereAuth(secreto));

  // GET /api/seguimiento/resumen?dias=7  (7, 30 o 90; por defecto 7)
  // Ventana "móvil": los últimos N días contando desde ahora.
  router.get('/resumen', async (request, response) => {
    const { dias = '7' } = request.query;
    if (!PERIODOS.includes(dias)) {
      throw new ErrorHttp(400, `"dias" inválido. Valores posibles: ${PERIODOS.join(', ')}`);
    }
    const desde = new Date(Date.now() - Number(dias) * UN_DIA_MS);
    const sesiones = await seguimientos.listarDesde(request.usuarioId, desde);
    response.json({ dias: Number(dias), ...resumir(sesiones) });
  });

  return router;
}
