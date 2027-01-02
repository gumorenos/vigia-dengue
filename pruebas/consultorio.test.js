const test = require('node:test');
const R = require('../public/reporte.js');
const assert = require('node:assert');
const { DatabaseSync } = require('node:sqlite');

/* El consultorio de prueba en Cloudflare, con D1 imitada con SQLite en memoria. */
const CLAVE = 'clave-de-prueba-0123456789';
const SITIO = 'https://vigia-dengue-staging.pages.dev';

function baseDePrueba() {
  const db = new DatabaseSync(':memory:');
  let usos = 0;
  return {
    get usos() { return usos; },
    filas: sql => db.prepare(sql).all(),
    prepare(sql) {
      let args = [];
      const consulta = {
        bind(...a) { args = a; return consulta; },
        async run() { usos++; const r = db.prepare(sql).run(...args); return { meta: { changes: Number(r.changes) } }; },
        async all() { usos++; return { results: db.prepare(sql).all(...args) }; }
      };
      return consulta;
    }
  };
}
const encendido = (mas = {}) => ({ CONSULTORIO_PRUEBA: 'on', VIGIA_CLAVE_MEDICO: CLAVE, DB: baseDePrueba(), ...mas });
const datos = { ficha: { nombre: 'Persona Inventada', peso: 60 }, registros: [{ ts: 1000, temp: 38, fiebre: 'si' }] };

async function consultorio(env, sitio = SITIO) {
  const { atender } = await import('../servidor/consultorio.mjs');
  return async (metodo, ruta, cuerpo, llave, cabeceras = {}, ahora) => {
    const r = await atender(new Request(sitio + ruta, {
      method: metodo,
      headers: { ...(cuerpo ? { 'Content-Type': 'application/json' } : {}), ...(llave ? { Authorization: 'Bearer ' + llave } : {}), 'CF-Connecting-IP': '203.0.113.7', ...cabeceras },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined
    }), env, ahora);
    return { estado: r.status, x: await r.json() };
  };
}

/* La clave del dueño solo crea cuentas; los pacientes se ven con la clave de una. */
async function cuenta(pedir, nombre = 'Médica de prueba') {
  const r = await pedir('POST', '/api/medico/cuentas', { nombre }, CLAVE);
  assert.strictEqual(r.estado, 200);
  return r.x;
}

test('apagado fuera de la prueba: no toca la base', async () => {
  for (const [env, sitio] of [[encendido({ CONSULTORIO_PRUEBA: undefined }), SITIO], [encendido(), 'https://vigia-dengue.pages.dev'], [encendido(), 'https://otra.pages.dev']]) {
    const pedir = await consultorio(env, sitio);
    for (const ruta of ['/api/estado', '/api/medico/pacientes']) assert.strictEqual((await pedir('GET', ruta, null, CLAVE)).estado, 404);
    assert.strictEqual(env.DB.usos, 0);
  }
});

test('en la web pública no abre sin decir quién responde por los datos, ni con la clave', async () => {
  const pedir = await consultorio({ CONSULTORIO: 'on', DB: baseDePrueba(), VIGIA_CLAVE_MEDICO: CLAVE }, 'https://vigia-dengue.pages.dev');
  assert.deepStrictEqual([R.RESPONSABLE, R.CORREO], ['', '']);
  assert.strictEqual((await pedir('GET', '/api/estado')).x.falta, 'responsable');
  for (const [metodo, ruta, cuerpo] of [['GET', '/api/medico/pacientes'], ['POST', '/api/medico/pacientes', { nombre: 'Persona Inventada' }], ['POST', '/api/vincular', { codigo: 'ABCD2345', acepta: true, datos }], ['PUT', '/api/mi', { datos }]]) {
    assert.strictEqual((await pedir(metodo, ruta, cuerpo, CLAVE)).estado, 503, ruta);
  }
});

test('en la web pública: con responsable, cerrado sin clave y, con clave, sin pacientes inventados', async t => {
  Object.assign(R, { RESPONSABLE: 'Persona Inventada', CORREO: 'persona@example.com' });
  t.after(() => Object.assign(R, { RESPONSABLE: '', CORREO: '' }));
  const real = mas => ({ CONSULTORIO: 'on', DB: baseDePrueba(), ...mas }), publica = 'https://vigia-dengue.pages.dev';
  const cerrado = await consultorio(real(), publica);
  assert.strictEqual((await cerrado('GET', '/api/estado')).x.falta, 'clave');
  for (const [metodo, ruta, cuerpo] of [['GET', '/api/medico/pacientes'], ['POST', '/api/medico/pacientes', { nombre: 'Persona Inventada' }], ['POST', '/api/vincular', { codigo: 'ABCD2345', acepta: true, datos }], ['PUT', '/api/mi', { datos }]]) {
    assert.strictEqual((await cerrado(metodo, ruta, cuerpo, CLAVE)).estado, 503, ruta);
  }
  const abierto = await consultorio(real({ VIGIA_CLAVE_MEDICO: CLAVE }), publica);
  assert.strictEqual((await abierto('GET', '/api/estado')).x.prueba, false);
  assert.strictEqual((await abierto('GET', '/api/medico/pacientes')).estado, 401);
  assert.strictEqual((await abierto('GET', '/api/medico/pacientes', null, CLAVE)).estado, 403);
  const medico = (await cuenta(abierto)).clave;
  assert.strictEqual((await abierto('GET', '/api/medico/pacientes', null, medico)).estado, 200);
  assert.strictEqual((await abierto('POST', '/api/medico/ejemplos', null, medico)).estado, 404);
  const otra = await consultorio(real({ VIGIA_CLAVE_MEDICO: CLAVE }), 'https://otra.pages.dev');
  assert.strictEqual((await otra('GET', '/api/estado')).estado, 404);
});

test('sin la clave puesta, el panel no abre', async () => {
  const pedir = await consultorio(encendido({ VIGIA_CLAVE_MEDICO: undefined }));
  assert.strictEqual((await pedir('GET', '/api/estado')).x.falta, 'clave');
  assert.strictEqual((await pedir('GET', '/api/medico/pacientes')).estado, 503);
  assert.strictEqual((await pedir('GET', '/api/medico/pacientes', null, CLAVE)).estado, 503);
  assert.strictEqual((await pedir('POST', '/api/medico/ejemplos', null, CLAVE)).estado, 503);
});

test('de punta a punta: alta, el paciente comparte, el médico ve y el paciente retira', async () => {
  const env = encendido();
  const pedir = await consultorio(env);
  const medico = (await cuenta(pedir)).clave;
  assert.deepStrictEqual((await pedir('GET', '/api/estado')).x, { servidor: 'vigia-dengue', version: 1, prueba: true });
  assert.strictEqual((await pedir('GET', '/api/medico/pacientes')).estado, 401);

  const alta = (await pedir('POST', '/api/medico/pacientes', { nombre: 'Persona Inventada' }, medico)).x;
  assert.strictEqual((await pedir('POST', '/api/invitacion', { codigo: alta.codigo })).x.nombre, 'Persona Inventada');
  const v = (await pedir('POST', '/api/vincular', { codigo: alta.codigo, acepta: true, datos })).x;
  assert.ok(v.token.length > 30);
  assert.strictEqual((await pedir('PUT', '/api/mi', { datos: { ...datos, registros: [...datos.registros, { ts: 2000, temp: 39, fiebre: 'si' }] } }, v.token)).estado, 200);

  const lista = (await pedir('GET', '/api/medico/pacientes', null, medico)).x.pacientes;
  assert.strictEqual(lista[0].datos.registros.length, 2);
  assert.ok(!JSON.stringify(env.DB.filas('SELECT * FROM consultorio_pacientes')).includes(v.token), 'la llave no se guarda tal cual');

  assert.strictEqual((await pedir('DELETE', '/api/mi', null, v.token)).estado, 200);
  assert.strictEqual((await pedir('GET', '/api/medico/pacientes', null, medico)).x.pacientes[0].datos, null);
  assert.strictEqual((await pedir('PUT', '/api/mi', { datos }, v.token)).estado, 401);
  assert.strictEqual((await pedir('DELETE', '/api/medico/pacientes/' + alta.id, null, medico)).estado, 200);
  assert.strictEqual(env.DB.filas('SELECT * FROM consultorio_pacientes').length, 0);
});

test('pacientes inventados de un toque, sin repetirlos', async () => {
  const pedir = await consultorio(encendido());
  const medico = (await cuenta(pedir)).clave;
  assert.strictEqual((await pedir('POST', '/api/medico/ejemplos', null, medico)).x.agregados, 6);
  assert.strictEqual((await pedir('POST', '/api/medico/ejemplos', null, medico)).x.agregados, 6, 'los renueva, sin repetirlos');
  const lista = (await pedir('GET', '/api/medico/pacientes', null, medico)).x.pacientes;
  assert.ok(lista.every(p => /inventad/.test(p.nombre)));
  assert.deepStrictEqual(lista.filter(p => !p.datos.registros.length).map(p => p.nombre), ['Nora (inventada)'], 'una sin datos, para ver ese grupo');
});

test('el médico da los avisos por resueltos, con una nota', async () => {
  const pedir = await consultorio(encendido());
  const medico = (await cuenta(pedir)).clave;
  await pedir('POST', '/api/medico/ejemplos', null, medico);
  const lista = (await pedir('GET', '/api/medico/pacientes', null, medico)).x.pacientes;
  const id = lista.find(p => p.nombre === 'Rosa (inventada)').id;
  const ruta = `/api/medico/pacientes/${id}/resolver`;
  assert.strictEqual((await pedir('POST', ruta, { claves: ['signo:a:sangrado'] }, medico)).estado, 400, 'sin nota no');
  assert.strictEqual((await pedir('POST', ruta, { nota: 'Evaluada', claves: ['signo:a:sangrado'] }, 'otra-clave-cualquiera')).estado, 401);
  assert.strictEqual((await pedir('POST', ruta, { nota: 'Evaluada', claves: ['signo:a:sangrado'] }, medico)).estado, 200);
  const p = (await pedir('GET', '/api/medico/pacientes', null, medico)).x.pacientes.find(x => x.id === id);
  assert.deepStrictEqual([p.resueltas, p.resoluciones.map(r => r.nota)], [['signo:a:sangrado'], ['Evaluada']]);
});

test('frena los intentos errados sin guardar la dirección, y luego deja entrar', async () => {
  const env = encendido();
  const pedir = await consultorio(env);
  const medico = (await cuenta(pedir)).clave;
  const t = Date.now();
  for (let i = 0; i < 20; i++) assert.strictEqual((await pedir('GET', '/api/medico/pacientes', null, 'otra-clave-cualquiera', {}, () => t)).estado, 401);
  assert.strictEqual((await pedir('GET', '/api/medico/pacientes', null, medico, {}, () => t)).estado, 429);
  assert.strictEqual((await pedir('GET', '/api/medico/pacientes', null, medico, {}, () => t + 11 * 60000)).estado, 200);
  assert.doesNotMatch(JSON.stringify(env.DB.filas('SELECT * FROM consultorio_frenos')), /203\.0\.113/);
});

test('no acepta envíos desde otra página ni demasiado grandes', async () => {
  const pedir = await consultorio(encendido());
  const medico = (await cuenta(pedir)).clave;
  assert.strictEqual((await pedir('POST', '/api/invitacion', { codigo: 'ZZZZZZZZ' }, null, { Origin: 'https://otra.example' })).estado, 403);
  assert.strictEqual((await pedir('POST', '/api/invitacion', { codigo: 'Z'.repeat(600000) })).estado, 413);
});

test('dos envíos a la vez no se pisan', async () => {
  const env = encendido();
  const pedir = await consultorio(env);
  const medico = (await cuenta(pedir)).clave;
  const alta = (await pedir('POST', '/api/medico/pacientes', { nombre: 'A' }, medico)).x;
  const v = (await pedir('POST', '/api/vincular', { codigo: alta.codigo, acepta: true, datos })).x;
  await Promise.all([
    pedir('PUT', '/api/mi', { datos }, v.token),
    pedir('POST', `/api/medico/pacientes/${alta.id}/torniquete`, { pas: 100, pad: 70, petequias: 3 }, medico)
  ]);
  const [p] = (await pedir('GET', '/api/medico/pacientes', null, medico)).x.pacientes;
  assert.strictEqual(p.torniquetes.length, 1);
  assert.ok(p.datos);
});

test('dos altas a la vez no pasan del tope de pacientes', async () => {
  const env = encendido(), pedir = await consultorio(env);
  const medico = (await cuenta(pedir)).clave;
  const alta = n => pedir('POST', '/api/medico/pacientes', { nombre: 'Persona Inventada ' + n }, medico);
  for (let i = 0; i < 99; i++) await alta(i);
  const r = await Promise.all([alta('a'), alta('b'), alta('c')]);
  assert.strictEqual(env.DB.filas('SELECT COUNT(*) n FROM consultorio_pacientes')[0].n, 100);
  assert.deepStrictEqual(r.map(x => x.estado).sort(), [200, 409, 409]);
});

const HORA = 3600000, DIA = 24 * HORA;

test('cada médico tiene su cuenta: la clave se entrega una vez y en la base solo queda su huella', async () => {
  const env = encendido();
  const pedir = await consultorio(env);
  assert.deepStrictEqual((await pedir('GET', '/api/medico/yo', null, CLAVE)).x.rol, 'dueno');
  const a = await cuenta(pedir, 'Médico Uno'), b = await cuenta(pedir, 'Médica Dos');
  assert.notStrictEqual(a.clave, b.clave);
  assert.strictEqual((await pedir('POST', '/api/medico/cuentas', { nombre: 'médico uno' }, CLAVE)).estado, 409);
  assert.strictEqual((await pedir('POST', '/api/medico/cuentas', { nombre: ' ' }, CLAVE)).estado, 400);
  const guardado = JSON.stringify(env.DB.filas('SELECT * FROM consultorio_cuentas'));
  assert.ok(!guardado.includes(a.clave) && !guardado.includes(b.clave));

  const entra = (await pedir('POST', '/api/medico/entrar', null, a.clave)).x;
  assert.deepStrictEqual([entra.rol, entra.nombre], ['medico', 'Médico Uno']);
  assert.strictEqual((await pedir('GET', '/api/medico/cuentas', null, a.clave)).estado, 403, 'un médico no ve las cuentas ni el registro');
  assert.strictEqual((await pedir('POST', '/api/medico/cuentas', { nombre: 'Colado' }, a.clave)).estado, 403);
  for (const ruta of ['/api/medico/pacientes', '/api/medico/pacientes/x']) assert.strictEqual((await pedir('GET', ruta, null, CLAVE)).estado, 403, 'el dueño no ve pacientes');

  const otra = (await pedir('POST', `/api/medico/cuentas/${a.id}/clave`, null, CLAVE)).x;
  assert.strictEqual((await pedir('GET', '/api/medico/pacientes', null, a.clave)).estado, 401, 'la clave anterior ya no sirve');
  assert.strictEqual((await pedir('GET', '/api/medico/pacientes', null, otra.clave)).estado, 200);
  assert.strictEqual((await pedir('DELETE', `/api/medico/cuentas/${b.id}`, null, CLAVE)).estado, 200);
  assert.strictEqual((await pedir('GET', '/api/medico/pacientes', null, b.clave)).estado, 401, 'una cuenta anulada no entra');
  const lista = (await pedir('GET', '/api/medico/cuentas', null, CLAVE)).x;
  assert.deepStrictEqual(lista.cuentas.map(c => [c.nombre, !!c.baja]), [['Médico Uno', false], ['Médica Dos', true]]);
  assert.ok(!JSON.stringify(lista).includes('claveHash'));
});

test('el registro dice quién entró y qué abrió, sin repetir ni guardar datos de salud o la dirección', async () => {
  const env = encendido();
  const pedir = await consultorio(env);
  const medico = (await cuenta(pedir, 'Médico Uno')).clave;
  await pedir('POST', '/api/medico/entrar', null, medico);
  const alta = (await pedir('POST', '/api/medico/pacientes', { nombre: 'Persona Inventada' }, medico)).x;
  for (let i = 0; i < 3; i++) await pedir('GET', '/api/medico/pacientes', null, medico);
  for (let i = 0; i < 3; i++) await pedir('POST', `/api/medico/pacientes/${alta.id}/visto`, { que: 'ficha' }, medico);
  await pedir('POST', `/api/medico/pacientes/${alta.id}/visto`, { que: 'descarga' }, medico);
  await pedir('POST', `/api/medico/pacientes/${alta.id}/torniquete`, { pas: 100, pad: 70, petequias: 12 }, medico);
  for (let i = 0; i < 3; i++) await pedir('GET', '/api/medico/pacientes', null, 'otra-clave-cualquiera');
  const p = (await pedir('GET', '/api/medico/pacientes', null, medico)).x.pacientes[0];
  assert.deepStrictEqual([p.alta, p.torniquetes[0].por], ['Médico Uno', 'Médico Uno']);

  const { registro } = (await pedir('GET', '/api/medico/cuentas', null, CLAVE)).x;
  const hechos = registro.map(x => `${x.quien}: ${x.accion}${x.sobre ? ' · ' + x.sobre : ''}`).reverse();
  assert.deepStrictEqual(hechos, [
    'Dueño de la app: creó la cuenta · Médico Uno',
    'Médico Uno: entró',
    'Médico Uno: registró al paciente · Persona Inventada',
    'Médico Uno: abrió la lista',
    'Médico Uno: abrió la ficha · Persona Inventada',
    'Médico Uno: descargó o copió los datos · Persona Inventada',
    'Médico Uno: anotó un torniquete · Persona Inventada',
    'Alguien sin cuenta: clave errada'
  ]);
  const filas = JSON.stringify(env.DB.filas('SELECT * FROM consultorio_accesos'));
  assert.ok(!filas.includes('Persona Inventada') && !filas.includes('203.0.113.7') && !filas.includes('otra-clave'));

  await pedir('DELETE', `/api/medico/pacientes/${alta.id}`, null, medico);
  const despues = (await pedir('GET', '/api/medico/cuentas', null, CLAVE)).x.registro;
  assert.ok(despues.some(x => x.accion === 'borró la ficha' && x.sobre === 'una ficha ya borrada'));
  assert.ok(!JSON.stringify(despues).includes('Persona Inventada'), 'borrada la ficha, su nombre no queda en el registro');
});

test('una ficha sin nada nuevo en 30 días se borra sola, y el registro se guarda un año', async () => {
  const env = encendido();
  const pedir = await consultorio(env);
  const medico = (await cuenta(pedir)).clave;
  const t0 = Date.now(), en = d => () => t0 + d * DIA;
  const alta = async nombre => (await pedir('POST', '/api/medico/pacientes', { nombre }, medico)).x;
  const quieta = await alta('Quieta Inventada'), activa = await alta('Activa Inventada');
  const v1 = (await pedir('POST', '/api/vincular', { codigo: quieta.codigo, acepta: true, datos })).x;
  const v2 = (await pedir('POST', '/api/vincular', { codigo: activa.codigo, acepta: true, datos })).x;
  assert.strictEqual((await pedir('PUT', '/api/mi', { datos }, v2.token, {}, en(20))).estado, 200);
  const antes = (await pedir('GET', '/api/medico/pacientes', null, medico, {}, en(29))).x.pacientes;
  assert.strictEqual(antes.length, 2, 'mirar la ficha no alarga el plazo, pero aún no vence');
  assert.ok(antes[0].borraEl > t0 + 30 * DIA - HORA && antes[0].borraEl < t0 + 30 * DIA + HORA);
  const despues = (await pedir('GET', '/api/medico/pacientes', null, medico, {}, en(31))).x.pacientes;
  assert.deepStrictEqual(despues.map(p => p.nombre), ['Activa Inventada']);
  assert.strictEqual((await pedir('PUT', '/api/mi', { datos }, v1.token, {}, en(31))).estado, 401);
  assert.strictEqual(env.DB.filas('SELECT id FROM consultorio_pacientes').length, 1);
  const registro = (await pedir('GET', '/api/medico/cuentas', null, CLAVE, {}, en(31))).x.registro;
  assert.ok(registro.some(x => x.quien === 'La app' && x.accion === 'borrado por plazo'));

  const viejo = (await pedir('GET', '/api/medico/cuentas', null, CLAVE, {}, en(400))).x.registro;
  assert.ok(viejo.every(x => x.ts >= t0 + 35 * DIA), 'lo de hace más de un año ya no está');
});
