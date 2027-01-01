'use strict';
/* «Escuchar» con voz grabada: cada audio está atado a su texto. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const H = require('../public/habla.js');
const L = require('../public/logica.js');

const PUBLIC = path.join(__dirname, '..', 'public');
const leer = f => fs.readFileSync(path.join(PUBLIC, f));
const corto = d => crypto.createHash('sha256').update(d).digest('hex').slice(0, 8);
const caja = { self: {} };
vm.runInNewContext(String(leer('voz/lista.js')), caja);
const AUDIOS = { ...caja.self.VIGIA_VOZ.audios };

test('cada texto que se lee tiene su audio (si falla: python3 herramientas/voz.py)', () => {
  for (const texto of L.textosDeVoz()) {
    const archivo = AUDIOS[texto];
    assert.ok(archivo, 'sin audio: ' + texto);
    const datos = leer('voz/' + archivo);
    assert.strictEqual(archivo, `${corto(texto)}-${corto(datos)}.mp3`, 'el audio no es el de este texto: ' + texto);
  }
});

test('no quedan audios ni textos viejos', () => {
  assert.deepStrictEqual(Object.keys(AUDIOS).sort(), [...new Set(L.textosDeVoz())].sort());
  assert.deepStrictEqual(fs.readdirSync(path.join(PUBLIC, 'voz')).filter(f => f.endsWith('.mp3')).sort(), Object.values(AUDIOS).sort());
});

test('en pantalla solo se leen las frases que están grabadas', () => {
  const usos = String(leer('app.js')).split('data-leer>').slice(1).map(x => x.slice(0, x.indexOf('<')));
  assert.deepStrictEqual(usos, ['${s.pregunta}', '${L.ayudaDeSigno(s)}', '${L.TEXTOS_ALARMA.titulo}', '${L.TEXTOS_ALARMA.aviso}', '${L.nombreSigno(x.signo)}', '${L.TEXTOS_ALARMA.sangrado}']);
});

function aparato(resultado) {
  const sonados = [], estados = [], fallos = [];
  const audio = { src: '', pausado: 0, play() { sonados.push(this.src); return resultado ? resultado() : Promise.resolve(); }, pause() { this.pausado++; } };
  const r = H.crearReproductor(audio, { alEstado: e => estados.push(e), alFallo: i => fallos.push(i) });
  return { r, audio, sonados, estados, fallos };
}

test('audios: uno tras otro por el mismo reproductor, con pausa y seguir', () => {
  const m = aparato();
  m.r.empezar(['a.mp3', 'b.mp3']);
  m.audio.onended();
  assert.deepStrictEqual(m.sonados, ['a.mp3', 'b.mp3']);
  m.r.pausar();
  assert.strictEqual(m.r.estado(), 'pausa');
  m.r.seguir();
  assert.strictEqual(m.r.estado(), 'leyendo');
  m.audio.onended();
  assert.strictEqual(m.r.estado(), 'quieto');
  assert.deepStrictEqual(m.fallos, []);
});

test('audios: al callar no sigue con la frase siguiente', () => {
  const m = aparato();
  m.r.empezar(['a.mp3', 'b.mp3']);
  m.r.parar();
  m.audio.onended();
  assert.deepStrictEqual(m.sonados, ['a.mp3']);
  assert.strictEqual(m.r.estado(), 'quieto');
});

test('audios: si uno no carga, avisa desde qué frase seguir', () => {
  const m = aparato();
  m.r.empezar(['a.mp3', 'b.mp3']);
  m.audio.onended();
  m.audio.onerror();
  assert.deepStrictEqual(m.fallos, [1]);
  assert.strictEqual(m.r.estado(), 'quieto');
});

test('audios: si el celular pide otro toque, queda en «Seguir»', async () => {
  const m = aparato(() => Promise.reject(Object.assign(new Error(), { name: 'NotAllowedError' })));
  m.r.empezar(['a.mp3']);
  await new Promise(r => setImmediate(r));
  assert.strictEqual(m.r.estado(), 'pausa');
  assert.deepStrictEqual(m.fallos, []);
});

/* El service worker con una caché de mentira. */
function servicio() {
  const oyentes = {}, guardado = new Map(), pedidos = [];
  const cache = {
    match: async u => { const r = guardado.get(String(u.url || u)); return r && r.clone(); },
    put: async (u, r) => { guardado.set(String(u.url || u), r); }
  };
  vm.runInNewContext(String(leer('sw.js')), {
    self: { location: new URL('https://ejemplo.test/sw.js'), addEventListener: (t, f) => { oyentes[t] = f; } },
    caches: { open: async () => cache, match: cache.match, keys: async () => [] },
    fetch: async u => { pedidos.push(String(u)); return new Response('0123456789', { headers: { 'content-type': 'audio/mpeg' } }); },
    URL, Response, Request, setTimeout, clearTimeout
  });
  const pedir = (ruta, cabeceras) => {
    let respuesta;
    oyentes.fetch({ request: { url: 'https://ejemplo.test/' + ruta, method: 'GET', headers: new Headers(cabeceras) }, respondWith: r => { respuesta = r; }, waitUntil: () => {} });
    return respuesta;
  };
  const avisar = async data => { let espera; oyentes.message({ data, waitUntil: p => { espera = p; } }); await espera; };
  return { pedir, avisar, pedidos, guardado };
}

test('audios: se guardan cuando la app avisa y luego salen sin internet, por trozos', async () => {
  const s = servicio();
  await s.avisar({ voz: ['voz/a.mp3', 'otra/cosa.js', 'https://otro.test/voz/b.mp3'] });
  assert.deepStrictEqual(s.pedidos, ['https://ejemplo.test/voz/a.mp3']);
  const r = await s.pedir('voz/a.mp3', { range: 'bytes=2-5' });
  assert.strictEqual(r.status, 206);
  assert.strictEqual(r.headers.get('content-range'), 'bytes 2-5/10');
  assert.strictEqual(await r.text(), '2345');
  assert.strictEqual(await (await s.pedir('voz/a.mp3')).text(), '0123456789');
  assert.strictEqual(s.pedidos.length, 1);
});
