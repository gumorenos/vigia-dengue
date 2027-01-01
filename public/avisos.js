/* Avisos que llegan con la app cerrada (notificaciones del navegador). Al
   servidor solo van la dirección de envío de este celular, las horas y hasta
   cuándo. Ver avisos/worker.mjs. */
(function (raiz) {
  'use strict';
  const SERVIDOR = 'https://vigia-dengue-avisos.gumorenos.workers.dev/';

  /* "08:00" en este celular -> minuto del día en UTC. desfase: getTimezoneOffset(). */
  const minutosUTC = (hora, desfase) => {
    const [h, m] = hora.split(':').map(Number);
    return ((h * 60 + m + desfase) % 1440 + 1440) % 1440;
  };
  const armar = (destino, horas, hasta, desfase) => ({ destino, horas: [...new Set(horas.map(h => minutosUTC(h, desfase)))].sort((a, b) => a - b), hasta });
  const bytes = b64u => Uint8Array.from(atob(b64u.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

  /* 'si', 'instalar' (iPhone sin la app en la pantalla de inicio) o 'no'. */
  function soporte(w) {
    const n = w.navigator || {};
    const apple = /iPad|iPhone|iPod/.test(n.userAgent || '') || (n.platform === 'MacIntel' && n.maxTouchPoints > 1);
    if (apple && !n.standalone && !(w.matchMedia && w.matchMedia('(display-mode: standalone)').matches)) return 'instalar';
    return w.isSecureContext && 'serviceWorker' in n && 'PushManager' in w && 'Notification' in w ? 'si' : 'no';
  }

  async function pedir(metodo, ruta, cuerpo) {
    const corte = new AbortController(), reloj = setTimeout(() => corte.abort(), 10000);
    try {
      const r = await fetch(SERVIDOR + ruta, { method: metodo, body: cuerpo ? JSON.stringify(cuerpo) : undefined, signal: corte.signal, cache: 'no-store' });
      if (!r.ok) throw Object.assign(new Error('servidor'), { estado: r.status });
      return await r.json();
    } finally { clearTimeout(reloj); }
  }

  /* La llave se pide antes, para que al tocar el botón no se pierda el toque
     (Safari solo deja suscribir justo después de él). */
  let llave = null;
  const preparar = () => llave ? Promise.resolve(llave) : pedir('GET', 'clave').then(r => (llave = bytes(r.publica)), () => null);

  /* En algunos celulares el navegador nunca responde: no dejar la pantalla esperando. */
  const plazo = (promesa, ms) => new Promise((bien, mal) => {
    const reloj = setTimeout(() => mal(new Error('sin respuesta')), ms);
    Promise.resolve(promesa).then(x => { clearTimeout(reloj); bien(x); }, e => { clearTimeout(reloj); mal(e); });
  });
  const listo = () => plazo(navigator.serviceWorker.ready, 8000);
  const actual = () => listo().then(r => r.pushManager.getSubscription());

  const SIN_PERMISO = 'El celular no dejó activar las notificaciones. Actívalas en los ajustes o usa el calendario.';
  const SIN_RED = 'No se pudo activar. Revisa tu internet e inténtalo otra vez.';
  const ESPERA = 'Hay muchos pedidos ahora. Espera un minuto e inténtalo otra vez.';
  const SIN_RESPUESTA = 'El celular no respondió al pedir el permiso. Inténtalo otra vez o usa el calendario.';

  async function activar(horas, hasta) {
    let permiso;
    try { permiso = await plazo(Notification.requestPermission(), 60000); }
    catch (e) { throw new Error(SIN_RESPUESTA); }
    if (permiso !== 'granted') throw new Error(SIN_PERMISO);
    let sub;
    try {
      const k = await preparar();
      if (!k) throw new Error(SIN_RED);
      const registro = await listo();
      sub = await registro.pushManager.getSubscription() || await plazo(registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: k }), 20000);
    } catch (e) { throw new Error(e.message === SIN_RED ? SIN_RED : 'Este navegador no pudo activar las notificaciones. Usa el calendario.'); }
    try { await pedir('POST', 'avisos', armar(sub.endpoint, horas, hasta, new Date().getTimezoneOffset())); }
    catch (e) { throw new Error(e.estado === 429 ? ESPERA : SIN_RED); }
    return sub.endpoint;
  }

  /* Vuelve a mandar las horas (por si cambió la dirección o la zona horaria).
     Devuelve {destino, enviado}, o null si el celular ya no tiene las
     notificaciones. enviado: si el servidor recibió las horas. */
  async function ponerAlDia(estado) {
    if (Notification.permission !== 'granted') return null;
    const sub = await actual();
    if (!sub) return null;
    if (sub.endpoint !== estado.destino) pedir('DELETE', 'avisos', { destino: estado.destino }).catch(() => {});
    const enviado = await pedir('POST', 'avisos', armar(sub.endpoint, estado.horas, estado.hasta, new Date().getTimezoneOffset())).then(() => true, () => false);
    return { destino: sub.endpoint, enviado };
  }

  /* Borra del servidor y del celular. Sin internet igual se apaga aquí, y el
     servidor lo borra solo al fallar el siguiente envío. */
  async function apagar(destino) {
    let enServidor = true;
    const borrado = pedir('DELETE', 'avisos', { destino }).catch(() => { enServidor = false; });
    try { const sub = await actual(); if (sub) await sub.unsubscribe(); } catch (e) { /* sin app instalada */ }
    await borrado;
    return enServidor;
  }

  const probar = destino => pedir('POST', 'prueba', { destino });

  const api = { SERVIDOR, minutosUTC, armar, soporte, preparar, activar, ponerAlDia, apagar, probar };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else raiz.Avisos = api;
})(typeof window !== 'undefined' ? window : globalThis);
