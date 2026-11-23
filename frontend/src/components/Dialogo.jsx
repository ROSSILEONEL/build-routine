import { useEffect, useId, useRef, useState } from 'react';

// Pop-up de la app sobre <dialog> nativo: Esc lo cierra, el foco queda adentro y vuelve al botón que lo abrió.
// Se muestra al montarse; para cerrarlo, el padre deja de renderizarlo (onClose avisa cuando lo cierra el usuario).
function Dialogo({ kicker, titulo, onClose, className = '', children }) {
  const dialogRef = useRef(null);
  const tituloId = useId();

  // No lo cerramos al desmontar: close() dispararía onClose (y en modo estricto de React, el pop-up
  // se cerraría apenas abre). Al desmontarse, el <dialog> sale del DOM y deja de mostrarse solo.
  // Lo que sí hacemos es devolver el foco a quien lo abrió, porque sacarlo del DOM no lo hace.
  // Se guarda en el primer render, antes de abrir: si se tomara dentro del efecto, en modo estricto
  // la segunda pasada ya vería el foco adentro del pop-up.
  const [quienAbrio] = useState(() => document.activeElement);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog.open) dialog.showModal();
    return () => {
      if (quienAbrio instanceof HTMLElement && quienAbrio.isConnected) quienAbrio.focus();
    };
  }, [quienAbrio]);

  return (
    <dialog
      ref={dialogRef}
      className={`ficha-modal ${className}`.trim()}
      aria-labelledby={tituloId}
      onClose={onClose}
      // Tocar afuera (el fondo oscuro) también cierra: el click cae en el <dialog> mismo, no en su contenido.
      onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}
    >
      <div className="ficha-modal-cuerpo">
        <div className="ficha-modal-head">
          <div>
            <span className="workout-kicker">{kicker}</span>
            <h3 id={tituloId}>{titulo}</h3>
          </div>
          <button type="button" className="ficha-modal-cerrar" onClick={() => dialogRef.current.close()} aria-label="Cerrar">
            ✕
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export default Dialogo;
