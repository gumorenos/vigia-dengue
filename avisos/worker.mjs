/* Avisos de Vigía Dengue a las horas que la persona elige, con la app cerrada.
   Guarda lo mínimo: la dirección de envío que da el navegador, las horas (en
   UTC) y hasta cuándo. No recibe nombre ni datos de salud. El aviso va vacío:
   el texto lo pone la app en el propio celular. */
const ORIGENES = ['https://vigia-dengue.pages.dev', 'https://vigia-dengue-staging.pages.dev'];
/* Solo se envía a los servicios de notificaciones de los navegadores. */
const SERVICIOS = [/^fcm\.googleapis\.com$/, /^android\.googleapis\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)push\.apple\.com$/, /\.notify\.windows\.com$/];
const DIA = 86400000, MINUTO = 60000;
const TOPE = 5000;   // celulares con avisos
const TANDA = 45;    // envíos por minuto (el plan gratis admite 50 pedidos hacia fuera por corrida)

export function destinoValido(texto) {
  if (typeof texto !== 'string' || texto.length > 1000) return false;
  let u;
  try { u = new URL(texto); } catch (e) { return false; }
  return u.protocol === 'https:' && !u.port && !u.username && !u.password && SERVICIOS.some(s => s.test(u.hostname));
}

/* La primera hora elegida después de "desde". Las horas son minutos del día, en UTC. */
export function siguiente(horas, desde) {
  const dia = Math.floor(desde / DIA) * DIA;
  const posibles = [];
  for (const d of [dia, dia + DIA]) for (const h of horas) posibles.push(d + h * MINUTO);
  return Math.min(...posibles.filter(t => t > desde));
}

export function validar(x, ahora) {
  if (!x || !destinoValido(x.destino) || !Array.isArray(x.horas) || x.horas.length < 1 || x.horas.length > 4) return null;
  if (!x.horas.every(h => Number.isInteger(h) && h >= 0 && h < 1440)) return null;
  if (!Number.isInteger(x.hasta) || x.hasta <= ahora || x.hasta > ahora + 31 * DIA) return null;
  return { destino: x.destino, horas: [...new Set(x.horas)].sort((a, b) => a - b), hasta: x.hasta };
}

const b64u = datos => btoa(String.fromCharCode(...new Uint8Array(datos))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const letras = texto => b64u(new TextEncoder().encode(texto));
const CURVA = { name: 'ECDSA', namedCurve: 'P-256' };

/* La clave con la que se firman los envíos (VAPID). Se crea sola la primera
   vez y la privada no sale de la base. */
export async function clave(db) {
  const leer = () => db.prepare('SELECT privada, publica FROM clave WHERE id = 1').first();
  let c = await leer();
  if (c) return c;
  const par = await crypto.subtle.generateKey(CURVA, true, ['sign', 'verify']);
  const privada = JSON.stringify(await crypto.subtle.exportKey('jwk', par.privateKey));
  const publica = b64u(await crypto.subtle.exportKey('raw', par.publicKey));
  await db.prepare('INSERT OR IGNORE INTO clave (id, privada, publica) VALUES (1, ?, ?)').bind(privada, publica).run();
  return leer();
}

export async function firma(c, destino, ahora) {
  const llave = await crypto.subtle.importKey('jwk', JSON.parse(c.privada), CURVA, false, ['sign']);
  const cuerpo = letras(JSON.stringify({ typ: 'JWT', alg: 'ES256' })) + '.' +
    letras(JSON.stringify({ aud: new URL(destino).origin, exp: Math.floor(ahora / 1000) + 12 * 3600, sub: ORIGENES[0] }));
  const sello = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, llave, new TextEncoder().encode(cuerpo));
  return `vapid t=${cuerpo}.${b64u(sello)}, k=${c.publica}`;
}

/* Envío vacío. TTL: si el celular no se conecta en una hora, se descarta. */
export async function enviar(destino, autorizacion, pedir = fetch) {
  try {
    const r = await pedir(destino, { method: 'POST', redirect: 'manual', headers: { Authorization: autorizacion, TTL: '3600', Urgency: 'high' } });
    return r.status;
  } catch (e) { return 0; }
}
const yaNoExiste = estado => estado === 404 || estado === 410;
const borrar = (db, destino) => db.prepare('DELETE FROM avisos WHERE destino = ?').bind(destino);

/* Cada minuto: envía los que tocan y anota cuándo toca el siguiente. Los cambios
   van juntos (batch) porque el plan gratis limita las consultas por corrida. */
export async function revisar(db, ahora, pedir = fetch) {
  const { results } = await db.prepare('SELECT destino, horas, hasta, proximo FROM avisos WHERE proximo <= ? ORDER BY proximo LIMIT ?').bind(ahora, TANDA).all();
  if (!results.length) return [];
  const cambios = [], envios = [];
  for (const a of results) {
    const despues = siguiente(JSON.parse(a.horas), ahora);
    cambios.push(despues > a.hasta ? borrar(db, a.destino) : db.prepare('UPDATE avisos SET proximo = ? WHERE destino = ?').bind(despues, a.destino));
    /* Uno atrasado más de 30 minutos ya no sirve. */
    if (ahora - a.proximo <= 30 * MINUTO && a.proximo <= a.hasta) envios.push(a.destino);
  }
  /* Se anota antes de enviar, para no repetir el aviso si algo se corta. */
  await db.batch(cambios);
  if (!envios.length) return [];
  const c = await clave(db);
  const firmas = new Map();   // una firma por servicio de notificaciones
  for (const destino of envios) {
    const servicio = new URL(destino).origin;
    if (!firmas.has(servicio)) firmas.set(servicio, await firma(c, destino, ahora));
  }
  const estados = await Promise.all(envios.map(destino => enviar(destino, firmas.get(new URL(destino).origin), pedir)));
  const bajas = envios.filter((destino, i) => yaNoExiste(estados[i])).map(destino => borrar(db, destino));
  if (bajas.length) await db.batch(bajas);
  return estados;
}

/* Freno por conexión. La dirección de internet no se guarda: solo sirve de
   etiqueta de un contador que Cloudflare lleva en memoria por un minuto. En IPv6
   cuenta el bloque entero (/64), porque un aparato puede usar muchas. */
export function conexion(ip) {
  if (!ip) return 'sin-ip';
  if (!ip.includes(':') || ip.includes('.')) return ip;
  const [inicio, fin] = ip.toLowerCase().split('::').map(p => p ? p.split(':') : []);
  const grupos = fin ? [...inicio, ...Array(8 - inicio.length - fin.length).fill('0'), ...fin] : inicio;
  return grupos.slice(0, 4).map(g => g.replace(/^0+(?=.)/, '')).join(':');
}
/* Si el contador falla o no está (pruebas), se deja pasar. */
async function cabe(freno, clave) {
  if (!freno) return true;
  try { return (await freno.limit({ key: clave })).success; } catch (e) { return true; }
}

/* Lee como mucho "tope" bytes: lo que pase de ahí no llega a juntarse en memoria.
   Devuelve null si es más grande. */
export async function leer(pedido, tope) {
  if (Number(pedido.headers.get('Content-Length')) > tope) return null;
  if (!pedido.body) return '';
  const lector = pedido.body.getReader(), texto = new TextDecoder();
  let total = 0, junto = '';
  for (;;) {
    const { done, value } = await lector.read();
    if (done) return junto + texto.decode();
    total += value.byteLength;
    if (total > tope) { lector.cancel().catch(() => {}); return null; }
    junto += texto.decode(value, { stream: true });
  }
}

export async function atender(pedido, env, ahora = Date.now(), pedir = fetch) {
  const origen = pedido.headers.get('Origin');
  const cabeceras = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', Vary: 'Origin' };
  if (!ORIGENES.includes(origen)) return new Response('{"error":"origen"}', { status: 403, headers: cabeceras });
  Object.assign(cabeceras, { 'Access-Control-Allow-Origin': origen, 'Access-Control-Allow-Methods': 'GET, POST, DELETE', 'Access-Control-Allow-Headers': 'Content-Type' });
  const responder = (estado, cuerpo) => new Response(JSON.stringify(cuerpo), { status: estado, headers: cabeceras });
  if (pedido.method === 'OPTIONS') return new Response(null, { status: 204, headers: cabeceras });
  const quien = conexion(pedido.headers.get('CF-Connecting-IP'));
  if (!await cabe(env.FRENO, quien)) return responder(429, { error: 'espera' });
  const ruta = new URL(pedido.url).pathname;
  const db = env.DB;
  if (ruta === '/clave' && pedido.method === 'GET') return responder(200, { publica: (await clave(db)).publica });
  if (ruta !== '/avisos' && ruta !== '/prueba') return responder(404, { error: 'ruta' });
  let x;
  try {
    const texto = await leer(pedido, 2000);
    if (texto === null) return responder(413, { error: 'grande' });
    x = JSON.parse(texto);
  } catch (e) { return responder(400, { error: 'datos' }); }
  if (!x || !destinoValido(x.destino)) return responder(400, { error: 'destino' });

  if (ruta === '/avisos' && pedido.method === 'DELETE') {
    await borrar(db, x.destino).run();
    return responder(200, { ok: true });
  }
  if (ruta === '/avisos' && pedido.method === 'POST') {
    const a = validar(x, ahora);
    if (!a) return responder(400, { error: 'datos' });
    const hay = await db.prepare('SELECT destino FROM avisos WHERE destino = ?').bind(a.destino).first();
    /* Celulares nuevos: pocos por minuto desde una misma conexión, para que nadie
       llene los cupos. Los que ya están no cuentan. */
    if (!hay && !await cabe(env.FRENO_NUEVOS, quien)) return responder(429, { error: 'espera' });
    if (!hay && (await db.prepare('SELECT COUNT(*) AS n FROM avisos').first()).n >= TOPE) return responder(503, { error: 'lleno' });
    const proximo = siguiente(a.horas, ahora);
    await db.prepare('INSERT INTO avisos (destino, horas, hasta, proximo) VALUES (?, ?, ?, ?) ON CONFLICT(destino) DO UPDATE SET horas = excluded.horas, hasta = excluded.hasta, proximo = excluded.proximo')
      .bind(a.destino, JSON.stringify(a.horas), a.hasta, proximo).run();
    return responder(200, { ok: true, proximo });
  }
  if (ruta === '/prueba' && pedido.method === 'POST') {
    /* Solo a un celular que ya pidió avisos, y uno por minuto. */
    const hay = await db.prepare('SELECT prueba FROM avisos WHERE destino = ?').bind(x.destino).first();
    if (!hay) return responder(404, { error: 'sin avisos' });
    if (ahora - hay.prueba < MINUTO) return responder(429, { error: 'espera' });
    await db.prepare('UPDATE avisos SET prueba = ? WHERE destino = ?').bind(ahora, x.destino).run();
    const estado = await enviar(x.destino, await firma(await clave(db), x.destino, ahora), pedir);
    if (yaNoExiste(estado)) await borrar(db, x.destino).run();
    return responder(200, { ok: estado >= 200 && estado < 300, estado });
  }
  return responder(405, { error: 'método' });
}

export default {
  fetch: (pedido, env) => atender(pedido, env),
  async scheduled(evento, env, ctx) { ctx.waitUntil(revisar(env.DB, Date.now())); }
};
