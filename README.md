# Build Routine

Rutinas de entrenamiento con registro de peso y reps por serie, temporizador de descanso, técnica de cada
ejercicio, cambio de ejercicios y progreso (volumen y 1RM estimado).

## Probarla online

**https://rossileonel.github.io/build-routine/** · el desafío de hoy directo: [?desafio](https://rossileonel.github.io/build-routine/?desafio)

Es la misma app sin servidor: no pide cuenta y los datos quedan en el navegador de cada uno. Se publica sola con cada
push a `main` (`.github/workflows/deploy.yml`). Para verla en tu compu: `npm --prefix frontend run dev:online`.

## Desafío del día

Un sobre por día con una carta: una serie o una superserie, la misma para todos. El mazo está en
`frontend/src/desafio/desafios.js`; las cartas abiertas, las cumplidas y la racha se guardan en el navegador.

## Constancia

Arriba de todo: el mes actual, una grilla con los últimos 12 meses y un personaje. Cuenta como día entrenado terminar
una sesión o cumplir el desafío. Los días del año lo hacen crecer (de huevito a T-Rex musculoso); los del mes le cambian
el estado (dormido, despierto, con ritmo, en llamas). Los umbrales están en `frontend/src/constancia/constancia.js`.

## Armar la rutina

Día por día: elegís tren superior, tren inferior o full body, tocás un músculo en la grilla y agregás ejercicios con sus
series, repeticiones y descanso. También se puede partir de una rutina hecha del catálogo. "Editar rutina" conserva los
pesos que ya cargaste. Las zonas y los músculos están en `frontend/src/armar/armar.js`.

## Usarla en tu compu

Necesitás Node.js y MongoDB corriendo (en Windows queda como servicio y arranca solo con la compu).

La primera vez, configurá `backend/.env` (copiá `backend/.env.example`, ver [backend/README.md](backend/README.md)) y corré:

```
npm run setup
```

Instala las dependencias y carga el catálogo de rutinas y ejercicios.

Después, cada vez que la quieras usar:

```
npm start
```

y abrí **http://localhost:3000**. Compila la app y la sirve junto con la API en un solo proceso.

## Otros comandos (desde la raíz)

| Comando | Para qué |
|---|---|
| `npm run dev` | Desarrollo: backend con recarga + Vite en http://localhost:5173, en una sola terminal. |
| `npm test` | Tests del backend y del frontend. |
| `npm run reset-password -- correo@ejemplo.com` | Si alguien se olvidó la contraseña: genera una temporal y la muestra una vez. Después se cambia desde Perfil → Contraseña. |
| `npm run hacer-admin -- correo@ejemplo.com` | Le da a esa cuenta el panel **Admin** (catálogo de ejercicios: crear, editar, subir videos, desactivar). Con `--quitar` al final se lo saca. |

Los ejercicios se editan desde el panel Admin: la base de datos manda. `npm run setup` (o `npm --prefix backend run seed`)
solo agrega las fichas de `recursos/ejercicios.json` que falten; no pisa lo que cambiaste. Para volver todas las fichas
del archivo a su versión original: `npm --prefix backend run seed -- --forzar`. Los videos subidos quedan en
`backend/uploads/` (fuera de git: si cambiás de compu, copiá esa carpeta).

Detalles de la API y del modelo de datos en [backend/README.md](backend/README.md).
