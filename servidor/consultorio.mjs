/* El consultorio en Cloudflare Pages Functions + D1: el paciente comparte y el
   médico entra y ve. Las reglas están en nucleo.js.

   En staging, de prueba y con datos inventados (CONSULTORIO_PRUEBA=on). En la web
   pública, real (CONSULTORIO=on). Apagado (404) en cualquier otra dirección o sin
   la base DB. El panel no abre hasta que el dueño ponga el secreto
   VIGIA_CLAVE_MEDICO en Cloudflare. El de la web pública, además, no abre si la
   app no dice quién responde por los datos (public/reporte.js). */
import { leer } from './leer.mjs';
import { conexion } from './conexion.mjs';
import N from './nucleo.js';
import R from '../public/reporte.js';

const TABLAS = [
  'CREATE TABLE IF NOT EXISTS consultorio_pacientes (id TEXT PRIMARY KEY, version INTEGER NOT NULL, datos TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS consultorio_frenos (marca TEXT PRIMARY KEY, desde INTEGER NOT NULL, veces INTEGER NOT NULL)'
];

/* De prueba (staging y la computadora de quien desarrolla) o real (la web
   pública). El real queda cerrado sin responsable publicado o sin clave. */
const anfitrion = request => new URL(request.url).hostname;
export const dePrueba = (request, env) => env.CONSULTORIO_PRUEBA === 'on' && [R.HOST_PRUEBA, 'localhost', '127.0.0.1'].includes(anfitrion(request));
export const real = (request, env) => env.CONSULTORIO === 'on' && anfitrion(request) === R.HOST_PRODUCCION;
export const encendido = (request, env) => !!env.DB && (dePrueba(request, env) || real(request, env));

const responder = (estado, cuerpo) => new Response(JSON.stringify(cuerpo), {
  status: estado,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex',
    'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY', 'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'", 'Strict-Transport-Security': 'max-age=31536000' }
});

/* Otro envío cambió la misma ficha mientras se atendía este: se vuelve a empezar. */
class Choque extends Error {}

/* Una fila por paciente. `version` evita que un envío pise a otro: por ejemplo,
   que lo anotado vuelva a aparecer después de que el paciente lo retiró. */
async function abrir(db) {
  const { results } = await db.prepare('SELECT id, version, datos FROM consultorio_pacientes ORDER BY rowid').all();
  const antes = new Map(results.map(f => [f.id, f]));
  const datos = { pacientes: results.map(f => JSON.parse(f.datos)) };
  const escribir = async (sql, ...valores) => {
    const r = await db.prepare(sql).bind(...valores).run();
    if (r.meta.changes !== 1) throw new Choque();
  };
  return {
    datos,
    async guardar() {
      const quedan = new Set();
      for (const p of datos.pacientes) {
        quedan.add(p.id);
        const fila = antes.get(p.id), texto = JSON.stringify(p);
        /* El tope se comprueba al escribir: dos altas a la vez no lo pasan. */
        if (!fila) await escribir('INSERT INTO consultorio_pacientes (id, version, datos) SELECT ?, 1, ? WHERE (SELECT COUNT(*) FROM consultorio_pacientes) < ?', p.id, texto, N.MAXIMO_PACIENTES);
        else if (fila.datos !== texto) await escribir('UPDATE consultorio_pacientes SET datos = ?, version = version + 1 WHERE id = ? AND version = ?', texto, p.id, fila.version);
      }
      for (const [id, fila] of antes) if (!quedan.has(id)) await escribir('DELETE FROM consultorio_pacientes WHERE id = ? AND version = ?', id, fila.version);
    }
  };
}

/* Intentos errados por conexión. No se guarda la dirección de internet, solo una
   marca revuelta que se borra a los 10 minutos. */
const frenosEnBase = (db, secreto, ahora) => ({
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

async function leerCuerpo(request) {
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
        claveMedico: clave, almacen: await abrir(env.DB), frenos: frenosEnBase(env.DB, clave, ahora), ahora,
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
