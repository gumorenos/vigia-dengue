/* Panel del médico (fase 2): lista ordenada por gravedad, alta con código QR,
   detalle, historial y prueba del torniquete. Solo funciona con el servidor. */
(function () {
  'use strict';
  const L = window.Logica, V = window.Vistas, C = window.Compartir;
  const { esc, cuando } = V;
  const app = document.getElementById('app');
  const CLAVE = 'vigia-dengue:medico';
  const sesion = valor => {
    try {
      if (valor === undefined) return sessionStorage.getItem(CLAVE);
      if (valor === null) sessionStorage.removeItem(CLAVE); else sessionStorage.setItem(CLAVE, valor);
    } catch (e) { return null; }
  };

  let clave = sesion() || '';
  let pacientes = null;
  let consultorio = '';
  let aviso = '';
  let invitacion = null; // { nombre, codigo, vence }
  let porConfirmar = null;
  let reloj = null, finReloj = 0;
  let actualizado = 0; // última vez que respondió el consultorio
  let servidor = null; // false: esta dirección no tiene la parte del consultorio
  let enAlarma = null; // quiénes ya estaban con aviso urgente
  const titulo = document.title;
  const puedeAvisar = () => 'Notification' in window && Notification.permission === 'granted';
  /* Sin nombres: el aviso lo puede ver cualquiera que mire la pantalla. */
  function revisarAlarmas() {
    const ahora = pacientes.filter(p => !p.cerrado && situacion(p).nivel === 3).map(p => p.id);
    if (enAlarma && puedeAvisar() && ahora.some(id => !enAlarma.has(id))) {
      try { new Notification('Vigía Dengue', { body: 'Un paciente necesita revisión ya. Abre el panel.' }); }
      catch (e) { /* algunos celulares no lo permiten: queda el número en la pestaña */ }
    }
    enAlarma = new Set(ahora);
    document.title = ahora.length ? `(${ahora.length}) ${titulo}` : titulo;
  }

  const pedir = (metodo, ruta, cuerpo) => C.pedir(metodo, 'api/medico/' + ruta, cuerpo, clave);
  async function cargar() {
    try {
      const r = await pedir('GET', 'pacientes');
      pacientes = r.pacientes; consultorio = r.consultorio; aviso = ''; actualizado = Date.now();
      revisarAlarmas();
      return true;
    } catch (e) {
      if (e.estado === 401) { salir(); aviso = e.message; }
      else aviso = e.message;
      return false;
    }
  }
  function salir() { clave = ''; pacientes = null; invitacion = null; actualizado = 0; sesion(null); enAlarma = null; document.title = titulo; }

  /* Siempre se ve de cuándo es lo que está en pantalla. */
  const frescura = () => aviso
    ? `<p class="error" role="alert">${esc(aviso)} Lo que ves es de ${cuando(actualizado)} y puede estar desactualizado.</p>`
    : `<p class="nota" id="actualizado">Actualizado ${cuando(actualizado)}</p>`;

  const partes = () => location.hash.slice(1).split('/');
  const ir = hash => { if (location.hash === '#' + hash) pintar(); else location.hash = hash; };

  /* Lo que se sabe de cada paciente a partir de lo que envió. */
  const situacion = p => {
    if (p.datos) {
      const s = L.prioridad(p.datos, Date.now());
      const P = window.Provisional;
      const prov = P && P.ACTIVO ? P.avisos(p.datos, Date.now()) : [];
      if (!prov.length) return s;
      const nivel = Math.max(s.nivel, prov.some(a => a.nivel === 'rojo') ? 3 : 2);
      return { ...s, nivel, etiqueta: nivel === s.nivel ? s.etiqueta : nivel === 3 ? 'Revisar ya (regla en prueba)' : 'Revisar pronto',
        motivos: [...prov.map(a => a.titulo.replace(/^Tu h/, 'H').replace(/^Anotaste/, 'Anotó') + ' (por validar)'), ...s.motivos] };
    }
    const motivo = p.dejo ? 'Dejó de compartir' : p.esperaCodigo ? 'Esperando que se vincule' : p.cerrado ? 'Seguimiento cerrado' : 'El código venció';
    return { nivel: -1, etiqueta: 'Sin datos', motivos: [motivo], ultimo: null };
  };

  const boton = (accion, texto, clase, valor) => `<button type="button" class="${clase || ''}" data-accion="${accion}"${valor != null ? ` data-valor="${esc(valor)}"` : ''}>${texto}</button>`;
  const campo = (id, etiqueta, atributos) => `<label for="${id}">${etiqueta}<input id="${id}" name="${id}" ${atributos || ''}></label>`;

  function vistaEntrar() {
    if (servidor === false) return `<header class="titular"><h1>Panel del médico</h1><p>Vigía Dengue · versión de pruebas</p></header>
      <div class="bloque"><p>Aquí no está disponible: el panel necesita el servidor de pruebas.</p><p><a href="./">Ir a la app del paciente</a></p></div>`;
    if (C.faltaClave()) return `<header class="titular"><h1>Panel del médico</h1><p>Vigía Dengue · versión de pruebas</p></header>
      <div class="bloque"><p>Todavía no se puede entrar: falta poner la clave del panel en Cloudflare.</p><p>La pone el dueño de la app, una sola vez.</p></div>`;
    return `<header class="titular"><h1>Panel del médico</h1><p>Vigía Dengue · versión de pruebas</p></header>
      <form id="f-entrar" class="entrada" novalidate>
        ${campo('clave', 'Clave del consultorio', 'type="password" autocomplete="current-password"')}
        <p class="error" role="alert">${esc(aviso)}</p><button class="principal">Entrar</button></form>`;
  }

  function vistaLista(historial) {
    const lista = pacientes.filter(p => !!p.cerrado === historial).map(p => ({ p, s: situacion(p) }));
    if (historial) lista.sort((a, b) => b.p.cerrado - a.p.cerrado);
    else lista.sort((a, b) => b.s.nivel - a.s.nivel || (b.s.ultimo || 0) - (a.s.ultimo || 0));
    const fila = ({ p, s }) => `<a class="paciente renglon" href="#p=${esc(p.id)}">
      <strong>${esc(p.nombre)}</strong><span class="sello ${historial ? 'cerrado' : 'n' + s.nivel}">${historial ? 'Cerrado' : esc(s.etiqueta)}</span>
      <small>${esc(s.motivos.slice(0, 3).join(' · ') || 'Sin avisos')}</small>
      <small>${historial ? `Cerrado ${cuando(p.cerrado)}` : p.enviado ? `Último envío ${cuando(p.enviado)}` : `Alta ${cuando(p.creado)}`}</small></a>`;
    return `<header class="titular"><h1>${historial ? 'Historial' : 'Pacientes'}</h1><p>${esc(consultorio)}</p></header>
      ${frescura()}
      <div class="fila">${historial ? '<a class="boton" href="#">Volver a pacientes</a>' : '<a class="boton principal" href="#nuevo">Nuevo paciente</a>'}
        ${boton('actualizar', 'Actualizar')}${historial ? '' : '<a class="boton" href="#historial">Historial</a>'}</div>
      ${historial || !('Notification' in window) || Notification.permission === 'denied' ? '' : puedeAvisar()
        ? '<p class="nota">Si alguien pasa a signo de alarma, te avisamos aquí mientras dejes esta página abierta.</p>'
        : boton('avisar', 'Avisarme de signos de alarma')}
      ${!historial && C.deprueba() && !pacientes.some(p => /\(inventad[oa]\)$/.test(p.nombre)) ? boton('ejemplos', 'Cargar 3 pacientes inventados') : ''}
      ${historial ? '' : '<p class="nota">Ordenados por lo que cada uno anotó. El orden está pendiente de validación médica y no reemplaza la evaluación.</p>'}
      <div class="lista">${lista.length ? lista.map(fila).join('') : `<p class="nota vacio">${historial ? 'Nada en el historial.' : 'Todavía no hay pacientes.'}</p>`}</div>
      ${boton('salir', 'Cerrar sesión', 'enlace')}`;
  }

  function codigoQR() {
    const enlace = location.origin + location.pathname.replace(/[^/]*$/, '') + '#vincular=' + invitacion.codigo;
    const q = window.qrcode(0, 'M');
    q.addData(enlace); q.make();
    return `<div class="bloque"><h2>Código para ${esc(invitacion.nombre)}</h2>
      <div class="qr" role="img" aria-label="Código QR para vincular" data-enlace="${esc(enlace)}">${q.createSvgTag({ cellSize: 4, margin: 16, scalable: true })}</div>
      <p class="codigo">${esc(invitacion.codigo)}</p>
      <p>Que abra la cámara de su celular y escanee el código. También puede escribirlo en Más → Compartir con mi médico.</p>
      <p class="nota">Sirve una sola vez y vence ${cuando(invitacion.vence)}. Nada se comparte hasta que la persona acepte.</p></div>`;
  }

  function vistaNuevo() {
    return `<a class="boton enlace" href="#">← Pacientes</a><h1>Nuevo paciente</h1>
      ${invitacion ? codigoQR() + '<a class="boton principal" href="#" data-accion="listo">Listo</a>' : `<form id="f-nuevo" class="entrada" novalidate>
        ${campo('nombre', 'Nombre del paciente', 'maxlength="80" autocomplete="off"')}
        <p class="error" role="alert"></p><button class="principal">Crear código</button></form>`}`;
  }

  /* El código pudo usarlo otra persona de la casa: se avisa si el nombre no coincide. */
  function otroNombre(p) {
    const suyo = String((p.datos && p.datos.ficha.nombre) || '').trim();
    return suyo && suyo.toLocaleLowerCase('es') !== p.nombre.trim().toLocaleLowerCase('es')
      ? `<p class="error" role="alert">En el celular está anotado otro nombre: ${esc(suyo)}. Confirma que es la misma persona.</p>` : '';
  }

  function vistaPaciente(p) {
    const s = situacion(p);
    const d = p.datos;
    const volver = `<a class="boton enlace" href="#${p.cerrado ? 'historial' : ''}">← ${p.cerrado ? 'Historial' : 'Pacientes'}</a>`;
    const cabeza = `${volver}<header class="titular"><h1>${esc(p.nombre)}</h1>
      <p><span class="sello ${p.cerrado ? 'cerrado' : 'n' + s.nivel}">${p.cerrado ? 'Cerrado' : esc(s.etiqueta)}</span></p></header>
      ${frescura()}${otroNombre(p)}`;
    const sinDatos = !d;
    let cuerpo = '';
    if (s.motivos.length) cuerpo += `<div class="bloque${s.nivel === 3 ? ' rojo' : s.nivel === 2 ? ' ambar' : ''}"><ul>${s.motivos.map(m => `<li>${esc(m)}</li>`).join('')}</ul></div>`;
    if (d) {
      const f = d.ficha;
      const tel = String(f.telefono || '').replace(/[^\d+]/g, '');
      const dato = (nombre, valor) => valor ? `<p><strong>${nombre}:</strong> ${esc(valor)}</p>` : '';
      cuerpo += `<div class="columnas"><div class="bloque"><h2>Ficha</h2>
          ${dato('Edad', f.edad != null ? f.edad + ' años' : '')}${dato('Peso', f.peso ? f.peso + ' kg' : '')}
          ${dato('Inicio de síntomas', L.fechaDMA(f.inicio))}${dato('Riesgo', L.motivosRiesgo(f).join(', '))}
          ${dato('Medicamentos', f.medicamentos)}${dato('Leptospirosis', f.exposicion ? L.lineaLepto(f.exposicion) : '')}
          ${tel ? `<a class="boton" href="tel:${tel}">Llamar al ${esc(f.telefono)}</a>` : ''}</div>
        ${V.graficos(d)}</div>
        <h2>Cartilla</h2>${V.tablaCartilla(d)}
        <h2>Anotaciones</h2>${V.anotaciones(d)}`;
    }
    const torniquetes = (p.torniquetes || []).slice().reverse();
    cuerpo += `<h2>Prueba del torniquete</h2>
      ${torniquetes.length ? `<div class="lista">${torniquetes.map(t => `<div class="renglon"><span><strong>${t.positiva ? 'Positiva' : 'Negativa'}: ${t.petequias} petequias</strong><small>${cuando(t.ts)} · PA ${t.pas}/${t.pad}, manguito a ${t.presion} mmHg</small></span></div>`).join('')}</div>` : ''}
      ${p.cerrado ? '' : `<a class="boton" href="#p=${esc(p.id)}/torniquete">Hacer la prueba</a>`}
      <h2>Acciones</h2><div class="fila">
        ${sinDatos ? '' : boton('pdf', 'PDF para la historia clínica', 'principal', p.id) + boton('copiar', 'Copiar resumen', '', p.id) + boton('historia', 'Descargar datos (archivo)', '', p.id)}
        ${p.cerrado ? '' : boton('codigo', 'Nuevo código', '', p.id) + boton('cerrar', porConfirmar === 'cerrar' ? 'Sí, cerrar' : 'Cerrar seguimiento', '', p.id)}
        ${boton('borrar', porConfirmar === 'borrar' ? 'Sí, borrar para siempre' : 'Borrar', 'peligro', p.id)}</div>
      ${invitacion && invitacion.id === p.id ? codigoQR() : ''}`;
    return cabeza + cuerpo;
  }

  function vistaTorniquete(p) {
    const T = L.TORNIQUETE;
    return `<a class="boton enlace" href="#p=${esc(p.id)}">← ${esc(p.nombre)}</a>
      <header class="titular"><h1>Prueba del torniquete</h1><p>Para uso del personal de salud.</p></header>
      <ol><li>Toma la presión y anótala abajo.</li>
        <li>Infla el manguito al punto medio entre la máxima y la mínima: <strong id="presion">—</strong>.</li>
        <li>Mantén ${T.minutos} minutos, suelta y espera ${T.espera} minutos.</li>
        <li>Cuenta las petequias en 2,5 × 2,5 cm, debajo del pliegue del codo. Positiva desde ${T.positivaDesde}.</li></ol>
      <div class="bloque"><p class="reloj" id="reloj" role="timer" aria-live="off">${String(T.minutos).padStart(2, '0')}:00</p>${boton('reloj', 'Iniciar cronómetro')}</div>
      <form id="f-torniquete" class="entrada" data-paciente="${esc(p.id)}" novalidate>
        <div class="rejilla">${campo('pas', 'Presión máxima', 'inputmode="numeric"')}${campo('pad', 'Presión mínima', 'inputmode="numeric"')}</div>
        ${campo('petequias', 'Petequias contadas', 'inputmode="numeric"')}
        <p class="error" role="alert"></p><button class="principal">Guardar resultado</button></form>
      <p class="nota">Procedimiento y umbral según la guía de los CDC. Pendiente de validación médica. Una prueba negativa no descarta dengue.</p>`;
  }

  function pararReloj() { clearInterval(reloj); reloj = null; finReloj = 0; }
  function tic() {
    const caja = document.getElementById('reloj');
    if (!caja) return pararReloj();
    const s = Math.max(0, Math.ceil((finReloj - Date.now()) / 1000));
    caja.textContent = s ? `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` : 'Suelta el manguito';
    if (!s) { pararReloj(); if (navigator.vibrate) navigator.vibrate([300, 150, 300]); }
  }

  function pintar() {
    const [primero, segundo] = partes();
    let html;
    if (!clave) html = vistaEntrar();
    else if (!pacientes) html = `<p class="nota">${esc(aviso || 'Cargando…')}</p>${aviso ? boton('actualizar', 'Reintentar') : ''}`;
    else if (primero === 'nuevo') html = vistaNuevo();
    else if (primero.startsWith('p=')) {
      const p = pacientes.find(x => x.id === primero.slice(2));
      html = !p ? '<p>Ese paciente ya no está.</p><a class="boton" href="#">Volver</a>' : segundo === 'torniquete' ? vistaTorniquete(p) : vistaPaciente(p);
    } else html = vistaLista(primero === 'historial');
    app.innerHTML = html;
  }

  function descargar(nombre, tipo, contenido) {
    const url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
    const a = document.createElement('a');
    a.href = url; a.download = nombre;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const nombreArchivo = (p, fin) => `vigia-dengue-${p.nombre.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').toLowerCase()}.${fin}`;

  /* La prueba del torniquete la hace el consultorio: va aparte de lo que envió el paciente. */
  const lineasTorniquete = p => (p.torniquetes || []).map(t =>
    `Prueba del torniquete (${L.fechaDMA(L.fechaLocal(t.ts))} ${L.horaLocal(t.ts)}): ${t.positiva ? 'positiva' : 'negativa'}, ${t.petequias} petequias, PA ${t.pas}/${t.pad}`);

  /* La misma hoja que la app del paciente, con el torniquete del consultorio. */
  function descargarPdf(p) {
    const datos = { ...p.datos, ficha: { ...p.datos.ficha, nombre: p.datos.ficha.nombre || p.nombre } };
    const hoja = V.modeloHoja(datos, Date.now());
    if (C.deprueba()) hoja.ejemplo = true;
    hoja.datos.push(...lineasTorniquete(p));
    descargar(nombreArchivo(p, 'pdf'), 'application/pdf', window.Pdf.hoja(hoja));
  }

  /* El nombre del archivo y el formato son provisionales: falta conectar con el
     sistema de historias clínicas de cada establecimiento. */
  function descargarHistoria(p) {
    const datos = { formato: 'vigia-dengue-provisional-1', generado: new Date().toISOString(), consultorio, paciente: p.datos, torniquetes: p.torniquetes || [] };
    descargar(nombreArchivo(p, 'json'), 'application/json', JSON.stringify(datos, null, 2));
  }

  const ACCIONES = {
    async actualizar() { await cargar(); pintar(); },
    async avisar() { await Notification.requestPermission(); pintar(); },
    salir() { salir(); aviso = ''; ir(''); },
    listo() { invitacion = null; },
    punto(v, el) { el.closest('.tarjeta').querySelector('.lectura').textContent = v; },
    reloj() { pararReloj(); finReloj = Date.now() + L.TORNIQUETE.minutos * 60000; reloj = setInterval(tic, 500); tic(); },
    async copiar(id, el) {
      const p = pacientes.find(x => x.id === id);
      const texto = [L.resumenTexto(p.datos, Date.now()), ...lineasTorniquete(p)].join('\n');
      try { await navigator.clipboard.writeText(texto); el.textContent = 'Copiado'; }
      catch (e) {
        const caja = document.createElement('textarea');
        caja.readOnly = true; caja.rows = 12; caja.value = texto; caja.setAttribute('aria-label', 'Resumen para copiar');
        el.closest('.fila').after(caja); caja.select();
        el.textContent = 'Cópialo del cuadro';
      }
    },
    historia(id) { descargarHistoria(pacientes.find(x => x.id === id)); },
    pdf(id) { descargarPdf(pacientes.find(x => x.id === id)); },
    async ejemplos() { await pedir('POST', 'ejemplos'); await cargar(); pintar(); },
    async codigo(id) {
      const p = pacientes.find(x => x.id === id);
      const r = await pedir('POST', `pacientes/${id}/codigo`);
      invitacion = { ...r, nombre: p.nombre };
      await cargar(); pintar();
      const q = app.querySelector('.qr'); if (q) q.scrollIntoView({ block: 'center' });
    },
    async cerrar(id) {
      if (porConfirmar !== 'cerrar') { porConfirmar = 'cerrar'; return pintar(); }
      porConfirmar = null;
      await pedir('POST', `pacientes/${id}/cerrar`);
      await cargar(); ir('');
    },
    async borrar(id) {
      if (porConfirmar !== 'borrar') { porConfirmar = 'borrar'; return pintar(); }
      porConfirmar = null;
      await pedir('DELETE', `pacientes/${id}`);
      await cargar(); ir('');
    }
  };

  app.addEventListener('click', async e => {
    const el = e.target.closest('[data-accion]');
    if (!el || el.disabled) return;
    /* Un segundo toque mientras se envía no repite la acción. */
    el.disabled = true;
    try { await ACCIONES[el.dataset.accion](el.dataset.valor, el); }
    catch (error) { aviso = error.message; pintar(); }
    finally { el.disabled = false; }
  });
  app.addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target;
    const error = f.querySelector('.error');
    const v = n => f.elements[n].value.trim();
    if (f.dataset.enviando) return;
    f.dataset.enviando = '1';
    try {
      if (f.id === 'f-entrar') {
        clave = v('clave');
        if (clave.length < 16) { clave = ''; error.textContent = 'La clave tiene al menos 16 caracteres.'; return; }
        if (!/^[A-Za-z0-9_.~+/=-]{16,200}$/.test(clave)) { clave = ''; error.textContent = 'La clave no es correcta.'; return; }
        if (await cargar()) sesion(clave); else clave = '';
        return pintar();
      }
      if (f.id === 'f-nuevo') {
        const nombre = v('nombre');
        if (!nombre) { error.textContent = 'Escribe el nombre del paciente.'; return; }
        const r = await pedir('POST', 'pacientes', { nombre });
        invitacion = { ...r, nombre };
        await cargar(); return pintar();
      }
      if (f.id === 'f-torniquete') {
        const t = L.torniquete(v('pas'), v('pad'), v('petequias'));
        if (!t) { error.textContent = 'Revisa la presión y el número de petequias.'; return; }
        await pedir('POST', `pacientes/${f.dataset.paciente}/torniquete`, t);
        pararReloj(); await cargar(); return ir('p=' + f.dataset.paciente);
      }
    } catch (x) { if (error && error.isConnected) error.textContent = x.message; else { aviso = x.message; pintar(); } }
    finally { delete f.dataset.enviando; }
  });
  app.addEventListener('input', e => {
    if (!['pas', 'pad'].includes(e.target.name)) return;
    const f = e.target.form, a = Number(f.elements.pas.value), b = Number(f.elements.pad.value);
    document.getElementById('presion').textContent = a > b && b > 0 ? Math.round((a + b) / 2) + ' mmHg' : '—';
  });
  window.addEventListener('hashchange', () => {
    porConfirmar = null; aviso = '';
    if (partes()[0] !== 'nuevo') invitacion = null;
    if (partes()[1] !== 'torniquete') pararReloj();
    pintar(); window.scrollTo(0, 0);
  });
  /* La lista y el detalle se refrescan solos mientras están a la vista, sin
     pisar un formulario, un código en pantalla ni una confirmación a medias. */
  async function refrescar() {
    const [primero, segundo] = partes();
    const quieto = primero === 'nuevo' || segundo === 'torniquete' || invitacion || porConfirmar;
    /* Con los avisos puestos se sigue mirando aunque la pestaña esté detrás. */
    if (!clave || ((document.hidden || quieto) && !puedeAvisar())) return;
    await cargar();
    if (!quieto || !clave) pintar();
  }
  setInterval(refrescar, 30000);
  document.addEventListener('visibilitychange', refrescar);

  pintar();
  if (clave) cargar().then(pintar);
  C.hayServidor().then(hay => {
    servidor = hay;
    document.getElementById('aviso-prueba').hidden = !C.deprueba();
    if (!hay) { salir(); return pintar(); }
    /* Sin repintar lo que ya se esté escribiendo. */
    const campoClave = document.getElementById('clave');
    if (C.faltaClave()) { salir(); pintar(); } else if (clave ? pacientes : campoClave && !campoClave.value) pintar();
  });
})();
