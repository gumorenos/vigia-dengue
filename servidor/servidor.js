#!/usr/bin/env node
/* Servidor de pruebas de la fase 2: entrega la app y recibe lo que cada paciente
   decide compartir con su médico. Sin dependencias.

   No está listo para datos reales: no trae HTTPS ni cuentas por médico (hay una
   sola clave de consultorio). Ver README. */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const D = require('../public/datos.js');
const L = require('../public/logica.js');
const { abrir } = require('./almacen.js');

const PUBLICO = path.join(__dirname, '..', 'public');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2' };
const CABECERAS = {
  'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Robots-Tag': 'noindex'
};
const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sin 0/O ni 1/I
const DIA = 86400000;
const MAXIMO = 500000; // bytes por envío
const CONSENTIMIENTO = 1; // versión del texto que acepta el paciente

const huella = t => crypto.createHash('sha256').update(String(t)).digest('hex');
const igual = (a, b) => crypto.timingSafeEqual(Buffer.from(huella(a)), Buffer.from(huella(b)));
const codigoNuevo = () => Array.from({ length: 8 }, () => LETRAS[crypto.randomInt(LETRAS.length)]).join('');
const limpiarCodigo = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

class Fallo extends Error { constructor(estado, mensaje) { super(mensaje); this.estado = estado; } }

function crear({ claveMedico, consultorio = 'Consultorio de prueba', almacen = abrir(null), ahora = Date.now } = {}) {
  if (!claveMedico || claveMedico.length < 16) throw new Error('La clave del médico debe tener al menos 16 caracteres.');
  const { datos } = almacen;
  const fallos = new Map(); // intentos errados por dirección

  const bloqueado = quien => {
    const f = fallos.get(quien);
    return f && ahora() - f.desde < 10 * 60000 && f.n >= 20;
  };
  const falla = (quien, estado, mensaje) => {
    let f = fallos.get(quien);
    if (!f || ahora() - f.desde >= 10 * 60000) f = { desde: ahora(), n: 0 };
    f.n++; fallos.set(quien, f);
    return new Fallo(estado, mensaje);
  };

  const portador = req => (/^Bearer ([A-Za-z0-9_.~+/=-]{16,200})$/.exec(req.headers.authorization || '') || [])[1] || '';
  const exigirMedico = (req, quien) => {
    if (bloqueado(quien)) throw new Fallo(429, 'Demasiados intentos. Espera unos minutos.');
    if (!igual(portador(req), claveMedico)) throw falla(quien, 401, 'La clave no es correcta.');
  };
  const miPaciente = req => {
    const t = portador(req);
    const p = t && datos.pacientes.find(x => x.tokenHash === huella(t));
    if (!p) throw new Fallo(401, 'Este celular ya no está vinculado.');
    return p;
  };
  const porCodigo = (codigo, quien) => {
    if (bloqueado(quien)) throw new Fallo(429, 'Demasiados intentos. Espera unos minutos.');
    const h = huella(limpiarCodigo(codigo));
    const p = datos.pacientes.find(x => x.codigoHash === h && x.codigoVence > ahora());
    if (!p) throw falla(quien, 404, 'El código no existe o ya venció. Pide uno nuevo a tu médico.');
    return p;
  };
  /* Solo entra al almacén lo que la app sabe leer. */
  const limpiarDatos = x => {
    const { vinculo, ...p } = D.limpiarPaciente(x);
    return p;
  };
  const darCodigo = p => {
    const codigo = codigoNuevo();
    p.codigoHash = huella(codigo);
    p.codigoVence = ahora() + DIA;
    return { id: p.id, codigo, vence: p.codigoVence };
  };
  const paraMedico = p => ({
    id: p.id, nombre: p.nombre, creado: p.creado, vinculado: p.vinculado || null, enviado: p.enviado || null,
    cerrado: p.cerrado || null, dejo: p.dejo || null, datos: p.datos || null,
    esperaCodigo: !!p.codigoHash && p.codigoVence > ahora(), torniquetes: p.torniquetes || []
  });
  const buscar = id => {
    const p = datos.pacientes.find(x => x.id === id);
    if (!p) throw new Fallo(404, 'Ese paciente no existe.');
    return p;
  };

  function api(req, ruta, cuerpo, quien) {
    const m = req.method;
    if (ruta === '/api/estado' && m === 'GET') return { servidor: 'vigia-dengue', version: 1 };

    if (ruta === '/api/invitacion' && m === 'POST') {
      porCodigo(cuerpo.codigo, quien);
      return { consultorio };
    }
    if (ruta === '/api/vincular' && m === 'POST') {
      const p = porCodigo(cuerpo.codigo, quien);
      if (cuerpo.acepta !== true) throw new Fallo(400, 'Falta aceptar.');
      const token = crypto.randomBytes(32).toString('base64url');
      p.tokenHash = huella(token);
      delete p.codigoHash; delete p.codigoVence; delete p.dejo; delete p.cerrado;
      p.vinculado = ahora();
      p.consentimiento = { fecha: ahora(), version: CONSENTIMIENTO };
      p.datos = limpiarDatos(cuerpo.datos);
      p.enviado = ahora();
      almacen.guardar();
      return { token, consultorio };
    }
    if (ruta === '/api/mi' && m === 'PUT') {
      const p = miPaciente(req);
      p.datos = limpiarDatos(cuerpo.datos);
      p.enviado = ahora();
      almacen.guardar();
      return { enviado: p.enviado };
    }
    if (ruta === '/api/mi' && m === 'DELETE') {
      /* Retirar el consentimiento borra los datos del servidor. */
      const p = miPaciente(req);
      delete p.tokenHash; delete p.datos; delete p.consentimiento; delete p.enviado;
      p.dejo = ahora();
      almacen.guardar();
      return {};
    }

    if (ruta.startsWith('/api/medico/')) {
      exigirMedico(req, quien);
      if (ruta === '/api/medico/pacientes' && m === 'GET') return { consultorio, pacientes: datos.pacientes.map(paraMedico) };
      if (ruta === '/api/medico/pacientes' && m === 'POST') {
        const nombre = String(cuerpo.nombre || '').trim().slice(0, 80);
        if (!nombre) throw new Fallo(400, 'Escribe el nombre del paciente.');
        const p = { id: D.nuevoId(), nombre, creado: ahora() };
        datos.pacientes.push(p);
        const r = darCodigo(p);
        almacen.guardar();
        return r;
      }
      const r = /^\/api\/medico\/pacientes\/([A-Za-z0-9_-]{1,40})(\/codigo|\/cerrar|\/torniquete)?$/.exec(ruta);
      if (r) {
        const p = buscar(r[1]);
        if (r[2] === '/codigo' && m === 'POST') { const c = darCodigo(p); almacen.guardar(); return c; }
        if (r[2] === '/torniquete' && m === 'POST') {
          /* Prueba del torniquete: la anota el profesional. */
          const t = L.torniquete(cuerpo.pas, cuerpo.pad, cuerpo.petequias);
          if (!t) throw new Fallo(400, 'Revisa la presión y el número de petequias.');
          p.torniquetes = [...(p.torniquetes || []), { ts: ahora(), ...t }].slice(-20);
          almacen.guardar();
          return t;
        }
        if (r[2] === '/cerrar' && m === 'POST') {
          /* Pasa al historial y deja de recibir. */
          p.cerrado = ahora();
          delete p.tokenHash; delete p.codigoHash; delete p.codigoVence;
          almacen.guardar();
          return {};
        }
        if (!r[2] && m === 'DELETE') {
          datos.pacientes.splice(datos.pacientes.indexOf(p), 1);
          almacen.guardar();
          return {};
        }
      }
    }
    throw new Fallo(404, 'No existe.');
  }

  function archivo(req, res, ruta) {
    if (req.method !== 'GET' && req.method !== 'HEAD') return responder(res, 405, { error: 'No permitido.' });
    let nombre;
    try { nombre = decodeURIComponent(ruta); } catch (e) { return responder(res, 400, { error: 'Dirección no válida.' }); }
    if (nombre === '/') nombre = '/index.html';
    if (nombre === '/medico') nombre = '/medico.html';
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
      largo += t.length;
      if (largo > MAXIMO) { responder(res, 413, { error: 'Es demasiado grande.' }); req.destroy(); }
      else trozos.push(t);
    });
    req.on('end', () => {
      if (res.writableEnded) return;
      try {
        let cuerpo = {};
        if (largo) {
          if (!/^application\/json/.test(req.headers['content-type'] || '')) throw new Fallo(415, 'Se esperaba JSON.');
          try { cuerpo = JSON.parse(Buffer.concat(trozos).toString('utf8')) || {}; } catch (e) { throw new Fallo(400, 'No se entendió el envío.'); }
        }
        responder(res, 200, api(req, ruta, cuerpo, req.socket.remoteAddress));
      } catch (e) {
        if (!(e instanceof Fallo)) console.error('Error interno:', e.message);
        responder(res, e.estado || 500, { error: e instanceof Fallo ? e.message : 'Algo falló en el servidor.' });
      }
    });
  });
}

/* Pacientes inventados para mirar el panel. */
function sembrar(almacen, ahora) {
  const H = 3600000;
  const caso = (nombre, cambios) => {
    const e = L.ejemplo(ahora);
    const base = D.limpiarPaciente({ ...e, id: D.nuevoId() });
    base.ficha.nombre = nombre;
    base.ejemplo = false;
    cambios(base);
    almacen.datos.pacientes.push({ id: D.nuevoId(), nombre, creado: ahora - 4 * DIA, vinculado: ahora - 4 * DIA, enviado: ahora - H, consentimiento: { fecha: ahora - 4 * DIA, version: CONSENTIMIENTO }, datos: D.limpiarPaciente(base) });
  };
  caso('Rosa (inventada)', p => { p.alarmas = [{ id: D.nuevoId(), ts: ahora - 2 * H, signo: 'sangrado' }]; });
  caso('Julio (inventado)', () => {});
  caso('Carmen (inventada)', p => {
    p.ficha.dm = false; p.ficha.hta = false; p.ficha.gestante = false; p.ficha.obesidad = false; p.ficha.riesgoSocial = false; p.ficha.otro = ''; p.ficha.edad = 34;
    p.registros = [{ id: D.nuevoId(), ts: ahora - 2 * H, temp: 36.8, fiebre: 'no' }];
    p.orina = [{ id: D.nuevoId(), ts: ahora - 2 * H, ml: 300, horas: 4, color: 'Amarillo claro' }];
    p.alarmas = [];
  });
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
  crear({ claveMedico, almacen, consultorio: process.env.VIGIA_CONSULTORIO || undefined }).listen(puerto, host, () => {
    console.log(`App:            http://localhost:${puerto}/`);
    console.log(`Panel médico:   http://localhost:${puerto}/medico`);
    if (demo) console.log(`Clave del panel (solo esta sesión): ${claveMedico}\nModo demostración: datos inventados, nada se guarda.`);
    if (host !== '127.0.0.1') console.log('Aviso: sin HTTPS. No uses datos reales en una red.');
  });
}

module.exports = { crear, sembrar };
if (require.main === module) principal();
