'use strict';
/* Junta los límites de distrito (IGN, publicados por OCHA, CC BY-IGO) en
   public/limites.json, con el que la app sabe en qué distrito está la persona
   sin enviar su ubicación. Parte de los archivos limites-01..25.json de Barrio 24:
     node herramientas/limites.js ruta/a/barrio-24/public/limites
   Las coordenadas se guardan como enteros (grados × 10 000, unos 11 m) y cada
   punto como diferencia con el anterior, para que pese menos. */
const fs = require('node:fs');
const path = require('node:path');

const FACTOR = 10000;
function comprimir(anillo) {
  let x = 0, y = 0;
  const out = [];
  for (const [lon, lat] of anillo) {
    const X = Math.round(lon * FACTOR), Y = Math.round(lat * FACTOR);
    if (out.length && X === x && Y === y) continue;
    out.push(X - x, Y - y);
    x = X; y = Y;
  }
  return out;
}

module.exports = { comprimir, FACTOR };

if (require.main === module) {
  const carpeta = process.argv[2];
  if (!carpeta) { console.error('Uso: node herramientas/limites.js carpeta-de-limites'); process.exit(1); }
  const distritos = fs.readdirSync(carpeta).filter(f => /^limites-\d\d\.json$/.test(f)).sort()
    .flatMap(f => JSON.parse(fs.readFileSync(path.join(carpeta, f), 'utf8')).districts);
  const salida = {
    fuente: 'Instituto Geográfico Nacional (IGN), publicados por OCHA en el Humanitarian Data Exchange, CC BY-IGO',
    factor: FACTOR,
    distritos: distritos.map(d => [d.code, d.polygons.map(p => p.map(comprimir))])
  };
  fs.writeFileSync(path.join(__dirname, '..', 'public', 'limites.json'), JSON.stringify(salida));
  console.log(`${distritos.length} distritos`);
}
