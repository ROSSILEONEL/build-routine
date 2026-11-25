import { Router } from 'express';
import { MAX_DIAS, MAX_SERIES } from '../models/Routine.js';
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
      seriesHechas: [],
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

const pesoValido = (v) => v === null || (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1000);
const repsValidas = (v) => v === null || (Number.isInteger(v) && v >= 1 && v <= 100);
const serieVacia = (serie) => serie.pesoKg === null && serie.reps === null;

// [{ pesoKg, reps }, ...] → la misma lista validada. Las series vacías del final se descartan
// (así borrar los datos de la última serie la saca), pero las del medio se conservan para no correr el orden.
function leerSeries(series) {
  if (!Array.isArray(series)) throw new ErrorHttp(400, '"seriesHechas" tiene que ser una lista de { pesoKg, reps }');
  if (series.length > MAX_SERIES) throw new ErrorHttp(400, `Podés cargar hasta ${MAX_SERIES} series por ejercicio`);
  const limpias = series.map((serie, i) => {
    if (typeof serie !== 'object' || serie === null || Array.isArray(serie)) {
      throw new ErrorHttp(400, `La serie ${i + 1} tiene que ser un objeto { pesoKg, reps }`);
    }
    const pesoKg = serie.pesoKg ?? null;
    const reps = serie.reps ?? null;
    if (!pesoValido(pesoKg)) throw new ErrorHttp(400, `Serie ${i + 1}: el peso tiene que ser un número entre 0 y 1000, o null`);
    if (!repsValidas(reps)) throw new ErrorHttp(400, `Serie ${i + 1}: las reps tienen que ser un entero entre 1 y 100, o null`);
    return { pesoKg, reps };
  });
  while (limpias.length && serieVacia(limpias.at(-1))) limpias.pop();
  return limpias;
}

function leerCambios(body) {
  const cambios = {};
  if ('completado' in body) {
    if (typeof body.completado !== 'boolean') throw new ErrorHttp(400, '"completado" tiene que ser true o false');
    cambios.completado = body.completado;
  }
  if ('seriesHechas' in body) cambios.seriesHechas = leerSeries(body.seriesHechas);
  if (Object.keys(cambios).length === 0) throw new ErrorHttp(400, 'Mandá "completado" y/o "seriesHechas"');
  return cambios;
}

// Todas las rutas son del usuario logueado: el id sale del token, nunca de la URL.
// Así nadie puede leer ni tocar la rutina de otro cambiando un id.
export function rutinaRouter({ rutinas, plantillas, seguimientos, ejercicios }, secreto) {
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

  // PATCH /api/rutina/ejercicios/:id  { completado?, seriesHechas?: [{ pesoKg, reps }] }
  // seriesHechas reemplaza la lista completa de series del ejercicio.
  router.patch('/ejercicios/:id', async (request, response) => {
    const cambios = leerCambios(request.body ?? {});
    const ejercicio = await rutinas.actualizarEjercicio(request.usuarioId, request.params.id, cambios);
    if (!ejercicio) throw new ErrorHttp(404, 'Ese ejercicio no está en tu rutina');
    response.json({ ejercicio });
  });

  // POST /api/rutina/ejercicios/:id/reemplazar  { ejercicio: 'codigo-de-la-ficha' }
  // Cambia el ejercicio por otro del catálogo (la máquina está ocupada, molesta una lesión...).
  // Se mantiene el plan (series, reps, descanso) y se empieza de cero con las series cargadas,
  // porque el peso de otro ejercicio no sirve de referencia. Se recuerda el original para poder volver.
  router.post('/ejercicios/:id/reemplazar', async (request, response) => {
    const { ejercicio: codigo } = request.body ?? {};
    if (typeof codigo !== 'string' || !codigo.trim()) {
      throw new ErrorHttp(400, 'Mandá el código del ejercicio nuevo: { "ejercicio": "codigo" }');
    }
    const ficha = await ejercicios.buscar(codigo.trim());
    if (!ficha || ficha.activo === false) {
      throw new ErrorHttp(400, `No existe el ejercicio "${codigo.trim()}" en el catálogo`);
    }

    const rutina = await rutinas.buscarDeUsuario(request.usuarioId);
    const actual = rutina?.dias.flatMap((dia) => dia.ejercicios).find((e) => e.id === request.params.id);
    if (!actual) throw new ErrorHttp(404, 'Ese ejercicio no está en tu rutina');
    if (actual.ejercicioId === ficha.codigo) return response.json({ ejercicio: actual });

    const original = actual.reemplazaA ?? { nombre: actual.nombre, ejercicioId: actual.ejercicioId ?? null };
    const vuelveAlOriginal = original.ejercicioId === ficha.codigo;
    const ejercicio = await rutinas.actualizarEjercicio(request.usuarioId, actual.id, {
      // Al volver al original recupera su nombre del plan (puede no ser igual al de la ficha).
      nombre: vuelveAlOriginal ? original.nombre : ficha.nombre,
      ejercicioId: ficha.codigo,
      reemplazaA: vuelveAlOriginal ? null : original,
      completado: false,
      seriesHechas: [],
    });
    response.json({ ejercicio });
  });

  // POST /api/rutina/dias/:diaId/terminar
  // Guarda la sesión del día en el historial y desmarca sus checks (las series quedan como referencia).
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
        seriesHechas: e.seriesHechas ?? [],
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
