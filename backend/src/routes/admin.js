import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import express, { Router } from 'express';
import { requiereAdmin, requiereAuth } from '../middlewares/auth.js';
import { ErrorHttp } from '../middlewares/errores.js';
import { validarCambiosEjercicio, validarEjercicioNuevo } from '../validaciones/ejercicio.js';

export const MAX_VIDEO_MB = 25;
const PREFIJO_MEDIA = '/media/ejercicios/';

// Qué formatos de video aceptamos y cómo reconocerlos por sus primeros bytes
// (no alcanza con el Content-Type: lo pone quien manda el pedido).
const FORMATOS = {
  'video/webm': { extension: 'webm', esDeEsteTipo: (b) => b.length > 4 && b.readUInt32BE(0) === 0x1a45dfa3 },
  'video/mp4': { extension: 'mp4', esDeEsteTipo: (b) => b.length > 12 && b.toString('latin1', 4, 8) === 'ftyp' },
};

// Panel de administración del catálogo de ejercicios. Todo pide sesión con rol "admin".
// mediosDir: carpeta donde se guardan los videos subidos (se sirven en /media). Sin ella no se pueden subir videos.
export function adminRouter({ usuarios, ejercicios }, secreto, mediosDir) {
  const router = Router();
  router.use(requiereAuth(secreto), requiereAdmin(usuarios));

  async function buscarOFallar(codigo) {
    const ficha = await ejercicios.buscar(codigo);
    if (!ficha) throw new ErrorHttp(404, 'No existe un ejercicio con ese código');
    return ficha;
  }

  // Borra un video subido antes desde el panel. Los que vienen con el front (/ejercicios/...) no se tocan.
  async function borrarVideoSubido(ruta) {
    if (!mediosDir || !ruta?.startsWith(PREFIJO_MEDIA)) return;
    const archivo = path.basename(ruta);
    await unlink(path.join(mediosDir, 'ejercicios', archivo)).catch(() => {});
  }

  // GET /api/admin/ejercicios → todas las fichas, también las desactivadas.
  router.get('/ejercicios', async (_request, response) => {
    response.json(await ejercicios.listar());
  });

  // POST /api/admin/ejercicios  { nombre, musculo, tips: [...], errorComun?, codigo? } → 201 con la ficha
  router.post('/ejercicios', async (request, response) => {
    const ficha = await ejercicios.crear(validarEjercicioNuevo(request.body ?? {}));
    response.status(201).json(ficha);
  });

  // PATCH /api/admin/ejercicios/:codigo  { nombre?, musculo?, tips?, errorComun?, activo? } → la ficha
  router.patch('/ejercicios/:codigo', async (request, response) => {
    const cambios = validarCambiosEjercicio(request.body ?? {});
    const ficha = await ejercicios.actualizar(request.params.codigo, cambios);
    if (!ficha) throw new ErrorHttp(404, 'No existe un ejercicio con ese código');
    response.json(ficha);
  });

  // PUT /api/admin/ejercicios/:codigo/video  (cuerpo: el archivo, Content-Type video/webm o video/mp4) → la ficha
  // Se manda el archivo "crudo" en el cuerpo (sin formulario multipart): así no hace falta otra dependencia.
  router.put(
    '/ejercicios/:codigo/video',
    express.raw({ type: Object.keys(FORMATOS), limit: `${MAX_VIDEO_MB}mb` }),
    async (request, response) => {
      if (!mediosDir) throw new ErrorHttp(503, 'El servidor no tiene una carpeta configurada para guardar videos');
      const ficha = await buscarOFallar(request.params.codigo);

      const tipo = request.get('Content-Type')?.split(';')[0].trim().toLowerCase();
      const formato = FORMATOS[tipo];
      if (!formato || !Buffer.isBuffer(request.body)) {
        throw new ErrorHttp(415, 'Subí un video WebM o MP4');
      }
      if (!formato.esDeEsteTipo(request.body)) {
        throw new ErrorHttp(400, `El archivo no es un video ${formato.extension.toUpperCase()} válido`);
      }

      // El nombre lleva la hora: si se reemplaza el video, el navegador no muestra el viejo desde su caché.
      // El código ya existe en el catálogo, así que es seguro como nombre de archivo (minúsculas, números y guiones).
      const archivo = `${path.basename(ficha.codigo)}-${Date.now()}.${formato.extension}`;
      await mkdir(path.join(mediosDir, 'ejercicios'), { recursive: true });
      await writeFile(path.join(mediosDir, 'ejercicios', archivo), request.body);

      const actualizada = await ejercicios.actualizar(ficha.codigo, { video: `${PREFIJO_MEDIA}${archivo}` });
      await borrarVideoSubido(ficha.video);
      response.json(actualizada);
    },
  );

  // DELETE /api/admin/ejercicios/:codigo/video → la ficha sin video ("Animación próximamente")
  router.delete('/ejercicios/:codigo/video', async (request, response) => {
    const ficha = await buscarOFallar(request.params.codigo);
    const actualizada = await ejercicios.actualizar(ficha.codigo, { video: null });
    await borrarVideoSubido(ficha.video);
    response.json(actualizada);
  });

  return router;
}
