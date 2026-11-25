import { useEffect, useState } from 'react';
import { obtenerEjercicio } from '../api.js';
import Dialogo from './Dialogo.jsx';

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

// El panel de admin la llama al editar una ficha, para que el pop-up muestre la versión nueva.
export function olvidarFicha(codigo) {
  fichasCargadas.delete(codigo);
}

// Pop-up con la técnica de un ejercicio, para verla sin salir de la sesión.
export function FichaModal({ codigo, nombre, onClose }) {
  const [estado, setEstado] = useState(() => (
    fichasCargadas.has(codigo) ? { ficha: fichasCargadas.get(codigo) } : { cargando: true }
  ));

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
    <Dialogo kicker="CÓMO SE HACE" titulo={estado.ficha?.nombre ?? nombre} onClose={onClose}>
      {estado.cargando && <p className="ficha-modal-estado" role="status">Cargando la técnica…</p>}
      {estado.error && <p className="ficha-modal-estado" role="alert">No se pudo cargar la técnica: {estado.error}</p>}
      {estado.ficha && <FichaEjercicio ficha={estado.ficha} />}
    </Dialogo>
  );
}
