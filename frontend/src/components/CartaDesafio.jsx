import { useEffect, useRef, useState } from 'react';
import { obtenerEjercicio } from '../api.js';
import { esSuperserie } from '../desafio/desafios.js';

// Los videos salen de las fichas del catálogo. Si una no carga, la carta se ve igual, sin ese video.
function useFichas(ejercicios) {
  const [fichas, setFichas] = useState({});
  useEffect(() => {
    const control = new AbortController();
    for (const { codigo } of ejercicios) {
      obtenerEjercicio(codigo, control.signal)
        .then((ficha) => setFichas((actual) => ({ ...actual, [codigo]: ficha })))
        .catch(() => { /* sin video */ });
    }
    return () => control.abort();
  }, [ejercicios]);
  return fichas;
}

// La carta del día, de frente. El brillo holográfico y la inclinación siguen al dedo o al mouse.
function CartaDesafio({ desafio, entrando, onTecnica }) {
  const ref = useRef(null);
  const [terminoDeEntrar, setTerminoDeEntrar] = useState(false);
  const fichas = useFichas(desafio.ejercicios);
  const superserie = esSuperserie(desafio);

  function inclinar(event) {
    const { left, top, width, height } = ref.current.parentElement.getBoundingClientRect();
    const entre0y1 = (v) => Math.min(1, Math.max(0, v));
    ref.current.style.setProperty('--x', entre0y1((event.clientX - left) / width));
    ref.current.style.setProperty('--y', entre0y1((event.clientY - top) / height));
    ref.current.classList.add('tocada');
  }

  return (
    <div className="carta-lugar" onPointerMove={inclinar} onPointerLeave={() => ref.current.classList.remove('tocada')}>
      <article
        className={`carta${entrando && !terminoDeEntrar ? ' carta-entra' : ''}`}
        ref={ref}
        onAnimationEnd={(event) => event.animationName === 'carta-entra' && setTerminoDeEntrar(true)}
        aria-label={`${desafio.titulo}, la carta del día`}
      >
        <div className="carta-cuerpo">
          <header className="carta-cabeza">
            <h3>{desafio.titulo}</h3>
            <span className="carta-tipo">{superserie ? 'Superserie' : 'Serie'}</span>
          </header>
          <div className="carta-arte">
            {desafio.ejercicios.map(({ codigo, nombre }) => (
              <div key={codigo}>
                {fichas[codigo]?.video && (
                  <video src={fichas[codigo].video} autoPlay loop muted playsInline aria-label={`Animación de ${nombre}`} />
                )}
              </div>
            ))}
          </div>
          <ol className="carta-ejercicios">
            {desafio.ejercicios.map(({ codigo, nombre, cantidad }, i) => (
              <li key={codigo}>
                <button
                  type="button"
                  onClick={() => onTecnica({ codigo, nombre })}
                  aria-haspopup="dialog"
                  aria-label={`${nombre}, ${cantidad}. Ver la técnica`}
                >
                  {superserie && <span className="carta-letra" aria-hidden="true">{'ABC'[i]}</span>}
                  <span className="carta-nombre">{nombre}</span>
                  <strong>{cantidad}</strong>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10-6.5z" /></svg>
                </button>
              </li>
            ))}
          </ol>
          <dl className="carta-datos">
            <div><dt>Rondas</dt><dd>{desafio.rondas}</dd></div>
            <div><dt>Descanso</dt><dd>{desafio.descanso} s</dd></div>
            <div><dt>Equipo</dt><dd>{desafio.equipo}</dd></div>
          </dl>
          <footer className="carta-pie">
            <p>{desafio.remate}</p>
            <span>{desafio.numero}/{desafio.total}</span>
          </footer>
        </div>
        <div className="carta-holo" aria-hidden="true" />
        <div className="carta-brillo" aria-hidden="true" />
      </article>
    </div>
  );
}

export default CartaDesafio;
