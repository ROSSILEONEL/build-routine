import mongoose from 'mongoose';
import { SECCIONES, tiempoSchema } from './Plantilla.js';

export const MAX_DIAS = 7;
export const MAX_SERIES = 20;

// La rutina de cada usuario: una copia de una o más plantillas del catálogo.
// Es una copia (no una referencia) para que si mañana cambia el catálogo, la rutina del usuario no cambie sola.
// Cada ejercicio guarda el estado actual: si está hecho y, serie por serie, con qué peso y cuántas repeticiones.

// Una serie cargada. Los dos valores son opcionales: se puede anotar el peso antes de hacer la serie.
export const serieHechaSchema = new mongoose.Schema(
  {
    pesoKg: { type: Number, min: 0, max: 1000, default: null },
    reps: {
      type: Number,
      min: 1,
      max: 100,
      default: null,
      validate: { validator: (v) => v === null || Number.isInteger(v), message: 'Las reps tienen que ser un número entero' },
    },
  },
  { _id: false }
);

const ejercicioSchema = new mongoose.Schema({
  orden: { type: Number, required: true, min: 1 },
  nombre: { type: String, required: true, trim: true },
  seccion: { type: String, enum: SECCIONES, default: 'principal' },
  ejercicioId: { type: String, default: null }, // ficha del catálogo (tips + animación)
  series: { type: Number, min: 1, max: 20, default: null },
  repeticiones: { type: String, default: null },
  descanso: { type: String, default: null },
  completado: { type: Boolean, default: false },
  // Si el usuario cambió el ejercicio del plan por otro, el que venía en la plantilla (para poder volver).
  reemplazaA: {
    type: new mongoose.Schema(
      { nombre: { type: String, required: true, trim: true }, ejercicioId: { type: String, default: null } },
      { _id: false }
    ),
    default: null,
  },
  // Lo que hizo en cada serie, en orden (para volumen y 1RM). Puede tener más o menos series que las del plan.
  seriesHechas: {
    type: [serieHechaSchema],
    default: [],
    validate: [(v) => v.length <= MAX_SERIES, `Hasta ${MAX_SERIES} series por ejercicio`],
  },
});

const diaSchema = new mongoose.Schema({
  nombre: { type: String, required: true, trim: true },
  plantilla: { type: String, required: true }, // código de la plantilla de origen
  calentamiento: { type: [tiempoSchema], default: [] },
  enfriamiento: { type: [tiempoSchema], default: [] },
  ejercicios: { type: [ejercicioSchema], default: [] },
});

const routineSchema = new mongoose.Schema(
  {
    usuario: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true, // una rutina activa por usuario
    },
    dias: {
      type: [diaSchema],
      validate: [
        (v) => v.length >= 1 && v.length <= MAX_DIAS,
        `La rutina tiene que tener entre 1 y ${MAX_DIAS} días`,
      ],
    },
  },
  { timestamps: true }
);

export default mongoose.model('Routine', routineSchema);
