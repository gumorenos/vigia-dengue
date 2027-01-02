/* Recepción y resumen de los reportes anónimos (Cloudflare Pages Functions + D1).
   Apagado mientras no existan REPORTES_ANONIMOS=on y la base DB: responde 404. */
import { leer } from './leer.mjs';
import { conexion } from './conexion.mjs';
import R from '../public/reporte.js';
import DISTRITOS from '../public/distritos.js';

export const MINIMO = 5; // un grupo con menos personas no se muestra
export const MAXIMO_DIA = 20; // envíos aceptados por conexión en un día
export const MAXIMO_GRUPOS = 500; // filas del resumen; si hay más, se avisa

/* Código de distrito → [departamento, distrito]. Si el nombre se repite dentro
   del departamento, se agrega la provincia. */
const LUGARES = new Map(DISTRITOS.map(([codigo, departamento, provincia, distrito]) => {
  const repetido = DISTRITOS.some(x => x[0] !== codigo && x[1] === departamento && x[3] === distrito);
  return [codigo, [departamento, repetido ? `${distrito} (${provincia})` : distrito]];
}));
/* Al revés, para pintar el mapa del resumen. */
const CODIGOS = new Map([...LUGARES].map(([codigo, [departamento, distrito]]) => [`${departamento}|${distrito}`, codigo]));

/* Modo de prueba: solo en la dirección de staging y con REPORTES_PRUEBA=on.
   Ahí los datos son inventados, se ven desde 1 reporte y sin clave. */
export const dePrueba = (request, env) => env.REPORTES_PRUEBA === 'on' && new URL(request.url).hostname === R.HOST_PRUEBA;

const responder = (estado, cuerpo) => new Response(JSON.stringify(cuerpo), {
  status: estado,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY', 'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'", 'Strict-Transport-Security': 'max-age=31536000' }
});
export const encendido = env => env.REPORTES_ANONIMOS === 'on' && !!env.DB;
const apagado = () => responder(404, { error: 'Los reportes están apagados.' });

/* No se guarda la dirección de internet ni la hora exacta. */
const TABLA = `CREATE TABLE IF NOT EXISTS reportes (
  departamento TEXT NOT NULL, distrito TEXT NOT NULL, semana TEXT NOT NULL,
  edad TEXT NOT NULL, dia TEXT NOT NULL, alarma INTEGER NOT NULL)`;

const hex = bytes => [...new Uint8Array(bytes)].map(x => x.toString(16).padStart(2, '0')).join('');

/* Freno contra envíos repetidos. No guarda la dirección de internet: guarda una marca
   revuelta con un número al azar que cambia cada día, en una tabla aparte de los
   reportes. Las marcas de otros días se borran con el siguiente envío. */
async function demasiados(request, env, ahora) {
  const db = env.DB;
  const dia = new Date(ahora - 5 * 3600000).toISOString().slice(0, 10); // día en el Perú
  await db.prepare('CREATE TABLE IF NOT EXISTS frenos (marca TEXT PRIMARY KEY, dia TEXT NOT NULL, veces INTEGER NOT NULL)').run();
  await db.prepare('CREATE TABLE IF NOT EXISTS azar (dia TEXT PRIMARY KEY, valor TEXT NOT NULL)').run();
  await db.prepare('DELETE FROM frenos WHERE dia < ?').bind(dia).run();
  await db.prepare('DELETE FROM azar WHERE dia < ?').bind(dia).run();
  await db.prepare('INSERT OR IGNORE INTO azar (dia, valor) VALUES (?, ?)').bind(dia, hex(crypto.getRandomValues(new Uint8Array(16)))).run();
  const { results: [azar] } = await db.prepare('SELECT valor FROM azar WHERE dia = ?').bind(dia).all();
  const texto = [azar.valor, env.REPORTES_CLAVE || '', conexion(request.headers.get('CF-Connecting-IP'))].join('|');
  const marca = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto)));
  const { results: [fila] } = await db.prepare('INSERT INTO frenos (marca, dia, veces) VALUES (?, ?, 1) ON CONFLICT(marca) DO UPDATE SET veces = veces + 1 RETURNING veces').bind(marca, dia).all();
  return fila.veces > MAXIMO_DIA;
}

/* Solo se aceptan los campos conocidos y con valores de la lista. */
export function validar(x, ahora) {
  if (!x || typeof x !== 'object') return null;
  const semanas = [R.semana(ahora), R.semana(ahora - 7 * 86400000), R.semana(ahora + 86400000)];
  const lugar = typeof x.distrito === 'string' && LUGARES.get(x.distrito);
  if (!lugar || !semanas.includes(x.semana)) return null;
  if (!R.EDADES.includes(x.edad) || !R.DIAS.includes(x.dia) || typeof x.alarma !== 'boolean') return null;
  return [...lugar, x.semana, x.edad, x.dia, x.alarma ? 1 : 0];
}

/* Verificador de personas (Turnstile). En la web pública es obligatorio: sin la
   clave secreta no se recibe nada. En las demás direcciones se pide si la clave
   está puesta. No se le manda la dirección de internet de quien envía. */
const exigeVerificar = (request, env) => !!env.TURNSTILE_SECRETO || new URL(request.url).hostname === R.HOST_PRODUCCION;
async function esPersona(secreto, ficha, pedirFuera) {
  if (typeof ficha !== 'string' || !ficha || ficha.length > 2048) return false;
  const r = await pedirFuera('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ secret: secreto, response: ficha })
  });
  return (await r.json()).success === true;
}

export async function recibir(request, env, ahora, pedirFuera = (...x) => fetch(...x)) {
  if (!encendido(env)) return apagado();
  if (request.method !== 'POST') return responder(405, { error: 'Método no permitido.' });
  const origen = request.headers.get('Origin');
  if (origen && origen !== new URL(request.url).origin) return responder(403, { error: 'Envío no admitido.' });
  if (!/^application\/json\b/.test(request.headers.get('Content-Type') || '')) return responder(415, { error: 'Formato no admitido.' });
  let x = null;
  try {
    const texto = await leer(request, 4000); // la ficha del verificador es larga
    if (texto !== null) x = JSON.parse(texto);
  } catch (e) { /* queda en null */ }
  /* Campo trampa: la app lo deja vacío; un programa que rellena todo, no. Se le
     responde como si hubiera entrado y no se guarda nada. */
  if (x && x.web) return responder(201, { ok: true });
  const fila = validar(x, ahora);
  if (!fila) return responder(400, { error: 'Revisa el distrito y la ficha.' });
  if (exigeVerificar(request, env)) {
    if (!env.TURNSTILE_SECRETO) return responder(503, { error: 'Los reportes están cerrados.' });
    let persona;
    try { persona = await esPersona(env.TURNSTILE_SECRETO, x.v, pedirFuera); }
    catch (e) { return responder(503, { error: 'No se pudo comprobar el envío. Inténtalo de nuevo.' }); }
    if (!persona) return responder(403, { error: 'No se pudo comprobar que eres una persona.' });
  }
  if (await demasiados(request, env, ahora)) return responder(429, { error: 'Demasiados envíos desde esta conexión.' });
  await env.DB.prepare(TABLA).run();
  await env.DB.prepare('INSERT INTO reportes (departamento, distrito, semana, edad, dia, alarma) VALUES (?, ?, ?, ?, ?, ?)').bind(...fila).run();
  return responder(201, { ok: true });
}

function mismaClave(a, b) {
  let distinto = a.length ^ b.length;
  for (let i = 0; i < b.length; i++) distinto |= (a.charCodeAt(i) || 0) ^ b.charCodeAt(i);
  return distinto === 0;
}

/* Cuántos reportes hay de cada edad o día. Si alguno de los valores presentes tiene
   menos del mínimo no se entrega ninguno: restando del total se podría deducir. */
function reparto(filas, campo, orden, minimo) {
  const veces = new Map();
  for (const f of filas) veces.set(f[campo], (veces.get(f[campo]) || 0) + f.veces);
  const presentes = orden.filter(v => veces.has(v)).map(v => [v, veces.get(v)]);
  return presentes.some(([, n]) => n < minimo) ? null : presentes;
}

/* Conteo por semana y distrito, con edad y día de enfermedad, para quien tenga la
   clave (en prueba no se pide). */
export async function resumen(request, env) {
  if (!encendido(env)) return apagado();
  if (request.method !== 'GET') return responder(405, { error: 'Método no permitido.' });
  const prueba = dePrueba(request, env);
  if (!prueba) {
    const clave = env.REPORTES_CLAVE || '';
    const dada = (request.headers.get('Authorization') || '').replace(/^Bearer /, '');
    if (clave.length < 16 || !mismaClave(dada, clave)) return responder(401, { error: 'Clave incorrecta.' });
  }
  const minimo = prueba ? 1 : MINIMO;
  await env.DB.prepare(TABLA).run();
  const { results } = await env.DB.prepare(`SELECT semana, departamento, distrito, COUNT(*) AS casos, SUM(alarma) AS alarmas
    FROM reportes GROUP BY semana, departamento, distrito HAVING COUNT(*) >= ? ORDER BY semana DESC, casos DESC LIMIT ?`).bind(minimo, MAXIMO_GRUPOS + 1).all();
  /* Solo las semanas que se van a mostrar. */
  const { results: detalle } = await env.DB.prepare(`SELECT semana, departamento, distrito, edad, dia, COUNT(*) AS veces
    FROM reportes WHERE semana >= ? GROUP BY semana, departamento, distrito, edad, dia`)
    .bind(results.length ? results[Math.min(results.length, MAXIMO_GRUPOS) - 1].semana : '').all();
  const clave = f => [f.semana, f.departamento, f.distrito].join('|');
  const porGrupo = new Map();
  for (const d of detalle) {
    if (!porGrupo.has(clave(d))) porGrupo.set(clave(d), []);
    porGrupo.get(clave(d)).push(d);
  }
  /* Las alarmas tampoco se entregan si el resto del grupo queda por debajo del mínimo. */
  const sinSenalar = f => f.alarmas >= MINIMO && (f.casos === f.alarmas || f.casos - f.alarmas >= MINIMO);
  return responder(200, { minimo, prueba, parcial: results.length > MAXIMO_GRUPOS, filas: results.slice(0, MAXIMO_GRUPOS).map(f => ({
    ...f,
    codigo: CODIGOS.get(`${f.departamento}|${f.distrito}`) || null,
    alarmas: prueba || sinSenalar(f) ? f.alarmas : null,
    edades: reparto(porGrupo.get(clave(f)) || [], 'edad', R.EDADES, minimo),
    dias: reparto(porGrupo.get(clave(f)) || [], 'dia', R.DIAS, minimo)
  })) });
}
