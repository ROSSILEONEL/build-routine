import { Router } from 'express';
import { MAX_DIAS } from '../models/Routine.js';
import { ErrorHttp } from '../middlewares/errores.js';
import { requiereAuth } from '../middlewares/auth.js';

// Convierte las plantillas elegidas en los días de la rutina del usuario.
// Una plantilla de un solo día ("Día único") toma el nombre de la plantilla;
// si tiene varios, cada día queda como "Plantilla · Día".
export function armarDias(plantillas) {
  return plantillas.flatMap((plantilla) => plantilla.dias.map((dia) => ({
    nombre: plantilla.dias.length === 1 ? plantilla.nombre : `${plantilla.nombre} · ${dia.nombre}`,
    plantilla: plantilla.codigo,
    calentamiento: plantilla.calentamiento ?? [],
    enfriamiento: plantilla.enfriamiento ?? [],
    ejercicios: dia.ejercicios.map(({ revisar: _revisar, ...ejercicio }) => ({
      ...ejercicio,
      completado: false,
      pesoKg: null,
      repsHechas: null,
    })),
  })));
}

function leerCodigos(body) {
  const { plantillas } = body;
  if (!Array.isArray(plantillas) || plantillas.length === 0) {
    throw new ErrorHttp(400, 'Elegí al menos una rutina del catálogo ("plantillas": [códigos])');
  }
  if (plantillas.length > MAX_DIAS) throw new ErrorHttp(400, `Podés elegir hasta ${MAX_DIAS} rutinas`);
  if (!plantillas.every((codigo) => typeof codigo === 'string' && codigo.trim())) {
    throw new ErrorHttp(400, 'Cada plantilla tiene que ser un código de texto');
  }
  return plantillas.map((codigo) => codigo.trim());
}

function leerCambios(body) {
  const cambios = {};
  if ('completado' in body) {
    if (typeof body.completado !== 'boolean') throw new ErrorHttp(400, '"completado" tiene que ser true o false');
    cambios.completado = body.completado;
  }
  if ('pesoKg' in body) {
    const { pesoKg } = body;
    const valido = pesoKg === null || (typeof pesoKg === 'number' && Number.isFinite(pesoKg) && pesoKg >= 0 && pesoKg <= 1000);
    if (!valido) throw new ErrorHttp(400, '"pesoKg" tiene que ser un número entre 0 y 1000, o null para borrarlo');
    cambios.pesoKg = pesoKg;
  }
  if ('repsHechas' in body) {
    const { repsHechas } = body;
    const valido = repsHechas === null || (Number.isInteger(repsHechas) && repsHechas >= 1 && repsHechas <= 100);
    if (!valido) throw new ErrorHttp(400, '"repsHechas" tiene que ser un entero entre 1 y 100, o null para borrarlo');
    cambios.repsHechas = repsHechas;
  }
  if (Object.keys(cambios).length === 0) throw new ErrorHttp(400, 'Mandá "completado", "pesoKg" y/o "repsHechas"');
  return cambios;
}

// Todas las rutas son del usuario logueado: el id sale del token, nunca de la URL.
// Así nadie puede leer ni tocar la rutina de otro cambiando un id.
export function rutinaRouter({ rutinas, plantillas, seguimientos }, secreto) {
  const router = Router();
  router.use(requiereAuth(secreto));

  // GET /api/rutina → { rutina } (null si todavía no eligió ninguna)
  router.get('/', async (request, response) => {
    response.json({ rutina: await rutinas.buscarDeUsuario(request.usuarioId) });
  });

  // PUT /api/rutina  { plantillas: ['hipertrofia-pectoral-avanzado', ...] }
  // Arma (o reemplaza) la rutina copiando esas plantillas, en ese orden.
  router.put('/', async (request, response) => {
    const codigos = leerCodigos(request.body ?? {});
    const elegidas = await Promise.all(codigos.map((codigo) => plantillas.buscar(codigo)));
    const faltan = codigos.filter((_codigo, i) => !elegidas[i]);
    if (faltan.length) throw new ErrorHttp(400, `No existen estas rutinas: ${faltan.join(', ')}`);

    const dias = armarDias(elegidas);
    if (dias.length > MAX_DIAS) throw new ErrorHttp(400, `Tu rutina quedaría con ${dias.length} días; el máximo es ${MAX_DIAS}`);

    response.json({ rutina: await rutinas.guardarDeUsuario(request.usuarioId, dias) });
  });

  // PATCH /api/rutina/ejercicios/:id  { completado?, pesoKg?, repsHechas? }
  router.patch('/ejercicios/:id', async (request, response) => {
    const cambios = leerCambios(request.body ?? {});
    const ejercicio = await rutinas.actualizarEjercicio(request.usuarioId, request.params.id, cambios);
    if (!ejercicio) throw new ErrorHttp(404, 'Ese ejercicio no está en tu rutina');
    response.json({ ejercicio });
  });

  // POST /api/rutina/dias/:diaId/terminar
  // Guarda la sesión del día en el historial y desmarca sus checks (peso y reps quedan como referencia).
  router.post('/dias/:diaId/terminar', async (request, response) => {
    const rutina = await rutinas.buscarDeUsuario(request.usuarioId);
    const dia = rutina?.dias.find((d) => d.id === request.params.diaId);
    if (!dia) throw new ErrorHttp(404, 'Ese día no está en tu rutina');

    const completados = dia.ejercicios.filter((e) => e.completado).length;
    if (completados === 0) throw new ErrorHttp(400, 'Marcá al menos un ejercicio antes de terminar la sesión');

    const sesion = await seguimientos.crear({
      usuario: request.usuarioId,
      rutina: rutina.id,
      diaId: dia.id,
      diaNombre: dia.nombre,
      fecha: new Date(),
      checks: dia.ejercicios.map((e) => ({
        ejercicioId: e.id,
        ficha: e.ejercicioId,
        nombre: e.nombre,
        completado: e.completado,
        pesoKg: e.pesoKg,
        repsHechas: e.repsHechas ?? null,
        series: e.series,
        repeticiones: e.repeticiones,
      })),
    });
    const actualizada = await rutinas.reiniciarDia(request.usuarioId, dia.id);

    response.status(201).json({
      sesion: { id: sesion.id, fecha: sesion.fecha, diaNombre: dia.nombre, completados, total: dia.ejercicios.length },
      rutina: actualizada,
    });
  });

  return router;
}
