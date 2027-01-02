#!/usr/bin/env node
/* Servidor de pruebas de la fase 2: entrega la app y recibe lo que cada paciente
   decide compartir con su médico. Sin dependencias.

   No está listo para datos reales: no trae HTTPS. Ver README. */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { crearNucleo, frenosEnMemoria, inventados, Fallo, CLAVE_VALIDA, MAXIMO } = require('./nucleo.js');
const { abrir } = require('./almacen.js');

const PUBLICO = path.join(__dirname, '..', 'public');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2' };
const CABECERAS = {
  'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Robots-Tag': 'noindex'
};

function crear({ claveMedico, consultorio, almacen = abrir(null), ahora = Date.now, prueba = false } = {}) {
  if (!claveMedico || !CLAVE_VALIDA.test(claveMedico)) throw new Error('La clave del médico debe tener entre 16 y 200 caracteres: letras sin tilde ni ñ, números y _ . ~ + / = - (sin espacios).');
  const api = crearNucleo({ claveMedico, consultorio, almacen, ahora, prueba, frenos: frenosEnMemoria(ahora) });

  function archivo(req, res, ruta) {
    if (req.method !== 'GET' && req.method !== 'HEAD') return responder(res, 405, { error: 'No permitido.' });
    let nombre;
    try { nombre = decodeURIComponent(ruta); } catch (e) { return responder(res, 400, { error: 'Dirección no válida.' }); }
    if (nombre.includes('\0')) return responder(res, 400, { error: 'Dirección no válida.' });
    if (nombre === '/') nombre = '/index.html';
    if (nombre === '/medico') nombre = '/medico.html';
    if (nombre === '/laminas') nombre = '/laminas.html';
    const destino = path.join(PUBLICO, path.normalize(nombre));
    if (!destino.startsWith(PUBLICO + path.sep) || !TIPOS[path.extname(destino)]) return responder(res, 404, { error: 'No existe.' });
    fs.readFile(destino, (error, contenido) => {
      if (error) return responder(res, 404, { error: 'No existe.' });
      res.writeHead(200, { ...CABECERAS, 'Content-Type': TIPOS[path.extname(destino)], 'Cache-Control': 'no-cache' });
      res.end(req.method === 'HEAD' ? undefined : contenido);
    });
  }

  function responder(res, estado, cuerpo) {
    res.writeHead(estado, { ...CABECERAS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(cuerpo));
  }

  return http.createServer((req, res) => {
    const ruta = req.url.split('?')[0];
    if (!ruta.startsWith('/api/')) return archivo(req, res, ruta);
    const trozos = [];
    let largo = 0;
    req.on('data', t => {
      if (res.writableEnded) return;
      largo += t.length;
      if (largo > MAXIMO) { responder(res, 413, { error: 'Es demasiado grande.' }); req.destroy(); }
      else trozos.push(t);
    });
    req.on('end', async () => {
      if (res.writableEnded) return;
      try {
        let cuerpo = {};
        if (largo) {
          if (!/^application\/json/.test(req.headers['content-type'] || '')) throw new Fallo(415, 'Se esperaba JSON.');
          try { cuerpo = JSON.parse(Buffer.concat(trozos).toString('utf8')) || {}; } catch (e) { throw new Fallo(400, 'No se entendió el envío.'); }
        }
        responder(res, 200, await api({ metodo: req.method, ruta, cuerpo, auth: req.headers.authorization, quien: req.socket.remoteAddress }));
      } catch (e) {
        if (!(e instanceof Fallo)) console.error('Error interno:', e.message);
        responder(res, e.estado || 500, { error: e instanceof Fallo ? e.message : 'Algo falló en el servidor.' });
      }
    });
  });
}

function sembrar(almacen, ahora) {
  almacen.datos.pacientes.push(...inventados(ahora));
}

function principal() {
  const demo = process.argv.includes('--demo');
  const puerto = Number(process.env.PORT) || 8787;
  const host = process.env.HOST || '127.0.0.1';
  let claveMedico = process.env.VIGIA_CLAVE_MEDICO;
  let almacen;
  if (demo) {
    claveMedico = claveMedico || crypto.randomBytes(12).toString('base64url');
    almacen = abrir(null);
    sembrar(almacen, Date.now());
  } else {
    if (!claveMedico || !process.env.VIGIA_CLAVE_DATOS) {
      console.error('Define VIGIA_CLAVE_MEDICO y VIGIA_CLAVE_DATOS (16 caracteres o más cada una), o usa --demo para probar con datos inventados.');
      process.exit(1);
    }
    almacen = abrir(process.env.VIGIA_ARCHIVO || path.join(__dirname, 'datos', 'pacientes.cifrado'), process.env.VIGIA_CLAVE_DATOS);
  }
  crear({ claveMedico, almacen, prueba: demo, consultorio: process.env.VIGIA_CONSULTORIO || undefined }).listen(puerto, host, () => {
    console.log(`App:            http://localhost:${puerto}/`);
    console.log(`Panel médico:   http://localhost:${puerto}/medico`);
    if (demo) console.log(`Clave del dueño (solo esta sesión): ${claveMedico}\nCon ella se crean las cuentas de los médicos, que son las que ven pacientes.\nModo demostración: datos inventados, nada se guarda.`);
    if (host !== '127.0.0.1') console.log('Aviso: sin HTTPS. No uses datos reales en una red.');
  });
}

module.exports = { crear, sembrar };
if (require.main === module) principal();
