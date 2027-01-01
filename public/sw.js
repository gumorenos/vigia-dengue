/* Uso sin internet. Primero la red, para que un cambio en las reglas llegue
   apenas haya conexión; si no hay o demora, la copia guardada. Si la portada ya
   demoró, sus archivos salen de la copia sin volver a esperar. */
const ESPERA = 2000;
let lentoHasta = 0;
const VERSION = 'vigia-dengue-245083a942';
const ARCHIVOS = ['./', 'laminas.html', 'laminas-pagina.js', 'laminas/a-una-hoja.png', 'laminas/senales-de-alarma.png', 'laminas/en-casa.png', 'estilos.css', 'tema.js', 'fuentes/archivo-400.woff2', 'fuentes/archivo-600.woff2', 'fuentes/archivo-800.woff2', 'dibujos.js', 'version.js', 'idioma.js', 'logica.js', 'provisional.js', 'datos.js', 'vistas.js', 'compartir.js', 'reporte.js', 'pdf.js', 'hospitales.js', 'camas.js', 'avisos.js', 'distritos.js', 'ubicacion.js', 'mapa.js', 'app.js', 'manifest.webmanifest',
  'iconos/icono-192.png', 'iconos/icono-512.png', 'iconos/icono-maskable-512.png', 'iconos/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ARCHIVOS.map(a => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

/* Lo que se baja recién al usarlo (el mapa y los límites de distritos) no se
   pierde al actualizar: sin internet no habría cómo volver a bajarlo. */
const AL_USAR = /\/(limites\.json|vendor\/leaflet\/[^/]+)$/;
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

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  /* Lo del consultorio nunca se guarda en caché. */
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/medico') || url.pathname.startsWith('/reportes')) return;
  /* Preguntar si hay versión nueva siempre va a la red: la copia respondería que no. */
  if (url.search === '?comprobar') return;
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

/* Notificaciones a hora fija (ver avisos.js). Llegan vacías: el texto es este. */
self.addEventListener('push', e => {
  e.waitUntil(self.registration.showNotification('Vigía Dengue', { body: 'Es hora de anotar tus controles.', icon: 'iconos/icono-192.png', tag: 'vigia-dengue-aviso', renotify: true }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  /* A la app, no a las láminas ni al panel que pueda haber abiertos. */
  const portada = new URL('./', self.location.href).pathname;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(abiertas => {
    const app = abiertas.find(c => { const p = new URL(c.url).pathname; return p === portada || p === `${portada}index.html`; });
    return app ? app.focus() : self.clients.openWindow('./');
  }));
});

/* Si el navegador cambia la dirección de envío, se pide otra y se avisa: las
   horas se vuelven a mandar al abrir la app. */
self.addEventListener('pushsubscriptionchange', e => {
  const antes = e.oldSubscription;
  if (!antes || !antes.options) return;
  e.waitUntil(self.registration.pushManager.subscribe(antes.options).catch(() => null)
    .then(() => self.registration.showNotification('Vigía Dengue', { body: 'Abre la app para seguir recibiendo los avisos.', icon: 'iconos/icono-192.png', tag: 'vigia-dengue-aviso' })));
});
