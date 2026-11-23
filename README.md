# Build Routine

Rutinas de entrenamiento con registro de peso y reps por serie, temporizador de descanso, técnica de cada
ejercicio, cambio de ejercicios y progreso (volumen y 1RM estimado).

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

Detalles de la API y del modelo de datos en [backend/README.md](backend/README.md).
