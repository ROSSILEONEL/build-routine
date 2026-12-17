// El personaje de la constancia, dibujado en SVG. "nivel" define qué es y qué tan grande (días del año);
// "estado" cambia la cara, la vincha y el fuego (días del mes). Ver constancia.js.

const PIEL = '#58c98b';
const PIEL_SOMBRA = '#3a9d6b';
const PIEL_LUZ = '#86e0ab';
const PANZA = '#e6f3c4';
const PANZA_SOMBRA = '#b5d09a';
const PUAS = '#ff9b3d';
const ROJO = '#ff5d52';
const CASCARA = '#f4ead2';
const CASCARA_SOMBRA = '#d9c7a0';
const TINTA = '#17200f';

const trazo = (color, ancho) => ({ fill: 'none', stroke: color, strokeWidth: ancho, strokeLinecap: 'round', strokeLinejoin: 'round' });

// Ojos, hocico y vincha. "ancho": medio ancho de la cabeza a la altura de la vincha. "alto": cuánto más arriba va.
function Cara({ x, y, escala = 1, estado, ancho, alto = 17, hocico = true, serio = false }) {
  const conVincha = estado === 'ritmo' || estado === 'fuego';
  const separacion = hocico ? 14 : 11;
  const ojo = (lado) => (estado === 'dormido'
    ? <path key={lado} d={`M${lado * separacion - 5} -1q5 5 10 0`} {...trazo(TINTA, 3)} />
    : (
      <g key={lado}>
        <ellipse cx={lado * separacion} cy="0" rx="4.8" ry="5.8" fill={TINTA} />
        <circle cx={lado * separacion + 1.5} cy="-2" r="1.7" fill="#fff" />
        {serio && <path d={`M${lado * 22} -10L${lado * 7} -6`} {...trazo(TINTA, 3.4)} />}
      </g>
    ));
  return (
    <g transform={`translate(${x} ${y}) scale(${escala})`}>
      {hocico ? (
        <>
          <ellipse cx="0" cy="16" rx="24" ry="13" fill={PIEL_LUZ} />
          <path d="M-13 18l3.5 7l4 -5.5M13 18l-3.5 7l-4 -5.5" fill="#fff" />
          <path d="M-16 16Q0 23 16 16" {...trazo(TINTA, 2.6)} />
          <circle cx="-5" cy="9" r="1.9" fill={PIEL_SOMBRA} /><circle cx="5" cy="9" r="1.9" fill={PIEL_SOMBRA} />
        </>
      ) : <path d="M-4 8q4 4 8 0" {...trazo(TINTA, 2.6)} />}
      {[-1, 1].map(ojo)}
      {conVincha && (
        <>
          <path d={`M${ancho} ${-alto}l13 -5M${ancho} ${-alto}l12 5`} {...trazo('#c93a33', 5)} />
          <path d={`M${-ancho} ${-alto}Q0 ${-alto + 7} ${ancho} ${-alto}`} {...trazo(ROJO, 8)} strokeLinecap="butt" />
        </>
      )}
    </g>
  );
}

function Patas({ separacion, desde, ancho = 16 }) {
  return [-1, 1].map((lado) => {
    const x = 120 + lado * separacion;
    return (
      <g key={lado}>
        <path d={`M${x} ${desde}V212`} {...trazo(PIEL_SOMBRA, ancho)} />
        <ellipse cx={x + lado * 2} cy="216" rx={ancho * 0.85} ry="7.5" fill={PIEL} />
        {[-1, 0, 1].map((dedo) => <circle key={dedo} cx={x + lado * 2 + dedo * ancho * 0.5} cy="220" r="2.8" fill={PANZA} />)}
      </g>
    );
  });
}

// Cola con púas hacia la derecha, apoyada en (140, 200). "escala" la achica para los más chicos.
const Cola = ({ x = 140, y = 200, escala = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${escala}) translate(-140 -200)`}>
    <path d="M211 128L231 133L216 148ZM214 152L233 163L210 172ZM203 176L216 193L191 190Z" fill={PUAS} />
    <path d="M132 166Q180 172 192 142Q198 126 213 116Q227 150 206 180Q186 206 132 203Z" fill={PIEL} />
    <path d="M220 146Q218 164 206 180Q186 206 132 203V194Q196 198 220 146Z" fill={PIEL_SOMBRA} />
  </g>
);

// Cresta de púas sobre la cabeza; "y" es la base.
const Cresta = ({ y, t }) => (
  <g fill={PUAS}>
    {[-1, 0, 1].map((i) => (
      <path key={i} transform={`translate(${120 + i * t * 1.15} ${y + Math.abs(i) * t * 0.3}) rotate(${i * 22})`} d={`M${-t * 0.65} ${t * 0.5}L0 ${-t}L${t * 0.65} ${t * 0.5}Z`} />
    ))}
  </g>
);

function Huevito({ estado }) {
  return (
    <>
      <path d="M120 140C145 140 160 172 160 190C160 211 143 223 120 223C97 223 80 211 80 190C80 172 95 140 120 140Z" fill={CASCARA} />
      <path d="M150 163C156 173 160 182 160 190C160 211 143 223 120 223C108 223 98 220 91 214C128 219 152 198 150 163Z" fill={CASCARA_SOMBRA} />
      <g fill={PIEL}>
        <ellipse cx="136" cy="159" rx="8" ry="6" transform="rotate(35 136 159)" /><circle cx="104" cy="154" r="4" />
        <ellipse cx="91" cy="201" rx="5" ry="7" /><ellipse cx="148" cy="203" rx="6" ry="5" /><circle cx="119" cy="213" r="4" />
      </g>
      <Cara x={120} y={185} estado={estado} ancho={31} alto={15} hocico={false} />
    </>
  );
}

function Cascaron({ estado }) {
  return (
    <>
      <path d="M120 122C142 122 157 138 157 160C157 184 142 200 120 200C98 200 83 184 83 160C83 138 98 122 120 122Z" fill={PIEL} />
      <path d="M86 146C88 118 104 104 120 104C136 104 152 118 154 146L143 138L132 147L120 138L108 147L97 138Z" fill={CASCARA} />
      <path d="M140 113C149 121 153 132 154 146L143 138L137 143C143 132 143 122 140 113Z" fill={CASCARA_SOMBRA} />
      <g fill={PIEL}><ellipse cx="108" cy="120" rx="6" ry="5" /><circle cx="130" cy="127" r="4" /></g>
      <Cara x={120} y={160} estado={estado} ancho={34} alto={14} />
      <path d="M72 184L84 194L96 183L108 194L120 183L132 194L144 183L156 194L168 184C169 210 148 223 120 223C92 223 71 210 72 184Z" fill={CASCARA} />
      <path d="M168 184C169 210 148 223 120 223C109 223 99 221 91 216C130 219 152 209 156 194Z" fill={CASCARA_SOMBRA} />
      <g fill={PIEL}><ellipse cx="92" cy="204" rx="6" ry="5" /><circle cx="122" cy="209" r="5" /><circle cx="144" cy="200" r="4" /></g>
      {/* manitos agarradas del borde */}
      <ellipse cx="95" cy="186" rx="8" ry="6" fill={PIEL_SOMBRA} /><ellipse cx="145" cy="186" rx="8" ry="6" fill={PIEL_SOMBRA} />
    </>
  );
}

function Bebe({ estado }) {
  return (
    <>
      <Cola x={142} y={206} escala={0.62} />
      <Patas separacion={17} desde={200} ancho={15} />
      <Cresta y={103} t={12} />
      <path d="M94 150H146C160 170 158 210 120 210C82 210 80 170 94 150Z" fill={PIEL} />
      <path d="M120 162C139 162 143 204 120 204C97 204 101 162 120 162Z" fill={PANZA} />
      <path d="M109 178H131M107 190H133" {...trazo(PANZA_SOMBRA, 2.5)} />
      <path d="M120 98C148 98 164 112 164 134C164 158 146 168 120 168C94 168 76 158 76 134C76 112 92 98 120 98Z" fill={PIEL} />
      <path d="M88 176L78 184M152 176L162 184" {...trazo(PIEL_SOMBRA, 11)} />
      <Cara x={120} y={132} escala={1.25} estado={estado} ancho={31} alto={18} />
    </>
  );
}

function Mancuerna({ x, y }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M-18 0H18" {...trazo('#c0c9c3', 5)} />
      <path d="M-15 -9V9M15 -9V9" {...trazo('#6f7d75', 8)} />
    </g>
  );
}

function Dino({ estado }) {
  return (
    <>
      <Cola x={142} y={204} escala={0.82} />
      <Patas separacion={21} desde={196} ancho={18} />
      <Cresta y={69} t={14} />
      <path d="M94 116H146C166 140 164 204 120 204C76 204 74 140 94 116Z" fill={PIEL} />
      <path d="M120 134C142 134 148 197 120 197C92 197 98 134 120 134Z" fill={PANZA} />
      <path d="M106 152H134M103 166H137M106 180H134" {...trazo(PANZA_SOMBRA, 2.5)} />
      <path d="M86 146L56 158L50 132" {...trazo(PIEL_SOMBRA, 14)} />
      <path d="M154 146L184 158L190 132" {...trazo(PIEL_SOMBRA, 14)} />
      <Mancuerna x={50} y={126} /><Mancuerna x={190} y={126} />
      <path d="M120 64C142 64 152 74 153 90C168 100 162 130 138 130H102C78 130 72 100 87 90C88 74 98 64 120 64Z" fill={PIEL} />
      <Cara x={120} y={95} escala={1.2} estado={estado} ancho={24} alto={18} />
    </>
  );
}

// El T-Rex en pose de doble bíceps. "fuerza": 0, 1 o 2; ensancha hombros, brazos y piernas.
function Rex({ estado, fuerza }) {
  const hombro = 43 + fuerza * 8; // medio ancho de los hombros
  const brazo = 19 + fuerza * 6;
  const codo = hombro + 34 + fuerza * 2;
  const lado = (signo) => (
    <g key={signo} transform={signo < 0 ? 'matrix(-1 0 0 1 240 0)' : undefined}>
      {/* muslo */}
      <ellipse cx={145 + fuerza * 2} cy="190" rx={15 + fuerza * 3} ry="18" fill={PIEL_SOMBRA} />
      {/* brazo, antebrazo y garra */}
      <path d={`M${120 + hombro - 6} 112L${120 + codo} 116`} {...trazo(PIEL_SOMBRA, brazo)} />
      <path d={`M${120 + codo} 114L${120 + codo - 5} 78`} {...trazo(PIEL, brazo * 0.8)} />
      <ellipse cx={120 + hombro + 14} cy={106 - fuerza * 2} rx={14 + fuerza * 2} ry={11 + fuerza * 4} fill={PIEL} />
      <path d={`M${120 + hombro + 6} ${101 - fuerza * 4}q8 -6 16 0`} {...trazo(PIEL_LUZ, 3.5)} />
      <circle cx={120 + codo - 7} cy="68" r={11 + fuerza * 2} fill={PIEL} />
      {[0, 1, 2].map((dedo) => (
        <path key={dedo} d={`M${120 + codo - 12 - fuerza} ${60 - fuerza + dedo * (6 + fuerza)}l-9 1l8 4Z`} fill={PANZA} stroke={PANZA} strokeWidth="2" strokeLinejoin="round" />
      ))}
    </g>
  );
  return (
    <>
      {fuerza === 2 && <path d="M78 96L162 96L192 216Q156 204 120 216Q84 204 48 216Z" fill="#a8322f" />}
      <Cola />
      <Patas separacion={25 + fuerza * 2} desde={200} ancho={19 + fuerza * 2} />
      {[-1, 1].map(lado)}
      {/* torso en V */}
      <path
        d={`M${120 - hombro} 106Q120 78 ${120 + hombro} 106Q${120 + hombro + 2} 146 148 188Q120 198 92 188Q${120 - hombro - 2} 146 ${120 - hombro} 106Z`}
        fill={PIEL}
      />
      {[-1, 1].map((signo) => (
        <circle key={signo} cx={120 + signo * (hombro - 2)} cy="110" r={14 + fuerza * 3} fill={PIEL} stroke={PIEL_SOMBRA} strokeWidth="2.5" />
      ))}
      {/* pectorales y abdominales */}
      <path d="M98 126H142Q146 158 136 188Q120 193 104 188Q94 158 98 126Z" fill={PANZA} />
      {[-1, 1].map((signo) => (
        <path key={signo} d={`M120 104Q${120 + signo * (hombro - 10)} 98 ${120 + signo * (hombro - 12)} 122Q${120 + signo * 20} 141 120 131Z`} fill={PANZA} stroke={PANZA_SOMBRA} strokeWidth="2.5" />
      ))}
      <path d="M120 136V180M104 150q8 4 16 0q8 4 16 0M104 165q8 4 16 0q8 4 16 0" {...trazo(PANZA_SOMBRA, 3)} />
      {fuerza > 0 && (
        <>
          <path d="M92 175Q120 185 148 175L148 189Q120 199 92 189Z" fill="#26323a" />
          <ellipse cx="120" cy="186" rx={fuerza === 2 ? 16 : 9} ry={fuerza === 2 ? 11 : 8} fill={fuerza === 2 ? '#ffc93c' : '#c0c9c3'} stroke={TINTA} strokeWidth="2" />
        </>
      )}
      {/* cabeza */}
      <Cresta y={35} t={14} />
      <path d="M120 31C140 31 150 40 151 56C165 66 160 99 138 100H102C80 99 75 66 89 56C90 40 100 31 120 31Z" fill={PIEL} stroke={PIEL_SOMBRA} strokeWidth="2" />
      <Cara x={120} y={62} escala={1.15} estado={estado} ancho={25} alto={19} serio />
      {fuerza === 2 && <path d="M95 36L91 10L107 22L120 4L133 22L149 10L145 36Q120 42 95 36Z" fill="#ffc93c" stroke="#b9821b" strokeWidth="2.5" strokeLinejoin="round" />}
    </>
  );
}

// Cada nivel: su dibujo, cuánto ocupa en pantalla y hasta dónde llega (para ubicar el fuego y las zetas).
const DIBUJOS = {
  huevito: { Dibujo: Huevito, escala: 0.8, techo: 140, radio: 58 },
  cascaron: { Dibujo: Cascaron, escala: 0.82, techo: 104, radio: 66 },
  bebe: { Dibujo: Bebe, escala: 0.78, techo: 92, radio: 76 },
  dino: { Dibujo: Dino, escala: 0.8, techo: 60, radio: 92 },
  rex: { Dibujo: Rex, fuerza: 0, escala: 0.86, techo: 22, radio: 100 },
  titan: { Dibujo: Rex, fuerza: 1, escala: 0.94, techo: 22, radio: 108 },
  leyenda: { Dibujo: Rex, fuerza: 2, escala: 1, techo: 6, radio: 112 },
};

// Una llama de ancho 2 y alto 1 (se estira a la medida de cada personaje), con la base en 0,0.
const LLAMA = 'M-0.75 0C-1.15 -0.25 -0.95 -0.5 -0.78 -0.66C-0.74 -0.54 -0.66 -0.5 -0.58 -0.5C-0.62 -0.74 -0.42 -0.84 -0.4 -0.98C-0.26 -0.9 -0.2 -0.8 -0.18 -0.7C-0.06 -0.82 0 -0.98 0.02 -1.12C0.2 -0.98 0.28 -0.82 0.28 -0.68C0.38 -0.74 0.44 -0.82 0.46 -0.92C0.62 -0.78 0.64 -0.62 0.62 -0.48C0.7 -0.5 0.76 -0.56 0.8 -0.64C0.98 -0.46 1.12 -0.24 0.75 0Z';

function Personaje({ nivel, estado = 'despierto', className = '', titulo }) {
  const { Dibujo, fuerza, escala, techo, radio } = DIBUJOS[nivel];
  const alto = 222 - techo;
  return (
    <svg
      className={`personaje ${className}`}
      data-estado={estado}
      viewBox="0 0 240 240"
      {...(titulo ? { role: 'img', 'aria-label': titulo } : { 'aria-hidden': true })}
    >
      {/* Se achica desde los pies, para que todos queden parados en el mismo piso. */}
      <g transform={`translate(120 224) scale(${escala}) translate(-120 -224)`}>
        <ellipse cx="120" cy="224" rx={radio * 0.78} ry="7" fill="#000" opacity="0.35" />
        {estado === 'fuego' && (
          <g className="personaje-fuego">
            <path d={LLAMA} transform={`translate(120 226) scale(${radio} ${alto + 8})`} fill="#c93a22" />
            <path d={LLAMA} transform={`translate(120 226) scale(${-radio * 0.8} ${alto * 0.86})`} fill="#f26a2a" />
          </g>
        )}
        <g className="personaje-cuerpo"><Dibujo estado={estado} fuerza={fuerza} /></g>
        {estado === 'dormido' && (
          <g className="personaje-zetas" {...trazo('#c0c9c3', 4)}>
            <path d={`M${Math.min(150, 120 + radio * 0.5)} ${techo + 2}h11l-11 13h11`} />
            <path d={`M${Math.min(176, 144 + radio * 0.5)} ${Math.max(6, techo - 24)}h14l-14 17h14`} />
          </g>
        )}
      </g>
    </svg>
  );
}

export default Personaje;
