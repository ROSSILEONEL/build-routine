import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  // "online" es la versión sin servidor que se publica en https://rossileonel.github.io/build-routine/
  base: mode === 'online' ? '/build-routine/' : '/',
  server: {
    // apiLocal.js usa los catálogos y los cálculos que están fuera de frontend/
    fs: { allow: ['.', '../recursos', '../backend/src/services'] },
    // Todo lo que empiece con /api (y los videos subidos, en /media) va al backend de Express
    proxy: {
      '/api': 'http://localhost:3000',
      '/media': 'http://localhost:3000',
    },
  },
}));
