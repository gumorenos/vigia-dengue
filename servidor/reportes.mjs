/* Recepción y resumen de los reportes anónimos (Cloudflare Pages Functions + D1).
   Apagado mientras no existan REPORTES_ANONIMOS=on y la base DB: responde 404. */
import R from '../public/reporte.js';

export const MINIMO = 5; // un grupo con menos personas no se muestra

const responder = (estado, cuerpo) => new Response(JSON.stringify(cuerpo), {
  status: estado,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }
});
export const encendido = env => env.REPORTES_ANONIMOS === 'on' && !!env.DB;
const apagado = () => responder(404, { error: 'Los reportes están apagados.' });

/* No se guarda la dirección de internet ni la hora exacta. */
const TABLA = `CREATE TABLE IF NOT EXISTS reportes (
  departamento TEXT NOT NULL, distrito TEXT NOT NULL, semana TEXT NOT NULL,
  edad TEXT NOT NULL, dia TEXT NOT NULL, alarma INTEGER NOT NULL)`;

/* Solo se aceptan los campos conocidos y con valores de la lista. */
export function validar(x, ahora) {
  if (!x || typeof x !== 'object') return null;
  const semanas = [R.semana(ahora), R.semana(ahora - 7 * 86400000), R.semana(ahora + 86400000)];
  const distrito = R.distritoLimpio(x.distrito);
  if (!R.DEPARTAMENTOS.includes(x.departamento) || !distrito || !semanas.includes(x.semana)) return null;
  if (!R.EDADES.includes(x.edad) || !R.DIAS.includes(x.dia) || typeof x.alarma !== 'boolean') return null;
  return [x.departamento, distrito, x.semana, x.edad, x.dia, x.alarma ? 1 : 0];
}

export async function recibir(request, env, ahora) {
  if (!encendido(env)) return apagado();
  if (request.method !== 'POST') return responder(405, { error: 'Método no permitido.' });
  if (!/^application\/json\b/.test(request.headers.get('Content-Type') || '')) return responder(415, { error: 'Formato no admitido.' });
  let x = null;
  try {
    const texto = await request.text();
    if (texto.length <= 1000) x = JSON.parse(texto);
  } catch (e) { /* queda en null */ }
  const fila = validar(x, ahora);
  if (!fila) return responder(400, { error: 'Revisa el departamento, el distrito y la ficha.' });
  await env.DB.prepare(TABLA).run();
  await env.DB.prepare('INSERT INTO reportes (departamento, distrito, semana, edad, dia, alarma) VALUES (?, ?, ?, ?, ?, ?)').bind(...fila).run();
  return responder(201, { ok: true });
}

function mismaClave(a, b) {
  let distinto = a.length ^ b.length;
  for (let i = 0; i < b.length; i++) distinto |= (a.charCodeAt(i) || 0) ^ b.charCodeAt(i);
  return distinto === 0;
}

/* Conteo por semana y distrito, para quien tenga la clave. */
export async function resumen(request, env) {
  if (!encendido(env)) return apagado();
  if (request.method !== 'GET') return responder(405, { error: 'Método no permitido.' });
  const clave = env.REPORTES_CLAVE || '';
  const dada = (request.headers.get('Authorization') || '').replace(/^Bearer /, '');
  if (clave.length < 16 || !mismaClave(dada, clave)) return responder(401, { error: 'Clave incorrecta.' });
  await env.DB.prepare(TABLA).run();
  const { results } = await env.DB.prepare(`SELECT semana, departamento, distrito, COUNT(*) AS casos, SUM(alarma) AS alarmas
    FROM reportes GROUP BY semana, departamento, distrito HAVING COUNT(*) >= ? ORDER BY semana DESC, casos DESC LIMIT 500`).bind(MINIMO).all();
  return responder(200, { minimo: MINIMO, filas: results.map(f => ({ ...f, alarmas: f.alarmas >= MINIMO ? f.alarmas : null })) });
}
