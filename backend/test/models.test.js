import assert from 'node:assert/strict';
import test from 'node:test';
import mongoose from 'mongoose';
import Routine from '../src/models/Routine.js';
import Seguimiento from '../src/models/Seguimiento.js';
import User from '../src/models/User.js';

test('User, Routine y Seguimiento aceptan documentos válidos', async () => {
  const user = new User({
    name: 'Ana',
    email: 'ana@example.com',
    age: 28,
    weight: 68,
    goal: 'muscle',
    passwordHash: 'hash-seguro',
  });
  const routine = new Routine({
    usuario: user._id,
    dias: [{
      nombre: 'Día A',
      plantilla: 'fuerza-total-principiante',
      ejercicios: [{ orden: 1, nombre: 'Sentadilla', series: 4, repeticiones: '8', descanso: '90 seg' }],
    }],
  });
  const exerciseId = routine.dias[0].ejercicios[0]._id;
  const seguimiento = new Seguimiento({
    usuario: user._id,
    rutina: routine._id,
    diaId: routine.dias[0]._id,
    diaNombre: 'Día A',
    checks: [{ ejercicioId: exerciseId, nombre: 'Sentadilla', completado: true, pesoKg: 40 }],
  });

  await Promise.all([user.validate(), routine.validate(), seguimiento.validate()]);

  assert.ok(mongoose.isValidObjectId(seguimiento.checks[0].ejercicioId));
  assert.equal(seguimiento.checks[0].completado, true);
});

test('Seguimiento aplica valores por defecto y rechaza peso negativo', async () => {
  const seguimiento = new Seguimiento({
    usuario: new mongoose.Types.ObjectId(),
    rutina: new mongoose.Types.ObjectId(),
    diaId: new mongoose.Types.ObjectId(),
    diaNombre: 'Día A',
    checks: [{ ejercicioId: new mongoose.Types.ObjectId(), nombre: 'Sentadilla', pesoKg: -1 }],
  });

  assert.equal(seguimiento.checks[0].completado, false);
  await assert.rejects(seguimiento.validate(), (error) => {
    assert.ok(error.errors['checks.0.pesoKg']);
    return true;
  });
});

test('Routine valida cada serie cargada: peso no negativo y reps enteras', async () => {
  const conSeries = (seriesHechas) => new Routine({
    usuario: new mongoose.Types.ObjectId(),
    dias: [{ nombre: 'Día A', plantilla: 'x', ejercicios: [{ orden: 1, nombre: 'Sentadilla', seriesHechas }] }],
  });

  await conSeries([{ pesoKg: 60, reps: 8 }, { pesoKg: 62.5 }]).validate();
  await assert.rejects(conSeries([{ pesoKg: -1, reps: 8 }]).validate());
  await assert.rejects(conSeries([{ pesoKg: 60, reps: 7.5 }]).validate());
});

test('User rechaza objetivos no admitidos', async () => {
  const user = new User({
    name: 'Ana',
    email: 'ana@example.com',
    age: 28,
    weight: 68,
    goal: 'unknown',
    passwordHash: 'hash-seguro',
  });

  await assert.rejects(user.validate(), (error) => {
    assert.ok(error.errors.goal);
    return true;
  });
});
