/* El consultorio en Cloudflare Pages Functions + D1: el paciente comparte y el
   médico entra y ve. Las reglas están en nucleo.js.

   En staging, de prueba y con datos inventados (CONSULTORIO_PRUEBA=on). En la web
   pública, real (CONSULTORIO=on). Apagado (404) en cualquier otra dirección o sin
   la base DB. El panel no abre hasta que el dueño ponga el secreto
   VIGIA_CLAVE_MEDICO en Cloudflare: es su clave para crear las cuentas de los
   médicos. El de la web pública, además, no abre si la
   app no dice quién responde por los datos (public/reporte.js). */
import { leer } from './leer.mjs';
import { conexion } from './conexion.mjs';
import N from './nucleo.js';
import R from '../public/reporte.js';

const TABLA_FRENOS = 'CREATE TABLE IF NOT EXISTS consultorio_frenos (marca TEXT PRIMARY KEY, desde INTEGER NOT NULL, veces INTEGER NOT NULL)';
export { TABLA_FRENOS };
const TABLAS = [
  'CREATE TABLE IF NOT EXISTS consultorio_pacientes (id TEXT PRIMARY KEY, version INTEGER NOT NULL, datos TEXT NOT NULL)',
  TABLA_FRENOS,
  'CREATE TABLE IF NOT EXISTS consultorio_cuentas (id TEXT PRIMARY KEY, version INTEGER NOT NULL, datos TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS consultorio_accesos (ts INTEGER NOT NULL, cuenta TEXT NOT NULL, accion TEXT NOT NULL, objeto TEXT NOT NULL)',
  'CREATE INDEX IF NOT EXISTS consultorio_accesos_ts ON consultorio_accesos (ts)'
];

/* De prueba (staging y la computadora de quien desarrolla) o real (la web
   pública). El real queda cerrado sin responsable publicado o sin clave. */
const anfitrion = request => new URL(request.url).hostname;
export const dePrueba = (request, env) => env.CONSULTORIO_PRUEBA === 'on' && [R.HOST_PRUEBA, 'localhost', '127.0.0.1'].includes(anfitrion(request));
export const real = (request, env) => env.CONSULTORIO === 'on' && anfitrion(request) === R.HOST_PRODUCCION;
export const encendido = (request, env) => !!env.DB && (dePrueba(request, env) || real(request, env));

export const responder = (estado, cuerpo) => new Response(JSON.stringify(cuerpo), {
  status: estado,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex',
    'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY', 'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'", 'Strict-Transport-Security': 'max-age=31536000' }
});

/* Otro envío cambió la misma ficha mientras se atendía este: se vuelve a empezar. */
export class Choque extends Error {}

/* Una fila por paciente o por cuenta. `version` evita que un envío pise a otro: por
   ejemplo, que lo anotado vuelva a aparecer después de que el paciente lo retiró. */
export async function coleccion(db, tabla, maximo) {
  const { results } = await db.prepare(`SELECT id, version, datos FROM ${tabla} ORDER BY rowid`).all();
  const antes = new Map(results.map(f => [f.id, f]));
  const lista = results.map(f => JSON.parse(f.datos));
  const escribir = async (sql, ...valores) => {
    const r = await db.prepare(sql).bind(...valores).run();
    if (r.meta.changes !== 1) throw new Choque();
  };
  return {
    lista,
    async guardar() {
      const quedan = new Set();
      for (const p of lista) {
        quedan.add(p.id);
        const fila = antes.get(p.id), texto = JSON.stringify(p);
        /* El tope se comprueba al escribir: dos altas a la vez no lo pasan. */
        if (!fila) await escribir(`INSERT INTO ${tabla} (id, version, datos) SELECT ?, 1, ? WHERE (SELECT COUNT(*) FROM ${tabla}) < ?`, p.id, texto, maximo);
        else if (fila.datos !== texto) await escribir(`UPDATE ${tabla} SET datos = ?, version = version + 1 WHERE id = ? AND version = ?`, texto, p.id, fila.version);
        else continue;
        antes.set(p.id, { id: p.id, version: fila ? fila.version + 1 : 1, datos: texto });
      }
      for (const [id, fila] of antes) if (!quedan.has(id)) { await escribir(`DELETE FROM ${tabla} WHERE id = ? AND version = ?`, id, fila.version); antes.delete(id); }
    }
  };
}

async function abrir(db) {
  const pacientes = await coleccion(db, 'consultorio_pacientes', N.MAXIMO_PACIENTES);
  const cuentas = await coleccion(db, 'consultorio_cuentas', N.MAXIMO_CUENTAS);
  return {
    datos: { pacientes: pacientes.lista, cuentas: cuentas.lista },
    async guardar() { await pacientes.guardar(); await cuentas.guardar(); }
  };
}

/* Quién entró y qué abrió. No guarda datos de salud ni la dirección de internet:
   solo la cuenta, la acción y el código interno de la ficha. */
const registroEnBase = db => ({
  async anotar(e) { await db.prepare('INSERT INTO consultorio_accesos (ts, cuenta, accion, objeto) VALUES (?, ?, ?, ?)').bind(e.ts, e.cuenta, e.accion, e.objeto).run(); },
  async reciente(e, desde) {
    const { results } = await db.prepare('SELECT 1 FROM consultorio_accesos WHERE ts > ? AND cuenta = ? AND accion = ? AND objeto = ? LIMIT 1').bind(desde, e.cuenta, e.accion, e.objeto).all();
    return results.length > 0;
  },
  async leer(n) { return (await db.prepare('SELECT ts, cuenta, accion, objeto FROM consultorio_accesos ORDER BY ts DESC, rowid DESC LIMIT ?').bind(n).all()).results; },
  async purgar(antes) { await db.prepare('DELETE FROM consultorio_accesos WHERE ts < ?').bind(antes).run(); }
});

/* Intentos errados por conexión. No se guarda la dirección de internet, solo una
   marca revuelta que se borra a los 10 minutos. */
export const frenosEnBase = (db, secreto, ahora) => ({
  async bloqueado(marca) {
    const { results: [f] } = await db.prepare('SELECT veces FROM consultorio_frenos WHERE marca = ? AND desde > ?')
      .bind(await N.huella(secreto + '|' + marca), ahora() - N.VENTANA).all();
    return !!f && f.veces >= N.INTENTOS;
  },
  async sumar(marca) {
    await db.prepare('DELETE FROM consultorio_frenos WHERE desde <= ?').bind(ahora() - N.VENTANA).run();
    await db.prepare('INSERT INTO consultorio_frenos (marca, desde, veces) VALUES (?, ?, 1) ON CONFLICT(marca) DO UPDATE SET veces = veces + 1')
      .bind(await N.huella(secreto + '|' + marca), ahora()).run();
  }
});

export async function leerCuerpo(request) {
  if (request.method === 'GET' || request.method === 'HEAD') return {};
  const texto = await leer(request, N.MAXIMO);
  if (texto === null) throw new N.Fallo(413, 'Es demasiado grande.');
  if (!texto) return {};
  if (!/^application\/json\b/.test(request.headers.get('Content-Type') || '')) throw new N.Fallo(415, 'Se esperaba JSON.');
  try { return JSON.parse(texto) || {}; }
  catch (e) { throw new N.Fallo(400, 'No se entendió el envío.'); }
}

export async function atender(request, env, ahora = Date.now) {
  if (!encendido(request, env)) return responder(404, { error: 'No existe.' });
  const url = new URL(request.url);
  const origen = request.headers.get('Origin');
  if (origen && origen !== url.origin) return responder(403, { error: 'Envío no admitido.' });
  const clave = env.VIGIA_CLAVE_MEDICO || '';
  const prueba = dePrueba(request, env);
  /* Sin decir quién responde por los datos, o sin clave, el panel real no recibe ni
     entrega nada: solo dice que está cerrado. */
  const falta = !prueba && !(R.RESPONSABLE && R.CORREO) ? 'responsable' : N.CLAVE_VALIDA.test(clave) ? '' : 'clave';
  if (!prueba && falta && url.pathname !== '/api/estado') return responder(503, { error: 'El panel está cerrado.' });
  try {
    const pedido = {
      metodo: request.method, ruta: url.pathname, cuerpo: await leerCuerpo(request),
      auth: request.headers.get('Authorization') || '', quien: conexion(request.headers.get('CF-Connecting-IP'))
    };
    for (const sql of TABLAS) await env.DB.prepare(sql).run();
    for (let intento = 1; ; intento++) {
      const api = N.crearNucleo({
        claveMedico: clave, almacen: await abrir(env.DB), frenos: frenosEnBase(env.DB, clave, ahora), registro: registroEnBase(env.DB), ahora,
        prueba, ...(prueba ? {} : { consultorio: env.CONSULTORIO_NOMBRE || 'tu médico' }), estado: falta ? { falta } : {}
      });
      try { return responder(200, await api(pedido)); }
      catch (e) { if (!(e instanceof Choque) || intento >= 6) throw e; }
    }
  } catch (e) {
    if (e instanceof N.Fallo) return responder(e.estado, { error: e.message });
    console.error('Error interno:', e.message);
    return responder(500, { error: 'Algo falló en el consultorio. Inténtalo de nuevo.' });
  }
}
