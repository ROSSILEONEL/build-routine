// Modo desarrollo: levanta el backend (con recarga al guardar) y el frontend de Vite juntos, en una sola terminal.
//   npm run dev   →   app en http://localhost:5173 (Vite redirige /api al backend en :3000)
// Ctrl+C corta los dos.
import { spawn } from 'node:child_process';

const procesos = [
  { nombre: 'backend', args: ['--prefix', 'backend', 'run', 'dev'] },
  { nombre: 'frontend', args: ['--prefix', 'frontend', 'run', 'dev'] },
].map(({ nombre, args }) => {
  // shell: true para que "npm" funcione también en Windows (npm.cmd).
  const proceso = spawn('npm', args, { stdio: ['ignore', 'pipe', 'pipe'], shell: true });
  const prefijar = (destino) => (datos) => {
    for (const linea of String(datos).split(/\r?\n/)) if (linea.trim()) destino.write(`[${nombre}] ${linea}\n`);
  };
  proceso.stdout.on('data', prefijar(process.stdout));
  proceso.stderr.on('data', prefijar(process.stderr));
  proceso.on('exit', (codigo) => {
    console.log(`[${nombre}] terminó (código ${codigo ?? 'señal'})`);
    // Si uno se cae, cortamos el otro: mejor ver el error que quedar con la app a medias.
    cortar(codigo ?? 1);
  });
  return proceso;
});

let cortando = false;
function cortar(codigo = 0) {
  if (cortando) return;
  cortando = true;
  for (const proceso of procesos) if (proceso.exitCode === null) proceso.kill();
  process.exitCode = codigo;
}

process.on('SIGINT', () => cortar(0));
process.on('SIGTERM', () => cortar(0));
