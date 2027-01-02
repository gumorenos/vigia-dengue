const test = require('node:test');
const assert = require('node:assert');
const { DatabaseSync } = require('node:sqlite');
const R = require('../public/reporte.js');
const D = require('../public/datos.js');
const L = require('../public/logica.js');

const DISTRITOS = require('../public/distritos.js');
const codigo = (dep, dist) => DISTRITOS.find(x => x[1] === dep && x[3] === dist)[0];
const CASTILLA = codigo('Piura', 'Castilla');
const AHORA = new Date(2026, 11, 30, 12).getTime();
const CLAVE = 'clave-de-prueba-123456';

/* La base D1 de Cloudflare, imitada con SQLite en memoria. */
function baseDePrueba() {
  const db = new DatabaseSync(':memory:');
  let usos = 0;
  return {
    get usos() { return usos; },
    prepare(sql) {
      let args = [];
      const consulta = {
        bind(...a) { args = a; return consulta; },
        async run() { usos++; db.prepare(sql).run(...args); return {}; },
        async all() { usos++; return { results: db.prepare(sql).all(...args) }; }
      };
      return consulta;
    }
  };
}
const encendida = () => ({ REPORTES_ANONIMOS: 'on', REPORTES_CLAVE: CLAVE, DB: baseDePrueba() });
const post = cuerpo => new Request('https://x/api/reportes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo) });
const leer = clave => new Request('https://x/api/reportes/resumen', { headers: clave ? { Authorization: 'Bearer ' + clave } : {} });
const bueno = { distrito: CASTILLA, semana: '2026-S52', edad: '18-59', dia: '4', alarma: false };

test('fuera de la prueba el reporte está apagado', async () => {
  const { recibir, resumen } = await import('../servidor/reportes.mjs');
  assert.strictEqual(R.ACTIVO, false);
  for (const env of [{}, { REPORTES_ANONIMOS: 'on' }, { DB: baseDePrueba() }]) {
    assert.strictEqual((await recibir(post(bueno), env, AHORA)).status, 404);
    assert.strictEqual((await resumen(leer(CLAVE), env)).status, 404);
    if (env.DB) assert.strictEqual(env.DB.usos, 0);
  }
});

test('lo que sale del celular no lleva nombre, DNI ni teléfono', () => {
  const p = D.paciente();
  Object.assign(p.ficha, { nombre: 'Persona Inventada', dni: '00000000', telefono: '900000000', edad: 30, inicio: '2026-12-27' });
  const d = R.armar(p, CASTILLA, AHORA);
  assert.deepStrictEqual(d, { distrito: CASTILLA, semana: '2026-S52', edad: '18-59', dia: String(L.diaEnfermedad('2026-12-27', AHORA)), alarma: false });
});

test('semana epidemiológica de domingo a sábado', () => {
  assert.strictEqual(R.semana(new Date(2027, 0, 2, 23).getTime()), '2026-S52');
  assert.strictEqual(R.semana(new Date(2027, 0, 3, 1).getTime()), '2027-S01');
});

test('solo acepta reportes válidos y descarta campos de más', async () => {
  const { recibir, validar } = await import('../servidor/reportes.mjs');
  const env = encendida();
  assert.strictEqual((await recibir(post({ ...bueno, nombre: 'Persona Inventada' }), env, AHORA)).status, 201);
  assert.deepStrictEqual(validar({ ...bueno, nombre: 'x' }, AHORA), ['Piura', 'Castilla', '2026-S52', '18-59', '4', 0]);
  for (const malo of [null, {}, { ...bueno, distrito: 'Castilla' }, { ...bueno, distrito: '999999' }, { ...bueno, distrito: '<b>' }, { ...bueno, semana: '2020-S01' }, { ...bueno, dia: '40' }, { ...bueno, alarma: 'sí' }, 'no es json']) {
    assert.strictEqual((await recibir(post(malo), env, AHORA)).status, 400);
  }
});

test('el resumen pide clave y esconde grupos de menos de 5', async () => {
  const { recibir, resumen } = await import('../servidor/reportes.mjs');
  const env = encendida();
  for (let i = 0; i < 6; i++) await recibir(post({ ...bueno, alarma: i < 2 }), env, AHORA);
  for (let i = 0; i < 4; i++) await recibir(post({ ...bueno, distrito: codigo('Piura', 'Catacaos') }), env, AHORA);
  assert.strictEqual((await resumen(leer(), env)).status, 401);
  assert.strictEqual((await resumen(leer('otra-clave-cualquiera'), env)).status, 401);
  assert.strictEqual((await resumen(leer('corta'), { ...env, REPORTES_CLAVE: 'corta' })).status, 401);
  const x = await (await resumen(leer(CLAVE), env)).json();
  assert.deepStrictEqual(x.filas, [{ semana: '2026-S52', departamento: 'Piura', distrito: 'Castilla', codigo: CASTILLA, casos: 6, alarmas: null, edades: [['18-59', 6]], dias: [['4', 6]] }]);
});

test('edad y día no salen si algún grupo tiene menos de 5', async () => {
  const { recibir, resumen } = await import('../servidor/reportes.mjs');
  const env = encendida();
  for (let i = 0; i < 6; i++) await recibir(post(bueno), env, AHORA);
  await recibir(post({ ...bueno, edad: '0-4' }), env, AHORA);
  const leido = async () => (await (await resumen(leer(CLAVE), env)).json()).filas[0];
  let fila = await leido();
  assert.deepStrictEqual([fila.casos, fila.edades, fila.dias], [7, null, [['4', 7]]]);
  for (let i = 0; i < 4; i++) await recibir(post({ ...bueno, edad: '0-4' }), env, AHORA);
  fila = await leido();
  assert.deepStrictEqual(fila.edades, [['0-4', 5], ['18-59', 6]]);
});

test('las alarmas no salen si restando se puede señalar a alguien', async () => {
  const { recibir, resumen } = await import('../servidor/reportes.mjs');
  const env = encendida();
  for (let i = 0; i < 7; i++) await recibir(post({ ...bueno, alarma: i < 6 }), env, AHORA);
  const x = await (await resumen(leer(CLAVE), env)).json();
  assert.strictEqual(x.filas[0].alarmas, null);
});

test('la prueba de staging no pide clave, y solo en su dirección', async () => {
  const { recibir, resumen } = await import('../servidor/reportes.mjs');
  const env = { ...encendida(), REPORTES_CLAVE: undefined, REPORTES_PRUEBA: 'on' };
  await recibir(post(bueno), env, AHORA);
  const en = host => new Request(`https://${host}/api/reportes/resumen`);
  const x = await (await resumen(en(R.HOST_PRUEBA), env)).json();
  assert.deepStrictEqual([x.prueba, x.minimo, x.filas.length, x.filas[0].casos], [true, 1, 1, 1]);
  assert.deepStrictEqual([x.filas[0].edades, x.filas[0].dias], [[['18-59', 1]], [['4', 1]]]);
  assert.strictEqual((await resumen(en('vigia-dengue.pages.dev'), env)).status, 401);
});

test('una conexión no puede enviar sin límite, y la marca dura un día', async () => {
  const { recibir, MAXIMO_DIA } = await import('../servidor/reportes.mjs');
  const env = encendida();
  const desde = ip => new Request('https://x/api/reportes', { method: 'POST', headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': ip }, body: JSON.stringify(bueno) });
  for (let i = 0; i < MAXIMO_DIA; i++) assert.strictEqual((await recibir(desde('203.0.113.7'), env, AHORA)).status, 201);
  assert.strictEqual((await recibir(desde('203.0.113.7'), env, AHORA)).status, 429);
  assert.strictEqual((await recibir(desde('203.0.113.8'), env, AHORA)).status, 201);
  const filas = async sql => (await env.DB.prepare(sql).all()).results;
  assert.strictEqual((await filas('SELECT * FROM reportes')).length, MAXIMO_DIA + 1);
  assert.doesNotMatch(JSON.stringify([await filas('SELECT * FROM frenos'), await filas('SELECT * FROM reportes')]), /203\.0\.113/);
  assert.strictEqual((await recibir(desde('203.0.113.7'), env, AHORA + 86400000)).status, 201);
  assert.deepStrictEqual((await filas('SELECT dia, veces FROM frenos')).map(x => [x.dia, x.veces]), [['2026-12-31', 1]]);
  assert.strictEqual((await filas('SELECT * FROM azar')).length, 1);
});

test('no acepta envíos hechos desde otra página', async () => {
  const { recibir } = await import('../servidor/reportes.mjs');
  const desde = origen => new Request('https://x/api/reportes', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origen }, body: JSON.stringify(bueno) });
  const env = encendida();
  assert.strictEqual((await recibir(desde('https://otra.example'), env, AHORA)).status, 403);
  assert.strictEqual(env.DB.usos, 0);
  assert.strictEqual((await recibir(desde('https://x'), env, AHORA)).status, 201);
});

test('en producción solo se enciende con las dos llaves puestas, y sin la prueba', () => {
  if (R.PRODUCCION) assert.ok(R.RESPONSABLE, 'falta decir quién responde por los datos');
  if (process.env.CF_PAGES_BRANCH !== 'main') return;
  const config = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'wrangler.toml'), 'utf8');
  assert.doesNotMatch(config, /^(?!\s*#).*(REPORTES_PRUEBA|CONSULTORIO_PRUEBA|FAMILIA_PRUEBA|vigia-dengue-reportes-staging|75d2b828)/m);
  assert.strictEqual(/^\s*REPORTES_ANONIMOS\s*=/m.test(config), R.PRODUCCION);
});

test('el campo trampa no guarda nada y el resumen trae el código del distrito', async () => {
  const { recibir, resumen } = await import('../servidor/reportes.mjs');
  const env = { ...encendida(), REPORTES_CLAVE: undefined, REPORTES_PRUEBA: 'on' };
  assert.strictEqual((await recibir(post({ ...bueno, web: 'https://spam.example' }), env, AHORA)).status, 201);
  const en = () => new Request(`https://${R.HOST_PRUEBA}/api/reportes/resumen`);
  await recibir(post(bueno), env, AHORA);
  const x = await (await resumen(en(), env)).json();
  assert.deepStrictEqual([x.filas.length, x.filas[0].casos, x.filas[0].codigo, x.parcial], [1, 1, CASTILLA, false]);
});

test('con el verificador puesto, sin su ficha no se recibe, y en la web pública es obligatorio', async () => {
  const { recibir } = await import('../servidor/reportes.mjs');
  const pedidos = [];
  const cloudflare = async (url, o) => { pedidos.push([url, JSON.parse(o.body)]); return { json: async () => ({ success: JSON.parse(o.body).response === 'buena' }) }; };
  const env = { ...encendida(), TURNSTILE_SECRETO: 'secreto-inventado' };
  assert.strictEqual((await recibir(post(bueno), env, AHORA, cloudflare)).status, 403);
  assert.strictEqual(pedidos.length, 0, 'sin ficha ni se pregunta');
  assert.strictEqual((await recibir(post({ ...bueno, v: 'mala' }), env, AHORA, cloudflare)).status, 403);
  assert.strictEqual((await recibir(post({ ...bueno, v: 'x'.repeat(2100) }), env, AHORA, cloudflare)).status, 403);
  assert.strictEqual((await recibir(post({ ...bueno, v: 'buena' }), env, AHORA, cloudflare)).status, 201);
  assert.deepStrictEqual(pedidos.at(-1), ['https://challenges.cloudflare.com/turnstile/v0/siteverify', { secret: 'secreto-inventado', response: 'buena' }], 'no se manda la dirección de quien envía');
  assert.strictEqual((await recibir(post({ ...bueno, v: 'buena' }), env, AHORA, async () => { throw new Error('caído'); })).status, 503);

  /* Web pública sin clave secreta: cerrado, aunque el reporte esté encendido. */
  const publica = new Request(`https://${R.HOST_PRODUCCION}/api/reportes`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(bueno) });
  assert.strictEqual((await recibir(publica, encendida(), AHORA, cloudflare)).status, 503);
});
