import 'dotenv/config';
import mongoose from 'mongoose';
import { createApp } from './app.js';
import { connectDB } from './config/database.js';
import { ejerciciosRepo, plantillasRepo, rutinasRepo, seguimientosRepo, usuariosRepo } from './repos/mongoRepos.js';

const port = process.env.PORT || 3000;

try {
  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret || jwtSecret.length < 32) {
    throw new Error('Configurá JWT_SECRET en backend/.env (mínimo 32 caracteres). Ver README.');
  }

  await connectDB();
  const app = createApp({
    plantillas: plantillasRepo,
    ejercicios: ejerciciosRepo,
    usuarios: usuariosRepo,
    rutinas: rutinasRepo,
    seguimientos: seguimientosRepo,
    jwtSecret,
    dbConectada: () => mongoose.connection.readyState === 1,
  });
  app.listen(port, () => console.log(`Servidor listo: http://localhost:${port}`));
} catch (error) {
  console.error('No se pudo iniciar el servidor:', error.message);
  process.exitCode = 1;
}
