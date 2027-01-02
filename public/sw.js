/* Uso sin internet. Primero la red, para que un cambio en las reglas llegue
   apenas haya conexión; si no hay o demora, la copia guardada. Si la portada ya
   demoró, sus archivos salen de la copia sin volver a esperar. */
const ESPERA = 2000;
let lentoHasta = 0;
const VERSION = 'vigia-dengue-b00859a918';
const ARCHIVOS = ['./', 'laminas.html', 'laminas-pagina.js', 'laminas/a-una-hoja.png', 'laminas/senales-de-alarma.png', 'laminas/en-casa.png', 'estilos.css', 'tema.js', 'fuentes/archivo-400.woff2', 'fuentes/archivo-600.woff2', 'fuentes/archivo-800.woff2', 'dibujos.js', 'version.js', 'idioma.js', 'logica.js', 'provisional.js', 'datos.js', 'familia.js', 'cuidado.js', 'vendor/qrcode.js', 'vistas.js', 'compartir.js', 'reporte.js', 'pdf.js', 'hospitales.js', 'camas.js', 'avisos.js', 'distritos.js', 'ubicacion.js', 'mapa.js', 'habla.js', 'voz/lista.js', 'app.js', 'manifest.webmanifest',
  'iconos/icono-192.png', 'iconos/icono-512.png', 'iconos/icono-maskable-512.png', 'iconos/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ARCHIVOS.map(a => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

/* Lo que se baja recién al usarlo (el mapa y los límites de distritos) no se
   pierde al actualizar: sin internet no habría cómo volver a bajarlo. */
const AL_USAR = /\/(limites\.json|vendor\/leaflet\/[^/]+|voz\/[^/]+\.mp3)$/;
const viejas = () => caches.keys().then(claves => claves.filter(k => k.startsWith('vigia-dengue-') && k !== VERSION));

async function heredar() {
  const nueva = await caches.open(VERSION);
  for (const k of await viejas()) {
    const vieja = await caches.open(k);
    for (const pedido of await vieja.keys()) {
      if (!AL_USAR.test(new URL(pedido.url).pathname) || await nueva.match(pedido)) continue;
      const r = await vieja.match(pedido);
      if (r) await nueva.put(pedido, r);
    }
  }
}

self.addEventListener('activate', e => {
  e.waitUntil(heredar().catch(() => {})
    .then(viejas)
    .then(claves => Promise.all(claves.map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

/* Audios de «Escuchar». El nombre cambia si cambia el audio, así que la copia
   guardada siempre vale. */
const AUDIO = /\/voz\/[^/]+\.mp3$/;
async function audioCompleto(direccion) {
  const cache = await caches.open(VERSION);
  const guardado = await cache.match(direccion);
  if (guardado) return guardado;
  const r = await fetch(direccion);
  if (r.status === 200 && /^audio\//.test(r.headers.get('content-type') || '')) await cache.put(direccion, r.clone());
  return r;
}
/* Safari pide el audio por trozos y no acepta la respuesta entera. */
async function trozo(pedido) {
  const r = await audioCompleto(pedido.url);
  const rango = /^bytes=(\d+)-(\d*)$/.exec(pedido.headers.get('range') || '');
  if (!rango || r.status !== 200) return r;
  const datos = await r.arrayBuffer();
  const ini = Number(rango[1]), fin = Math.min(rango[2] ? Number(rango[2]) : datos.byteLength - 1, datos.byteLength - 1);
  return new Response(datos.slice(ini, fin + 1), { status: 206, headers: {
    'Content-Type': 'audio/mpeg', 'Accept-Ranges': 'bytes', 'Content-Length': String(fin - ini + 1), 'Content-Range': `bytes ${ini}-${fin}/${datos.byteLength}`
  } });
}
self.addEventListener('message', e => {
  const rutas = e.data && e.data.voz;
  if (!Array.isArray(rutas)) return;
  e.waitUntil((async () => {
    for (const ruta of rutas) {
      const url = new URL(ruta, self.location.href);
      if (url.origin === self.location.origin && AUDIO.test(url.pathname)) await audioCompleto(url.href).catch(() => {});
    }
  })());
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  /* Lo del consultorio nunca se guarda en caché. */
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/medico') || url.pathname.startsWith('/reportes')) return;
  /* Preguntar si hay versión nueva siempre va a la red: la copia respondería que no. */
  if (url.search === '?comprobar') return;
  if (AUDIO.test(url.pathname)) return e.respondWith(trozo(e.request));
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    /* Una dirección que no existe puede responder con la portada: no vale en el
       lugar de un archivo ni se guarda como si lo fuera. */
    const navega = e.request.mode === 'navigate';
    /* El servidor manda /pagina.html a /pagina: ese desvío se deja pasar, no se tapa con la portada. */
    const sirve = r => r.type === 'opaqueredirect' || (r.ok && (navega || !/text\/html/.test(r.headers.get('content-type') || '')));
    let llego = false;
    const red = fetch(e.request, { cache: 'no-cache' }).then(r => {
      llego = true;
      if (r.ok && sirve(r) && !url.search) cache.put(e.request, r.clone());
      return r;
    });
    const guardado = await cache.match(e.request, { ignoreSearch: true });
    /* Una página sin copia se espera entera: la portada solo la reemplaza sin internet o si el servidor falla. */
    if (!guardado && navega) return red.then(async r => sirve(r) ? r : await cache.match('./') || r, async () => await cache.match('./') || Response.error());
    if (!guardado) return red;
    if (!navega && Date.now() < lentoHasta) { e.waitUntil(red.catch(() => {})); return guardado; }
    const espera = new Promise(ok => setTimeout(() => { if (navega && !llego) lentoHasta = Date.now() + 10000; ok(guardado); }, ESPERA));
    return Promise.race([red.then(r => sirve(r) ? r : guardado), espera]).catch(() => guardado);
  })());
});

/* Este celular pidió avisos por un familiar (ver cuidado.js) y no para anotar. */
const porFamiliar = () => caches.open('vigia-familia').then(c => c.match(new URL('familia-avisa', self.location.href).href)).then(Boolean, () => false);

/* Las notificaciones llegan vacías: el texto es este. El del familiar no dice
   nada de salud, porque se ve con la pantalla bloqueada. */
self.addEventListener('push', e => {
  e.waitUntil(porFamiliar().then(familiar => familiar
    ? self.registration.showNotification('Hay algo nuevo en Vigía Dengue', { icon: 'iconos/icono-192.png', tag: 'vigia-familia', renotify: true })
    : self.registration.showNotification('Recordatorio', { body: 'Es hora de anotar.', icon: 'iconos/icono-192.png', tag: 'vigia-dengue-aviso', renotify: true })));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  /* A la app, no a las láminas ni al panel que pueda haber abiertos. */
  const portada = new URL('./', self.location.href).pathname;
  const destino = e.notification.tag === 'vigia-familia' ? './#cuidar' : './';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(abiertas => {
    const app = abiertas.find(c => { const p = new URL(c.url).pathname; return p === portada || p === `${portada}index.html`; });
    if (!app) return self.clients.openWindow(destino);
    if (destino === './' || !app.navigate) return app.focus();
    return app.navigate(destino).then(c => (c || app).focus(), () => app.focus());
  }));
});

/* Si el navegador cambia la dirección de envío, se pide otra y se avisa: las
   horas se vuelven a mandar al abrir la app. */
self.addEventListener('pushsubscriptionchange', e => {
  const antes = e.oldSubscription;
  if (!antes || !antes.options) return;
  e.waitUntil(self.registration.pushManager.subscribe(antes.options).catch(() => null).then(porFamiliar)
    .then(familiar => self.registration.showNotification(familiar ? 'Vigía Dengue' : 'Recordatorio', { body: 'Abre la app para seguir recibiendo los avisos.', icon: 'iconos/icono-192.png', tag: familiar ? 'vigia-familia' : 'vigia-dengue-aviso' })));
});
