'use strict';
const test = require('node:test');
const assert = require('node:assert');
const H = require('../public/hospitales.js');
const herramienta = require('../herramientas/hospitales.js');

test('la lista tiene todas las unidades de dengue vigentes, con su fecha', () => {
  assert.strictEqual(H.registro, '2026-11-30');
  assert.strictEqual(H.tablero, '2026-12-29');
  assert.strictEqual(H.lista.filter(x => x[10]).length, 89); // una de las 90 está de baja en el registro
  assert.ok(H.lista.length > 250);
});
test('no lista el establecimiento que el registro marca de baja', () => {
  assert.ok(!H.lista.some(x => x[0] === 'Piura' && /^Centro de Salud Castilla$/.test(x[3])));
});
test('cada fila está completa y los teléfonos se pueden marcar', () => {
  for (const x of H.lista) {
    assert.strictEqual(x.length, 11);
    assert.ok(x[0] && x[2] && x[3], x.join('|'));
    assert.match(x[7], /^(\d{9})?$/, x[3]);
    if (x[8]) assert.ok(x[8] < 0.5 && x[8] > -19 && x[9] < -68 && x[9] > -82, x[3]);
  }
});
test('el teléfono se arma con el código de la región', () => {
  const t = herramienta.telefono;
  assert.strictEqual(t('771159', 'AMAZONAS'), '041771159');
  assert.strictEqual(t('(01) 471-4545 / 999', 'LIMA'), '014714545');
  assert.strictEqual(t('+51 970935640', 'PIURA'), '970935640');
  assert.strictEqual(t('000000', 'PIURA'), '');
});

