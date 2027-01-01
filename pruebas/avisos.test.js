'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const A = require('../public/avisos.js');

const worker = import('../avisos/worker.mjs');
let SQLite = null;
try { SQLite = require('node:sqlite'); } catch (e) { /* Node sin SQLite: se saltan las pruebas con base */ }

/* La base D1 imitada con SQLite en memoria. */
function base() {
  const db = new SQLite.DatabaseSync(':memory:');
  db.exec(fs.readFileSync(path.join(__dirname, '..', 'avisos', 'esquema.sql'), 'utf8'));
  return {
    batch: async lista => { for (const s of lista) await s.run(); },
    prepare(sql) {
      let v = [];
      const p = {
        bind: (...x) => { v = x; return p; },
        first: async () => db.prepare(sql).get(...v) || null,
        all: async () => ({ results: db.prepare(sql).all(...v) }),
        run: async () => { db.prepare(sql).run(...v); }
      };
      return p;
    }
  };
}
const DESTINO = 'https://fcm.googleapis.com/fcm/send/abc';
const ORIGEN = 'https://vigia-dengue.pages.dev';
const AHORA = Date.UTC(2026, 11, 31, 12, 0, 0);
const pedido = (metodo, ruta, cuerpo, origen = ORIGEN) => new Request('https://avisos.ejemplo' + ruta, { method: metodo, headers: origen ? { Origin: origen } : {}, body: cuerpo ? JSON.stringify(cuerpo) : undefined });

test('las horas del celular pasan a UTC (Lima va 5 horas atrás)', () => {
  assert.strictEqual(A.minutosUTC('08:00', 300), 780);
  assert.strictEqual(A.minutosUTC('20:00', 300), 60);
  assert.strictEqual(A.minutosUTC('00:30', -60), 1410);
  assert.deepStrictEqual(A.armar(DESTINO, ['20:00', '08:00', '08:00'], 5, 300), { destino: DESTINO, horas: [60, 780], hasta: 5 });
});

test('iPhone sin instalar pide ponerla en la pantalla de inicio', () => {
  const base = { isSecureContext: true, PushManager: 1, Notification: 1 };
  assert.strictEqual(A.soporte({ ...base, navigator: { userAgent: 'iPhone', serviceWorker: 1 } }), 'instalar');
  assert.strictEqual(A.soporte({ ...base, navigator: { userAgent: 'iPhone', serviceWorker: 1, standalone: true } }), 'si');
  assert.strictEqual(A.soporte({ ...base, navigator: { userAgent: 'Android', serviceWorker: 1 } }), 'si');
  assert.strictEqual(A.soporte({ isSecureContext: true, navigator: { userAgent: 'Android', serviceWorker: 1 } }), 'no');
});

test('solo acepta direcciones de los servicios de notificaciones', async () => {
  const W = await worker;
  for (const u of [DESTINO, 'https://updates.push.services.mozilla.com/wpush/v2/x', 'https://web.push.apple.com/x', 'https://wns2-par02p.notify.windows.com/w/?token=1']) assert.ok(W.destinoValido(u), u);
  for (const u of ['http://fcm.googleapis.com/x', 'https://fcm.googleapis.com.ejemplo.com/x', 'https://ejemplo.com/x', 'https://a:b@fcm.googleapis.com/x', 'https://fcm.googleapis.com:8443/x', 'https://xpush.apple.com/x', 7]) assert.ok(!W.destinoValido(u), String(u));
});

test('calcula la siguiente hora y revisa lo que llega', async () => {
  const W = await worker;
  assert.strictEqual(W.siguiente([60, 780], AHORA), Date.UTC(2026, 11, 31, 13, 0));
  assert.strictEqual(W.siguiente([60, 720], AHORA), Date.UTC(2027, 0, 1, 1, 0));
  const bien = { destino: DESTINO, horas: [780, 60, 60], hasta: AHORA + 86400000 };
  assert.deepStrictEqual(W.validar(bien, AHORA).horas, [60, 780]);
  for (const mal of [{ horas: [] }, { horas: [1440] }, { horas: ['8'] }, { horas: [1, 2, 3, 4, 5] }, { hasta: AHORA - 1 }, { hasta: AHORA + 40 * 86400000 }]) assert.strictEqual(W.validar({ ...bien, ...mal }, AHORA), null);
});

test('el servidor guarda, avisa a la hora, sin contenido y firmado, y borra', { skip: !SQLite }, async () => {
  const W = await worker;
  const env = { DB: base() };
  const enviados = [];
  let estado = 201;
  const pedir = async (url, opciones) => { enviados.push({ url, ...opciones }); return { status: estado }; };
  const llamar = (metodo, ruta, cuerpo, ahora = AHORA, origen) => W.atender(pedido(metodo, ruta, cuerpo, origen), env, ahora, pedir);

  assert.strictEqual((await llamar('GET', '/clave', null, AHORA, 'https://otra.ejemplo')).status, 403);
  const { publica } = await (await llamar('GET', '/clave')).json();
  assert.strictEqual((await (await llamar('GET', '/clave')).json()).publica, publica);

  const cuerpo = { destino: DESTINO, horas: [780], hasta: AHORA + 2 * 86400000, nombre: 'no se guarda' };
  assert.strictEqual((await llamar('POST', '/avisos', { ...cuerpo, destino: 'https://ejemplo.com/x' })).status, 400);
  assert.strictEqual((await llamar('POST', '/avisos', cuerpo)).status, 200);
  assert.deepStrictEqual(Object.keys(await env.DB.prepare('SELECT * FROM avisos').first()).sort(), ['destino', 'hasta', 'horas', 'proximo', 'prueba']);

  /* Antes de la hora no sale nada; a la hora sale uno. */
  assert.deepStrictEqual(await W.revisar(env.DB, AHORA, pedir), []);
  assert.deepStrictEqual(await W.revisar(env.DB, AHORA + 3600000, pedir), [201]);
  const [envio] = enviados;
  assert.strictEqual(envio.url, DESTINO);
  assert.strictEqual(envio.body, undefined);
  assert.strictEqual(envio.headers.TTL, '3600');
  const [, jwt, k] = /^vapid t=([^,]+), k=(.+)$/.exec(envio.headers.Authorization);
  assert.strictEqual(k, publica);
  const [cabeza, datos, sello] = jwt.split('.');
  assert.strictEqual(JSON.parse(Buffer.from(datos, 'base64url')).aud, 'https://fcm.googleapis.com');
  const llave = await crypto.subtle.importKey('raw', Buffer.from(publica, 'base64url'), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  assert.ok(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, llave, Buffer.from(sello, 'base64url'), new TextEncoder().encode(`${cabeza}.${datos}`)));

  /* El aviso de prueba: uno por minuto y solo a quien ya activó. */
  assert.strictEqual((await llamar('POST', '/prueba', { destino: DESTINO })).status, 200);
  assert.strictEqual((await llamar('POST', '/prueba', { destino: DESTINO }, AHORA + 1000)).status, 429);
  assert.strictEqual((await llamar('POST', '/prueba', { destino: DESTINO + 'z' })).status, 404);

  /* El último día se borra después de avisar. */
  assert.deepStrictEqual(await W.revisar(env.DB, AHORA + 25 * 3600000, pedir), [201]);
  assert.strictEqual(await env.DB.prepare('SELECT * FROM avisos').first(), null);

  /* Uno muy atrasado no se envía; una dirección de baja se borra. */
  await llamar('POST', '/avisos', cuerpo);
  assert.deepStrictEqual(await W.revisar(env.DB, AHORA + 3 * 3600000, pedir), []);
  estado = 410;
  assert.deepStrictEqual(await W.revisar(env.DB, AHORA + 25 * 3600000, pedir), [410]);
  assert.strictEqual(await env.DB.prepare('SELECT * FROM avisos').first(), null);

  /* Apagar borra al momento. */
  await llamar('POST', '/avisos', cuerpo);
  assert.strictEqual((await llamar('DELETE', '/avisos', { destino: DESTINO })).status, 200);
  assert.strictEqual(await env.DB.prepare('SELECT * FROM avisos').first(), null);
});

test('frena por conexión los celulares nuevos, sin tocar a los que ya están', { skip: !SQLite }, async () => {
  const W = await worker;
  const cuentas = new Map();
  const freno = tope => ({ limit: async ({ key }) => { cuentas.set(tope + key, (cuentas.get(tope + key) || 0) + 1); return { success: cuentas.get(tope + key) <= tope }; } });
  const env = { DB: base(), FRENO: freno(60), FRENO_NUEVOS: freno(2) };
  const activar = (destino, ip = '190.0.0.1') => W.atender(new Request('https://avisos.ejemplo/avisos', {
    method: 'POST', headers: { Origin: ORIGEN, 'CF-Connecting-IP': ip },
    body: JSON.stringify({ destino, horas: [780], hasta: AHORA + 86400000 })
  }), env, AHORA);
  assert.strictEqual((await activar(DESTINO + '1')).status, 200);
  assert.strictEqual((await activar(DESTINO + '2')).status, 200);
  assert.strictEqual((await activar(DESTINO + '3')).status, 429);
  assert.strictEqual((await activar(DESTINO + '1')).status, 200);
  assert.strictEqual((await activar(DESTINO + '3', '190.0.0.2')).status, 200);
  assert.deepStrictEqual(Object.keys(await env.DB.prepare('SELECT * FROM avisos').first()).sort(), ['destino', 'hasta', 'horas', 'proximo', 'prueba']);
  for (let i = 0; i < 60; i++) await activar(DESTINO + '1', '190.0.0.9');
  assert.strictEqual((await activar(DESTINO + '1', '190.0.0.9')).status, 429);
  /* Si el contador falla, se deja pasar. */
  const roto = { limit: async () => { throw new Error('caído'); } };
  env.FRENO = env.FRENO_NUEVOS = roto;
  assert.strictEqual((await activar(DESTINO + '4')).status, 200);
  assert.strictEqual(W.conexion('2800:200:e840:1a2:aaaa:bbbb:cccc:1'), W.conexion('2800:200:e840:01a2::9'));
  assert.notStrictEqual(W.conexion('2800:200:e840:1a2::1'), W.conexion('2800:200:e840:1a3::1'));
  assert.strictEqual(W.conexion('190.0.0.1'), '190.0.0.1');
});

test('no junta en memoria un envío grande, aunque no diga su tamaño', async () => {
  const W = await worker;
  const { leer } = await import('../servidor/leer.mjs');
  for (const f of [W.leer, leer]) {
    let pedidos = 0;
    const sinFin = new ReadableStream({ pull: c => { pedidos++; c.enqueue(new Uint8Array(1000)); } });
    assert.strictEqual(await f(new Request('https://x.ejemplo', { method: 'POST', body: sinFin, duplex: 'half' }), 2000), null);
    assert.ok(pedidos < 10, String(pedidos));
    assert.strictEqual(await f(new Request('https://x.ejemplo', { method: 'POST', body: 'ñandú' }), 2000), 'ñandú');
  }
});

test('la web solo deja usar la ubicación y el micrófono a la propia app', () => {
  const cabeceras = fs.readFileSync(path.join(__dirname, '..', 'public', '_headers'), 'utf8');
  assert.match(cabeceras, /Permissions-Policy: geolocation=\(self\), microphone=\(self\), camera=\(\)/);
});
