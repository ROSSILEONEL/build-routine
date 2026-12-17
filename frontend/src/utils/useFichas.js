import { useEffect, useState } from 'react';
import { obtenerEjercicios } from '../api.js';

// El catálogo de fichas no cambia mientras usás la app: lo pedimos una vez.
let catalogo = null;

// El panel de admin la llama al cambiar el catálogo, para que la próxima vez se vuelva a pedir.
export function olvidarCatalogo() {
  catalogo = null;
}

// → { fichas: null mientras carga, error: '' }
export function useFichas() {
  const [fichas, setFichas] = useState(catalogo);
  const [error, setError] = useState('');

  useEffect(() => {
    if (catalogo) return undefined;
    const control = new AbortController();
    obtenerEjercicios(control.signal)
      .then((lista) => {
        catalogo = lista;
        setFichas(lista);
      })
      .catch((fallo) => {
        if (fallo.name !== 'AbortError') setError(fallo.message);
      });
    return () => control.abort();
  }, []);

  return { fichas, error };
}
