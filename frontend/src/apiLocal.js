// El "backend" de la versión online: responde las mismas rutas que Express, pero guarda en este navegador.
// Reutiliza los cálculos del backend (armar los días y el resumen) para que las dos versiones den lo mismo.
import catalogoEjercicios from '../../recursos/ejercicios.json';
import catalogoRutinas from '../../recursos/rutinas.json';
import { armarDias } from '../../backend/src/services/dias.js';
import { armarDiasPropios } from '../../backend/src/services/rutinaPropia.js';
import { resumir, resumirCalendario } from '../../backend/src/services/resumen.js';

const CLAVE = 'build-routine-datos';
const MAX_DIAS = 7;
const UN_DIA_MS = 24 * 60 * 60 * 1000;

const conCodigo = ({ id, ...resto }) => ({ codigo: id, ...resto });
const plantillas = catalogoRutinas.map(conCodigo);
// Los videos se sirven desde la carpeta donde quedó publicada la app (/build-routine/), no desde la raíz.
const ejercicios = catalogoEjercicios.map(conCodigo).map((ficha) => ({
  ...ficha,
  activo: true,
  video: ficha.video && import.meta.env.BASE_URL + ficha.video.replace(/^\//, ''),
}));

function fallar(status, mensaje) {
  const error = new Error(mensaje);
  error.status = status;
  throw error;
}

// En memoria, por si el navegador no deja guardar (modo privado).
let datos = { usuario: null, rutina: null, sesiones: [] };
try { datos = { ...datos, ...JSON.parse(localStorage.getItem(CLAVE)) }; } catch { /* arranca vacío */ }
function guardar(cambios) {
  datos = { ...datos, ...cambios };
  try { localStorage.setItem(CLAVE, JSON.stringify(datos)); } catch { /* dura hasta recargar */ }
}

const conIds = (lista) => lista.map((item) => ({ id: crypto.randomUUID(), ...item }));
const buscarEjercicio = (id) => datos.rutina?.dias.flatMap((dia) => dia.ejercicios).find((e) => e.id === id)
  ?? fallar(404, 'Ese ejercicio no está en tu rutina');

function cambiarEjercicio(id, cambios) {
  const ejercicio = { ...buscarEjercicio(id), ...cambios };
  guardar({
    rutina: {
      ...datos.rutina,
      dias: datos.rutina.dias.map((dia) => ({ ...dia, ejercicios: dia.ejercicios.map((e) => (e.id === id ? ejercicio : e)) })),
    },
  });
  return { ejercicio };
}

const RUTAS = [
  ['POST', /^\/auth\/registro$/, ({ body }) => {
    guardar({ usuario: { id: crypto.randomUUID(), rol: 'alumno', ...body } });
    return { token: 'local', usuario: datos.usuario };
  }],
  ['GET', /^\/auth\/yo$/, () => ({ usuario: datos.usuario ?? fallar(401, 'Todavía no cargaste tus datos') })],
  ['PATCH', /^\/perfil$/, ({ body }) => {
    guardar({ usuario: { ...datos.usuario, ...body } });
    return { usuario: datos.usuario };
  }],

  ['GET', /^\/rutina$/, () => ({ rutina: datos.rutina })],
  ['PUT', /^\/rutina$/, ({ body }) => {
    const dias = body.dias
      ? armarDiasPropios(body.dias, ejercicios, datos.rutina, MAX_DIAS)
      : armarDias(body.plantillas.map((codigo) => plantillas.find((p) => p.codigo === codigo)
        ?? fallar(400, `No existe esta rutina: ${codigo}`)));
    if (dias.length > MAX_DIAS) fallar(400, `Tu rutina quedaría con ${dias.length} días; el máximo es ${MAX_DIAS}`);
    guardar({
      rutina: { id: crypto.randomUUID(), dias: conIds(dias).map((dia) => ({ ...dia, ejercicios: conIds(dia.ejercicios) })) },
    });
    return { rutina: datos.rutina };
  }],
  ['PATCH', /^\/rutina\/ejercicios\/([^/]+)$/, ({ partes: [id], body }) => cambiarEjercicio(id, body)],
  ['POST', /^\/rutina\/ejercicios\/([^/]+)\/reemplazar$/, ({ partes: [id], body }) => {
    const ficha = ejercicios.find((e) => e.codigo === body.ejercicio) ?? fallar(400, 'No existe ese ejercicio en el catálogo');
    const actual = buscarEjercicio(id);
    if (actual.ejercicioId === ficha.codigo) return { ejercicio: actual };
    const original = actual.reemplazaA ?? { nombre: actual.nombre, ejercicioId: actual.ejercicioId ?? null };
    const vuelve = original.ejercicioId === ficha.codigo;
    return cambiarEjercicio(id, {
      nombre: vuelve ? original.nombre : ficha.nombre,
      ejercicioId: ficha.codigo,
      reemplazaA: vuelve ? null : original,
      completado: false,
      seriesHechas: [],
    });
  }],
  ['POST', /^\/rutina\/dias\/([^/]+)\/terminar$/, ({ partes: [id] }) => {
    const dia = datos.rutina?.dias.find((d) => d.id === id) ?? fallar(404, 'Ese día no está en tu rutina');
    const completados = dia.ejercicios.filter((e) => e.completado).length;
    if (completados === 0) fallar(400, 'Marcá al menos un ejercicio antes de terminar la sesión');
    const sesion = {
      id: crypto.randomUUID(),
      fecha: new Date().toISOString(),
      diaNombre: dia.nombre,
      checks: dia.ejercicios.map((e) => ({
        ejercicioId: e.id,
        ficha: e.ejercicioId,
        nombre: e.nombre,
        completado: e.completado,
        seriesHechas: e.seriesHechas ?? [],
        series: e.series,
        repeticiones: e.repeticiones,
      })),
    };
    const reiniciado = { ...dia, ejercicios: dia.ejercicios.map((e) => ({ ...e, completado: false })) };
    guardar({
      sesiones: [...datos.sesiones, sesion],
      rutina: { ...datos.rutina, dias: datos.rutina.dias.map((d) => (d.id === id ? reiniciado : d)) },
    });
    return {
      sesion: { id: sesion.id, fecha: sesion.fecha, diaNombre: dia.nombre, completados, total: dia.ejercicios.length },
      rutina: datos.rutina,
    };
  }],

  ['GET', /^\/seguimiento\/resumen$/, ({ query }) => {
    const dias = Number(query.get('dias') ?? 7);
    const desde = new Date(Date.now() - dias * UN_DIA_MS).toISOString();
    return { dias, ...resumir(datos.sesiones.filter((s) => s.fecha >= desde)) };
  }],

  ['GET', /^\/seguimiento\/calendario$/, () => {
    const desde = new Date(Date.now() - 366 * UN_DIA_MS).toISOString();
    return resumirCalendario(datos.sesiones.filter((s) => s.fecha >= desde));
  }],

  ['GET', /^\/plantillas$/, ({ query }) => plantillas.filter((p) => (
    ['nivel', 'categoria'].every((campo) => !query.get(campo) || p[campo] === query.get(campo))
    && (!query.get('sexo') || [query.get('sexo'), 'unisex'].includes(p.sexo))
  ))],
  ['GET', /^\/plantillas\/([^/]+)$/, ({ partes: [codigo] }) => plantillas.find((p) => p.codigo === codigo)
    ?? fallar(404, 'No existe una rutina con ese código')],
  ['GET', /^\/ejercicios$/, () => ejercicios],
  ['GET', /^\/ejercicios\/([^/]+)$/, ({ partes: [codigo] }) => ejercicios.find((e) => e.codigo === codigo)
    ?? fallar(404, 'No existe un ejercicio con ese código')],
];

// Misma firma que pedir() en api.js: devuelve el cuerpo de la respuesta o tira un error con "status".
export async function pedirLocal(ruta, { method = 'GET', body, signal } = {}) {
  signal?.throwIfAborted();
  const { pathname, searchParams: query } = new URL(ruta, 'http://local');
  for (const [metodo, patron, responder] of RUTAS) {
    const partes = metodo === method && patron.exec(pathname);
    // Copia: lo que la app haga con la respuesta no toca lo guardado.
    if (partes) return structuredClone(responder({ body, query, partes: partes.slice(1).map(decodeURIComponent) }));
  }
  return fallar(404, 'Esto no está disponible en la versión online');
}
