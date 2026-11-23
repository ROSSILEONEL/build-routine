// Descanso entre series: el catálogo lo trae como texto ("40 seg", "1 min") y el temporizador necesita segundos.

const UNIDADES = [
  { patron: /^(h|hs|hora|horas)$/, segundos: 3600 },
  { patron: /^(m|min|mins|minuto|minutos|')$/, segundos: 60 },
  { patron: /^(s|seg|segs|segundo|segundos|")$/, segundos: 1 },
];

// "40 seg" → 40 · "1 min" → 60 · "1 min 30 seg" → 90 · "1:30" → 90 · "60-90 seg" → 60 (el mínimo del rango).
// Devuelve null si no hay descanso o el texto no se entiende.
export function parseDescanso(texto) {
  if (typeof texto !== 'string') return null;
  const limpio = texto.trim().toLowerCase().replace(',', '.');
  if (!limpio) return null;

  const reloj = limpio.match(/^(\d+):([0-5]\d)$/);
  if (reloj) return Number(reloj[1]) * 60 + Number(reloj[2]);

  // Un rango ("60-90 seg", "1 a 2 min") se queda con el primer número y la unidad del final.
  const rango = limpio.match(/^(\d+(?:\.\d+)?)\s*(?:-|a)\s*\d+(?:\.\d+)?\s*([a-z'"]+)$/);
  const normalizado = rango ? `${rango[1]} ${rango[2]}` : limpio;

  let total = 0;
  let encontrados = 0;
  for (const [, numero, unidad] of normalizado.matchAll(/(\d+(?:\.\d+)?)\s*([a-z'"]+)/g)) {
    const tipo = UNIDADES.find((u) => u.patron.test(unidad));
    if (!tipo) return null;
    total += Number(numero) * tipo.segundos;
    encontrados += 1;
  }
  if (encontrados === 0) {
    // Un número solo ("45") lo tomamos como segundos.
    return /^\d+$/.test(normalizado) ? Number(normalizado) || null : null;
  }
  return total > 0 ? Math.round(total) : null;
}

// 65 → "1:05" · 9 → "0:09"
export function formatoReloj(segundos) {
  const seguro = Math.max(0, Math.ceil(segundos));
  return `${Math.floor(seguro / 60)}:${String(seguro % 60).padStart(2, '0')}`;
}
