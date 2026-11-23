import { useEffect, useRef, useState } from 'react';
import { obtenerEjercicio } from '../api.js';

// Animación + tips de técnica de un ejercicio. La usan el catálogo (Grupos) y el pop-up de la rutina.
export function FichaEjercicio({ ficha }) {
  const [sinVideo, setSinVideo] = useState(!ficha.video);
  return (
    <div className="ej-ficha">
      {sinVideo ? (
        <div className="ej-video ej-video-vacio">Animación próximamente</div>
      ) : (
        <video
          className="ej-video"
          src={ficha.video}
          autoPlay
          loop
          muted
          playsInline
          preload="metadata"
          aria-label={`Animación del ejercicio ${ficha.nombre}`}
          onError={() => setSinVideo(true)}
        />
      )}
      <div className="ej-tips">
        <span className="ej-musculo">{ficha.musculo}</span>
        <ul>
          {ficha.tips.map((tip) => <li key={tip}>{tip}</li>)}
        </ul>
        <p className="ej-error"><strong>Evitá:</strong> {ficha.errorComun}</p>
      </div>
    </div>
  );
}

// Las fichas no cambian mientras usás la app: guardamos las que ya pedimos para abrirlas al instante.
const fichasCargadas = new Map();

// Pop-up con la técnica de un ejercicio, para verla sin salir de la sesión.
// Usa <dialog> nativo: Esc lo cierra, el foco queda adentro y vuelve al botón que lo abrió.
export function FichaModal({ codigo, nombre, onClose }) {
  const dialogRef = useRef(null);
  const [estado, setEstado] = useState(() => (
    fichasCargadas.has(codigo) ? { ficha: fichasCargadas.get(codigo) } : { cargando: true }
  ));

  // Sin cleanup a propósito: cerrar acá dispararía onClose (y en modo estricto de React, el pop-up
  // se cerraría apenas abre). Al desmontarse, el <dialog> sale del DOM y deja de mostrarse solo.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog.open) dialog.showModal();
  }, []);

  useEffect(() => {
    if (fichasCargadas.has(codigo)) return undefined;
    const control = new AbortController();
    obtenerEjercicio(codigo, control.signal)
      .then((ficha) => {
        fichasCargadas.set(codigo, ficha);
        setEstado({ ficha });
      })
      .catch((error) => {
        if (error.name !== 'AbortError') setEstado({ error: error.message });
      });
    return () => control.abort();
  }, [codigo]);

  return (
    <dialog
      ref={dialogRef}
      className="ficha-modal"
      aria-labelledby="ficha-modal-titulo"
      onClose={onClose}
      // Tocar afuera (el fondo oscuro) también cierra: el click cae en el <dialog> mismo, no en su contenido.
      onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}
    >
      <div className="ficha-modal-cuerpo">
        <div className="ficha-modal-head">
          <div>
            <span className="workout-kicker">CÓMO SE HACE</span>
            <h3 id="ficha-modal-titulo">{estado.ficha?.nombre ?? nombre}</h3>
          </div>
          <button
            type="button"
            className="ficha-modal-cerrar"
            onClick={() => dialogRef.current.close()}
            aria-label="Cerrar"
          >
            ✕
          </button>
        </div>
        {estado.cargando && <p className="ficha-modal-estado" role="status">Cargando la técnica…</p>}
        {estado.error && <p className="ficha-modal-estado" role="alert">No se pudo cargar la técnica: {estado.error}</p>}
        {estado.ficha && <FichaEjercicio ficha={estado.ficha} />}
      </div>
    </dialog>
  );
}
