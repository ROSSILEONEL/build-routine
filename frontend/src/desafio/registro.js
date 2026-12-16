// Qué cartas abriste y cuáles cumpliste. Vive en este navegador (no en el servidor), porque el desafío
// también lo usan amigos que entran por un link sin tener cuenta.

const CLAVE = 'build-routine-desafios';
const VACIO = { abiertas: [], hechas: [] };
const listaDe = (valor) => (Array.isArray(valor) ? valor.filter((v) => typeof v === 'string') : []);

export function leerRegistro() {
  try {
    const guardado = JSON.parse(localStorage.getItem(CLAVE));
    return guardado ? { abiertas: listaDe(guardado.abiertas), hechas: listaDe(guardado.hechas) } : VACIO;
  } catch {
    return VACIO; // modo privado o dato roto: se arranca de cero
  }
}

// Suma (o saca) una fecha de una de las listas y devuelve el registro nuevo.
export function anotar(registro, lista, fecha, valor = true) {
  const otras = registro[lista].filter((f) => f !== fecha);
  const nuevo = { ...registro, [lista]: valor ? [...otras, fecha] : otras };
  try { localStorage.setItem(CLAVE, JSON.stringify(nuevo)); } catch { /* dura hasta recargar */ }
  return nuevo;
}
