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
      codigo.onload = () => listo(raiz.L);
      codigo.onerror = () => { cargando = null; codigo.remove(); estilo.remove(); fallo(new Error('sin mapa')); };
      document.head.append(estilo, codigo);
    });
    return cargando;
  }

  /* yo: { lat, lon }. lugares: [{ lat, lon, numero, nombre }] en orden de cercanía. */
  async function dibujar(caja, yo, lugares) {
    const Leaflet = await cargar();
    if (mapa) { mapa.remove(); mapa = null; }
    if (!caja.isConnected) return;
    mapa = Leaflet.map(caja, { scrollWheelZoom: false });
    mapa.attributionControl.setPrefix(false);
    /* La página no envía su dirección a nadie; el mapa pide saber qué sitio es,
       y solo se le da el nombre del sitio. */
    Leaflet.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18, referrerPolicy: 'strict-origin-when-cross-origin',
      attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>'
    }).addTo(mapa);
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

  const fondo = (Leaflet, m) => {
    m.attributionControl.setPrefix(false);
    Leaflet.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18, referrerPolicy: 'strict-origin-when-cross-origin',
      attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>'
    }).addTo(m);
  };

  /* Distritos pintados: más fuerte, más reportes.
     areas: [{ texto, casos, poligonos: [[[ [lat, lon], ... ]]] }] */
  let mapaDistritos = null;
  async function distritos(caja, areas) {
    const Leaflet = await cargar();
    if (mapaDistritos) { mapaDistritos.remove(); mapaDistritos = null; }
    if (!caja.isConnected || !areas.length) return;
    mapaDistritos = Leaflet.map(caja, { scrollWheelZoom: false });
    fondo(Leaflet, mapaDistritos);
    const mayor = Math.max(...areas.map(a => a.casos));
    const capas = areas.map(a => {
      const globo = document.createElement('strong');
      globo.textContent = a.texto;
      return Leaflet.polygon(a.poligonos, { color: '#7d1210', weight: 2, fillColor: '#c8201c', fillOpacity: 0.2 + 0.6 * (a.casos / mayor) })
        .addTo(mapaDistritos).bindPopup(globo);
    });
    mapaDistritos.fitBounds(Leaflet.featureGroup(capas).getBounds(), { padding: [20, 20], maxZoom: 13 });
  }

  raiz.Mapa = { dibujar, distritos };
})(window);
