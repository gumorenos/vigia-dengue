'use strict';
/* Calcula la huella de los archivos que la app guarda para usarse sin internet
   y la escribe en public/sw.js y public/version.js. Se corre antes de publicar:
     node herramientas/version.js
   Las pruebas fallan si se olvida. */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const PUBLIC = path.join(__dirname, '..', 'public');
const leer = f => fs.readFileSync(path.join(PUBLIC, f));

function guardados() {
  const m = /const ARCHIVOS = \[([\s\S]*?)\];/.exec(String(leer('sw.js')));
  return [...m[1].matchAll(/'([^']+)'/g)].map(x => (x[1] === './' ? 'index.html' : x[1]));
}

function huella() {
  const h = crypto.createHash('sha256');
  for (const f of guardados()) if (f !== 'version.js') h.update(f + '\n').update(leer(f));
  /* El propio service worker cuenta, sin la línea que este script cambia. */
  h.update(String(leer('sw.js')).replace(/const VERSION = '[^']*';/, ''));
  return h.digest('hex').slice(0, 10);
}

function escribir() {
  const h = huella();
  let actual = '';
  try { actual = String(leer('version.js')); } catch (e) { /* todavía no existe */ }
  if (actual.includes(`huella: '${h}'`)) return console.log('Sin cambios: ' + h);
  const fecha = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' });
  fs.writeFileSync(path.join(PUBLIC, 'version.js'), `/* Lo escribe herramientas/version.js. No editar a mano. */\nself.VIGIA_VERSION = { huella: '${h}', fecha: '${fecha}' };\n`);
  fs.writeFileSync(path.join(PUBLIC, 'sw.js'), String(leer('sw.js')).replace(/const VERSION = '[^']*';/, `const VERSION = 'vigia-dengue-${h}';`));
  console.log(`Versión ${h} del ${fecha}`);
}

module.exports = { huella };
if (require.main === module) escribir();
