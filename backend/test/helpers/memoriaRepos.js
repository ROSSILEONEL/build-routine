import { readFile } from 'node:fs/promises';
import { ErrorHttp } from '../../src/middlewares/errores.js';

// Repositorios falsos para los tests: mismos datos que el seed, pero en memoria.
// Imitan lo que devuelve mongoRepos.js (con "codigo" y sin "origen").

const leerJson = async (nombre) =>
  JSON.parse(await readFile(new URL(`../../../recursos/${nombre}`, import.meta.url), 'utf8'));

export async function crearReposEnMemoria() {
  const plantillas = (await leerJson('rutinas.json')).map(({ id, origen, ...resto }) => ({ codigo: id, ...resto }));
  const ejercicios = (await leerJson('ejercicios.json')).map(({ id, ...resto }) => ({ codigo: id, activo: true, ...resto }));

  const cumple = (p, { nivel, categoria, sexo }) =>
    (!nivel || p.nivel === nivel)
    && (!categoria || p.categoria === categoria)
    && (!sexo || p.sexo === sexo || (sexo !== 'unisex' && p.sexo === 'unisex'));

  // Usuarios: un Map por email. Igual que Mongo, nunca devuelve el hash salvo que se pida.
  const usuarios = new Map();
  const sinHash = ({ passwordHash, ...resto }) => resto;

  // Rutinas: una por usuario. Les ponemos ids como hace Mongo con los subdocumentos.
  const rutinas = new Map();
  const copia = (valor) => structuredClone(valor);

  const sesiones = [];

  return {
    seguimientos: {
      crear: async (datos) => {
        const sesion = { id: crypto.randomUUID(), ...structuredClone(datos) };
        sesiones.push(sesion);
        return structuredClone(sesion);
      },
      listarDesde: async (usuarioId, desde) => structuredClone(
        sesiones
          .filter((s) => s.usuario === usuarioId && s.fecha >= desde)
          .sort((a, b) => a.fecha - b.fecha),
      ),
      // Solo para tests: permite cargar sesiones con fechas viejas.
      _todas: sesiones,
    },
    rutinas: {
      buscarDeUsuario: async (usuarioId) => copia(rutinas.get(usuarioId) ?? null),
      guardarDeUsuario: async (usuarioId, dias) => {
        const rutina = {
          id: rutinas.get(usuarioId)?.id ?? crypto.randomUUID(),
          actualizada: new Date().toISOString(),
          dias: dias.map((dia) => ({
            id: crypto.randomUUID(),
            ...dia,
            ejercicios: dia.ejercicios.map((ejercicio) => ({ id: crypto.randomUUID(), ...ejercicio })),
          })),
        };
        rutinas.set(usuarioId, rutina);
        return copia(rutina);
      },
      actualizarEjercicio: async (usuarioId, ejercicioId, cambios) => {
        const ejercicio = rutinas.get(usuarioId)?.dias
          .flatMap((dia) => dia.ejercicios)
          .find((e) => e.id === ejercicioId);
        if (!ejercicio) return null;
        Object.assign(ejercicio, cambios);
        return copia(ejercicio);
      },
      reiniciarDia: async (usuarioId, diaId) => {
        const rutina = rutinas.get(usuarioId);
        const dia = rutina?.dias.find((d) => d.id === diaId);
        if (!dia) return null;
        dia.ejercicios.forEach((ejercicio) => { ejercicio.completado = false; });
        return copia(rutina);
      },
    },
    usuarios: {
      crear: async (datos) => {
        const usuario = { id: crypto.randomUUID(), rol: 'alumno', ...datos };
        usuarios.set(usuario.email, usuario);
        return sinHash(usuario);
      },
      buscarPorEmail: async (email, { conPassword = false } = {}) => {
        const usuario = usuarios.get(email);
        if (!usuario) return null;
        return conPassword ? { ...usuario } : sinHash(usuario);
      },
      buscarPorId: async (id) => {
        const usuario = [...usuarios.values()].find((u) => u.id === id);
        return usuario ? sinHash(usuario) : null;
      },
      actualizar: async (id, cambios) => {
        const usuario = [...usuarios.values()].find((u) => u.id === id);
        if (!usuario) return null;
        Object.assign(usuario, cambios);
        return sinHash(usuario);
      },
    },
    plantillas: {
      listar: async (filtros) => plantillas.filter((p) => cumple(p, filtros)),
      buscar: async (codigo) => plantillas.find((p) => p.codigo === codigo) ?? null,
    },
    ejercicios: {
      listar: async ({ soloActivos = false } = {}) => copia(ejercicios.filter((e) => !soloActivos || e.activo !== false)),
      buscar: async (codigo) => copia(ejercicios.find((e) => e.codigo === codigo) ?? null),
      crear: async (datos) => {
        if (ejercicios.some((e) => e.codigo === datos.codigo)) {
          throw new ErrorHttp(409, `Ya existe un ejercicio con el código "${datos.codigo}"`);
        }
        const ficha = { errorComun: '', video: null, fuente: null, activo: true, ...copia(datos) };
        ejercicios.push(ficha);
        return copia(ficha);
      },
      actualizar: async (codigo, cambios) => {
        const ficha = ejercicios.find((e) => e.codigo === codigo);
        if (!ficha) return null;
        Object.assign(ficha, copia(cambios));
        return copia(ficha);
      },
    },
    datos: { plantillas, ejercicios },
  };
}
