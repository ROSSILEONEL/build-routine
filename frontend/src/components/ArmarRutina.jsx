import { useEffect, useRef, useState } from 'react';
import { guardarRutinaPropia } from '../api.js';
import FiguraMuscular from '../armar/FiguraMuscular.jsx';
import {
  ZONAS, aPedido, ajustarReps, conZona, diaNuevo, diasDesdeRutina, ejercicioNuevo, grillaDe, loQueFalta, planInicial,
} from '../armar/armar.js';
import { useFichas } from '../utils/useFichas.js';
import ElegirRutina from './ElegirRutina.jsx';
import { FichaModal } from './FichaEjercicio.jsx';

const MAX_DIAS = 7;
const MAX_EJERCICIOS = 30;
const MAX_SERIES = 20;
const DESCANSOS = ['30 seg', '45 seg', '1 min', '1 min 30 seg', '2 min', '3 min'];
const cantidad = (n, uno, muchos) => `${n} ${n === 1 ? uno : muchos}`;

function Contador({ titulo, nombre, onMenos, onMas, children }) {
  return (
    <div className="armar-contador" role="group" aria-label={`${titulo} de ${nombre}`}>
      <span className="armar-contador-titulo" aria-hidden="true">{titulo}</span>
      <div>
        <button type="button" onClick={onMenos} disabled={!onMenos} aria-label={`Menos ${titulo.toLowerCase()}`}>−</button>
        {children}
        <button type="button" onClick={onMas} disabled={!onMas} aria-label={`Más ${titulo.toLowerCase()}`}>+</button>
      </div>
    </div>
  );
}

// Series, repeticiones y descanso de un ejercicio. onCambiar({ series?, repeticiones?, descanso? })
function Plan({ ejercicio, onCambiar }) {
  const { nombre, series, repeticiones, descanso } = ejercicio;
  const reps = (sentido) => {
    const nuevas = ajustarReps(repeticiones, sentido);
    return nuevas === null ? undefined : () => onCambiar({ repeticiones: nuevas });
  };
  return (
    <div className="armar-plan">
      {/* Algunos del catálogo no llevan series ("10 min" de estiramientos). */}
      {series !== null && (
        <Contador
          titulo="Series"
          nombre={nombre}
          onMenos={series > 1 ? () => onCambiar({ series: series - 1 }) : undefined}
          onMas={series < MAX_SERIES ? () => onCambiar({ series: series + 1 }) : undefined}
        >
          <output>{series}</output>
        </Contador>
      )}
      <Contador titulo="Repeticiones" nombre={nombre} onMenos={reps(-1)} onMas={reps(1)}>
        {/* Texto y no número: también valen "8-12", "30 seg" o "al fallo". */}
        <input
          type="text"
          value={repeticiones}
          maxLength="20"
          size={Math.max(3, repeticiones.length)}
          onChange={(event) => onCambiar({ repeticiones: event.target.value })}
          onFocus={(event) => event.target.select()}
          aria-label={`Repeticiones de ${nombre}`}
        />
      </Contador>
      <label className="armar-contador">
        <span className="armar-contador-titulo">Descanso</span>
        <select value={descanso ?? ''} onChange={(event) => onCambiar({ descanso: event.target.value || null })}>
          <option value="">Sin</option>
          {descanso && !DESCANSOS.includes(descanso) && <option value={descanso}>{descanso}</option>}
          {DESCANSOS.map((opcion) => <option key={opcion} value={opcion}>{opcion}</option>)}
        </select>
      </label>
    </div>
  );
}

function Zonas({ actual, onElegir }) {
  return (
    <div className={`armar-zonas${actual ? ' elegida' : ''}`} role="group" aria-label="Qué vas a entrenar este día">
      {ZONAS.map((zona) => (
        <button key={zona.id} type="button" aria-pressed={zona.id === actual} onClick={() => onElegir(zona.id)}>
          <strong>{zona.nombre}</strong>
          {!actual && <small>{zona.detalle}</small>}
        </button>
      ))}
    </div>
  );
}

// Los ejercicios de un músculo. Agregar es un toque; una vez agregado, se ajustan ahí mismo series y repeticiones.
function ListaDelMusculo({ musculo, ejercicios, lleno, onAgregar, onCambiar, onQuitar, onTecnica, onVolver }) {
  const titulo = useRef(null);
  useEffect(() => {
    titulo.current.focus({ preventScroll: true });
    if (window.matchMedia('(max-width: 900px)').matches) titulo.current.scrollIntoView({ block: 'start' });
  }, [musculo.id]);

  return (
    <div className="armar-lista">
      <div className="armar-lista-titulo">
        <h4 ref={titulo} tabIndex="-1">Ejercicios de {musculo.label.toLowerCase()}</h4>
        <button type="button" className="ghost-button" onClick={onVolver}>← Ver músculos</button>
      </div>
      <ul>
        {musculo.fichas.map((ficha) => {
          const agregado = ejercicios.find((e) => e.codigo === ficha.codigo);
          return (
            <li key={ficha.codigo} className={agregado ? 'agregado' : ''}>
              <div className="armar-fila">
                <div className="armar-fila-nombre">
                  <strong>{ficha.nombre}</strong>
                  <small>{ficha.musculo}</small>
                </div>
                <button type="button" className="armar-tecnica" onClick={() => onTecnica(ficha)} aria-haspopup="dialog" aria-label={`Cómo se hace ${ficha.nombre}`}>
                  Ver
                </button>
                {agregado ? (
                  <button type="button" className="armar-quitar" onClick={() => onQuitar(agregado.clave)} aria-label={`Quitar ${ficha.nombre}`}>Quitar</button>
                ) : (
                  <button type="button" className="armar-agregar" onClick={() => onAgregar(ficha)} disabled={lleno} aria-label={`Agregar ${ficha.nombre}`}>+ Agregar</button>
                )}
              </div>
              {agregado && <Plan ejercicio={agregado} onCambiar={(cambios) => onCambiar(agregado.clave, cambios)} />}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function ResumenDelDia({ dia, numero, puedeQuitar, onNombre, onQuitarDia, onCambiar, onQuitar, onMover }) {
  const series = dia.ejercicios.reduce((total, e) => total + (e.series ?? 0), 0);
  return (
    <aside className="armar-dia" aria-label={`Día ${numero}`}>
      <div className="armar-dia-nombre">
        <label>
          Nombre del día {numero}
          <input type="text" value={dia.nombre} maxLength="60" placeholder="Ej. Tren superior" onChange={(event) => onNombre(event.target.value)} />
        </label>
        {puedeQuitar && <button type="button" className="armar-quitar" onClick={onQuitarDia}>Quitar día</button>}
      </div>
      {dia.ejercicios.length === 0 ? (
        <p className="armar-vacio">
          {dia.zona ? 'Tocá un músculo y agregá ejercicios: van a ir apareciendo acá.' : 'Primero elegí qué vas a entrenar.'}
        </p>
      ) : (
        <>
          <p className="armar-total">{cantidad(dia.ejercicios.length, 'ejercicio', 'ejercicios')} · {cantidad(series, 'serie', 'series')}</p>
          <ol>
            {dia.ejercicios.map((ejercicio, i) => (
              <li key={ejercicio.clave}>
                <div className="armar-fila">
                  <span className="armar-orden" aria-hidden="true">{i + 1}</span>
                  <div className="armar-fila-nombre"><strong>{ejercicio.nombre}</strong></div>
                  <div className="armar-mover">
                    <button type="button" onClick={() => onMover(i, -1)} disabled={i === 0} aria-label={`Subir ${ejercicio.nombre}`}>↑</button>
                    <button type="button" onClick={() => onMover(i, 1)} disabled={i === dia.ejercicios.length - 1} aria-label={`Bajar ${ejercicio.nombre}`}>↓</button>
                    <button type="button" onClick={() => onQuitar(ejercicio.clave)} aria-label={`Quitar ${ejercicio.nombre}`}>✕</button>
                  </div>
                </div>
                <Plan ejercicio={ejercicio} onCambiar={(cambios) => onCambiar(ejercicio.clave, cambios)} />
              </li>
            ))}
          </ol>
        </>
      )}
    </aside>
  );
}

// Arma la rutina a mano: día → zona → músculo → ejercicios. Si ya había rutina, arranca con ella.
function Constructor({ rutina, fichas, goal, onGuardada, onCancelar }) {
  const [dias, setDias] = useState(() => diasDesdeRutina(rutina, fichas));
  const [indice, setIndice] = useState(0);
  const [musculoId, setMusculoId] = useState(null);
  const [tecnica, setTecnica] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  const dia = dias[indice];
  const grilla = dia.zona ? grillaDe(dia.zona, fichas) : [];
  const musculo = grilla.find((m) => m.id === musculoId);
  const total = dias.reduce((suma, d) => suma + d.ejercicios.length, 0);

  function irAlDia(i) {
    setIndice(i);
    setMusculoId(null);
  }

  function cambiarDia(cambio) {
    setError('');
    setDias((actuales) => actuales.map((d, i) => (i === indice ? cambio(d) : d)));
  }
  const cambiarEjercicios = (cambio) => cambiarDia((d) => ({ ...d, ejercicios: cambio(d.ejercicios) }));
  const agregar = (ficha) => cambiarEjercicios((lista) => [...lista, ejercicioNuevo(ficha, planInicial(ficha, lista, goal))]);
  const quitar = (clave) => cambiarEjercicios((lista) => lista.filter((e) => e.clave !== clave));
  const cambiar = (clave, cambios) => cambiarEjercicios((lista) => lista.map((e) => (e.clave === clave ? { ...e, ...cambios } : e)));
  const mover = (i, sentido) => cambiarEjercicios((lista) => {
    const copia = [...lista];
    [copia[i], copia[i + sentido]] = [copia[i + sentido], copia[i]];
    return copia;
  });

  function sumarDia() {
    setError('');
    setDias([...dias, diaNuevo()]);
    irAlDia(dias.length);
  }

  function quitarDia() {
    setError('');
    setDias(dias.filter((_dia, i) => i !== indice));
    irAlDia(Math.max(0, indice - 1));
  }

  async function guardar() {
    const falta = loQueFalta(dias);
    if (falta) {
      if (falta.indice !== indice) irAlDia(falta.indice);
      setError(falta.mensaje);
      return;
    }
    setGuardando(true);
    setError('');
    try {
      const { rutina: nueva } = await guardarRutinaPropia(aPedido(dias));
      onGuardada(nueva);
    } catch (fallo) {
      setError(fallo.message);
      setGuardando(false);
    }
  }

  return (
    <>
      <div className="armar-dias" role="group" aria-label="Días de la rutina">
        {dias.map((d, i) => (
          <button key={d.clave} type="button" aria-pressed={i === indice} onClick={() => irAlDia(i)}>
            <small>Día {i + 1}</small>
            <strong>{d.nombre.trim() || 'Sin definir'}</strong>
          </button>
        ))}
        {dias.length < MAX_DIAS && <button type="button" className="armar-dias-sumar" onClick={sumarDia}>+ Día</button>}
      </div>

      <div className="armar-columnas">
        <div className={`armar-elegir${musculo ? ' con-musculo' : ''}`}>
          <Zonas actual={dia.zona} onElegir={(zona) => cambiarDia((d) => conZona(d, zona))} />
          {dia.zona && (
            <div className="armar-musculos" role="group" aria-label="Músculos">
              {grilla.map((m) => {
                const agregados = dia.ejercicios.filter((e) => m.fichas.some((f) => f.codigo === e.codigo)).length;
                return (
                  <button key={m.id} type="button" aria-pressed={m.id === musculoId} onClick={() => setMusculoId(m.id)}>
                    <FiguraMuscular musculo={m.id} />
                    <strong>{m.label}</strong>
                    <small>{cantidad(m.fichas.length, 'ejercicio', 'ejercicios')}</small>
                    {agregados > 0 && <span className="armar-marca" aria-label={cantidad(agregados, 'agregado', 'agregados')}>{agregados}</span>}
                  </button>
                );
              })}
            </div>
          )}
          {musculo && (
            <ListaDelMusculo
              musculo={musculo}
              ejercicios={dia.ejercicios}
              lleno={dia.ejercicios.length >= MAX_EJERCICIOS}
              onAgregar={agregar}
              onCambiar={cambiar}
              onQuitar={quitar}
              onTecnica={setTecnica}
              onVolver={() => setMusculoId(null)}
            />
          )}
        </div>
        <ResumenDelDia
          dia={dia}
          numero={indice + 1}
          puedeQuitar={dias.length > 1}
          onNombre={(nombre) => cambiarDia((d) => ({ ...d, nombre }))}
          onQuitarDia={quitarDia}
          onCambiar={cambiar}
          onQuitar={quitar}
          onMover={mover}
        />
      </div>

      <div className="armar-guardar">
        {error
          ? <p className="form-error" role="alert">{error}</p>
          : <p>{cantidad(dias.length, 'día', 'días')} · {cantidad(total, 'ejercicio', 'ejercicios')}</p>}
        {onCancelar && <button type="button" className="ghost-button" onClick={onCancelar}>Cancelar</button>}
        <button type="button" className="primary-button" onClick={guardar} disabled={guardando || total === 0}>
          {guardando ? 'Guardando…' : 'Guardar rutina'}
        </button>
      </div>

      {tecnica && <FichaModal key={tecnica.codigo} codigo={tecnica.codigo} nombre={tecnica.nombre} onClose={() => setTecnica(null)} />}
    </>
  );
}

// Las dos formas de cargar la rutina: armarla a mano o elegir una hecha del catálogo.
function ArmarRutina({ rutina, goal, onGuardada, onCancelar }) {
  const [modo, setModo] = useState('armar');
  const { fichas, error } = useFichas();
  return (
    <div className="armar">
      <div className="period-tabs armar-modos" role="group" aria-label="Cómo cargar la rutina">
        <button type="button" className={modo === 'armar' ? 'active' : ''} aria-pressed={modo === 'armar'} onClick={() => setModo('armar')}>Armarla yo</button>
        <button type="button" className={modo === 'elegir' ? 'active' : ''} aria-pressed={modo === 'elegir'} onClick={() => setModo('elegir')}>Elegir una hecha</button>
      </div>
      {modo === 'elegir' && <ElegirRutina goal={goal} onGuardada={onGuardada} onCancelar={onCancelar} />}
      {/* Queda montado (oculto) al mirar el catálogo, para no perder lo que se estaba armando. */}
      <div className="armar-panel" hidden={modo !== 'armar'}>
        {error && <p className="form-error" role="alert">No se pudieron cargar los ejercicios: {error}</p>}
        {!fichas && !error && <p className="privacy-note" role="status">Cargando ejercicios…</p>}
        {fichas && <Constructor rutina={rutina} fichas={fichas} goal={goal} onGuardada={onGuardada} onCancelar={onCancelar} />}
      </div>
    </div>
  );
}

export default ArmarRutina;
