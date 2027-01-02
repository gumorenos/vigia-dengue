/* Guarda los pacientes compartidos en un archivo cifrado (AES-256-GCM).
   Sin archivo, todo queda en memoria (modo demostración y pruebas). */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const vacio = () => ({ version: 1, pacientes: [], cuentas: [], registro: [] });

function abrir(ruta, clave) {
  if (!ruta) return { datos: vacio(), guardar() {} };
  if (!clave || clave.length < 16) throw new Error('La clave de cifrado debe tener al menos 16 caracteres.');
  let sal = crypto.randomBytes(16);
  let datos = vacio();
  let llave;
  const derivar = () => crypto.scryptSync(clave, sal, 32);
  if (fs.existsSync(ruta)) {
    const x = JSON.parse(fs.readFileSync(ruta, 'utf8'));
    sal = Buffer.from(x.sal, 'base64');
    llave = derivar();
    const d = crypto.createDecipheriv('aes-256-gcm', llave, Buffer.from(x.iv, 'base64'));
    d.setAuthTag(Buffer.from(x.etiqueta, 'base64'));
    try {
      datos = JSON.parse(Buffer.concat([d.update(Buffer.from(x.cifrado, 'base64')), d.final()]).toString('utf8'));
    } catch (e) {
      throw new Error('No se pudo abrir el archivo de datos: la clave de cifrado no es la correcta o el archivo está dañado.');
    }
  } else llave = derivar();

  return {
    datos,
    guardar() {
      const iv = crypto.randomBytes(12);
      const c = crypto.createCipheriv('aes-256-gcm', llave, iv);
      const cifrado = Buffer.concat([c.update(JSON.stringify(datos), 'utf8'), c.final()]);
      fs.mkdirSync(path.dirname(ruta), { recursive: true, mode: 0o700 });
      /* Primero a un archivo aparte, para no dejar el anterior a medias. */
      fs.writeFileSync(ruta + '.tmp', JSON.stringify({ sal: sal.toString('base64'), iv: iv.toString('base64'), etiqueta: c.getAuthTag().toString('base64'), cifrado: cifrado.toString('base64') }), { mode: 0o600 });
      fs.renameSync(ruta + '.tmp', ruta);
    }
  };
}

module.exports = { abrir };
