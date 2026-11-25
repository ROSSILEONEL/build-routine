import { ErrorHttp } from '../middlewares/errores.js';

// Validaciones de una ficha de ejercicio, para el panel de administración.
// Cada una recibe el valor crudo del body y devuelve el valor limpio, o tira un 400 con un mensaje claro.

export const MAX_TIPS = 8;
const CODIGO_VALIDO = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const texto = (valor) => (typeof valor === 'string' ? valor.trim() : '');

// "Press de banca con mancuernas (agarre neutro)" → "press-de-banca-con-mancuernas-agarre-neutro"
export function aCodigo(nombre) {
  return texto(nombre)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '');
}

const VALIDADORES = {
  nombre(valor) {
    const nombre = texto(valor);
    if (!nombre || nombre.length > 80) throw new ErrorHttp(400, 'El nombre es obligatorio (máximo 80 caracteres)');
    return nombre;
  },
  musculo(valor) {
    const musculo = texto(valor);
    if (!musculo || musculo.length > 60) throw new ErrorHttp(400, 'El músculo es obligatorio (máximo 60 caracteres)');
    return musculo;
  },
  tips(valor) {
    if (!Array.isArray(valor)) throw new ErrorHttp(400, 'Los tips tienen que ser una lista de textos');
    const tips = valor.map(texto).filter(Boolean);
    if (tips.length === 0 || tips.length > MAX_TIPS) {
      throw new ErrorHttp(400, `Cargá entre 1 y ${MAX_TIPS} tips de técnica`);
    }
    if (tips.some((tip) => tip.length > 200)) throw new ErrorHttp(400, 'Cada tip puede tener hasta 200 caracteres');
    return tips;
  },
  errorComun(valor) {
    if (valor === null || valor === undefined) return '';
    if (typeof valor !== 'string') throw new ErrorHttp(400, 'El error común tiene que ser un texto');
    const errorComun = valor.trim();
    if (errorComun.length > 200) throw new ErrorHttp(400, 'El error común puede tener hasta 200 caracteres');
    return errorComun;
  },
  activo(valor) {
    if (typeof valor !== 'boolean') throw new ErrorHttp(400, '"activo" tiene que ser true o false');
    return valor;
  },
};

const EDITABLES = ['nombre', 'musculo', 'tips', 'errorComun', 'activo'];

// Alta: nombre, músculo y tips obligatorios. El código es opcional: si no viene, sale del nombre.
export function validarEjercicioNuevo(body) {
  const ficha = {
    nombre: VALIDADORES.nombre(body.nombre),
    musculo: VALIDADORES.musculo(body.musculo),
    tips: VALIDADORES.tips(body.tips),
    errorComun: VALIDADORES.errorComun(body.errorComun),
  };
  const codigo = body.codigo === undefined || body.codigo === '' ? aCodigo(ficha.nombre) : texto(body.codigo);
  if (!CODIGO_VALIDO.test(codigo) || codigo.length > 60) {
    throw new ErrorHttp(400, 'El código solo puede tener minúsculas, números y guiones (ej: press-banca), hasta 60 caracteres');
  }
  return { codigo, ...ficha };
}

// Edición: solo los campos que vienen. El código no se edita (las rutinas apuntan a él) y el video tiene su propia ruta.
export function validarCambiosEjercicio(body) {
  const cambios = {};
  for (const campo of EDITABLES) {
    if (body[campo] !== undefined) cambios[campo] = VALIDADORES[campo](body[campo]);
  }
  if (Object.keys(cambios).length === 0) {
    throw new ErrorHttp(400, `Mandá al menos uno de estos campos: ${EDITABLES.join(', ')}`);
  }
  return cambios;
}
