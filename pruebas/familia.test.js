'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { DatabaseSync } = require('node:sqlite');
const F = require('../public/familia.js');
const D = require('../public/datos.js');

const SITIO = 'https://vigia-dengue-staging.pages.dev';
const HORA = 3600000, DIA = 24 * HORA;
const DESTINO = 'https://fcm.googleapis.com/fcm/send/inventado-123';

function base() {
  const db = new DatabaseSync(':memory:');
  return {
    volcado: () => db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all()
      .map(t => JSON.stringify(db.prepare(`SELECT * FROM ${t.name}`).all())).join('\n'),
    filas: sql => db.prepare(sql).all(),
    prepare(sql) {
      let args = [];
      const consulta = {
        bind(...a) { args = a; return consulta; },
        async run() { return { meta: { changes: Number(db.prepare(sql).run(...args).changes) } }; },
        async all() { return { results: db.prepare(sql).all(...args) }; },
        async first() { return db.prepare(sql).get(...args) || null; }
      };
      return consulta;
    }
  };
}

/* Un paciente inventado, con todo lo que no debe salir del celular. */
function paciente(ahora) {
  const p = D.limpiarPaciente({ ficha: { nombre: 'Persona Inventada', edad: 47, peso: 83, telefono: '999111222', medicamentos: 'remedio privado', dm: true } });
  p.registros.push({ id: 'r1', ts: ahora - 2 * HORA, temp: 38.6, fiebre: 'si' });
  p.liquidos.push({ id: 'l1', ts: ahora - HORA, ml: 250 });
  p.orina.push({ id: 'o1', ts: ahora - 3 * HORA, ml: 300 });
  p.remedios.push({ id: 'm1', ts: ahora - 4 * HORA, nombre: 'paracetamol', mg: 500 });
  return p;
}

async function montar(mas = {}) {
  const { atender } = await import('../servidor/familia.mjs');
  const env = { FAMILIA_PRUEBA: 'on', DB: base(), ...mas };
  const reloj = { t: Date.UTC(2027, 0, 2, 15) };
  const enviados = [];
  let respuestaPush = 201;
  const pedir = async (destino, opciones) => { enviados.push({ destino, ...opciones }); return { status: respuestaPush }; };
  const llamar = async (metodo, ruta, cuerpo, llave, sitio = SITIO, cabeceras = {}) => {
    const r = await atender(new Request(sitio + ruta, {
      method: metodo,
      headers: { ...(cuerpo ? { 'Content-Type': 'application/json' } : {}), ...(llave ? { Authorization: 'Bearer ' + llave } : {}), 'CF-Connecting-IP': '203.0.113.9', ...cabeceras },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined
    }), env, () => reloj.t, pedir);
    return { estado: r.status, x: await r.json() };
  };
  return { env, reloj, enviados, llamar, fallarPush: n => { respuestaPush = n; } };
}

async function compartir(m) {
  const llave = F.nuevaLlave();
  const r = F.resumen(paciente(m.reloj.t), m.reloj.t);
  const alta = await m.llamar('POST', '/api/familia', { acepta: true, ...await F.cifrar(llave, r) });
  assert.strictEqual(alta.estado, 200);
  return { llave, resumen: r, ...alta.x };
}

test('el resumen no lleva teléfono, edad, peso, enfermedades ni medicamentos de la ficha', () => {
  const ahora = Date.UTC(2027, 0, 2, 15);
  const r = F.resumen(paciente(ahora), ahora);
  const texto = JSON.stringify(r);
  assert.doesNotMatch(texto, /999111222|remedio privado|"edad"|"peso"|"dm"|nacimiento|telefono/);
  assert.strictEqual(r.nombre, 'Persona Inventada');
  assert.strictEqual(r.temperaturas[0].temp, 38.6);
  assert.strictEqual(r.liquidos.total, 250);
  assert.strictEqual(r.orina.ml, 300);
  assert.strictEqual(r.remedios[0].nombre, 'paracetamol');
  assert.strictEqual(r.ultimoDato, ahora - HORA);
});

test('el resumen trae las señales de alarma y las marcas cambian solo con una nueva', () => {
  const ahora = Date.UTC(2027, 0, 2, 15);
  const p = paciente(ahora);
  const antes = F.marcas(F.resumen(p, ahora));
  p.alarmas.push({ id: 'a1', ts: ahora - 60000, signo: 'sangrado' });
  const despues = F.resumen(p, ahora);
  assert.match(despues.alarmas[0].texto, /angrado/);
  assert.strictEqual(F.marcas(despues).filter(x => !antes.includes(x)).length, 1);
});

test('el cifrado se abre solo con la llave y el tamaño no delata cuánto se anotó', async () => {
  const llave = F.nuevaLlave();
  const corto = await F.cifrar(llave, { nombre: 'A' }), largo = await F.cifrar(llave, { nombre: 'A'.repeat(900) });
  assert.strictEqual(corto.datos.length, largo.datos.length);
  assert.deepStrictEqual(await F.descifrar(llave, corto), { nombre: 'A' });
  await assert.rejects(F.descifrar(F.nuevaLlave(), corto));
});

test('la llave va después del «#» del enlace', () => {
  const llave = F.nuevaLlave(), codigo = 'abcdefghij_klmnop-qrst';
  const enlace = F.enlace(SITIO + '/#mas', codigo, llave);
  assert.strictEqual(new URL(enlace).pathname + new URL(enlace).search, '/');
  assert.deepStrictEqual(F.leerEnlace('Toca aquí: ' + enlace), { codigo, llave });
  assert.strictEqual(F.leerEnlace(SITIO + '/#familia=corto.corto'), null);
});

test('invitar, aceptar y mirar; la invitación sirve una sola vez', async () => {
  const m = await montar();
  const s = await compartir(m);
  assert.strictEqual(s.vence, m.reloj.t + DIA);
  const union = await m.llamar('POST', '/api/familia/unirse', { codigo: s.codigo });
  assert.strictEqual(union.estado, 200);
  const vista = await m.llamar('GET', '/api/familia/mirar', null, union.x.token);
  assert.deepStrictEqual(await F.descifrar(s.llave, vista.x), s.resumen);
  assert.strictEqual((await m.llamar('POST', '/api/familia/unirse', { codigo: s.codigo })).estado, 404);
  /* Quien mira no puede escribir, invitar ni cortar. */
  for (const [metodo, ruta, cuerpo] of [['PUT', '/api/familia/datos', await F.cifrar(s.llave, {})], ['POST', '/api/familia/invitar'], ['DELETE', '/api/familia']])
    assert.strictEqual((await m.llamar(metodo, ruta, cuerpo, union.x.token)).estado, 401);
});

test('la invitación vence a las 24 horas', async () => {
  const m = await montar();
  const s = await compartir(m);
  m.reloj.t += DIA + 60000;
  assert.strictEqual((await m.llamar('POST', '/api/familia/unirse', { codigo: s.codigo })).estado, 404);
  assert.strictEqual(m.env.DB.filas('SELECT * FROM familia_salas').length, 0);
});

test('lo guardado y los registros no tienen la llave ni se pueden leer', async () => {
  const registros = [];
  const originales = {};
  for (const k of ['log', 'error', 'warn', 'info']) { originales[k] = console[k]; console[k] = (...a) => registros.push(a.join(' ')); }
  try {
    const m = await montar();
    const s = await compartir(m);
    const union = await m.llamar('POST', '/api/familia/unirse', { codigo: s.codigo });
    await m.llamar('PUT', '/api/familia/avisos', { destino: DESTINO }, union.x.token);
    await m.llamar('PUT', '/api/familia/datos', { urgente: true, ...await F.cifrar(s.llave, s.resumen) }, s.token);
    const guardado = m.env.DB.volcado() + registros.join('\n') + JSON.stringify(m.enviados);
    for (const secreto of [s.llave, s.token, s.codigo, union.x.token, 'Persona Inventada', 'paracetamol', '38.6'])
      assert.ok(!guardado.includes(secreto), 'no debe aparecer: ' + secreto);
    /* La notificación sale vacía. */
    assert.strictEqual(m.enviados.length, 1);
    assert.strictEqual(m.enviados[0].body, undefined);
  } finally { Object.assign(console, originales); }
});

test('solo avisa si hay algo urgente, como mucho cada 10 minutos, y olvida las direcciones muertas', async () => {
  const m = await montar();
  const s = await compartir(m);
  const union = await m.llamar('POST', '/api/familia/unirse', { codigo: s.codigo });
  assert.strictEqual((await m.llamar('PUT', '/api/familia/avisos', { destino: 'https://example.com/x' }, union.x.token)).estado, 400);
  await m.llamar('PUT', '/api/familia/avisos', { destino: DESTINO }, union.x.token);
  const mandar = async urgente => (await m.llamar('PUT', '/api/familia/datos', { urgente, ...await F.cifrar(s.llave, s.resumen) }, s.token)).x;
  assert.strictEqual((await mandar(false)).conAvisos, 1);
  assert.strictEqual(m.enviados.length, 0);
  await mandar(true);
  await mandar(true);
  assert.strictEqual(m.enviados.length, 1);
  m.reloj.t += 11 * 60000;
  m.fallarPush(410);
  await mandar(true);
  assert.strictEqual(m.enviados.length, 2);
  assert.strictEqual((await m.llamar('GET', '/api/familia', null, s.token)).x.conAvisos, 0);
});

test('al cortar se borra todo; quien mira también puede salirse', async () => {
  const m = await montar();
  const s = await compartir(m);
  const uno = (await m.llamar('POST', '/api/familia/unirse', { codigo: s.codigo })).x.token;
  const otra = await m.llamar('POST', '/api/familia/invitar', null, s.token);
  const dos = (await m.llamar('POST', '/api/familia/unirse', { codigo: otra.x.codigo })).x.token;
  assert.strictEqual((await m.llamar('GET', '/api/familia', null, s.token)).x.miradores, 2);
  await m.llamar('DELETE', '/api/familia/mirar', null, dos);
  assert.strictEqual((await m.llamar('GET', '/api/familia/mirar', null, dos)).estado, 401);
  assert.strictEqual((await m.llamar('GET', '/api/familia/mirar', null, uno)).estado, 200);
  assert.strictEqual((await m.llamar('DELETE', '/api/familia', null, s.token)).estado, 200);
  assert.strictEqual((await m.llamar('GET', '/api/familia/mirar', null, uno)).estado, 401);
  assert.strictEqual((await m.llamar('PUT', '/api/familia/datos', await F.cifrar(s.llave, {}), s.token)).estado, 401);
  assert.strictEqual(m.env.DB.filas('SELECT * FROM familia_salas').length, 0);
});

test('sin noticias en el plazo, se borra solo', async () => {
  const m = await montar({ FAMILIA_PLAZO_DIAS: '3' });
  const s = await compartir(m);
  assert.strictEqual(s.plazoDias, 3);
  const uno = (await m.llamar('POST', '/api/familia/unirse', { codigo: s.codigo })).x.token;
  m.reloj.t += 3 * DIA + 60000;
  assert.strictEqual((await m.llamar('GET', '/api/familia/mirar', null, uno)).estado, 401);
  assert.strictEqual(m.env.DB.filas('SELECT * FROM familia_salas').length, 0);
});

test('hace falta aceptar, y solo existe en la web de prueba', async () => {
  const m = await montar();
  const c = await F.cifrar(F.nuevaLlave(), {});
  assert.strictEqual((await m.llamar('POST', '/api/familia', c)).estado, 400);
  assert.strictEqual((await m.llamar('GET', '/api/familia/estado', null, null, 'https://vigia-dengue.pages.dev')).estado, 404);
  assert.strictEqual((await m.llamar('GET', '/api/familia/estado', null, null, SITIO, { Origin: 'https://otro.example' })).estado, 403);
  assert.strictEqual((await (await montar({ FAMILIA_PRUEBA: undefined })).llamar('GET', '/api/familia/estado')).estado, 404);
  const si = await m.llamar('GET', '/api/familia/estado');
  assert.strictEqual(si.x.familia, true);
  assert.match(si.x.publica, /^[A-Za-z0-9_-]{80,}$/);
  assert.doesNotMatch(JSON.stringify(si.x), /"d"|privada/);
});

test('adivinar invitaciones o llaves se frena', async () => {
  const m = await montar();
  await compartir(m);
  let ultimo;
  for (let i = 0; i < 25; i++) ultimo = (await m.llamar('POST', '/api/familia/unirse', { codigo: 'x'.repeat(22) })).estado;
  assert.strictEqual(ultimo, 429);
});

test('las llaves de la familia se quedan en el celular: ni en la copia ni al consultorio', () => {
  const p = paciente(Date.UTC(2027, 0, 2, 15));
  p.familia = { token: 't'.repeat(43), llave: 'k'.repeat(43), desde: 1, enviado: 1, firma: '{}', marcas: ['x|1'], miradores: 1, conAvisos: 0 };
  const limpio = D.limpiarPaciente(p);
  assert.strictEqual(limpio.familia.llave, 'k'.repeat(43));
  const libro = D.limpiarLibro({ pacientes: [limpio] });
  assert.doesNotMatch(D.copia(libro, 0), /kkkkkkkk|tttttttt/);
  assert.strictEqual(D.leerCopia(JSON.stringify({ app: 'vigia-dengue', version: 2, pacientes: [limpio] })).pacientes[0].familia, undefined);
  assert.doesNotMatch(JSON.stringify(F.resumen(limpio, Date.UTC(2027, 0, 2, 15))), /kkkkkkkk|tttttttt/);
});

/* Se ejecuta sw.js con un celular de mentira para ver qué notificación sale. */
async function empujar(marcado) {
  const codigo = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'public', 'sw.js'), 'utf8');
  const oyentes = {}, vistas = [], abiertas = [];
  const self = {
    location: { href: SITIO + '/sw.js' },
    addEventListener: (n, f) => { oyentes[n] = f; },
    registration: { showNotification: async (titulo, o) => { vistas.push({ titulo, ...o }); } },
    clients: { matchAll: async () => [], openWindow: async u => { abiertas.push(u); } }
  };
  const caches = { open: async nombre => ({ match: async url => marcado && nombre === 'vigia-familia' && url === SITIO + '/familia-avisa' ? {} : undefined }) };
  require('node:vm').runInNewContext(codigo, { self, caches, URL });
  const evento = async (nombre, e = {}) => { let espera; oyentes[nombre]({ ...e, waitUntil: p => { espera = p; } }); await espera; };
  return { vistas, abiertas, evento };
}

test('la notificación del familiar no dice nada de salud y abre «cuidar»', async () => {
  const s = await empujar(true);
  await s.evento('push');
  assert.strictEqual(s.vistas[0].titulo, 'Hay algo nuevo en Vigía Dengue');
  assert.strictEqual(s.vistas[0].body, undefined);
  await s.evento('notificationclick', { notification: { tag: s.vistas[0].tag, close() {} } });
  assert.deepStrictEqual(s.abiertas, ['./#cuidar']);
});

test('sin esa marca, el recordatorio de siempre', async () => {
  const s = await empujar(false);
  await s.evento('push');
  assert.strictEqual(s.vistas[0].titulo, 'Recordatorio');
  await s.evento('notificationclick', { notification: { tag: s.vistas[0].tag, close() {} } });
  assert.deepStrictEqual(s.abiertas, ['./']);
});
