import mongoose from 'mongoose';
import { serieHechaSchema } from './Routine.js';

// Una sesión terminada: la "foto" de un día de la rutina en el momento en que el usuario apretó "Terminar sesión".
// Guardamos nombre, series y reps además del id porque la rutina puede cambiar después:
// el historial tiene que seguir diciendo lo que realmente se hizo ese día.

const checkSchema = new mongoose.Schema(
  {
    ejercicioId: { type: mongoose.Schema.Types.ObjectId, required: true }, // ejercicio dentro de la rutina
    ficha: { type: String, default: null }, // código del catálogo: une el mismo ejercicio entre rutinas distintas
    nombre: { type: String, required: true, trim: true },
    completado: { type: Boolean, default: false },
    seriesHechas: { type: [serieHechaSchema], default: [] },
    // Formato anterior (un solo peso y reps para todas las series). Solo lo tienen las sesiones viejas;
    // el resumen lo sigue leyendo para no perder ese historial.
    pesoKg: { type: Number, min: 0, max: 1000, default: null },
    repsHechas: { type: Number, min: 1, max: 100, default: null },
    series: { type: Number, default: null },
    repeticiones: { type: String, default: null },
  },
  { _id: false }
);

const seguimientoSchema = new mongoose.Schema(
  {
    usuario: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    rutina: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Routine',
      required: true,
    },
    diaId: { type: mongoose.Schema.Types.ObjectId, required: true },
    diaNombre: { type: String, required: true, trim: true },
    fecha: { type: Date, default: Date.now },
    checks: {
      type: [checkSchema],
      validate: [(v) => v.length > 0, 'La sesión necesita al menos un ejercicio'],
    },
  },
  { timestamps: true }
);

seguimientoSchema.index({ usuario: 1, fecha: -1 });

export default mongoose.model('Seguimiento', seguimientoSchema);
