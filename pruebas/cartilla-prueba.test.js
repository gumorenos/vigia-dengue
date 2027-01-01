'use strict';
const test = require('node:test');
const assert = require('node:assert');

globalThis.window = { Logica: require('../public/logica.js') };
require('../public/vistas.js');
const L = globalThis.window.Logica;
const G = require('../public/gravedad.js');
const { tablaCartilla, modeloHoja } = globalThis.window.Vistas;

const AHORA = new Date(2026, 11, 23, 20, 0).getTime();
const ts = (dia, hora) => new Date(2026, 11, 20 + dia, hora, 0).getTime();
const base = () => ({ ...L.vacio(), ficha: { ...L.vacio().ficha, inicio: '2026-12-21' } });

/* Caso inventado: un día solo con «no pudo tomar» y un remedio. */
const caso = () => ({ ...base(), liquidos: [{ id: 'a', ts: ts(1, 9), ml: 0, noTolera: true }], remedios: [{ id: 'b', ts: ts(1, 10), nombre: 'Paracetamol', mg: 500 }] });

test('la cartilla muestra los remedios y no cuenta 0 mL cuando no pudo tomar', () => {
  const html = tablaCartilla(caso(), true);
  assert.match(html, /<tr><td>Remedios tomados<\/td><td>Paracetamol 500 mg 10:00<\/td>/);
  assert.match(html, /<tr><td>Líquidos \(mL\)<\/td><td>No toleró 09:00<\/td>/);
});

test('la hoja y el resumen tampoco ponen 0 mL', () => {
  const filas = JSON.stringify(modeloHoja(caso(), AHORA));
  assert.ok(filas.includes('["Líquidos (mL)",[["No toleró 09:00"]'), filas);
  const resumen = L.resumenTexto(caso(), AHORA);
  assert.ok(!resumen.includes('0 mL'), resumen);
  assert.ok(resumen.includes('No pudo tomar líquidos o los vomitó'));
});

test('el hematocrito que sigue subiendo sale en un solo renglón', () => {
  const p = { ...base(), lab: [1, 2, 3].map(d => ({ id: 'h' + d, ts: ts(d, 8), hto: 38 + 3 * d })) };
  const motivos = G.clasificar(p, AHORA).motivos.filter(m => /^Hematocrito/.test(m.texto));
  assert.strictEqual(motivos.length, 1, JSON.stringify(motivos));
  assert.match(motivos[0].texto, /dos análisis seguidos|sigue subiendo/);
});
