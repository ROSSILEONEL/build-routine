import 'dotenv/config';
import { randomInt } from 'node:crypto';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDB } from './config/database.js';
import User from './models/User.js';
import { RONDAS_BCRYPT } from './routes/auth.js';
import { validarEmail } from './validaciones/usuario.js';

// Resetea la contraseña de una cuenta cuando alguien se la olvidó (todavía no hay recuperación por email).
//   npm run reset-password -- correo@ejemplo.com
// Genera una contraseña temporal y la muestra UNA vez en la terminal: pasásela a la persona y que la cambie
// desde su Perfil. No se recibe por parámetro para que no quede guardada en el historial de la terminal.

// Sin letras que se confunden al dictarla (0/O, 1/l/I).
const ALFABETO = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const generarTemporal = (largo = 12) => Array.from({ length: largo }, () => ALFABETO[randomInt(ALFABETO.length)]).join('');

try {
  const argumento = process.argv[2];
  if (!argumento) throw new Error('Indicá el correo: npm run reset-password -- correo@ejemplo.com');
  const email = validarEmail(argumento);

  await connectDB();
  const temporal = generarTemporal();
  const usuario = await User.findOneAndUpdate(
    { email },
    { passwordHash: await bcrypt.hash(temporal, RONDAS_BCRYPT) },
    { new: true }
  ).lean();
  if (!usuario) throw new Error(`No hay ninguna cuenta con el correo ${email}`);

  console.log(`Contraseña de ${usuario.name} (${email}) reseteada.`);
  console.log(`Contraseña temporal: ${temporal}`);
  console.log('Que entre con esa y la cambie desde Perfil → Contraseña.');
} catch (error) {
  console.error('No se pudo resetear la contraseña:', error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
