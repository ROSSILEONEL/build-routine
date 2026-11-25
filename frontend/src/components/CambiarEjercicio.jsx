import { useEffect, useState } from 'react';
import { obtenerEjercicios } from '../api.js';
import { alternativas, GRUPOS_MUSCULARES, grupoDe } from '../utils/musculos.js';
import Dialogo from './Dialogo.jsx';

// El catálogo de fichas no cambia mientras usás la app: lo pedimos una vez.
let catalogo = null;

// El panel de admin la llama al cambiar el catálogo, para que la próxima vez se vuelva a pedir.
export function olvidarCatalogo() {
  catalogo = null;
}

// Pop-up para cambiar un ejercicio de la rutina por otro del catálogo
// (la máquina está ocupada, molesta una lesión...). Propone primero los del mismo grupo muscular.
// onElegir(codigo) devuelve una promesa: el pop-up espera la respuesta y muestra el error si falla.
function CambiarEjercicio({ ejercicio, onElegir, onClose }) {
  const [fichas, setFichas] = useState(catalogo);
  const [errorCarga, setErrorCarga] = useState('');
  const [grupo, setGrupo] = useState(null);
  const [guardando, setGuardando] = useState(null);
  const [errorGuardado, setErrorGuardado] = useState('');

  useEffect(() => {
    if (catalogo) return undefined;
    const control = new AbortController();
    obtenerEjercicios(control.signal)
      .then((lista) => {
        catalogo = lista;
        setFichas(lista);
      })
      .catch((error) => {
        if (error.name !== 'AbortError') setErrorCarga(error.message);
      });
    return () => control.abort();
  }, []);

  const actual = fichas?.find((ficha) => ficha.codigo === ejercicio.ejercicioId) ?? null;
  const grupoActual = grupo ?? grupoDe(actual?.musculo) ?? GRUPOS_MUSCULARES[0].id;
  const opciones = fichas ? alternativas(fichas, actual ?? { codigo: ejercicio.ejercicioId }, grupoActual) : [];
  const original = ejercicio.reemplazaA;
  const perdeSeries = (ejercicio.seriesHechas ?? []).some((serie) => serie.pesoKg !== null || serie.reps !== null);

  async function elegir(codigo) {
    setGuardando(codigo);
    setErrorGuardado('');
    try {
      await onElegir(codigo);
    } catch (error) {
      setErrorGuardado(error.message);
      setGuardando(null);
    }
  }

  return (
    <Dialogo kicker="CAMBIAR EJERCICIO" titulo={ejercicio.nombre} onClose={onClose} className="swap-modal">
      <p className="swap-help">
        Se mantiene el plan ({[ejercicio.series && `${ejercicio.series} series`, ejercicio.repeticiones && `${ejercicio.repeticiones} reps`].filter(Boolean).join(' · ') || 'series y reps'}).
        {perdeSeries && <strong> Las series que cargaste en este ejercicio se borran.</strong>}
      </p>

      {original?.ejercicioId && (
        <button
          type="button"
          className="swap-original"
          onClick={() => elegir(original.ejercicioId)}
          disabled={guardando !== null}
        >
          <span>↺ Volver al del plan</span>
          <strong>{original.nombre}</strong>
        </button>
      )}

      <div className="swap-groups" role="group" aria-label="Grupo muscular">
        {GRUPOS_MUSCULARES.map((g) => (
          <button
            key={g.id}
            type="button"
            className="swap-chip"
            aria-pressed={g.id === grupoActual}
            onClick={() => setGrupo(g.id)}
          >
            {g.label}
          </button>
        ))}
      </div>

      {errorGuardado && <p className="ficha-modal-estado swap-error" role="alert">No se pudo cambiar: {errorGuardado}</p>}
      {errorCarga && <p className="ficha-modal-estado" role="alert">No se pudo cargar el catálogo: {errorCarga}</p>}
      {!fichas && !errorCarga && <p className="ficha-modal-estado" role="status">Cargando ejercicios…</p>}

      {fichas && (
        opciones.length === 0 ? (
          <p className="ficha-modal-estado">No hay otros ejercicios de este grupo en el catálogo.</p>
        ) : (
          <ul className="swap-list">
            {opciones.map((ficha) => (
              <li key={ficha.codigo}>
                <button type="button" onClick={() => elegir(ficha.codigo)} disabled={guardando !== null}>
                  <span className="swap-name">{ficha.nombre}</span>
                  <span className="swap-muscle">
                    {ficha.musculo}
                    {actual && ficha.musculo === actual.musculo && <em> · mismo músculo</em>}
                  </span>
                  <span className="swap-go" aria-hidden="true">{guardando === ficha.codigo ? '…' : '→'}</span>
                </button>
              </li>
            ))}
          </ul>
        )
      )}
    </Dialogo>
  );
}

export default CambiarEjercicio;
