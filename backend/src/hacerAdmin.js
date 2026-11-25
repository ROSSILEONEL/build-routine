import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from './config/database.js';
import User from './models/User.js';
import { validarEmail } from './validaciones/usuario.js';

// Da (o quita) el rol de administrador a una cuenta. El admin ve el panel para editar el catálogo de ejercicios.
//   npm run hacer-admin -- correo@ejemplo.com
//   npm run hacer-admin -- correo@ejemplo.com --quitar
// No hay forma de hacerse admin desde la app: solo con acceso a la compu donde corre la base.

try {
  const argumentos = process.argv.slice(2);
  const quitar = argumentos.includes('--quitar');
  const argumento = argumentos.find((a) => !a.startsWith('--'));
  if (!argumento) throw new Error('Indicá el correo: npm run hacer-admin -- correo@ejemplo.com');
  const email = validarEmail(argumento);

  await connectDB();
  const rol = quitar ? 'alumno' : 'admin';
  const usuario = await User.findOneAndUpdate({ email }, { rol }, { new: true }).lean();
  if (!usuario) throw new Error(`No hay ninguna cuenta con el correo ${email}`);

  console.log(quitar
    ? `${usuario.name} (${email}) ya no es administrador.`
    : `${usuario.name} (${email}) ahora es administrador. Recargá la app para ver la sección Admin.`);
} catch (error) {
  console.error('No se pudo cambiar el rol:', error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
