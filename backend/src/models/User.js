import mongoose from 'mongoose';

export const OBJETIVOS = ['strength', 'muscle', 'lose', 'wellness'];
// admin: puede editar el catálogo de ejercicios. Se asigna con `npm run hacer-admin -- correo`, nunca desde la API.
export const ROLES = ['alumno', 'admin'];

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    age: { type: Number, required: true, min: 13, max: 100 },
    weight: { type: Number, required: true, min: 20, max: 500 },
    goal: {
      type: String,
      enum: OBJETIVOS,
      required: true,
    },
    rol: { type: String, enum: ROLES, default: 'alumno' },
    passwordHash: { type: String, required: true, select: false },
  },
  { timestamps: true }
);

export default mongoose.model('User', userSchema);
