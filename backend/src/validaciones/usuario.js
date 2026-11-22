import { OBJETIVOS } from '../models/User.js';
import { ErrorHttp } from '../middlewares/errores.js';

// Validaciones de los datos del usuario, compartidas por el registro y la edición del perfil.
// Cada una recibe el valor crudo del body y devuelve el valor limpio, o tira un 400 con un mensaje claro.

const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const texto = (valor) => (typeof valor === 'string' ? valor.trim() : '');

export function validarEmail(valor) {
  const email = texto(valor).toLowerCase();
  if (!EMAIL_VALIDO.test(email)) throw new ErrorHttp(400, 'Ingresá un correo válido');
  return email;
}

export function validarPasswordNueva(password) {
  if (typeof password !== 'string' || password.length < 8) {
    throw new ErrorHttp(400, 'La contraseña debe tener al menos 8 caracteres');
  }
  // bcrypt ignora lo que pase de 72 bytes: mejor avisar que cortar en silencio.
  if (Buffer.byteLength(password) > 72) throw new ErrorHttp(400, 'La contraseña es demasiado larga (máximo 72 caracteres)');
  return password;
}

const VALIDADORES_PERFIL = {
  name(valor) {
    const name = texto(valor);
    if (!name || name.length > 60) throw new ErrorHttp(400, 'El nombre es obligatorio (máximo 60 caracteres)');
    return name;
  },
  age(valor) {
    const age = Number(valor);
    if (valor === null || valor === '' || !Number.isInteger(age) || age < 13 || age > 100) {
      throw new ErrorHttp(400, 'La edad debe ser un número entero entre 13 y 100');
    }
    return age;
  },
  weight(valor) {
    const weight = Number(valor);
    if (valor === null || valor === '' || !Number.isFinite(weight) || weight < 20 || weight > 500) {
      throw new ErrorHttp(400, 'El peso debe estar entre 20 y 500 kg');
    }
    return weight;
  },
  goal(valor) {
    if (!OBJETIVOS.includes(valor)) throw new ErrorHttp(400, `"goal" inválido. Valores posibles: ${OBJETIVOS.join(', ')}`);
    return valor;
  },
};

export const CAMPOS_PERFIL = Object.keys(VALIDADORES_PERFIL);

// parcial = true (editar perfil): valida solo los campos que vinieron, y exige al menos uno.
// parcial = false (registro): todos son obligatorios.
export function validarPerfil(body, { parcial = false } = {}) {
  const campos = parcial ? CAMPOS_PERFIL.filter((campo) => campo in body) : CAMPOS_PERFIL;
  if (parcial && campos.length === 0) {
    throw new ErrorHttp(400, `Mandá al menos uno de estos campos: ${CAMPOS_PERFIL.join(', ')}`);
  }
  return Object.fromEntries(campos.map((campo) => [campo, VALIDADORES_PERFIL[campo](body[campo])]));
}
