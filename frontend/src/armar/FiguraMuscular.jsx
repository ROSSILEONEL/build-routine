// Figura del cuerpo con un músculo resaltado, para las tarjetas de la grilla. De frente o de espalda según el músculo.
// Se dibuja la mitad izquierda y se espeja.

const FRENTE = {
  pecho: <path d="M49 34Q35 30 34 42Q38 53 49 49Z" />,
  hombros: <ellipse cx="30" cy="34" rx="7.5" ry="7.5" />,
  biceps: <ellipse cx="25" cy="51" rx="5" ry="9.5" transform="rotate(14 25 51)" />,
  core: <path d="M49.5 54H42Q40 72 43 87H49.5Z" />,
  cuadriceps: <ellipse cx="40.5" cy="115" rx="7" ry="20" />,
  aductores: <path d="M49 94L48.5 126Q42 112 42 95Z" />,
};
const ESPALDA = {
  espalda: <path d="M49.5 27L35 34Q34 54 49.5 73Z" />,
  triceps: <ellipse cx="25" cy="50" rx="5" ry="10" transform="rotate(14 25 50)" />,
  gluteos: <ellipse cx="41.5" cy="93" rx="8.5" ry="8.5" />,
  isquios: <ellipse cx="40.5" cy="121" rx="6.5" ry="17" />,
  gemelos: <ellipse cx="40" cy="158" rx="6" ry="14" />,
};
const ABAJO = ['cuadriceps', 'aductores', 'gluteos', 'isquios', 'gemelos'];
const RECORTE = { arriba: '6 0 88 92', abajo: '6 78 88 112' };

function FiguraMuscular({ musculo }) {
  const mitad = (
    <>
      <path className="figura-linea" d="M29 36L23 60L18 84" strokeWidth="11" />
      <path className="figura-linea" d="M41 92L40 136" strokeWidth="17" />
      <path className="figura-linea" d="M40 136L40 182" strokeWidth="12" />
      <g className="figura-musculo">{FRENTE[musculo] ?? ESPALDA[musculo]}</g>
    </>
  );
  return (
    <svg className="figura" viewBox={RECORTE[ABAJO.includes(musculo) ? 'abajo' : 'arriba']} aria-hidden="true">
      <circle className="figura-base" cx="50" cy="13" r="9.5" />
      <path className="figura-base" d="M45 20H55V26Q64 26 70 34L64 62L65 96H35L36 62L30 34Q36 26 45 26Z" />
      {mitad}
      <g transform="matrix(-1 0 0 1 100 0)">{mitad}</g>
      {musculo === 'core' && <path className="figura-corte" d="M42 64H58M42 75H58" />}
    </svg>
  );
}

export default FiguraMuscular;
