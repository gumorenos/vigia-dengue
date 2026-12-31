'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { huella } = require('../herramientas/version.js');

const leer = f => fs.readFileSync(path.join(__dirname, '..', 'public', f), 'utf8');

test('la versión corresponde a los archivos (si falla: node herramientas/version.js)', () => {
  const h = huella();
  assert.ok(leer('version.js').includes(`huella: '${h}'`), 'public/version.js está desactualizado');
  assert.ok(leer('sw.js').includes(`const VERSION = 'vigia-dengue-${h}';`), 'public/sw.js está desactualizado');
  assert.match(leer('version.js'), /fecha: '\d{4}-\d{2}-\d{2}'/);
});
/* Un archivo repetido hace fallar la instalación y la app deja de abrir sin internet. */
test('la lista de archivos guardados no repite ninguno y trae los de la portada', () => {
  const lista = [.../const ARCHIVOS = \[([\s\S]*?)\];/.exec(leer('sw.js'))[1].matchAll(/'([^']+)'/g)].map(x => x[1]);
  assert.strictEqual(new Set(lista).size, lista.length);
  for (const [, f] of leer('index.html').matchAll(/<script src="([^"]+)"/g)) assert.ok(lista.includes(f), f);
});
