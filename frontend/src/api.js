// Funciones para hablar con el backend. En desarrollo, Vite redirige /api a http://localhost:3000
// (ver vite.config.js), así el front y el back parecen estar en el mismo lugar.

// La versión online (GitHub Pages) no tiene backend: se compila con "npm run build:online" y los mismos
// pedidos los responde apiLocal.js, guardando todo en este navegador.
export const SIN_SERVIDOR = import.meta.env.MODE === 'online';

const SIN_CONEXION = 'No hay conexión con el servidor. ¿Está corriendo el backend?';
const TOKEN_KEY = 'build-routine-token';

// El token de la sesión se guarda en el navegador para no pedir login en cada recarga.
// (localStorage puede fallar en modo privado: por eso los try/catch.)
export const sesion = {
  token() {
    try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
  },
  guardar(token) {
    try { localStorage.setItem(TOKEN_KEY, token); } catch { /* la sesión dura hasta recargar */ }
  },
  borrar() {
    try { localStorage.removeItem(TOKEN_KEY); } catch { /* nada que borrar */ }
  },
};

// archivo (opcional): un File que se manda tal cual en el cuerpo, con su tipo (p. ej. video/webm), en lugar de JSON.
async function pedir(ruta, { method = 'GET', body, archivo, signal } = {}) {
  if (SIN_SERVIDOR) {
    const { pedirLocal } = await import('./apiLocal.js');
    return pedirLocal(ruta, { method, body, signal });
  }

  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (archivo) headers['Content-Type'] = archivo.type;
  const token = sesion.token();
  if (token) headers.Authorization = `Bearer ${token}`;

  let respuesta;
  try {
    respuesta = await fetch(`/api${ruta}`, {
      method,
      headers,
      body: archivo ?? (body === undefined ? undefined : JSON.stringify(body)),
      signal,
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error(SIN_CONEXION);
  }

  const cuerpo = await respuesta.json().catch(() => null);
  if (!respuesta.ok) {
    // Nuestro backend siempre responde { error }. Sin cuerpo JSON, el pedido no llegó a Express
    // (por ejemplo, el proxy de Vite no encontró el servidor).
    const error = new Error(cuerpo?.error ?? SIN_CONEXION);
    error.status = cuerpo ? respuesta.status : 0; // 0 = no llegó al backend
    throw error;
  }
  return cuerpo;
}

// --- Cuenta ---

// datos: { name, email, password, age, weight, goal } → { token, usuario }
export function registrar(datos) {
  return pedir('/auth/registro', { method: 'POST', body: datos });
}

export function iniciarSesion(email, password) {
  return pedir('/auth/login', { method: 'POST', body: { email, password } });
}

// Usa el token guardado → { usuario }. Responde 401 si venció.
export function obtenerUsuarioActual(signal) {
  return pedir('/auth/yo', { signal });
}

// cambios: { name?, age?, weight?, goal? } → { usuario }. El correo y la contraseña no se editan acá.
export function actualizarPerfil(cambios) {
  return pedir('/perfil', { method: 'PATCH', body: cambios });
}

// Cambia la contraseña: pide la actual. 400 si la actual no coincide o la nueva no sirve.
export function cambiarPassword(actual, nueva) {
  return pedir('/perfil/password', { method: 'POST', body: { actual, nueva } });
}

// --- Mi rutina (siempre la del usuario logueado) ---

// → { rutina } (null si todavía no eligió)
export function obtenerMiRutina(signal) {
  return pedir('/rutina', { signal });
}

// codigos: ['hipertrofia-pectoral-avanzado', ...] → { rutina }. Reemplaza la anterior.
export function guardarMiRutina(codigos) {
  return pedir('/rutina', { method: 'PUT', body: { plantillas: codigos } });
}

// dias: [{ id?, nombre, ejercicios: [{ id?, ejercicio: 'codigo', series, repeticiones, descanso }] }] → { rutina }
// Con el "id" de un ejercicio que ya estaba, conserva su check y sus pesos.
export function guardarRutinaPropia(dias) {
  return pedir('/rutina', { method: 'PUT', body: { dias } });
}

// cambios: { completado?, seriesHechas?: [{ pesoKg, reps }] } → { ejercicio }
// Cambia un ejercicio de la rutina por otro del catálogo (codigo de la ficha) → { ejercicio }
export function reemplazarEjercicio(id, codigo) {
  return pedir(`/rutina/ejercicios/${encodeURIComponent(id)}/reemplazar`, { method: 'POST', body: { ejercicio: codigo } });
}

export function actualizarEjercicio(id, cambios) {
  return pedir(`/rutina/ejercicios/${encodeURIComponent(id)}`, { method: 'PATCH', body: cambios });
}

// Guarda la sesión del día en el historial y desmarca sus checks → { sesion, rutina }
export function terminarSesion(diaId) {
  return pedir(`/rutina/dias/${encodeURIComponent(diaId)}/terminar`, { method: 'POST' });
}

// --- Progreso ---

// dias: 7, 30 o 90 → { dias, sesiones, ejerciciosCompletados, progreso, historial }
export function obtenerResumen(dias, signal) {
  return pedir(`/seguimiento/resumen?dias=${dias}`, { signal });
}

// → { sesiones: [{ fecha, completados }] } del último año
export function obtenerCalendario(signal) {
  return pedir('/seguimiento/calendario', { signal });
}

// --- Catálogo ---

// filtros: { nivel, categoria, sexo } (todos opcionales)
export function obtenerPlantillas(filtros = {}, signal) {
  const query = new URLSearchParams(Object.entries(filtros).filter(([, valor]) => valor)).toString();
  return pedir(`/plantillas${query ? `?${query}` : ''}`, { signal });
}

export function obtenerPlantilla(codigo, signal) {
  return pedir(`/plantillas/${encodeURIComponent(codigo)}`, { signal });
}

export function obtenerEjercicios(signal) {
  return pedir('/ejercicios', { signal });
}

// Una ficha (tips, error común y animación) por su código, p. ej. "sentadilla-barra".
export function obtenerEjercicio(codigo, signal) {
  return pedir(`/ejercicios/${encodeURIComponent(codigo)}`, { signal });
}

// --- Administración del catálogo (solo cuentas con rol "admin") ---

// Todas las fichas, también las desactivadas.
export function adminListarEjercicios(signal) {
  return pedir('/admin/ejercicios', { signal });
}

// datos: { nombre, musculo, tips: [...], errorComun?, codigo? } → la ficha creada. 409 si el código ya existe.
export function adminCrearEjercicio(datos) {
  return pedir('/admin/ejercicios', { method: 'POST', body: datos });
}

// cambios: { nombre?, musculo?, tips?, errorComun?, activo? } → la ficha. El código no se cambia.
export function adminActualizarEjercicio(codigo, cambios) {
  return pedir(`/admin/ejercicios/${encodeURIComponent(codigo)}`, { method: 'PATCH', body: cambios });
}

// archivo: un File de video WebM o MP4 → la ficha con su nuevo "video".
export function adminSubirVideo(codigo, archivo) {
  return pedir(`/admin/ejercicios/${encodeURIComponent(codigo)}/video`, { method: 'PUT', archivo });
}

export function adminQuitarVideo(codigo) {
  return pedir(`/admin/ejercicios/${encodeURIComponent(codigo)}/video`, { method: 'DELETE' });
}
