/* El mapa de la pantalla de hospitales. Usa Leaflet (guardado en vendor/) y las
   imágenes de OpenStreetMap. Nada de esto se carga hasta que la persona toca
   «Ver el mapa aquí». */
(function (raiz) {
  'use strict';
  let cargando = null, mapa = null;

  function cargar() {
    if (!cargando) cargando = new Promise((listo, fallo) => {
      const estilo = document.createElement('link');
      estilo.rel = 'stylesheet'; estilo.href = 'vendor/leaflet/leaflet.css';
      const codigo = document.createElement('script');
      codigo.src = 'vendor/leaflet/leaflet.js';
      /* El mapa se dibuja cuando están los dos: sin sus estilos sale desarmado. */
      const llegar = el => new Promise((ok, mal) => { el.onload = ok; el.onerror = mal; });
      Promise.all([llegar(estilo), llegar(codigo)]).then(() => listo(raiz.L),
        () => { cargando = null; codigo.remove(); estilo.remove(); fallo(new Error('sin mapa')); });
      document.head.append(estilo, codigo);
    });
    return cargando;
  }

  /* yo: { lat, lon }. lugares: [{ lat, lon, numero, nombre }] en orden de cercanía. */
  async function dibujar(caja, yo, lugares) {
    const Leaflet = await cargar();
    quitar();
    if (!caja.isConnected) return;
    mapa = Leaflet.map(caja, { scrollWheelZoom: false });
    mapa.attributionControl.setPrefix(false);
    /* La página no envía su dirección a nadie; el mapa pide saber qué sitio es,
       y solo se le da el nombre del sitio. */
    const calles = Leaflet.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18, referrerPolicy: 'strict-origin-when-cross-origin',
      attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>'
    });
    /* Sin internet el mapa queda gris: hay que decir por qué. */
    let sinCalles = null;
    calles.on('tileerror', () => {
      if (sinCalles || !caja.isConnected) return;
      sinCalles = document.createElement('p');
      sinCalles.className = 'nota';
      sinCalles.setAttribute('role', 'status');
      sinCalles.textContent = 'No cargan las calles del mapa. Revisa tu internet.';
      caja.after(sinCalles);
    });
    calles.on('tileload', () => { if (sinCalles) { sinCalles.remove(); sinCalles = null; } });
    calles.addTo(mapa);
    /* Que entren la persona y los tres más cercanos. */
    mapa.fitBounds([[yo.lat, yo.lon], ...lugares.slice(0, 3).map(l => [l.lat, l.lon])], { padding: [30, 30], maxZoom: 15 });
    for (const l of lugares) {
      const globo = document.createElement('strong');
      globo.textContent = `${l.numero}. ${l.nombre}`;
      Leaflet.marker([l.lat, l.lon], { icon: Leaflet.divIcon({ className: 'pin', html: String(l.numero), iconSize: [30, 30] }), title: l.nombre })
        .addTo(mapa).bindPopup(globo);
    }
    Leaflet.marker([yo.lat, yo.lon], { icon: Leaflet.divIcon({ className: 'pin-yo', html: 'Tú', iconSize: [34, 34] }), zIndexOffset: 1000, title: 'Tú' }).addTo(mapa);
  }

  /* Al salir de la pantalla, para no dejarlo escuchando. */
  function quitar() { if (mapa) { mapa.remove(); mapa = null; } }

  raiz.Mapa = { dibujar, quitar };
})(window);
