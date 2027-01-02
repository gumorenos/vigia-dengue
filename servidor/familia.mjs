/* «Cuidar desde otro celular» en Cloudflare Pages Functions + D1. Las reglas
   están en familia-nucleo.js. Solo en la web de prueba (FAMILIA_PRUEBA=on);
   en cualquier otra dirección responde que no existe.

   La notificación va vacía: el celular pone el texto. Se firma con una clave
   propia de esta base, no con la del servicio de recordatorios. */
import { Choque, TABLA_FRENOS, coleccion, frenosEnBase, leerCuerpo, responder } from './consultorio.mjs';
import { conexion } from './conexion.mjs';
import { clave, destinoValido, enviar, firma } from '../avisos/worker.mjs';
import N from './nucleo.js';
import F from './familia-nucleo.js';
import R from '../public/reporte.js';

const TABLAS = [
  'CREATE TABLE IF NOT EXISTS familia_salas (id TEXT PRIMARY KEY, version INTEGER NOT NULL, datos TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS clave (id INTEGER PRIMARY KEY, privada TEXT NOT NULL, publica TEXT NOT NULL)',
  TABLA_FRENOS
];

export const encendido = (request, env) => !!env.DB && env.FAMILIA_PRUEBA === 'on' &&
  [R.HOST_PRUEBA, 'localhost', '127.0.0.1'].includes(new URL(request.url).hostname);

async function abrir(db) {
  const salas = await coleccion(db, 'familia_salas', F.MAXIMO_SALAS);
  return { datos: { salas: salas.lista }, guardar: () => salas.guardar() };
}

async function notificar(db, destinos, ahora, pedir) {
  const c = await clave(db);
  const estados = await Promise.all(destinos.map(async d => enviar(d, await firma(c, d, ahora), pedir)));
  const bajas = destinos.filter((d, i) => estados[i] === 404 || estados[i] === 410);
  if (!bajas.length) return;
  try {
    const almacen = await abrir(db);
    F.olvidar(almacen.datos.salas, bajas);
    await almacen.guardar();
  } catch (e) { if (!(e instanceof Choque)) throw e; /* se borrará en el siguiente */ }
}

export async function atender(request, env, ahora = Date.now, pedir = fetch) {
  if (!encendido(request, env)) return responder(404, { error: 'No existe.' });
  const url = new URL(request.url);
  const origen = request.headers.get('Origin');
  if (origen && origen !== url.origin) return responder(403, { error: 'Envío no admitido.' });
  try {
    const pedido = {
      metodo: request.method, ruta: url.pathname, cuerpo: await leerCuerpo(request),
      auth: request.headers.get('Authorization') || '', quien: conexion(request.headers.get('CF-Connecting-IP'))
    };
    for (const sql of TABLAS) await env.DB.prepare(sql).run();
    const { publica, privada } = await clave(env.DB);
    for (let intento = 1; ; intento++) {
      const api = F.crearFamilia({
        almacen: await abrir(env.DB), frenos: frenosEnBase(env.DB, env.VIGIA_CLAVE_MEDICO || privada, ahora), ahora,
        destinoValido, plazoDias: Number(env.FAMILIA_PLAZO_DIAS), estado: { publica }
      });
      let resultado;
      try { resultado = await api(pedido); }
      catch (e) { if (!(e instanceof Choque) || intento >= 6) throw e; continue; }
      if (pedido.tocar.length) await notificar(env.DB, pedido.tocar, ahora(), pedir);
      return responder(200, resultado);
    }
  } catch (e) {
    if (e instanceof N.Fallo) return responder(e.estado, { error: e.message });
    console.error('Error interno:', e.message);
    return responder(500, { error: 'Algo falló. Inténtalo de nuevo.' });
  }
}
