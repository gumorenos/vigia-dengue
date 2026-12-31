/* Junta la lectura diaria del tablero de camas de dengue del Minsa con la copia
   que va dentro de la app. No usa internet: eso lo hace app.js. */
(function (raiz) {
  const DIA = 86400e3;
  const esFecha = f => typeof f === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(f);
  /* [libres, total, fecha] con números que tengan sentido. */
  const fila = c => Array.isArray(c) && Number.isInteger(c[0]) && Number.isInteger(c[1]) && c[0] >= 0 && c[1] > 0 && c[0] <= c[1] && esFecha(c[2]);

  /* Solo sirve una lectura completa y que no sea anterior a la copia de la app. */
  function sirve(dato, base) {
    return !!dato && esFecha(dato.corte) && dato.corte >= base && !Number.isNaN(Date.parse(dato.leido))
      && Object.keys(dato.hosp || {}).length > 50 && Object.keys(dato.uviclin || {}).length > 20;
  }
  /* Las camas de una fila de Hospitales.lista: {dengue, hosp}, cada una
     [libres, total, fecha] o null. Con lectura, el que no reportó en los últimos
     días no muestra cifras; sin lectura, se usa la copia de la app. */
  function de(x, lectura, base) {
    if (lectura) {
      const v = grupo => { const c = lectura[grupo][x[14]]; return fila(c) ? c : null; };
      return { dengue: v('uviclin'), hosp: v('hosp') };
    }
    const v = c => c ? [c[0], c[1], base] : null;
    return { dengue: v(x[13]), hosp: v(x[12]) };
  }
  /* Con más de dos días, el dato ya no dice mucho. */
  const vieja = (fecha, hoy) => (Date.parse(hoy) - Date.parse(fecha)) / DIA > 2;

  const Camas = { sirve, de, vieja };
  if (typeof module === 'object' && module.exports) module.exports = Camas; else raiz.Camas = Camas;
})(typeof self !== 'undefined' ? self : this);
