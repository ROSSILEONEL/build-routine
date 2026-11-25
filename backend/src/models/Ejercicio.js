import mongoose from 'mongoose';

// Ficha de un ejercicio base: tips de técnica, error común y animación.
// Las rutinas apuntan a estas fichas con "ejercicioId" (= codigo).
const ejercicioSchema = new mongoose.Schema(
  {
    codigo: { type: String, required: true, unique: true, trim: true },
    nombre: { type: String, required: true, trim: true },
    musculo: { type: String, required: true, trim: true },
    tips: {
      type: [String],
      validate: [(v) => v.length > 0, 'El ejercicio necesita al menos un tip'],
    },
    errorComun: { type: String, default: '' },
    // Ruta pública del video: /ejercicios/plancha.webm (vienen con el front) o /media/ejercicios/... (subidos desde el panel).
    video: { type: String, default: null },
    fuente: { type: String, default: null }, // id en free-exercise-db
    // Desactivado = ya no se ofrece para armar o cambiar rutinas, pero su ficha se sigue viendo
    // (hay rutinas e historial que lo usan). Por eso no se borran.
    activo: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.model('Ejercicio', ejercicioSchema);
