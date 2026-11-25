 import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import mongoose from 'mongoose';
import { connectDB } from './config/database.js';
import Ejercicio from './models/Ejercicio.js';
import Plantilla from './models/Plantilla.js';

const leerJson = async (nombre) =>
  JSON.parse(await readFile(new URL(`../../recursos/${nombre}`, import.meta.url), 'utf8'));

// Los JSON usan "id"; en Mongo lo guardamos como "codigo" (el _id lo pone Mongo).
const aDocumento = ({ id, ...resto }) => ({ codigo: id, ...resto });

// Upsert por "codigo": se puede correr varias veces sin duplicar.
// soloNuevos: agrega los que faltan y no toca los que ya están (para no pisar lo editado desde el panel de admin).
async function cargar(Modelo, documentos, etiqueta, { soloNuevos = false } = {}) {
  const resultado = await Modelo.bulkWrite(
    documentos.map((documento) => (soloNuevos
      // timestamps: false para que Mongoose no le sume un $set de updatedAt (tocaría todas las fichas).
      ? { updateOne: { filter: { codigo: documento.codigo }, update: { $setOnInsert: documento }, upsert: true, timestamps: false } }
      : { replaceOne: { filter: { codigo: documento.codigo }, replacement: documento, upsert: true } }))
  );
  console.log(
    `${etiqueta}: ${resultado.upsertedCount} nuevas, ${resultado.modifiedCount} actualizadas (de ${documentos.length}).`
  );
}

// Los ejercicios se editan desde el panel de admin: la base manda. El JSON solo agrega fichas nuevas,
// salvo con "npm run seed -- --forzar", que vuelve todas las fichas del JSON a como están en el archivo.
const forzar = process.argv.includes('--forzar');

try {
  const plantillas = (await leerJson('rutinas.json')).map(aDocumento);
  const ejercicios = (await leerJson('ejercicios.json')).map(aDocumento);

  // Validamos todo antes de tocar la base: si algo está mal, no se carga nada.
  for (const p of plantillas) await new Plantilla(p).validate();
  for (const e of ejercicios) await new Ejercicio(e).validate();

  await connectDB();
  await cargar(Ejercicio, ejercicios, 'Ejercicios', { soloNuevos: !forzar });
  await cargar(Plantilla, plantillas, 'Plantillas');
} catch (error) {
  console.error('No se pudo cargar el catálogo:', error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
