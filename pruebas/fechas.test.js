'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const L = require('../public/logica.js');

test('las fechas se muestran como día/mes/año', () => {
  assert.strictEqual(L.fechaDMA('2027-01-05'), '05/01/2027');
  assert.strictEqual(L.fechaDMA(''), '');
});
test('las barras se ponen solas al escribir', () => {
  for (const [entra, sale] of [['05', '05'], ['0501', '05/01'], ['05012027', '05/01/2027'], ['5/', '05/'], ['5/1/2027', '05/01/2027'], ['05-01-2027', '05/01/2027'], ['26/', '26/'], ['26', '26']]) {
    assert.strictEqual(L.formatoFecha(entra), sale, entra);
  }
});
test('solo se aceptan días que existen, en orden día/mes/año', () => {
  assert.strictEqual(L.leerFecha('05/01/2027'), '2027-01-05');
  assert.strictEqual(L.leerFecha('12/30/2026'), null);
  assert.strictEqual(L.leerFecha('31/02/2027'), null);
  assert.strictEqual(L.leerFecha('05/01/27'), null);
});
test('el resumen para el médico no muestra fechas en otro orden', () => {
  const p = L.ejemplo(new Date(2026, 11, 30, 12).getTime());
  const t = L.resumenTexto(p, new Date(2026, 11, 30, 12).getTime());
  assert.match(t, /Inicio de síntomas: 26\/12\/2026/);
  assert.doesNotMatch(t, /\d{4}-\d{2}-\d{2}/);
});
test('ninguna pantalla usa el campo de fecha del navegador para mostrar fechas', () => {
  const app = fs.readFileSync(path.join(__dirname, '../public/app.js'), 'utf8');
  assert.doesNotMatch(app, /type="datetime-local"/);
  assert.strictEqual(app.match(/type="date"/g).length, 1); // solo el calendario oculto
});
