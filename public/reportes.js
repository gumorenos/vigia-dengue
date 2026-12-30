/* Tabla de reportes por distrito. La clave no se guarda. */
(function () {
  'use strict';
  const aviso = document.getElementById('aviso');
  const resultado = document.getElementById('resultado');
  const celda = (t, texto) => { const c = document.createElement(t); c.textContent = texto; return c; };

  function tabla(filas, minimo) {
    const t = document.createElement('table');
    const cabeza = t.createTHead().insertRow();
    for (const n of ['Semana', 'Departamento', 'Distrito', 'Reportes', 'Con alarma']) cabeza.append(celda('th', n));
    const cuerpo = t.createTBody();
    for (const f of filas) {
      const r = cuerpo.insertRow();
      for (const v of [f.semana, f.departamento, f.distrito, f.casos, f.alarmas == null ? `menos de ${minimo}` : f.alarmas]) r.append(celda('td', v));
    }
    const caja = document.createElement('div');
    caja.style.overflowX = 'auto';
    caja.append(t);
    return caja;
  }

  document.getElementById('f-clave').addEventListener('submit', async e => {
    e.preventDefault();
    resultado.replaceChildren();
    aviso.textContent = 'Cargando…';
    try {
      const r = await fetch('api/reportes/resumen', { cache: 'no-store', headers: { Authorization: 'Bearer ' + document.getElementById('clave').value.trim() } });
      let x = null;
      try { x = await r.json(); } catch (err) { /* sin el servidor de reportes */ }
      if (!r.ok || !x || !x.filas) { aviso.textContent = (x && x.error) || 'Los reportes están apagados.'; return; }
      aviso.textContent = x.filas.length ? `Solo aparecen los distritos con ${x.minimo} reportes o más.` : `Todavía no hay distritos con ${x.minimo} reportes o más.`;
      if (x.filas.length) resultado.append(tabla(x.filas, x.minimo));
    } catch (err) { aviso.textContent = 'No hay conexión. Inténtalo de nuevo.'; }
  });
})();
