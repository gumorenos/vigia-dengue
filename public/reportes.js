/* Tabla de reportes por distrito. La clave no se guarda. */
(function () {
  'use strict';
  const aviso = document.getElementById('aviso');
  const resultado = document.getElementById('resultado');
  const celda = (t, texto) => { const c = document.createElement(t); c.textContent = texto; return c; };

  const EDADES = { '0-4': '0 a 4 años', '5-11': '5 a 11 años', '12-17': '12 a 17 años', '18-59': '18 a 59 años', '60+': '60 años o más' };
  const dia = v => v === '11+' ? 'día 11 o más' : 'día ' + v;

  /* «Edad» y «Día de enfermedad», en una línea bajo cada lugar. */
  function detalle(titulo, pares, nombre, minimo) {
    const p = document.createElement('p');
    p.append(celda('strong', titulo + ': '),
      pares ? pares.map(([v, n]) => `${nombre(v)} (${n})`).join(', ') : `no se muestra, hay grupos de menos de ${minimo}`);
    return p;
  }

  function tabla(filas, minimo) {
    const t = document.createElement('table');
    t.className = 'reportes';
    const cabeza = t.createTHead().insertRow();
    for (const n of ['Semana', 'Lugar', 'Reportes', 'Con alarma']) cabeza.append(celda('th', n));
    const cuerpo = t.createTBody();
    for (const f of filas) {
      const r = cuerpo.insertRow();
      for (const v of [f.semana, `${f.distrito}, ${f.departamento}`, f.casos, f.alarmas == null ? 'no se muestra' : f.alarmas]) r.append(celda('td', v));
      const d = cuerpo.insertRow();
      d.className = 'reparto';
      const c = d.insertCell();
      c.colSpan = 4;
      c.append(detalle('Edad', f.edades, v => EDADES[v] || v, minimo), detalle('Día de enfermedad', f.dias, dia, minimo));
    }
    const caja = document.createElement('div');
    caja.style.overflowX = 'auto';
    caja.append(t);
    return caja;
  }

  /* El mapa se arma solo si se pide: baja los límites y las imágenes de OpenStreetMap. */
  function mapa(filas) {
    const semana = filas[0].semana; // vienen de la más nueva a la más vieja
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'boton';
    boton.textContent = 'Ver en el mapa la semana ' + semana;
    const caja = document.createElement('div');
    caja.className = 'mapa';
    caja.hidden = true;
    const nota = celda('p', 'Más fuerte el color, más reportes. Toca un distrito para ver cuántos.');
    nota.className = 'nota';
    nota.hidden = true;
    boton.addEventListener('click', async () => {
      boton.disabled = true;
      try {
        const limites = await (await fetch('limites.json')).json();
        const porCodigo = new Map(limites.distritos);
        const areas = filas.filter(f => f.semana === semana && porCodigo.has(f.codigo)).map(f => ({
          texto: `${f.distrito}, ${f.departamento}: ${f.casos}`,
          casos: f.casos,
          poligonos: porCodigo.get(f.codigo).map(poligono => poligono.map(anillo =>
            window.Ubicacion.abrir(anillo, limites.factor).map(([lon, lat]) => [lat, lon])))
        }));
        if (!areas.length) { nota.textContent = 'No tenemos el dibujo de estos distritos.'; nota.hidden = false; return; }
        caja.hidden = false;
        nota.hidden = false;
        await window.Mapa.distritos(caja, areas);
        boton.hidden = true;
      } catch (err) {
        boton.disabled = false;
        caja.hidden = true;
        nota.textContent = 'No se pudo abrir el mapa. Revisa tu conexión.';
        nota.hidden = false;
      }
    });
    const grupo = document.createElement('div');
    grupo.append(boton, caja, nota);
    return grupo;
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
      if (x.parcial) aviso.textContent += ' Resultados parciales: solo se muestran los grupos más recientes.';
      if (x.filas.length) resultado.append(mapa(x.filas), tabla(x.filas, x.minimo));
    } catch (err) { if (yo === pedidos) aviso.textContent = 'No hay conexión. Inténtalo de nuevo.'; }
  }

  formulario.addEventListener('submit', e => {
    e.preventDefault();
    ver(document.getElementById('clave').value.trim());
  });
  ver('');
})();
