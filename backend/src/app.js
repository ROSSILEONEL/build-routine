import path from 'node:path';
import express from 'express';
import { manejarErrores, rutaNoEncontrada } from './middlewares/errores.js';
import { adminRouter } from './routes/admin.js';
import { authRouter } from './routes/auth.js';
import { ejerciciosRouter } from './routes/ejercicios.js';
import { perfilRouter } from './routes/perfil.js';
import { plantillasRouter } from './routes/plantillas.js';
import { rutinaRouter } from './routes/rutina.js';
import { seguimientoRouter } from './routes/seguimiento.js';

// Arma la app sin conectarse a nada: recibe los repositorios de datos y el secreto de los tokens.
// server.js le pasa los de MongoDB; los tests le pasan datos en memoria.
// frontendDir (opcional): carpeta con el frontend ya compilado (frontend/dist). Si viene, la app también
// sirve la página, así alcanza con un solo proceso para usarla (npm start en la raíz del proyecto).
// mediosDir (opcional): carpeta donde se guardan los videos que se suben desde el panel de admin; se sirve en /media.
export function createApp({
  plantillas, ejercicios, usuarios, rutinas, seguimientos, jwtSecret, dbConectada = () => true, frontendDir = null,
  mediosDir = null,
}) {
  if (!jwtSecret) throw new Error('createApp necesita jwtSecret');

  const app = express();

  app.use(express.json({ limit: '100kb' }));

  app.get('/health', (_request, response) => {
    const connected = dbConectada();
    response.status(connected ? 200 : 503).json({
      status: connected ? 'ok' : 'unavailable',
      database: connected ? 'connected' : 'disconnected',
    });
  });

  app.use('/api/auth', authRouter(usuarios, jwtSecret));
  app.use('/api/perfil', perfilRouter(usuarios, jwtSecret));
  app.use('/api/rutina', rutinaRouter({ rutinas, plantillas, seguimientos, ejercicios }, jwtSecret));
  app.use('/api/seguimiento', seguimientoRouter(seguimientos, jwtSecret));
  app.use('/api/plantillas', plantillasRouter(plantillas));
  app.use('/api/ejercicios', ejerciciosRouter(ejercicios));
  app.use('/api/admin', adminRouter({ usuarios, ejercicios }, jwtSecret, mediosDir));

  if (mediosDir) app.use('/media', express.static(mediosDir));

  if (frontendDir) {
    app.use(express.static(frontendDir));
    // Cualquier otra página que no sea de la API devuelve la app (la navegación es con #, pero por las dudas).
    app.use((request, response, next) => {
      if (request.method !== 'GET' || /^\/(api|media)\//.test(request.path)) return next();
      response.sendFile(path.join(frontendDir, 'index.html'));
    });
  }

  app.use(rutaNoEncontrada);
  app.use(manejarErrores);

  return app;
}
