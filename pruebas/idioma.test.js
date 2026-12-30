'use strict';
const test = require('node:test');
const assert = require('node:assert');
const I = require('../public/idioma.js');

test('traduce textos fijos y conserva los espacios', () => {
  assert.strictEqual(I.traducir(' Guardar '), ' Save ');
  assert.strictEqual(I.traducir('Orina muy escasa.'), 'Very little urine.');
});
test('traduce frases con datos', () => {
  assert.strictEqual(I.traducir('Día 4'), 'Day 4');
  assert.strictEqual(I.traducir('Fase febril · martes 29 de diciembre'), 'Febrile phase · Tuesday, December 29');
  assert.strictEqual(I.traducir('Revisa el peso: escribe un número entre 1 y 300.'), 'Check weight: enter a number from 1 to 300.');
});
test('deja igual lo que no conoce, como los nombres', () => {
  assert.strictEqual(I.traducir('Ana Prueba'), 'Ana Prueba');
});

test('traduce signos, análisis y medicamentos dentro de frases', () => {
  assert.strictEqual(I.traducir('Dolor abdominal intenso, Vómitos persistentes. No se anota solo.'), 'Severe abdominal pain, persistent vomiting. It is not saved automatically.');
  assert.strictEqual(I.traducir('Análisis: TGO 80, TGP 60, leptospirosis: Sí'), 'Lab: AST 80, ALT 60, leptospirosis: yes');
  assert.match(I.traducir('Anotaste ibuprofeno, dexametasona. Con dengue hay que evitar antiinflamatorios y corticoides. Consulta hoy a tu médico.'), /^You logged ibuprofen, dexamethasone\./);
  assert.strictEqual(I.traducir('Pregunta 1 de 8'), 'Question 1 of 8');
});
