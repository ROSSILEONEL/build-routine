// El arte del sobre y del dorso de la carta, dibujado en un <canvas>. Sirve de textura para la escena 3D
// y también de imagen fija (sección del inicio, y cuando no hay animación).

export const SOBRE = { ancho: 704, alto: 1024, corte: 0.115 }; // corte: alto de la tira que se arranca
export const CARTA = { ancho: 704, alto: 986 };

export const PALETAS = {
  serie: { luz: '#c1f36b', medio: '#4f9d3a', hondo: '#0f2a1c', chispa: '#f2ffd6' },
  superserie: { luz: '#ff9d4d', medio: '#e0336b', hondo: '#33104a', chispa: '#ffe9c9' },
};

const TITULO = '"Manrope", sans-serif';
const MESES = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];

export const cargarFuente = () => document.fonts.load(`800 80px ${TITULO}`).catch(() => {});

function lienzo({ ancho, alto }) {
  const canvas = document.createElement('canvas');
  canvas.width = ancho;
  canvas.height = alto;
  return [canvas, canvas.getContext('2d')];
}

// Haces diagonales de luz: lo que hace que el fondo parezca lámina y no un degradé plano.
function haces(c, w, h, colores, semilla) {
  let n = semilla;
  const azar = () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.transform(1, 0, -0.5, 1, h * 0.25, 0);
  for (let i = 0; i < 16; i += 1) {
    const x = azar() * w * 1.6 - w * 0.3;
    const grosor = 4 + azar() ** 3 * 110;
    const g = c.createLinearGradient(x, 0, x + grosor, 0);
    g.addColorStop(0, 'transparent');
    g.addColorStop(0.5, colores[i % colores.length]);
    g.addColorStop(1, 'transparent');
    c.globalAlpha = 0.12 + azar() * 0.38;
    c.fillStyle = g;
    c.fillRect(x, 0, grosor, h);
  }
  c.restore();
}

// Un rayo: el emblema del desafío.
function rayo(c, x, y, alto) {
  const u = alto / 100;
  c.beginPath();
  [[12, -50], [-30, 8], [-4, 8], [-14, 50], [30, -12], [4, -12]].forEach(([px, py], i) => {
    c[i ? 'lineTo' : 'moveTo'](x + px * u, y + py * u);
  });
  c.closePath();
}

// El sobre no adelanta si toca serie o superserie: eso se descubre cuando explota.
export function dibujarSobre(fecha) {
  const [canvas, c] = lienzo(SOBRE);
  const { ancho: w, alto: h } = SOBRE;
  const { luz, medio } = PALETAS.serie;

  // Silueta con los bordes de arriba y abajo en zigzag
  const diente = w / 44;
  c.beginPath();
  c.moveTo(0, diente);
  for (let i = 0; i < 44; i += 1) { c.lineTo((i + 0.5) * diente, 0); c.lineTo((i + 1) * diente, diente); }
  c.lineTo(w, h - diente);
  for (let i = 44; i > 0; i -= 1) { c.lineTo((i - 0.5) * diente, h); c.lineTo((i - 1) * diente, h - diente); }
  c.closePath();
  c.clip();

  const fondo = c.createLinearGradient(0, 0, w, h);
  fondo.addColorStop(0, '#16231c');
  fondo.addColorStop(0.5, '#080d0b');
  fondo.addColorStop(1, '#1a2c1e');
  c.fillStyle = fondo;
  c.fillRect(0, 0, w, h);
  haces(c, w, h, [luz, medio, '#2fd6a0'], 77);

  // Rayo enorme detrás del título
  rayo(c, w * 0.5, h * 0.44, h * 0.58);
  const brillo = c.createLinearGradient(0, h * 0.15, 0, h * 0.75);
  brillo.addColorStop(0, '#efffc9');
  brillo.addColorStop(0.45, luz);
  brillo.addColorStop(1, '#3f8f35');
  c.shadowColor = luz;
  c.shadowBlur = 70;
  c.fillStyle = brillo;
  c.fill();
  c.shadowBlur = 0;

  // Título inclinado, con contorno oscuro para que se lea sobre el rayo
  c.save();
  c.translate(w / 2, h * 0.6);
  c.transform(1, -0.09, -0.16, 1, 0, 0);
  c.textAlign = 'center';
  c.lineJoin = 'round';
  c.font = `800 ${w * 0.193}px ${TITULO}`;
  c.lineWidth = 30;
  c.strokeStyle = '#060a08';
  c.strokeText('DESAFÍO', 0, 0);
  c.fillStyle = '#ffffff';
  c.fillText('DESAFÍO', 0, 0);
  c.font = `800 ${w * 0.066}px ${TITULO}`;
  c.lineWidth = 18;
  c.strokeText('DEL DÍA', w * 0.22, w * 0.1);
  c.fillStyle = luz;
  c.fillText('DEL DÍA', w * 0.22, w * 0.1);
  c.restore();

  // Fecha y marca
  const [, mes, dia] = fecha.split('-').map(Number);
  c.textAlign = 'right';
  c.fillStyle = '#fff';
  c.font = `800 74px ${TITULO}`;
  c.fillText(String(dia), w - 46, h * 0.215);
  c.fillStyle = luz;
  c.font = `800 26px ${TITULO}`;
  c.fillText(MESES[mes - 1], w - 48, h * 0.246);
  c.textAlign = 'center';
  c.fillStyle = '#e8efe9';
  c.font = `800 30px ${TITULO}`;
  c.fillText('build routine', w / 2, h * 0.83);

  // Sellos prensados: rayitas verticales claras y oscuras
  for (const [y, alto] of [[0, h * 0.075], [h * 0.925, h * 0.075]]) {
    c.fillStyle = 'rgb(10 16 13 / 65%)';
    c.fillRect(0, y, w, alto);
    for (let x = 0; x < w; x += 10) {
      c.fillStyle = 'rgb(255 255 255 / 20%)';
      c.fillRect(x, y, 3, alto);
      c.fillStyle = 'rgb(0 0 0 / 45%)';
      c.fillRect(x + 5, y, 3, alto);
    }
  }
  return canvas;
}

export function dibujarDorso(tipo) {
  const [canvas, c] = lienzo(CARTA);
  const { ancho: w, alto: h } = CARTA;
  const { luz, medio, hondo } = PALETAS[tipo];

  c.beginPath();
  c.roundRect(0, 0, w, h, 38);
  c.clip();
  c.fillStyle = luz;
  c.fillRect(0, 0, w, h);

  c.beginPath();
  c.roundRect(24, 24, w - 48, h - 48, 22);
  c.clip();
  const fondo = c.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, h * 0.62);
  fondo.addColorStop(0, medio);
  fondo.addColorStop(0.55, hondo);
  fondo.addColorStop(1, '#060908');
  c.fillStyle = fondo;
  c.fillRect(0, 0, w, h);
  haces(c, w, h, [luz, medio], 1234);

  // Anillos tipo disco de pesas alrededor del emblema
  c.strokeStyle = luz;
  for (const [radio, grosor, alfa] of [[250, 3, 0.5], [222, 22, 0.9], [160, 3, 0.6]]) {
    c.globalAlpha = alfa;
    c.lineWidth = grosor;
    c.beginPath();
    c.arc(w / 2, h / 2, radio, 0, Math.PI * 2);
    c.stroke();
  }
  c.globalAlpha = 1;
  c.fillStyle = '#060908';
  c.beginPath();
  c.arc(w / 2, h / 2, 150, 0, Math.PI * 2);
  c.fill();
  rayo(c, w / 2, h / 2, 240);
  c.shadowColor = luz;
  c.shadowBlur = 50;
  c.fillStyle = luz;
  c.fill();
  c.shadowBlur = 0;

  // El nombre arriba y, dado vuelta, abajo: como en los naipes
  c.textAlign = 'center';
  c.fillStyle = '#fff';
  c.font = `800 84px ${TITULO}`;
  for (const giro of [0, Math.PI]) {
    c.save();
    c.translate(w / 2, h / 2);
    c.rotate(giro);
    c.fillText('DESAFÍO', 0, -h * 0.35);
    c.restore();
  }
  return canvas;
}
