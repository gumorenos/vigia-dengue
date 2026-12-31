/* En qué distrito cae un punto. Todo se calcula en el celular: la ubicación no
   se envía. La misma idea que usa Barrio 24. */
(function (raiz) {
  'use strict';

  /* Los anillos vienen como diferencias entre enteros: ver herramientas/limites.js. */
  function abrir(anillo, factor) {
    const out = [];
    let x = 0, y = 0;
    for (let i = 0; i < anillo.length; i += 2) {
      x += anillo[i]; y += anillo[i + 1];
      out.push([x / factor, y / factor]);
    }
    return out;
  }

  function enAnillo(lon, lat, anillo) {
    let dentro = false;
    for (let i = 0, j = anillo.length - 1; i < anillo.length; j = i++) {
      const [xi, yi] = anillo[i], [xj, yj] = anillo[j];
      if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) dentro = !dentro;
    }
    return dentro;
  }

  /* El primer anillo es el borde y los demás son huecos. */
  const enPoligono = (lon, lat, anillos) => enAnillo(lon, lat, anillos[0]) && !anillos.slice(1).some(h => enAnillo(lon, lat, h));

  /* El código del distrito que contiene el punto, o null si ninguno. */
  function distritoDe(lat, lon, limites) {
    for (const [codigo, poligonos] of limites.distritos) {
      for (const poligono of poligonos) {
        const borde = abrir(poligono[0], limites.factor);
        if (!enAnillo(lon, lat, borde)) continue;
        if (enPoligono(lon, lat, [borde, ...poligono.slice(1).map(a => abrir(a, limites.factor))])) return codigo;
      }
    }
    return null;
  }

  const datos = { distritoDe, abrir };
  if (typeof module === 'object' && module.exports) module.exports = datos; else raiz.Ubicacion = datos;
})(typeof self !== 'undefined' ? self : this);
