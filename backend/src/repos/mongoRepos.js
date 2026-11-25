import mongoose from 'mongoose';
import { ErrorHttp } from '../middlewares/errores.js';
import Ejercicio from '../models/Ejercicio.js';
import Plantilla from '../models/Plantilla.js';
import Routine from '../models/Routine.js';
import Seguimiento from '../models/Seguimiento.js';
import User from '../models/User.js';

// Los "repositorios" son la única parte que habla con MongoDB.
// Las rutas solo conocen estas funciones, así en los tests se pueden
// reemplazar por datos en memoria (ver test/helpers/memoriaRepos.js).

// Campos internos que no le interesan al front.
const OCULTOS_PLANTILLA = '-_id -__v -createdAt -updatedAt -origen -dias._id -dias.ejercicios._id';
const OCULTOS_EJERCICIO = '-_id -__v -createdAt -updatedAt';

function consultaPlantillas({ nivel, categoria, sexo }) {
  const consulta = {};
  if (nivel) consulta.nivel = nivel;
  if (categoria) consulta.categoria = categoria;
  // Pedir "femenino" o "masculino" también trae las rutinas unisex.
  if (sexo) consulta.sexo = sexo === 'unisex' ? 'unisex' : { $in: [sexo, 'unisex'] };
  return consulta;
}

export const plantillasRepo = {
  listar(filtros) {
    return Plantilla.find(consultaPlantillas(filtros)).select(OCULTOS_PLANTILLA).sort({ _id: 1 }).lean();
  },
  buscar(codigo) {
    return Plantilla.findOne({ codigo }).select(OCULTOS_PLANTILLA).lean();
  },
};

// Lo que sale hacia las rutas: "id" como texto y nunca el hash, salvo que se pida para el login.
function aUsuario({ _id, name, email, age, weight, goal, rol, passwordHash }, conPassword = false) {
  // Las cuentas creadas antes de que existieran los roles no tienen el campo: son alumnos.
  const usuario = { id: String(_id), name, email, age, weight, goal, rol: rol ?? 'alumno' };
  return conPassword ? { ...usuario, passwordHash } : usuario;
}

export const usuariosRepo = {
  async crear(datos) {
    try {
      return aUsuario(await User.create(datos));
    } catch (error) {
      // Dos registros simultáneos con el mismo correo: el índice único de Mongo frena al segundo.
      if (error.code === 11000) throw new ErrorHttp(409, 'Ya existe una cuenta con ese correo. Iniciá sesión.');
      throw error;
    }
  },
  async buscarPorEmail(email, { conPassword = false } = {}) {
    const consulta = User.findOne({ email }).lean();
    if (conPassword) consulta.select('+passwordHash');
    const usuario = await consulta;
    return usuario && aUsuario(usuario, conPassword);
  },
  async buscarPorId(id) {
    if (!mongoose.isValidObjectId(id)) return null;
    const usuario = await User.findById(id).lean();
    return usuario && aUsuario(usuario);
  },
  async actualizar(id, cambios) {
    if (!mongoose.isValidObjectId(id)) return null;
    // runValidators: las reglas del schema también corren al actualizar (por defecto Mongoose no lo hace).
    const usuario = await User.findByIdAndUpdate(id, cambios, { new: true, runValidators: true }).lean();
    return usuario && aUsuario(usuario);
  },
};

// Rutina hacia el front: ids como texto ("id") y sin campos internos de Mongo.
const aEjercicio = ({ _id, ...resto }) => ({ id: String(_id), ...resto });
function aRutina(doc) {
  const { _id, dias, updatedAt } = doc.toObject();
  return {
    id: String(_id),
    actualizada: updatedAt,
    dias: dias.map(({ _id: diaId, ejercicios, ...dia }) => ({
      id: String(diaId),
      ...dia,
      ejercicios: ejercicios.map(aEjercicio),
    })),
  };
}

export const rutinasRepo = {
  async buscarDeUsuario(usuarioId) {
    const rutina = await Routine.findOne({ usuario: usuarioId });
    return rutina && aRutina(rutina);
  },
  async guardarDeUsuario(usuarioId, dias) {
    // Si ya tenía rutina se reemplazan los días; si no, se crea. save() corre todas las validaciones.
    const rutina = (await Routine.findOne({ usuario: usuarioId })) ?? new Routine({ usuario: usuarioId });
    rutina.dias = dias;
    await rutina.save();
    return aRutina(rutina);
  },
  async actualizarEjercicio(usuarioId, ejercicioId, cambios) {
    if (!mongoose.isValidObjectId(ejercicioId)) return null;
    // Buscamos por usuario Y por ejercicio: si el id es de la rutina de otro, no lo encuentra.
    const rutina = await Routine.findOne({ usuario: usuarioId, 'dias.ejercicios._id': ejercicioId });
    if (!rutina) return null;
    const ejercicio = rutina.dias.flatMap((dia) => dia.ejercicios).find((e) => e._id.equals(ejercicioId));
    ejercicio.set(cambios);
    await rutina.save();
    return aEjercicio(ejercicio.toObject());
  },
  async reiniciarDia(usuarioId, diaId) {
    if (!mongoose.isValidObjectId(diaId)) return null;
    const rutina = await Routine.findOne({ usuario: usuarioId, 'dias._id': diaId });
    if (!rutina) return null;
    rutina.dias.id(diaId).ejercicios.forEach((ejercicio) => { ejercicio.completado = false; });
    await rutina.save();
    return aRutina(rutina);
  },
};

// Sesión terminada hacia las rutas: ids como texto.
function aSesion({ _id, usuario, rutina, diaId, fecha, diaNombre, checks }) {
  return {
    id: String(_id),
    usuario: String(usuario),
    rutina: String(rutina),
    diaId: String(diaId),
    diaNombre,
    fecha,
    checks: checks.map(({ ejercicioId, ...check }) => ({ ejercicioId: String(ejercicioId), ...check })),
  };
}

export const seguimientosRepo = {
  async crear(datos) {
    return aSesion((await Seguimiento.create(datos)).toObject());
  },
  // Sesiones del usuario desde una fecha, de la más vieja a la más nueva.
  async listarDesde(usuarioId, desde) {
    const sesiones = await Seguimiento.find({ usuario: usuarioId, fecha: { $gte: desde } }).sort({ fecha: 1 }).lean();
    return sesiones.map(aSesion);
  },
};

// Las fichas cargadas antes de que existiera "activo" no tienen el campo: cuentan como activas.
const conActivo = (ficha) => ficha && { ...ficha, activo: ficha.activo ?? true };

export const ejerciciosRepo = {
  // soloActivos: lo que se ofrece para armar o cambiar rutinas. El panel de admin pide todas.
  async listar({ soloActivos = false } = {}) {
    const consulta = soloActivos ? { activo: { $ne: false } } : {};
    const fichas = await Ejercicio.find(consulta).select(OCULTOS_EJERCICIO).sort({ codigo: 1 }).lean();
    return fichas.map(conActivo);
  },
  async buscar(codigo) {
    return conActivo(await Ejercicio.findOne({ codigo }).select(OCULTOS_EJERCICIO).lean());
  },
  async crear(datos) {
    try {
      const { _id, __v, createdAt, updatedAt, ...ficha } = (await Ejercicio.create(datos)).toObject();
      return ficha;
    } catch (error) {
      if (error.code === 11000) throw new ErrorHttp(409, `Ya existe un ejercicio con el código "${datos.codigo}"`);
      throw error;
    }
  },
  // null si no existe. El código no se cambia nunca: las rutinas y el historial apuntan a él.
  async actualizar(codigo, cambios) {
    const ficha = await Ejercicio.findOneAndUpdate({ codigo }, cambios, { new: true, runValidators: true })
      .select(OCULTOS_EJERCICIO)
      .lean();
    return conActivo(ficha);
  },
};
