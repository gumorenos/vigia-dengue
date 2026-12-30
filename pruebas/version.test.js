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
