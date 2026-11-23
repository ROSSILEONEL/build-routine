import { useEffect, useRef, useState } from 'react';
import { formatoReloj } from '../utils/descanso.js';

// Temporizador de descanso entre series. Uno solo a la vez, flotando sobre la sesión.
// El tiempo se calcula contra la hora de fin (no restando de a un segundo): así no se atrasa
// si el celular frena la pestaña o la app queda en segundo plano un rato.

const AVISO_VISIBLE_MS = 8000;

// El audio solo se puede activar después de un toque del usuario: lo preparamos al arrancar el descanso
// (que siempre viene de un toque o de Enter) y lo usamos al terminar.
let audio = null;
export function prepararSonido() {
  try {
    const Contexto = window.AudioContext || window.webkitAudioContext;
    if (!Contexto) return;
    audio ??= new Contexto();
    if (audio.state === 'suspended') audio.resume();
  } catch {
    audio = null; // sin audio igual funciona: queda la vibración y el aviso en pantalla
  }
}

function sonarFin() {
  if (!audio) return;
  try {
    const inicio = audio.currentTime;
    [0, 0.22, 0.44].forEach((desfase) => {
      const oscilador = audio.createOscillator();
      const volumen = audio.createGain();
      oscilador.frequency.value = 880;
      volumen.gain.setValueAtTime(0.0001, inicio + desfase);
      volumen.gain.exponentialRampToValueAtTime(0.25, inicio + desfase + 0.02);
      volumen.gain.exponentialRampToValueAtTime(0.0001, inicio + desfase + 0.16);
      oscilador.connect(volumen).connect(audio.destination);
      oscilador.start(inicio + desfase);
      oscilador.stop(inicio + desfase + 0.18);
    });
  } catch {
    // Si el navegador no deja sonar, no pasa nada.
  }
}

// descanso: { id, terminaEn (ms), total (seg), ejercicio, serie, series } o null.
function TemporizadorDescanso({ descanso, onAjustar, onCerrar }) {
  const [ahora, setAhora] = useState(() => Date.now());
  const avisado = useRef(null);
  // La última onCerrar, sin que cambiarla reinicie el cierre automático.
  const cerrar = useRef(onCerrar);
  cerrar.current = onCerrar;

  const restante = descanso ? (descanso.terminaEn - ahora) / 1000 : 0;
  const terminado = Boolean(descanso) && restante <= 0;

  useEffect(() => {
    if (!descanso) return undefined;
    setAhora(Date.now());
    const intervalo = setInterval(() => setAhora(Date.now()), 250);
    return () => clearInterval(intervalo);
  }, [descanso]);

  // Al llegar a cero: sonido + vibración una sola vez por descanso, y el aviso se va solo después de unos segundos.
  useEffect(() => {
    if (!terminado) return undefined;
    if (avisado.current !== descanso.id) {
      avisado.current = descanso.id;
      sonarFin();
      navigator.vibrate?.([200, 100, 200]);
    }
    const cierre = setTimeout(() => cerrar.current(), AVISO_VISIBLE_MS);
    return () => clearTimeout(cierre);
  }, [terminado, descanso]);

  if (!descanso) return null;

  const progreso = Math.min(1, Math.max(0, 1 - restante / descanso.total));
  const siguiente = descanso.serie < descanso.series ? `Serie ${descanso.serie + 1} de ${descanso.series}` : 'Siguiente ejercicio';

  return (
    <section className={`rest-timer${terminado ? ' done' : ''}`} aria-label="Descanso entre series">
      <div className="rest-timer-bar" aria-hidden="true">
        <span style={{ transform: `scaleX(${progreso})` }} />
      </div>
      <div className="rest-timer-body">
        <div className="rest-timer-copy">
          <span className="rest-timer-kicker">{terminado ? '¡A ENTRENAR!' : 'DESCANSO'}</span>
          <strong>{descanso.ejercicio}</strong>
          {/* Lo que se anuncia al lector de pantalla: solo el aviso de fin, no cada segundo. */}
          <small role="status">{terminado ? `Listo: ${siguiente.toLowerCase()}` : `Después: ${siguiente.toLowerCase()}`}</small>
        </div>
        <span className="rest-timer-clock" aria-hidden={!terminado}>
          {terminado ? '0:00' : formatoReloj(restante)}
        </span>
        <div className="rest-timer-actions">
          {!terminado && (
            <>
              <button type="button" onClick={() => onAjustar(-15)} aria-label="Restar 15 segundos" disabled={restante <= 15}>−15</button>
              <button type="button" onClick={() => onAjustar(15)} aria-label="Sumar 15 segundos">+15</button>
            </>
          )}
          <button type="button" className="rest-timer-skip" onClick={onCerrar}>
            {terminado ? 'Cerrar' : 'Saltar'}
          </button>
        </div>
      </div>
    </section>
  );
}

export default TemporizadorDescanso;
