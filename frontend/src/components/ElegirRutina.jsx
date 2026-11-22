import { useEffect, useState } from 'react';
import { guardarMiRutina, obtenerPlantillas } from '../api.js';

const MAX_DIAS = 7;

const NIVELES = {
  principiante: 'Principiante',
  intermedio: 'Intermedio',
  avanzado: 'Avanzado',
};

const CATEGORIAS = {
  hipertrofia: 'Hipertrofia',
  fuerza: 'Fuerza',
  fuerza_empuje_tiron: 'Empuje / tirón',
  fuerza_explosividad: 'Fuerza y explosividad',
  explosividad: 'Explosividad',
  grupos_musculares: 'Grupo muscular',
};

// Según el objetivo del perfil, arrancamos mostrando la categoría que más le sirve.
const CATEGORIA_POR_OBJETIVO = { strength: 'fuerza', muscle: 'hipertrofia' };

const contarEjercicios = (plantilla) => plantilla.dias.reduce((total, dia) => total + dia.ejercicios.length, 0);

// Hay nombres repetidos en el catálogo: los numeramos para poder distinguirlos.
function conVariantes(lista) {
  const total = {};
  const vistos = {};
  lista.forEach((p) => { total[p.nombre] = (total[p.nombre] || 0) + 1; });
  return lista.map((p) => {
    if (total[p.nombre] === 1) return p;
    vistos[p.nombre] = (vistos[p.nombre] || 0) + 1;
    return { ...p, nombre: `${p.nombre} · opción ${vistos[p.nombre]}` };
  });
}

// Selector para armar la semana: cada plantilla que sumás es un día de la rutina (hasta 7).
function ElegirRutina({ goal, onGuardada, onCancelar }) {
  const [nivel, setNivel] = useState('principiante');
  const [categoria, setCategoria] = useState(CATEGORIA_POR_OBJETIVO[goal] ?? '');
  const [catalogo, setCatalogo] = useState({ estado: 'cargando', lista: [] });
  const [elegidas, setElegidas] = useState([]);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  const diasElegidos = elegidas.reduce((total, p) => total + p.dias.length, 0);

  useEffect(() => {
    const control = new AbortController();
    setCatalogo((actual) => ({ ...actual, estado: 'cargando' }));
    obtenerPlantillas({ nivel, categoria }, control.signal)
      .then((lista) => setCatalogo({ estado: 'listo', lista: conVariantes(lista) }))
      .catch((err) => {
        if (err.name !== 'AbortError') setCatalogo({ estado: 'error', lista: [], mensaje: err.message });
      });
    return () => control.abort();
  }, [nivel, categoria]);

  function sumar(plantilla) {
    // Cada elegida lleva una "clave" propia: se puede sumar la misma plantilla dos veces en la semana.
    setElegidas((actual) => [...actual, { ...plantilla, clave: crypto.randomUUID() }]);
    setError('');
  }

  function quitar(clave) {
    setElegidas((actual) => actual.filter((p) => p.clave !== clave));
  }

  function subir(indice) {
    if (indice === 0) return;
    setElegidas((actual) => {
      const copia = [...actual];
      [copia[indice - 1], copia[indice]] = [copia[indice], copia[indice - 1]];
      return copia;
    });
  }

  async function guardar() {
    setGuardando(true);
    setError('');
    try {
      const { rutina } = await guardarMiRutina(elegidas.map((p) => p.codigo));
      onGuardada(rutina);
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="picker">
      <div className="picker-heading">
        <h3>Armá tu semana</h3>
        <p>Cada rutina que sumes es un día de entrenamiento. Podés elegir hasta {MAX_DIAS} días.</p>
        {onCancelar && <p className="picker-warning">Al guardar se reemplaza tu rutina actual, con sus checks y pesos.</p>}
      </div>

      <div className="picker-filters">
        <label>
          Nivel
          <select value={nivel} onChange={(e) => setNivel(e.target.value)}>
            {Object.entries(NIVELES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        <label>
          Tipo
          <select value={categoria} onChange={(e) => setCategoria(e.target.value)}>
            <option value="">Todos</option>
            {Object.entries(CATEGORIAS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
      </div>

      <div className="picker-columns">
        <ul className="picker-list" aria-label="Rutinas del catálogo" aria-busy={catalogo.estado === 'cargando'}>
          {catalogo.estado === 'error' && <li className="form-error" role="alert">{catalogo.mensaje}</li>}
          {catalogo.estado === 'listo' && catalogo.lista.length === 0 && (
            <li className="picker-empty">No hay rutinas con esos filtros. Probá con otro nivel o tipo.</li>
          )}
          {catalogo.lista.map((plantilla) => {
            const noEntra = diasElegidos + plantilla.dias.length > MAX_DIAS;
            return (
              <li className="picker-item" key={plantilla.codigo}>
                <div>
                  <strong>{plantilla.nombre}</strong>
                  <small>
                    {CATEGORIAS[plantilla.categoria]} · {contarEjercicios(plantilla)} ejercicios
                    {plantilla.dias.length > 1 && ` · ${plantilla.dias.length} días`}
                  </small>
                </div>
                <button type="button" className="ghost-button" onClick={() => sumar(plantilla)} disabled={noEntra}>
                  + Sumar
                </button>
              </li>
            );
          })}
        </ul>

        <div className="picker-selected">
          <span className="workout-kicker">TU SEMANA · {diasElegidos}/{MAX_DIAS} DÍAS</span>
          {elegidas.length === 0 ? (
            <p className="picker-empty">Todavía no sumaste rutinas.</p>
          ) : (
            <ol>
              {elegidas.map((plantilla, indice) => (
                <li key={plantilla.clave}>
                  <span>{plantilla.nombre}</span>
                  <button type="button" onClick={() => subir(indice)} disabled={indice === 0} aria-label={`Subir ${plantilla.nombre}`}>↑</button>
                  <button type="button" onClick={() => quitar(plantilla.clave)} aria-label={`Quitar ${plantilla.nombre}`}>✕</button>
                </li>
              ))}
            </ol>
          )}
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="primary-button" type="button" onClick={guardar} disabled={elegidas.length === 0 || guardando}>
            {guardando ? 'Guardando…' : 'Guardar mi rutina'}
            <span aria-hidden="true">→</span>
          </button>
          {onCancelar && (
            <button className="ghost-button" type="button" onClick={onCancelar}>Cancelar y volver a mi rutina</button>
          )}
        </div>
      </div>
    </div>
  );
}

export default ElegirRutina;
