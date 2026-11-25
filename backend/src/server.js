import 'dotenv/config';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { createApp } from './app.js';
import { connectDB } from './config/database.js';
import { ejerciciosRepo, plantillasRepo, rutinasRepo, seguimientosRepo, usuariosRepo } from './repos/mongoRepos.js';

const port = process.env.PORT || 3000;
// El frontend compilado (npm run build en frontend/). Si existe, este mismo servidor sirve la app.
const FRONTEND_DIST = fileURLToPath(new URL('../../frontend/dist', import.meta.url));
// Videos de ejercicios subidos desde el panel de admin (no van al repositorio: ver .gitignore).
const MEDIOS_DIR = fileURLToPath(new URL('../uploads', import.meta.url));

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
    frontendDir: existsSync(path.join(FRONTEND_DIST, 'index.html')) ? FRONTEND_DIST : null,
    mediosDir: MEDIOS_DIR,
  });
  app.listen(port, () => {
    console.log(`Servidor listo: http://localhost:${port}`);
    if (!existsSync(path.join(FRONTEND_DIST, 'index.html'))) {
      console.log('(Sin frontend compilado: solo la API. Para la app completa usá "npm start" en la raíz del proyecto.)');
    }
  });
} catch (error) {
  console.error('No se pudo iniciar el servidor:', error.message);
  process.exitCode = 1;
}
