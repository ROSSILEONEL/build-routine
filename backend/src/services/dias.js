// Convierte las plantillas elegidas en los días de la rutina del usuario.
// Una plantilla de un solo día ("Día único") toma el nombre de la plantilla;
// si tiene varios, cada día queda como "Plantilla · Día".
export function armarDias(plantillas) {
  return plantillas.flatMap((plantilla) => plantilla.dias.map((dia) => ({
    nombre: plantilla.dias.length === 1 ? plantilla.nombre : `${plantilla.nombre} · ${dia.nombre}`,
    plantilla: plantilla.codigo,
    calentamiento: plantilla.calentamiento ?? [],
    enfriamiento: plantilla.enfriamiento ?? [],
    ejercicios: dia.ejercicios.map(({ revisar: _revisar, ...ejercicio }) => ({
      ...ejercicio,
      completado: false,
      seriesHechas: [],
    })),
  })));
}
