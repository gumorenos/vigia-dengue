/* Uso sin internet. Primero la red, para que un cambio en las reglas llegue
   apenas haya conexión; si no hay o demora, la copia guardada. */
const VERSION = 'vigia-dengue-af57aa82a1';
const ARCHIVOS = ['./', 'estilos.css', 'tema.js', 'fuentes/archivo-400.woff2', 'fuentes/archivo-600.woff2', 'fuentes/archivo-800.woff2', 'dibujos.js', 'version.js', 'idioma.js', 'logica.js', 'datos.js', 'vistas.js', 'compartir.js', 'reporte.js', 'pdf.js', 'hospitales.js', 'distritos.js', 'ubicacion.js', 'mapa.js', 'app.js', 'manifest.webmanifest',
  'iconos/icono-192.png', 'iconos/icono-512.png', 'iconos/icono-maskable-512.png', 'iconos/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ARCHIVOS.map(a => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(claves => Promise.all(claves.filter(k => k.startsWith('vigia-dengue-') && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  /* Lo del consultorio nunca se guarda en caché. */
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/medico') || url.pathname.startsWith('/reportes')) return;
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    /* Una dirección que no existe puede responder con la portada: no vale en el
       lugar de un archivo ni se guarda como si lo fuera. */
    const sirve = r => r.ok && (e.request.mode === 'navigate' || !/text\/html/.test(r.headers.get('content-type') || ''));
    const red = fetch(e.request, { cache: 'no-cache' }).then(r => {
      if (sirve(r) && !url.search) cache.put(e.request, r.clone());
      return r;
    });
    const guardado = await cache.match(e.request, { ignoreSearch: true }) || (e.request.mode === 'navigate' ? await cache.match('./') : undefined);
    if (!guardado) return red;
    const espera = new Promise(ok => setTimeout(() => ok(guardado), 3000));
    return Promise.race([red.then(r => sirve(r) ? r : guardado), espera]).catch(() => guardado);
  })());
});
