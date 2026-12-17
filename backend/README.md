# Backend de Build Routine

## Configuración

1. Instala las dependencias con `npm install`.
2. Configura `backend/.env` con `MONGODB_URI` y `JWT_SECRET` (copiá `.env.example` como guía).
   `JWT_SECRET` firma los tokens de sesión: tiene que ser largo (32+ caracteres) y secreto. Generalo con
   `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.
   `MONGODB_URI`: Para una instancia local:
   `MONGODB_URI=mongodb://127.0.0.1:27017/build-routine`. Para Atlas, usa la URI
   `mongodb+srv://` que proporciona el panel del cluster.
3. Carga el catálogo (rutinas y ejercicios) con `npm run seed`. Se puede repetir sin duplicar.
   Las fichas de ejercicios que ya existen no se tocan (se editan desde el panel de admin); `npm run seed -- --forzar`
   las vuelve a como están en `recursos/ejercicios.json`.
4. Inicia el servidor con `npm start` (o `npm run dev` durante el desarrollo).
   Ejecuta el comando desde la carpeta `backend`. La app conecta primero con
   MongoDB y luego escucha en el puerto indicado por `PORT` (3000 por defecto).
   El endpoint `GET /health` informa el estado del servidor y de la base de
   datos.

MongoDB debe estar instalado y ejecutándose en el host y puerto indicados antes
de iniciar el backend. La app no inicia el proceso de MongoDB; solo establece la
conexión con el servidor. En Windows, una vez instalado MongoDB como servicio,
puedes iniciarlo desde PowerShell como administrador con `Start-Service MongoDB`
y comprobarlo con `Get-Service MongoDB`.

La rutina de cada usuario (`Routine`, una por usuario) es una copia de las plantillas que eligió,
así los cambios del catálogo no le modifican la rutina. Cada ejercicio guarda si está completado y, en `seriesHechas`,
el peso y las reps de cada serie (pueden ser más o menos series que las del plan).
Las rutas de rutina toman el usuario del token, nunca de la URL: nadie puede ver ni tocar la rutina de otro.

Cada sesión terminada queda en `Seguimiento` como una foto (nombre, series, peso), así el historial no cambia
si después el usuario cambia de rutina. El resumen se calcula en `src/services/resumen.js` (función pura, testeada aparte)
y une el mismo ejercicio entre rutinas distintas por su ficha del catálogo.

**Volumen y 1RM** (`src/services/fuerza.js`, `resumirSeries`): el volumen suma peso × reps de cada serie que tenga
los dos datos. El 1RM se estima con la fórmula de Epley, `peso × (1 + reps / 30)`, en cada serie y se queda con el mejor,
solo entre 1 y 12 reps: con más repeticiones la estimación deja de ser confiable y se devuelve `null`. En la evolución
de cada ejercicio, el peso del día es el de la serie más pesada. Las sesiones guardadas antes del registro por serie
(un solo `pesoKg`/`repsHechas` por ejercicio) se leen como N series iguales, como se calculaban antes. El front tiene una copia de estas
funciones en `frontend/src/utils/fuerza.js` para mostrar resultados al instante (si cambiás una, cambiá la otra).

Las validaciones de los datos del usuario están en `src/validaciones/usuario.js` y las comparten el registro y el perfil.

Los modelos están en `src/models`: `User`, `Routine`, `Seguimiento`, `Plantilla` (catálogo de rutinas) y `Ejercicio` (fichas con tips y animación). Una rutina
contiene días y cada día contiene ejercicios; los identificadores de esos
subdocumentos permiten guardar checks mediante `diaId` y `ejercicioId`.

## API

| Método | Ruta | Qué devuelve |
|---|---|---|
| POST | `/api/auth/registro` | Crea la cuenta. Cuerpo: `name`, `email`, `password` (8+), `age`, `weight`, `goal` (strength, muscle, lose, wellness). 201 con `{ token, usuario }`; 409 si el correo ya existe. |
| POST | `/api/auth/login` | Cuerpo: `email`, `password`. `{ token, usuario }`; 401 si los datos no coinciden. |
| GET | `/api/auth/yo` | Requiere `Authorization: Bearer <token>`. Devuelve `{ usuario }`; 401 si el token falta, es falso o venció (dura 7 días). |
| GET | `/api/perfil` | Con token. Devuelve `{ usuario }`. |
| PATCH | `/api/perfil` | Con token. Cuerpo: cualquiera de `name`, `age`, `weight`, `goal` (solo cambia los que mandes). El correo y la contraseña no se editan acá. |
| POST | `/api/perfil/password` | Con token. Cuerpo: `actual`, `nueva` (8 a 72 caracteres, distinta de la actual). 204 si la cambió; 400 si la actual no coincide (no cierra la sesión). Si alguien se la olvidó: `npm run reset-password -- correo@ejemplo.com`. |
| GET | `/api/rutina` | Con token. La rutina del usuario logueado: `{ rutina }`, o `{ rutina: null }` si todavía no eligió. |
| PUT | `/api/rutina` | Con token. Cuerpo: `{ "plantillas": ["codigo", ...] }` (1 a 7). Copia esas plantillas como días, en orden, y reemplaza la rutina anterior. 400 si algún código no existe o pasa de 7 días. También acepta la rutina armada a mano: `{ "dias": [{ "id"?, "nombre", "ejercicios": [{ "id"?, "ejercicio": "codigo-de-la-ficha", "series": 4, "repeticiones": "8-12", "descanso": "1 min" }] }] }`; con el `id` de un ejercicio que ya estaba se conservan su check y sus pesos. |
| PATCH | `/api/rutina/ejercicios/:id` | Con token. Cuerpo: `completado` (true/false) y/o `seriesHechas`: la lista completa de series, `[{ "pesoKg": 60, "reps": 10 }, ...]` (hasta 20; peso 0-1000, reps entero 1-100, cualquiera puede ser `null`). Las series vacías del final se descartan. Devuelve `{ ejercicio }`; 404 si no es de tu rutina. |
| POST | `/api/rutina/ejercicios/:id/reemplazar` | Con token. Cuerpo: `{ "ejercicio": "codigo-de-la-ficha" }`. Cambia el ejercicio por otro del catálogo: conserva series, reps y descanso del plan, desmarca y borra las series cargadas, y guarda el original en `reemplazaA` (volver a ese código lo restaura). 400 si la ficha no existe; 404 si el ejercicio no es de tu rutina. |
| POST | `/api/rutina/dias/:diaId/terminar` | Con token. Guarda la sesión del día en el historial (`Seguimiento`) y desmarca sus checks; el peso queda como referencia. 201 con `{ sesion, rutina }`; 400 si no hay ningún ejercicio marcado. |
| GET | `/api/seguimiento/resumen` | Con token. `?dias=7` (7, 30 o 90). Devuelve `sesiones`, `ejerciciosCompletados`, `volumenKg`, `progreso` (por ejercicio: primero, último y máximo peso, mejor 1RM estimado, volumen y la serie para graficar) e `historial` (últimas 10 sesiones, con su volumen). |
| GET | `/api/seguimiento/calendario` | Con token. Las sesiones del último año como `{ sesiones: [{ fecha, completados }] }`, para la grilla de constancia. |
| GET | `/api/plantillas` | Todas las rutinas del catálogo. Filtros opcionales: `nivel` (principiante, intermedio, avanzado), `categoria`, `sexo` (masculino, femenino, unisex). Pedir un sexo también trae las unisex. |
| GET | `/api/plantillas/:codigo` | Una rutina, por ejemplo `/api/plantillas/hipertrofia-pectoral-avanzado`. 404 si no existe. |
| GET | `/api/ejercicios` | Las fichas de ejercicios activas (tips, error común, video). |
| GET | `/api/ejercicios/:codigo` | Una ficha, por ejemplo `/api/ejercicios/sentadilla-barra`, también si está desactivada (una rutina vieja puede usarla). 404 si no existe. |
| GET | `/api/admin/ejercicios` | Solo admin (401 sin sesión, 403 si la cuenta no es admin). Todas las fichas, con `activo`. |
| POST | `/api/admin/ejercicios` | Solo admin. Cuerpo: `nombre`, `musculo`, `tips` (lista de 1 a 8), `errorComun` (opcional), `codigo` (opcional: si no viene sale del nombre; minúsculas, números y guiones). 201 con la ficha; 409 si el código ya existe. |
| PATCH | `/api/admin/ejercicios/:codigo` | Solo admin. Cualquiera de `nombre`, `musculo`, `tips`, `errorComun`, `activo`. El código no se cambia. `activo: false` la saca de `/api/ejercicios` y de "Cambiar ejercicio", pero no se borra. |
| PUT | `/api/admin/ejercicios/:codigo/video` | Solo admin. Cuerpo: el archivo de video tal cual, con `Content-Type: video/webm` o `video/mp4` (hasta 25 MB; se revisan los primeros bytes). Se guarda en `backend/uploads/ejercicios/` y se sirve en `/media/ejercicios/...`. Reemplazar borra el subido antes. 415 si no es video. |
| DELETE | `/api/admin/ejercicios/:codigo/video` | Solo admin. Deja la ficha sin video. |

El rol `admin` (campo `rol` de `User`: `alumno` o `admin`) solo se da con `npm run hacer-admin -- correo@ejemplo.com`;
el registro y el perfil lo ignoran. Se lee de la base en cada pedido, así quitarlo vale al instante.

Un filtro con un valor inválido responde 400 con los valores posibles. Los errores siempre vienen como `{ "error": "mensaje" }`.

## Estructura

- `src/server.js`: conecta a MongoDB y levanta el servidor.
- `src/app.js`: arma la app de Express. No se conecta a nada; recibe los repositorios de datos.
- `src/repos/mongoRepos.js`: la única parte que consulta MongoDB.
- `src/routes/`: rutas de la API. `src/middlewares/errores.js`: respuestas de error.
- `src/middlewares/auth.js`: firma tokens y `requiereAuth`, que protege rutas y deja el id en `request.usuarioId`.
  Las contraseñas se guardan con bcrypt; la API nunca devuelve el hash.

## Tests

`npm test` corre los tests de modelos y de la API. Los de la API usan repositorios en memoria
(`test/helpers/memoriaRepos.js`) con los mismos datos de `recursos/`, así que no necesitan MongoDB.
