/* Pacientes inventados para mirar el panel. Los usan el servidor de pruebas y la
   muestra sin clave del panel, que no envía ni pide nada. */
(function (raiz) {
  'use strict';
  const nodo = typeof module !== 'undefined' && module.exports;
  const L = nodo ? require('./logica.js') : raiz.Logica;
  const D = nodo ? require('./datos.js') : raiz.Datos;
  const DIA = 86400000;
  const CONSENTIMIENTO = 3;

  function inventados(ahora) {
    const H = 3600000;
    /* Las horas del ejemplo son del Perú aunque el servidor esté en otro huso. */
    const desfase = (300 - new Date(ahora).getTimezoneOffset()) * 60000;
    const ejemplo = () => JSON.parse(JSON.stringify(L.ejemplo(ahora - desfase)), (k, v) => (k === 'ts' ? v + desfase : v));
    const caso = (nombre, cambios) => {
      const base = D.limpiarPaciente({ ...ejemplo(), id: D.nuevoId() });
      base.ficha.nombre = nombre;
      base.ejemplo = false;
      cambios(base);
      return { id: D.nuevoId(), nombre, creado: ahora - 4 * DIA, vinculado: ahora - 4 * DIA, enviado: ahora - H, consentimiento: { fecha: ahora - 4 * DIA, version: CONSENTIMIENTO }, datos: D.limpiarPaciente(base) };
    };
    return [
      /* Uno por cada grupo de la lista. */
      caso('Pedro (inventado)', p => { tranquilo(p); p.alarmas = [{ id: D.nuevoId(), ts: ahora - H, signo: 'respirar' }]; }),
      caso('Rosa (inventada)', p => { tranquilo(p); p.alarmas = [{ id: D.nuevoId(), ts: ahora - 2 * H, signo: 'sangrado' }]; }),
      caso('Julio (inventado)', p => { tranquilo(p); p.ficha.dm = true; }),
      caso('Carmen (inventada)', tranquilo),
      caso('Mario (inventado)', p => {
        tranquilo(p);
        for (const k of ['registros', 'orina', 'liquidos']) p[k] = p[k].map(x => ({ ...x, ts: x.ts - 30 * H }));
        p.atenciones = [];
      }),
      /* Recién registrada: todavía no anotó nada. */
      caso('Nora (inventada)', p => { tranquilo(p); for (const k of ['registros', 'orina', 'liquidos']) p[k] = []; })
    ];

    /* Sin señales, análisis ni riesgo, anotado hace poco. */
    function tranquilo(p) {
      Object.assign(p.ficha, { edad: 34, dm: false, hta: false, gestante: false, obesidad: false, riesgoSocial: false, otro: '', inicio: L.fechaLocal(ahora - 24 * H) });
      p.registros = [{ id: D.nuevoId(), ts: ahora - 2 * H, temp: 37.8, fiebre: 'si' }];
      p.orina = [{ id: D.nuevoId(), ts: ahora - 2 * H, ml: 300, horas: 4, color: 'Amarillo claro' }];
      p.liquidos = [{ id: D.nuevoId(), ts: ahora - 3 * H, ml: 250 }];
      p.lab = []; p.alarmas = []; p.controles = []; p.atenciones = [];
    }
  }

  if (nodo) module.exports = { inventados };
  else raiz.Inventados = { inventados };
})(typeof window !== 'undefined' ? window : globalThis);
