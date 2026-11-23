import assert from 'node:assert/strict';
import test from 'node:test';
import { calcularVolumen, estimar1RM, resumirSeries } from '../src/services/fuerza.js';

test('resumirSeries suma el volumen de cada serie y elige la serie top y el mejor 1RM', () => {
  const resultado = resumirSeries([
    { pesoKg: 60, reps: 10 }, // 1RM 80
    { pesoKg: 65, reps: 8 }, // 1RM 82.3
    { pesoKg: 70, reps: 5 }, // 1RM 81.7
    { pesoKg: 70, reps: 3 }, // mismo peso, menos reps: no es la top
  ]);
  assert.deepEqual(resultado, { pesoKg: 70, reps: 5, volumenKg: 600 + 520 + 350 + 210, rmEstimado: 82.3 });
});

test('resumirSeries ignora lo que falta y devuelve null si no hay ningún peso', () => {
  assert.deepEqual(resumirSeries([{ pesoKg: 50, reps: null }, { pesoKg: null, reps: 10 }]), {
    pesoKg: 50, reps: null, volumenKg: null, rmEstimado: null,
  });
  assert.equal(resumirSeries([{ pesoKg: null, reps: 10 }]), null);
  assert.equal(resumirSeries([]), null);
  assert.equal(resumirSeries(undefined), null);
});

test('estimar1RM usa Epley y redondea a un decimal', () => {
  assert.equal(estimar1RM(100, 1), 100); // 1 rep: el 1RM es el peso
  assert.equal(estimar1RM(100, 10), 133.3); // 100 × (1 + 10/30)
  assert.equal(estimar1RM(60, 5), 70);
});

test('estimar1RM devuelve null cuando no es confiable o faltan datos', () => {
  assert.equal(estimar1RM(100, 13), null); // más de 12 reps
  assert.equal(estimar1RM(100, 0), null);
  assert.equal(estimar1RM(100, 2.5), null);
  assert.equal(estimar1RM(0, 5), null);
  assert.equal(estimar1RM(null, 5), null);
  assert.equal(estimar1RM(80, null), null);
});

test('calcularVolumen multiplica series × reps × peso', () => {
  assert.equal(calcularVolumen(50, 10, 4), 2000);
  assert.equal(calcularVolumen(22.5, 12, 3), 810);
  assert.equal(calcularVolumen(50, 10, null), 500); // sin series en el catálogo cuenta una
  assert.equal(calcularVolumen(50, null, 4), null);
  assert.equal(calcularVolumen(0, 10, 4), null);
});
