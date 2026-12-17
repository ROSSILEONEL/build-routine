import { ErrorHttp } from '../middlewares/errores.js';

// La rutina que arma el usuario ejercicio por ejercicio. Valida lo pedido y devuelve los días listos para guardar.
// No toca la base: lo usan la ruta PUT /api/rutina y la versión online (frontend/src/apiLocal.js).

export const MAX_EJERCICIOS = 30;
const PLANTILLA_PROPIA = 'propia'; // va en "plantilla" cuando el día no salió del catálogo

const texto = (valor) => (typeof valor === 'string' ? valor.trim() : '');
const esObjeto = (valor) => typeof valor === 'object' && valor !== null && !Array.isArray(valor);

function leerTexto(valor, maximo, nombre) {
  const limpio = texto(valor);
  if (limpio.length > maximo) throw new ErrorHttp(400, `${nombre}: hasta ${maximo} caracteres`);
  return limpio || null;
}

function armarEjercicio(pedido, orden, fichas, anteriores) {
  if (!esObjeto(pedido)) throw new ErrorHttp(400, 'Cada ejercicio tiene que ser un objeto');
  const codigo = texto(pedido.ejercicio) || null;
  // Si ya estaba en la rutina se conserva lo que tenía cargado (check, pesos y el nombre del plan).
  const encontrado = anteriores.get(pedido.id);
  const anterior = encontrado && (encontrado.ejercicioId ?? null) === codigo ? encontrado : null;
  const ficha = fichas.get(codigo);
  if (!anterior && (!ficha || ficha.activo === false)) {
    throw new ErrorHttp(400, `No existe el ejercicio "${codigo ?? ''}" en el catálogo`);
  }
  const nombre = anterior?.nombre ?? ficha.nombre;

  const series = pedido.series ?? null;
  const repeticiones = leerTexto(pedido.repeticiones, 20, `${nombre}: las repeticiones`);
  // Algunos ejercicios del catálogo no llevan series ("10 min" de estiramientos): se aceptan si ya venían así.
  const sinSeries = series === null && anterior && (anterior.series ?? null) === null;
  if (!sinSeries && !(Number.isInteger(series) && series >= 1 && series <= 20)) {
    throw new ErrorHttp(400, `${nombre}: las series tienen que ser un número entre 1 y 20`);
  }
  if (!repeticiones && !anterior) throw new ErrorHttp(400, `${nombre}: faltan las repeticiones`);

  return {
    orden,
    nombre,
    seccion: anterior?.seccion ?? 'principal',
    ejercicioId: codigo,
    series,
    repeticiones,
    descanso: leerTexto(pedido.descanso, 20, `${nombre}: el descanso`),
    completado: anterior?.completado ?? false,
    reemplazaA: anterior?.reemplazaA ?? null,
    seriesHechas: anterior?.seriesHechas ?? [],
  };
}

// pedidos: [{ id?, nombre, ejercicios: [{ id?, ejercicio: 'codigo', series, repeticiones, descanso }] }]
// catalogo: las fichas · rutina: la actual del usuario, o null. Los "id" son los de esa rutina.
export function armarDiasPropios(pedidos, catalogo, rutina, maxDias) {
  if (!Array.isArray(pedidos) || pedidos.length < 1 || pedidos.length > maxDias) {
    throw new ErrorHttp(400, `La rutina tiene que tener entre 1 y ${maxDias} días`);
  }
  const fichas = new Map(catalogo.map((ficha) => [ficha.codigo, ficha]));
  const diasAnteriores = new Map((rutina?.dias ?? []).map((dia) => [dia.id, dia]));
  const anteriores = new Map((rutina?.dias ?? []).flatMap((dia) => dia.ejercicios).map((e) => [e.id, e]));

  return pedidos.map((pedido, i) => {
    if (!esObjeto(pedido)) throw new ErrorHttp(400, `El día ${i + 1} tiene que ser un objeto`);
    const nombre = leerTexto(pedido.nombre, 60, `Día ${i + 1}: el nombre`);
    if (!nombre) throw new ErrorHttp(400, `Ponele un nombre al día ${i + 1}`);
    const { ejercicios } = pedido;
    if (!Array.isArray(ejercicios) || ejercicios.length === 0) {
      throw new ErrorHttp(400, `"${nombre}" no tiene ejercicios: sumale al menos uno`);
    }
    if (ejercicios.length > MAX_EJERCICIOS) throw new ErrorHttp(400, `"${nombre}": hasta ${MAX_EJERCICIOS} ejercicios por día`);
    const anterior = diasAnteriores.get(pedido.id);
    return {
      nombre,
      plantilla: anterior?.plantilla ?? PLANTILLA_PROPIA,
      calentamiento: anterior?.calentamiento ?? [],
      enfriamiento: anterior?.enfriamiento ?? [],
      ejercicios: ejercicios.map((ejercicio, j) => armarEjercicio(ejercicio, j + 1, fichas, anteriores)),
    };
  });
}
