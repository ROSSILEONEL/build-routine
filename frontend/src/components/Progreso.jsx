import { useEffect, useState } from 'react';
import { obtenerResumen } from '../api.js';
import { MAX_REPS_1RM, formatoKg } from '../utils/fuerza.js';

const PERIODOS = [
  { dias: 7, label: '7 días' },
  { dias: 30, label: '30 días' },
  { dias: 90, label: '90 días' },
];

const formatoFecha = new Intl.DateTimeFormat('es-AR', { weekday: 'short', day: 'numeric', month: 'short' });
// Volumen: "12.450 kg", o "1,2 t" cuando pasa de 10 toneladas, para que entre en la tarjeta.
const formatoVolumen = (kg) => (kg >= 10000
  ? `${new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 }).format(kg / 1000)} t`
  : formatoKg(kg));

// Mini gráfico de línea con la evolución del peso. Con un solo registro dibuja un punto.
function Sparkline({ serie }) {
  const ancho = 96;
  const alto = 28;
  const pesos = serie.map((punto) => punto.pesoKg);
  const min = Math.min(...pesos);
  const rango = Math.max(...pesos) - min || 1;
  const puntos = pesos.map((peso, i) => [
    serie.length === 1 ? ancho / 2 : (i / (serie.length - 1)) * ancho,
    alto - 3 - ((peso - min) / rango) * (alto - 6),
  ]);
  const [ultimoX, ultimoY] = puntos.at(-1);
  return (
    <svg className="sparkline" viewBox={`0 0 ${ancho} ${alto}`} aria-hidden="true">
      {puntos.length > 1 && <polyline points={puntos.map((p) => p.join(',')).join(' ')} />}
      <circle cx={ultimoX} cy={ultimoY} r="3" />
    </svg>
  );
}

// Qué decir del 1RM de un ejercicio. Si hay volumen pero no 1RM, las reps están cargadas
// pero todas las series pasan de MAX_REPS_1RM: no es que falten datos.
function textoFuerza(ejercicio) {
  if (ejercicio.rmEstimado !== null) return `1RM est. ${formatoKg(ejercicio.rmEstimado)}`;
  if (ejercicio.volumenKg > 0) return `Sin 1RM: con más de ${MAX_REPS_1RM} reps no se estima`;
  return 'Cargá las reps para estimar tu 1RM';
}

function Diferencia({ primero, ultimo }) {
  const diferencia = ultimo - primero;
  if (diferencia === 0) return <span className="delta">=</span>;
  const signo = diferencia > 0 ? '+' : '−';
  return (
    <span className={`delta ${diferencia > 0 ? 'up' : 'down'}`}>
      {signo}{formatoKg(Math.abs(diferencia))}
    </span>
  );
}

// Resumen del historial: sesiones del período, evolución del peso por ejercicio y últimas sesiones.
// "version" cambia cada vez que se termina una sesión, para volver a pedir los datos.
function Progreso({ version, onError }) {
  const [dias, setDias] = useState(7);
  const [datos, setDatos] = useState({ estado: 'cargando' });

  useEffect(() => {
    const control = new AbortController();
    setDatos((actual) => ({ ...actual, estado: 'cargando' }));
    obtenerResumen(dias, control.signal)
      .then((resumen) => setDatos({ estado: 'listo', resumen }))
      .catch((error) => {
        if (error.name === 'AbortError') return;
        setDatos({ estado: 'error', mensaje: error.message });
        onError?.(error);
      });
    return () => control.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dias, version]);

  const { resumen } = datos;
  const conPeso = resumen?.progreso ?? [];

  return (
    <section className="progress-section" id="progreso" aria-labelledby="progreso-titulo">
      <div className="section-heading">
        <div>
          <p className="eyebrow">TU HISTORIAL</p>
          <h2 id="progreso-titulo">Progreso</h2>
        </div>
        <div className="period-tabs" role="tablist" aria-label="Período">
          {PERIODOS.map((periodo) => (
            <button
              key={periodo.dias}
              type="button"
              role="tab"
              aria-selected={dias === periodo.dias}
              className={dias === periodo.dias ? 'active' : ''}
              onClick={() => setDias(periodo.dias)}
            >
              {periodo.label}
            </button>
          ))}
        </div>
      </div>

      {datos.estado === 'error' && <p className="storage-notice" role="alert">{datos.mensaje}</p>}

      {resumen && (
        <div className="progress-body" aria-busy={datos.estado === 'cargando'}>
          <div className="progress-stats">
            <article className="summary-card">
              <span className="summary-icon" aria-hidden="true">◷</span>
              <div><strong>{resumen.sesiones}</strong><p>Sesiones en {dias} días</p></div>
            </article>
            <article className="summary-card">
              <span className="summary-icon" aria-hidden="true">✓</span>
              <div><strong>{resumen.ejerciciosCompletados}</strong><p>Ejercicios hechos</p></div>
            </article>
            <article className="summary-card">
              <span className="summary-icon" aria-hidden="true">Σ</span>
              <div><strong>{formatoVolumen(resumen.volumenKg)}</strong><p>Volumen total</p></div>
            </article>
            <article className="summary-card">
              <span className="summary-icon" aria-hidden="true">↗</span>
              <div>
                <strong>{conPeso.filter((e) => e.ultimo > e.primero).length}<span>/{conPeso.length}</span></strong>
                <p>Ejercicios con más peso</p>
              </div>
            </article>
          </div>

          {resumen.sesiones === 0 ? (
            <p className="progress-empty">
              Todavía no terminaste sesiones en este período. Marcá tus ejercicios, anotá el peso y apretá
              <strong> Terminar sesión</strong>: acá vas a ver tu evolución.
            </p>
          ) : (
            <div className="progress-columns">
              <div className="progress-panel">
                <span className="workout-kicker">EVOLUCIÓN DEL PESO Y 1RM</span>
                {conPeso.length === 0 ? (
                  <p className="progress-empty">Anotá el peso en tus ejercicios para ver cómo evoluciona.</p>
                ) : (
                  <ul className="progress-list">
                    {conPeso.map((ejercicio) => (
                      <li key={ejercicio.clave}>
                        <div className="progress-name">
                          <strong>{ejercicio.nombre}</strong>
                          <small>
                            {ejercicio.registros} {ejercicio.registros === 1 ? 'registro' : 'registros'} · máx. {formatoKg(ejercicio.maximo)}
                          </small>
                          <small className="progress-strength">
                            {textoFuerza(ejercicio)}
                            {ejercicio.volumenKg > 0 && ` · vol. ${formatoVolumen(ejercicio.volumenKg)}`}
                          </small>
                        </div>
                        <Sparkline serie={ejercicio.serie} />
                        <div className="progress-weight">
                          <strong>{formatoKg(ejercicio.ultimo)}</strong>
                          <Diferencia primero={ejercicio.primero} ultimo={ejercicio.ultimo} />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="progress-panel">
                <span className="workout-kicker">ÚLTIMAS SESIONES</span>
                <ul className="history-list">
                  {resumen.historial.map((sesion) => (
                    <li key={sesion.id}>
                      <span>{formatoFecha.format(new Date(sesion.fecha))}</span>
                      <strong>{sesion.diaNombre}</strong>
                      <small>
                        {sesion.completados}/{sesion.total}
                        {sesion.volumenKg > 0 && <em> · {formatoVolumen(sesion.volumenKg)}</em>}
                      </small>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export default Progreso;
