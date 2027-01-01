/* Tabla de reportes por distrito. La clave no se guarda. */
(function () {
  'use strict';
  const aviso = document.getElementById('aviso');
  const resultado = document.getElementById('resultado');
  const celda = (t, texto) => { const c = document.createElement(t); c.textContent = texto; return c; };

  function tabla(filas, minimo) {
    const t = document.createElement('table');
    t.className = 'reportes';
    const cabeza = t.createTHead().insertRow();
    for (const n of ['Semana', 'Lugar', 'Reportes', 'Con alarma']) cabeza.append(celda('th', n));
    const cuerpo = t.createTBody();
    for (const f of filas) {
      const r = cuerpo.insertRow();
      for (const v of [f.semana, `${f.distrito}, ${f.departamento}`, f.casos, f.alarmas == null ? `menos de ${minimo}` : f.alarmas]) r.append(celda('td', v));
    }
    const caja = document.createElement('div');
    caja.style.overflowX = 'auto';
    caja.append(t);
    return caja;
  }

  const formulario = document.getElementById('f-clave');

  /* Con clave vacía solo responde en la prueba: ahí no hace falta escribirla. */
  /* Solo vale la respuesta del último pedido. */
  let pedidos = 0;
  async function ver(clave) {
    const yo = ++pedidos;
    resultado.replaceChildren();
    aviso.textContent = 'Cargando…';
    try {
      const r = await fetch('api/reportes/resumen', { cache: 'no-store', headers: clave ? { Authorization: 'Bearer ' + clave } : {} });
      let x = null;
      try { x = await r.json(); } catch (err) { /* sin el servidor de reportes */ }
      if (yo !== pedidos) return;
      if (r.status === 401 && !clave) { aviso.textContent = ''; return; }
      if (!r.ok || !x || !x.filas) { aviso.textContent = (x && x.error) || 'Los reportes están apagados.'; return; }
      if (x.prueba) {
        formulario.hidden = true;
        document.getElementById('prueba').hidden = false;
        aviso.textContent = x.filas.length ? 'En la prueba se ve desde 1 reporte. De verdad, desde 5.' : 'Todavía no llegó ningún reporte.';
      } else aviso.textContent = x.filas.length ? `Solo aparecen los distritos con ${x.minimo} reportes o más.` : `Todavía no hay distritos con ${x.minimo} reportes o más.`;
      if (x.filas.length) resultado.append(tabla(x.filas, x.minimo));
    } catch (err) { if (yo === pedidos) aviso.textContent = 'No hay conexión. Inténtalo de nuevo.'; }
  }

  formulario.addEventListener('submit', e => {
    e.preventDefault();
    ver(document.getElementById('clave').value.trim());
  });
  ver('');
})();
