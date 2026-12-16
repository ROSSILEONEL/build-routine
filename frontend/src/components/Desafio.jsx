import { useEffect, useMemo, useRef, useState } from 'react';
import { calcularRacha, desafioDe, esSuperserie, fechaLocal, textoParaCompartir } from '../desafio/desafios.js';
import { cargarFuente, dibujarDorso, dibujarSobre } from '../desafio/dibujos.js';
import CartaDesafio from './CartaDesafio.jsx';
import { FichaModal } from './FichaEjercicio.jsx';

// El link que se comparte es siempre el de la versión online: el de tu compu no le sirve a nadie más.
const LINK_PUBLICO = 'https://rossileonel.github.io/build-routine/';

const AYUDA = {
  cargando: 'Preparando el sobre…',
  cerrado: 'Deslizá para rasgarlo, o tocalo',
  simple: 'La carta de hoy está adentro',
  rasgando: 'Dale, hasta el final',
  dorso: 'Tocá la carta para darla vuelta',
};
const BOTON = { cerrado: 'Abrir el sobre', simple: 'Abrir el sobre', dorso: 'Dar vuelta la carta' };

const textoRacha = (dias) => (dias === 1 ? '1 día de racha' : `${dias} días de racha`);

// El dibujo del sobre como imagen fija: en el inicio y cuando no se puede animar.
function SobreQuieto({ fecha, className }) {
  const ref = useRef(null);
  useEffect(() => {
    let vigente = true;
    cargarFuente().then(() => {
      if (!vigente) return;
      const dibujo = dibujarSobre(fecha);
      ref.current.width = dibujo.width;
      ref.current.height = dibujo.height;
      ref.current.getContext('2d').drawImage(dibujo, 0, 0);
    });
    return () => { vigente = false; };
  }, [fecha]);
  return <canvas ref={ref} className={className} aria-hidden="true" />;
}

// Monta la escena 3D del sobre y la destruye al salir. Si no se puede animar, la fase pasa a "simple".
function EscenaSobre({ fecha, tipo, marcoRef, escenaRef, onFase }) {
  const ref = useRef(null);
  const onFaseRef = useRef(onFase);
  useEffect(() => { onFaseRef.current = onFase; });

  useEffect(() => {
    const avisar = (fase) => onFaseRef.current(fase);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      avisar('simple');
      return undefined;
    }
    let vigente = true;
    let escena = null;
    Promise.all([import('../desafio/escena.js'), cargarFuente()])
      .then(([{ crearEscena }]) => {
        if (!vigente) return;
        escena = crearEscena({
          contenedor: ref.current,
          marco: marcoRef.current,
          dibujoSobre: dibujarSobre(fecha),
          dibujoDorso: dibujarDorso(tipo),
          tipo,
          onFase: avisar,
        });
        escenaRef.current = escena;
        avisar('cerrado');
      })
      // Sin WebGL (o no se pudo bajar la animación): el sobre se abre igual, sin 3D.
      .catch(() => { if (vigente) avisar('simple'); });
    return () => {
      vigente = false;
      escena?.destruir();
      escenaRef.current = null;
    };
  }, [fecha, tipo, marcoRef, escenaRef]);

  return <div className="desafio-fondo" ref={ref} />;
}

// Pantalla completa con el sobre del día. fecha: la carta que se abre. registro y onAnotar: ver desafio/registro.js.
function Desafio({ fecha, registro, onAnotar, onClose }) {
  const dialogRef = useRef(null);
  const marcoRef = useRef(null);
  const escenaRef = useRef(null);
  const desafio = useMemo(() => desafioDe(fecha), [fecha]);
  const tipo = esSuperserie(desafio) ? 'superserie' : 'serie';
  // Si ya la abriste se ve directo, con la opción de repetir la apertura.
  const [fase, setFase] = useState(() => (registro.abiertas.includes(fecha) ? 'revelada' : 'cargando'));
  const [apertura, setApertura] = useState(() => (registro.abiertas.includes(fecha) ? 0 : 1)); // 0 = sin animación
  const [tecnica, setTecnica] = useState(null);
  const [aviso, setAviso] = useState('');
  const [quienAbrio] = useState(() => document.activeElement);

  const hecha = registro.hechas.includes(fecha);
  const racha = calcularRacha(registro.hechas);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog.open) dialog.showModal();
    document.documentElement.classList.add('sin-scroll');
    return () => {
      document.documentElement.classList.remove('sin-scroll');
      if (quienAbrio instanceof HTMLElement && quienAbrio.isConnected) quienAbrio.focus({ preventScroll: true });
    };
  }, [quienAbrio]);

  function cambiarFase(nueva) {
    setFase(nueva);
    if (nueva === 'revelada') onAnotar('abiertas', fecha, true);
  }

  function repetir() {
    setAviso('');
    setFase('cargando');
    setApertura((n) => n + 1);
  }

  async function compartir() {
    const text = textoParaCompartir(desafio, hecha);
    const url = `${LINK_PUBLICO}?desafio=${fecha}`;
    try {
      // En el celular abre el menú de compartir (WhatsApp, Instagram...); en la compu copia el mensaje.
      if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
        await navigator.share({ text, url });
      } else {
        await navigator.clipboard.writeText(`${text}\n${url}`);
        setAviso('Mensaje copiado. Pegalo donde quieras.');
      }
    } catch (error) {
      if (error.name !== 'AbortError') setAviso(`No se pudo copiar. El link es ${url}`);
    }
  }

  return (
    <>
      <dialog ref={dialogRef} className="desafio" data-fase={fase} data-tipo={tipo} onClose={onClose} aria-label="Desafío del día">
        {apertura > 0 && (
          <EscenaSobre key={apertura} fecha={fecha} tipo={tipo} marcoRef={marcoRef} escenaRef={escenaRef} onFase={cambiarFase} />
        )}
        <header className="desafio-cabeza">
          <div>
            <h2>{fecha === fechaLocal() ? 'Desafío del día' : 'Te desafiaron'}</h2>
            {racha > 0 && <p>{textoRacha(racha)}</p>}
          </div>
          <button type="button" className="desafio-cerrar" onClick={() => dialogRef.current.close()} aria-label="Cerrar">✕</button>
        </header>

        <div className="desafio-marco" ref={marcoRef}>
          {fase === 'simple' && <SobreQuieto fecha={fecha} className="desafio-sobre-quieto" />}
          {fase === 'revelada' && <CartaDesafio desafio={desafio} entrando={apertura > 0} onTecnica={setTecnica} />}
        </div>

        <footer className="desafio-pie">
          <p className="desafio-ayuda" role="status">{fase === 'revelada' ? aviso : AYUDA[fase]}</p>
          {fase === 'revelada' ? (
            <>
              <div className="desafio-botones">
                <button type="button" className="desafio-boton" aria-pressed={hecha} onClick={() => onAnotar('hechas', fecha, !hecha)}>
                  {hecha ? '✓ Cumplido' : 'Lo hice'}
                </button>
                <button type="button" className="desafio-boton desafio-boton-2" onClick={compartir}>Desafiar a un amigo</button>
              </div>
              <button type="button" className="desafio-repetir" onClick={repetir}>Volver a abrir el sobre</button>
            </>
          ) : (
            <button
              type="button"
              className="desafio-boton"
              onClick={() => (fase === 'simple' ? cambiarFase('revelada') : escenaRef.current?.tocar())}
              disabled={!BOTON[fase]}
            >
              {BOTON[fase] ?? 'Abriendo'}
            </button>
          )}
        </footer>
      </dialog>
      {tecnica && <FichaModal key={tecnica.codigo} codigo={tecnica.codigo} nombre={tecnica.nombre} onClose={() => setTecnica(null)} />}
    </>
  );
}

// La sección del inicio que invita a abrir el sobre.
export function SeccionDesafio({ registro, onAbrir }) {
  const hoy = fechaLocal();
  const desafio = desafioDe(hoy);
  const abierta = registro.abiertas.includes(hoy);
  const hecha = registro.hechas.includes(hoy);
  const racha = calcularRacha(registro.hechas);

  let texto = 'Un sobre, una carta, una serie. Hoy a todos les toca la misma.';
  if (hecha) texto = 'Cumplido. Mañana hay un sobre nuevo.';
  else if (abierta) texto = `${desafio.ejercicios.map((e) => e.nombre).join(' + ')}, ${desafio.rondas} rondas. Te falta marcarlo.`;

  return (
    <section className="desafio-seccion" id="desafio" aria-labelledby="desafio-titulo">
      <div className="desafio-seccion-copy">
        <h2 id="desafio-titulo">{abierta ? desafio.titulo : 'Desafío del día'}</h2>
        <p>{texto}</p>
        <button type="button" className="desafio-boton" onClick={() => onAbrir(hoy)} aria-haspopup="dialog">
          {abierta ? 'Ver la carta' : 'Abrir el sobre'}
        </button>
        {racha > 0 && <small>{textoRacha(racha)}</small>}
      </div>
      {/* Atajo para el mouse o el dedo; con teclado está el botón de al lado. */}
      <button type="button" className="desafio-seccion-sobre" onClick={() => onAbrir(hoy)} tabIndex="-1" aria-hidden="true">
        <SobreQuieto fecha={hoy} />
      </button>
    </section>
  );
}

export default Desafio;
