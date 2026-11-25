import { useEffect, useMemo, useRef, useState } from 'react';
import {
  adminActualizarEjercicio, adminCrearEjercicio, adminListarEjercicios, adminQuitarVideo, adminSubirVideo,
} from '../api.js';
import { GRUPOS_MUSCULARES, grupoDe } from '../utils/musculos.js';
import { olvidarCatalogo } from './CambiarEjercicio.jsx';
import { olvidarFicha } from './FichaEjercicio.jsx';

// Panel de administración del catálogo de ejercicios: crear fichas, editarlas, subirles el video
// y desactivarlas (no se borran: hay rutinas e historial que las usan). Solo lo ve una cuenta con rol "admin".

const MAX_TIPS = 8;
const MAX_VIDEO_MB = 25;
const TIPOS_VIDEO = ['video/webm', 'video/mp4'];
const VACIO = { nombre: '', musculo: '', tips: '', errorComun: '', codigo: '' };

const sinAcentos = (texto) => texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// Igual que en el backend: "Press de banca (agarre neutro)" → "press-de-banca-agarre-neutro". Solo para mostrarlo.
const aCodigo = (nombre) => sinAcentos(nombre.trim())
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-+|-+$/g, '')
  .slice(0, 60)
  .replace(/-+$/, '');

// Los tips se escriben uno por renglón.
const aLineas = (texto) => texto.split('\n').map((linea) => linea.trim()).filter(Boolean);
const aFormulario = (ficha) => ({
  nombre: ficha.nombre,
  musculo: ficha.musculo,
  tips: ficha.tips.join('\n'),
  errorComun: ficha.errorComun ?? '',
  codigo: ficha.codigo,
});

// aviso: mensaje para mostrar al abrir (al crear un ejercicio, el editor se vuelve a armar ya como edición).
function Editor({ ficha, musculos, aviso, onGuardada, onCancelar, onError }) {
  const nuevo = !ficha;
  const [valores, setValores] = useState(() => (ficha ? aFormulario(ficha) : VACIO));
  const [estado, setEstado] = useState(() => (aviso ? { tipo: 'ok', mensaje: aviso } : { tipo: 'idle' }));
  const [videoEstado, setVideoEstado] = useState({ tipo: 'idle' });

  const tips = aLineas(valores.tips);
  const original = ficha ? aFormulario(ficha) : VACIO;
  const cambiados = ['nombre', 'musculo', 'tips', 'errorComun'].filter((campo) => (
    campo === 'tips' ? tips.join('\n') !== original.tips : valores[campo].trim() !== original[campo]
  ));
  const codigoSugerido = aCodigo(valores.nombre);
  const valido = valores.nombre.trim() && valores.musculo.trim() && tips.length > 0 && tips.length <= MAX_TIPS;

  const cambiar = (campo) => (event) => {
    setValores((actual) => ({ ...actual, [campo]: event.target.value }));
    setEstado({ tipo: 'idle' });
  };

  function avisarCambio(actualizada, creada = false) {
    olvidarFicha(actualizada.codigo);
    olvidarCatalogo();
    onGuardada(actualizada, creada);
  }

  async function guardar(event) {
    event.preventDefault();
    setEstado({ tipo: 'guardando' });
    const datos = {
      nombre: valores.nombre.trim(),
      musculo: valores.musculo.trim(),
      tips,
      errorComun: valores.errorComun.trim(),
    };
    try {
      const guardada = nuevo
        ? await adminCrearEjercicio({ ...datos, codigo: valores.codigo.trim() || undefined })
        : await adminActualizarEjercicio(ficha.codigo, Object.fromEntries(cambiados.map((c) => [c, datos[c]])));
      avisarCambio(guardada, nuevo);
      if (!nuevo) setEstado({ tipo: 'ok', mensaje: 'Cambios guardados ✓' });
    } catch (error) {
      setEstado({ tipo: 'error', mensaje: error.message });
      onError(error);
    }
  }

  async function cambiarActivo() {
    setEstado({ tipo: 'guardando' });
    try {
      avisarCambio(await adminActualizarEjercicio(ficha.codigo, { activo: !ficha.activo }));
      setEstado({ tipo: 'ok', mensaje: ficha.activo ? 'Desactivado: ya no se ofrece para las rutinas.' : 'Activado de nuevo ✓' });
    } catch (error) {
      setEstado({ tipo: 'error', mensaje: error.message });
      onError(error);
    }
  }

  async function subirVideo(event) {
    const archivo = event.target.files?.[0];
    event.target.value = ''; // así se puede volver a elegir el mismo archivo
    if (!archivo) return;
    if (!TIPOS_VIDEO.includes(archivo.type)) {
      setVideoEstado({ tipo: 'error', mensaje: 'Elegí un video WebM o MP4.' });
      return;
    }
    if (archivo.size > MAX_VIDEO_MB * 1024 * 1024) {
      setVideoEstado({ tipo: 'error', mensaje: `El video pesa más de ${MAX_VIDEO_MB} MB. Recortalo o comprimilo.` });
      return;
    }
    setVideoEstado({ tipo: 'subiendo' });
    try {
      avisarCambio(await adminSubirVideo(ficha.codigo, archivo));
      setVideoEstado({ tipo: 'ok', mensaje: 'Video subido ✓' });
    } catch (error) {
      setVideoEstado({ tipo: 'error', mensaje: error.message });
      onError(error);
    }
  }

  async function quitarVideo() {
    setVideoEstado({ tipo: 'subiendo' });
    try {
      avisarCambio(await adminQuitarVideo(ficha.codigo));
      setVideoEstado({ tipo: 'ok', mensaje: 'Video quitado.' });
    } catch (error) {
      setVideoEstado({ tipo: 'error', mensaje: error.message });
      onError(error);
    }
  }

  return (
    <div className="admin-editor">
      <form className="auth-form admin-form" onSubmit={guardar}>
        <div className="admin-editor-head">
          <span className="workout-kicker">{nuevo ? 'NUEVO EJERCICIO' : 'EDITAR EJERCICIO'}</span>
          {!nuevo && !ficha.activo && <span className="admin-badge">Desactivado</span>}
        </div>
        <label>
          Nombre
          <input type="text" value={valores.nombre} onChange={cambiar('nombre')} required maxLength="80" placeholder="Ej. Remo con mancuerna a una mano" />
        </label>
        <label>
          Músculo principal
          <input
            type="text"
            value={valores.musculo}
            onChange={cambiar('musculo')}
            required
            maxLength="60"
            list="admin-musculos"
            placeholder="Ej. Dorsal"
            aria-describedby="admin-musculo-ayuda"
          />
          <datalist id="admin-musculos">
            {musculos.map((m) => <option value={m} key={m} />)}
          </datalist>
        </label>
        <small className="admin-ayuda" id="admin-musculo-ayuda">
          {valores.musculo.trim() && !grupoDe(valores.musculo)
            ? 'No reconozco ese músculo: no va a aparecer como alternativa en "Cambiar ejercicio". Probá con uno de la lista.'
            : 'Nombrá primero el que más trabaja: de ahí sale el grupo para "Cambiar ejercicio".'}
        </small>
        {nuevo ? (
          <label>
            <span>Código <span className="admin-opcional">(opcional, no se puede cambiar después)</span></span>
            <input
              type="text"
              value={valores.codigo}
              onChange={cambiar('codigo')}
              maxLength="60"
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
              title="Minúsculas, números y guiones. Ej: remo-unilateral"
              placeholder={codigoSugerido || 'se arma con el nombre'}
            />
          </label>
        ) : (
          <p className="admin-codigo">Código: <code>{ficha.codigo}</code></p>
        )}
        <label>
          <span>Tips de técnica <span className="admin-opcional">(uno por renglón, hasta {MAX_TIPS})</span></span>
          <textarea
            value={valores.tips}
            onChange={cambiar('tips')}
            rows="4"
            required
            placeholder={'Rodilla y mano apoyadas en el banco.\nLlevá el codo hacia la cadera.'}
            aria-invalid={tips.length > MAX_TIPS}
          />
        </label>
        {tips.length > MAX_TIPS && <p className="form-error">Son {tips.length} tips: dejá hasta {MAX_TIPS}.</p>}
        <label>
          <span>Error común <span className="admin-opcional">(opcional)</span></span>
          <input type="text" value={valores.errorComun} onChange={cambiar('errorComun')} maxLength="200" placeholder="Ej. Girar el torso para subir más peso." />
        </label>
        {estado.tipo === 'error' && <p className="form-error" role="alert">{estado.mensaje}</p>}
        {estado.tipo === 'ok' && <p className="form-success" role="status">{estado.mensaje}</p>}
        <div className="admin-acciones">
          <button
            className="primary-button"
            type="submit"
            disabled={!valido || (!nuevo && cambiados.length === 0) || estado.tipo === 'guardando'}
          >
            {estado.tipo === 'guardando' ? 'Guardando…' : nuevo ? 'Crear ejercicio' : 'Guardar cambios'}
            <span aria-hidden="true">→</span>
          </button>
          {nuevo && <button className="ghost-button" type="button" onClick={onCancelar}>Cancelar</button>}
          {!nuevo && (
            <button className="ghost-button" type="button" onClick={cambiarActivo} disabled={estado.tipo === 'guardando'}>
              {ficha.activo ? 'Desactivar' : 'Activar'}
            </button>
          )}
        </div>
      </form>

      {!nuevo && (
        <div className="admin-video">
          <span className="workout-kicker">ANIMACIÓN</span>
          {ficha.video ? (
            <video
              key={ficha.video}
              className="ej-video"
              src={ficha.video}
              autoPlay
              loop
              muted
              playsInline
              preload="metadata"
              aria-label={`Video actual de ${ficha.nombre}`}
            />
          ) : (
            <div className="ej-video ej-video-vacio">Sin video: se muestra «Animación próximamente»</div>
          )}
          <p className="admin-ayuda">WebM o MP4, hasta {MAX_VIDEO_MB} MB. Corto y en loop, sin sonido (se reproduce silenciado).</p>
          <div className="admin-acciones">
            <label className={`ghost-button admin-subir${videoEstado.tipo === 'subiendo' ? ' disabled' : ''}`}>
              {videoEstado.tipo === 'subiendo' ? 'Subiendo…' : ficha.video ? 'Reemplazar video' : 'Subir video'}
              <input
                type="file"
                accept="video/webm,video/mp4"
                onChange={subirVideo}
                disabled={videoEstado.tipo === 'subiendo'}
                className="visualmente-oculto"
              />
            </label>
            {ficha.video && (
              <button className="ghost-button" type="button" onClick={quitarVideo} disabled={videoEstado.tipo === 'subiendo'}>
                Quitar video
              </button>
            )}
          </div>
          {videoEstado.tipo === 'error' && <p className="form-error" role="alert">{videoEstado.mensaje}</p>}
          {videoEstado.tipo === 'ok' && <p className="form-success" role="status">{videoEstado.mensaje}</p>}
        </div>
      )}
    </div>
  );
}

function AdminEjercicios({ onError }) {
  const [fichas, setFichas] = useState(null);
  const [errorCarga, setErrorCarga] = useState('');
  const [intento, setIntento] = useState(0);
  const [busqueda, setBusqueda] = useState('');
  const [grupo, setGrupo] = useState('todos');
  const [verInactivos, setVerInactivos] = useState(true);
  // Código de la ficha que se está editando, 'nuevo' para el alta, o null.
  const [editando, setEditando] = useState(null);
  const [recienCreado, setRecienCreado] = useState(null);
  const editorRef = useRef(null);

  // En pantallas angostas el editor queda debajo de la lista: al elegir un ejercicio, lo llevamos a la vista.
  useEffect(() => {
    if (editando && window.matchMedia('(max-width: 900px)').matches) {
      editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [editando]);

  useEffect(() => {
    const control = new AbortController();
    setErrorCarga('');
    adminListarEjercicios(control.signal)
      .then(setFichas)
      .catch((error) => {
        if (error.name === 'AbortError') return;
        setErrorCarga(error.message);
        onError(error);
      });
    return () => control.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intento]);

  const musculos = useMemo(
    () => [...new Set((fichas ?? []).map((f) => f.musculo))].sort((a, b) => a.localeCompare(b, 'es')),
    [fichas],
  );

  const visibles = useMemo(() => {
    const texto = sinAcentos(busqueda.trim());
    return (fichas ?? [])
      .filter((f) => verInactivos || f.activo)
      .filter((f) => grupo === 'todos' || (grupo === 'otros' ? !grupoDe(f.musculo) : grupoDe(f.musculo) === grupo))
      .filter((f) => !texto || sinAcentos(`${f.nombre} ${f.musculo} ${f.codigo}`).includes(texto))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  }, [fichas, busqueda, grupo, verInactivos]);

  const sinGrupo = (fichas ?? []).filter((f) => !grupoDe(f.musculo)).length;
  const fichaEditada = fichas?.find((f) => f.codigo === editando) ?? null;
  const total = fichas?.length ?? 0;
  const inactivos = (fichas ?? []).filter((f) => !f.activo).length;

  function guardada(ficha, creada) {
    setRecienCreado(creada ? ficha.codigo : null);
    setFichas((actual) => {
      const existe = actual.some((f) => f.codigo === ficha.codigo);
      return existe ? actual.map((f) => (f.codigo === ficha.codigo ? ficha : f)) : [...actual, ficha];
    });
    setEditando(ficha.codigo);
  }

  return (
    <section className="admin-section" id="admin" aria-labelledby="admin-titulo">
      <div className="section-heading">
        <div>
          <p className="eyebrow">ADMINISTRACIÓN</p>
          <h2 id="admin-titulo">Catálogo de ejercicios</h2>
        </div>
        <button className="ghost-button" type="button" onClick={() => setEditando('nuevo')} disabled={!fichas}>
          + Nuevo ejercicio
        </button>
      </div>

      {errorCarga && (
        <div className="storage-notice" role="alert">
          No se pudo cargar el catálogo: {errorCarga}{' '}
          <button className="ghost-button" type="button" onClick={() => setIntento((n) => n + 1)}>Reintentar</button>
        </div>
      )}
      {!fichas && !errorCarga && <p className="privacy-note" role="status">Cargando el catálogo…</p>}

      {fichas && (
        <div className="admin-layout">
          <div className="admin-lista-panel">
            <div className="auth-form admin-filtros">
              <label>
                Buscar
                <input type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Nombre, músculo o código" />
              </label>
              <div className="form-row">
                <label>
                  Grupo
                  <select value={grupo} onChange={(e) => setGrupo(e.target.value)}>
                    <option value="todos">Todos</option>
                    {GRUPOS_MUSCULARES.map((g) => <option value={g.id} key={g.id}>{g.label}</option>)}
                    {sinGrupo > 0 && <option value="otros">Sin grupo ({sinGrupo})</option>}
                  </select>
                </label>
                <label className="admin-check">
                  <input type="checkbox" checked={verInactivos} onChange={(e) => setVerInactivos(e.target.checked)} />
                  Ver desactivados
                </label>
              </div>
            </div>
            <p className="admin-conteo" role="status">
              {visibles.length} de {total} ejercicios
              {inactivos > 0 && ` · ${inactivos} ${inactivos === 1 ? 'desactivado' : 'desactivados'}`}
            </p>
            <ul className="admin-lista">
              {visibles.map((f) => (
                <li key={f.codigo}>
                  <button
                    type="button"
                    className={`admin-item${editando === f.codigo ? ' selected' : ''}${f.activo ? '' : ' inactivo'}`}
                    onClick={() => { setEditando(f.codigo); setRecienCreado(null); }}
                    aria-pressed={editando === f.codigo}
                  >
                    <span className="admin-item-copy">
                      <strong>{f.nombre}</strong>
                      <small>{f.musculo}</small>
                    </span>
                    <span className="admin-item-tags">
                      {!f.video && <span className="admin-tag">sin video</span>}
                      {!f.activo && <span className="admin-tag admin-tag-off">desactivado</span>}
                    </span>
                  </button>
                </li>
              ))}
              {visibles.length === 0 && <li className="admin-vacio">No hay ejercicios con esos filtros.</li>}
            </ul>
          </div>

          <div className="admin-editor-lugar" ref={editorRef}>
            {editando === 'nuevo' && (
              <Editor key="nuevo" ficha={null} musculos={musculos} onGuardada={guardada} onCancelar={() => setEditando(null)} onError={onError} />
            )}
            {fichaEditada && (
              <Editor
                key={fichaEditada.codigo}
                ficha={fichaEditada}
                musculos={musculos}
                aviso={recienCreado === fichaEditada.codigo ? 'Ejercicio creado ✓ Ahora podés subirle el video.' : null}
                onGuardada={guardada}
                onError={onError}
              />
            )}
            {!editando && (
              <div className="admin-editor admin-editor-vacio">
                <p>Elegí un ejercicio de la lista para editarlo, o creá uno nuevo.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

export default AdminEjercicios;
