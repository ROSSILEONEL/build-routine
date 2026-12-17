import { useEffect, useRef, useState } from 'react';
import { obtenerCalendario } from '../api.js';
import Personaje from '../constancia/Personaje.jsx';
import {
  ESTADOS, NIVELES, ejerciciosPorDia, estadoDe, intensidad, mesActual, nivelDe, semanasDelAnio,
} from '../constancia/constancia.js';
import { fechaLocal } from '../desafio/desafios.js';

const aFecha = (texto) => new Date(`${texto}T12:00:00`);
const formatoMes = new Intl.DateTimeFormat('es-AR', { month: 'long' });
const formatoMesCorto = new Intl.DateTimeFormat('es-AR', { month: 'short' });
const formatoDia = new Intl.DateTimeFormat('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });
const enDias = (n) => (n === 1 ? '1 día' : `${n} días`);

function textoDelDia(fecha, ejercicios) {
  const hecho = ejercicios ? `${ejercicios} ${ejercicios === 1 ? 'ejercicio' : 'ejercicios'}` : 'sin entrenar';
  return `${formatoDia.format(aFecha(fecha))}: ${hecho}`;
}

function Mes({ hoy, porDia, entrenados }) {
  const { vacios, dias } = mesActual(hoy);
  return (
    <div className="constancia-mes">
      <div className="constancia-titulo">
        <h3>{formatoMes.format(aFecha(hoy))} <span>{hoy.slice(0, 4)}</span></h3>
        <p><strong>{entrenados}</strong> {entrenados === 1 ? 'día entrenado' : 'días entrenados'}</p>
      </div>
      <div className="constancia-mes-semana" aria-hidden="true">
        {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((letra, i) => <span key={i}>{letra}</span>)}
      </div>
      <ol className="constancia-mes-dias">
        {dias.map((fecha, i) => (
          <li
            key={fecha}
            data-tono={intensidad(porDia.get(fecha))}
            data-futuro={fecha > hoy || undefined}
            aria-current={fecha === hoy ? 'date' : undefined}
            aria-label={fecha > hoy ? formatoDia.format(aFecha(fecha)) : textoDelDia(fecha, porDia.get(fecha))}
            title={fecha > hoy ? undefined : textoDelDia(fecha, porDia.get(fecha))}
            style={i === 0 ? { gridColumnStart: vacios + 1 } : undefined}
          >
            {i + 1}
          </li>
        ))}
      </ol>
    </div>
  );
}

// Nombre del mes sobre la primera semana que lo muestra. El primero se saltea si el siguiente le queda pegado.
function etiquetasDeMes(semanas) {
  const meses = semanas.map((semana) => semana.find(Boolean).slice(0, 7));
  return meses.map((mes, i) => {
    if (mes === meses[i - 1]) return '';
    if (i === 0 && meses[2] !== mes) return '';
    return formatoMesCorto.format(aFecha(`${mes}-01`));
  });
}

function Anio({ hoy, porDia }) {
  const semanas = semanasDelAnio(hoy);
  const etiquetas = etiquetasDeMes(semanas);
  const caja = useRef(null);
  // En pantallas angostas la grilla se desliza: arranca mostrando lo más nuevo.
  useEffect(() => { caja.current.scrollLeft = caja.current.scrollWidth; }, []);

  return (
    <div className="constancia-anio">
      <div className="constancia-titulo">
        <h3>Últimos 12 meses</h3>
        <p><strong>{porDia.size}</strong> {porDia.size === 1 ? 'día entrenado' : 'días entrenados'}</p>
      </div>
      <div className="constancia-grilla">
        <div className="constancia-grilla-dias" aria-hidden="true"><span>Lun</span><span>Mié</span><span>Vie</span></div>
        {/* tabIndex: para poder deslizarla con las flechas del teclado. */}
        <div
          className="constancia-scroll"
          ref={caja}
          tabIndex="0"
          role="img"
          aria-label={`Grilla de actividad: entrenaste ${enDias(porDia.size)} en los últimos 12 meses.`}
        >
          <div className="constancia-semanas">
            {semanas.map((semana, i) => (
              <div className="constancia-semana" key={i}>
                <span className="constancia-semana-mes">{etiquetas[i]}</span>
                {semana.map((fecha, j) => (fecha
                  ? <i key={j} data-tono={intensidad(porDia.get(fecha))} title={textoDelDia(fecha, porDia.get(fecha))} />
                  : <i key={j} />))}
              </div>
            ))}
          </div>
        </div>
      </div>
      <p className="constancia-leyenda" aria-hidden="true">
        Menos {[0, 1, 2, 3, 4].map((tono) => <i key={tono} data-tono={tono} />)} Más
      </p>
    </div>
  );
}

function Nivel({ diasDelAnio, diasDelMes, mes }) {
  const { nivel, siguiente, faltan, avance } = nivelDe(diasDelAnio);
  const estado = estadoDe(diasDelMes);
  return (
    <div className="constancia-nivel">
      <Personaje
        key={nivel.id}
        className="constancia-personaje"
        nivel={nivel.id}
        estado={estado.id}
        titulo={`Tu personaje: ${nivel.nombre}, ${estado.nombre.toLowerCase()}`}
      />
      <div className="constancia-nivel-copy">
        <small>Nivel {NIVELES.indexOf(nivel) + 1} de {NIVELES.length}</small>
        <h3>{nivel.nombre}</h3>
        <div className="constancia-barra"><span style={{ width: `${avance * 100}%` }} /></div>
        <p>
          {siguiente
            ? <>Te {faltan === 1 ? 'falta' : 'faltan'} <strong>{enDias(faltan)}</strong> para {siguiente.nombre}.</>
            : 'Llegaste al nivel más alto.'}
        </p>
        <p className="constancia-estado" data-estado={estado.id}>
          <strong>{estado.nombre} en {mes}</strong>
          <span className="constancia-estado-pasos" aria-hidden="true">
            {ESTADOS.slice(1).map((paso) => <i key={paso.id} data-listo={diasDelMes >= paso.desde || undefined} />)}
          </span>
          <span className="constancia-estado-texto">{estado.texto}</span>
        </p>
      </div>
    </div>
  );
}

function Evolucion({ diasDelAnio }) {
  return (
    <ol className="constancia-evolucion" aria-label="Niveles del personaje">
      {NIVELES.map((nivel) => {
        const listo = diasDelAnio >= nivel.desde;
        return (
          <li key={nivel.id} data-listo={listo || undefined}>
            <Personaje nivel={nivel.id} />
            <strong>{nivel.nombre}</strong>
            <small>{nivel.desde === 0 ? 'Inicio' : enDias(nivel.desde)}</small>
            {!listo && <span className="constancia-oculto">(por desbloquear)</span>}
          </li>
        );
      })}
    </ol>
  );
}

// Lo primero del inicio: el personaje, el mes actual y la grilla del año.
// "version" cambia cada vez que se termina una sesión; "desafiosHechos" son las fechas de los desafíos cumplidos.
function Constancia({ version, desafiosHechos, onError }) {
  const [sesiones, setSesiones] = useState(null);
  const [error, setError] = useState('');
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    const control = new AbortController();
    obtenerCalendario(control.signal)
      .then((datos) => { setSesiones(datos.sesiones); setError(''); })
      .catch((fallo) => {
        if (fallo.name === 'AbortError') return;
        setError(fallo.message);
        onError?.(fallo);
      });
    return () => control.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version, intento]);

  const hoy = fechaLocal();
  const porDia = sesiones && ejerciciosPorDia(sesiones, desafiosHechos, hoy);
  const diasDelMes = porDia ? [...porDia.keys()].filter((fecha) => fecha.startsWith(hoy.slice(0, 7))).length : 0;

  return (
    <section className="constancia" id="constancia" aria-labelledby="constancia-titulo" aria-busy={!porDia && !error}>
      <h2 id="constancia-titulo" className="constancia-oculto">Tu constancia</h2>
      {error && (
        <div className="storage-notice" role="alert">
          {error}{' '}
          <button className="ghost-button" type="button" onClick={() => setIntento((n) => n + 1)}>Reintentar</button>
        </div>
      )}
      {porDia && (
        <>
          <div className="constancia-arriba">
            <Nivel diasDelAnio={porDia.size} diasDelMes={diasDelMes} mes={formatoMes.format(aFecha(hoy))} />
            <Mes hoy={hoy} porDia={porDia} entrenados={diasDelMes} />
          </div>
          <Anio hoy={hoy} porDia={porDia} />
          <Evolucion diasDelAnio={porDia.size} />
        </>
      )}
    </section>
  );
}

export default Constancia;
