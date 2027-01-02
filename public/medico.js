/* Panel del médico: lista ordenada por gravedad (gravedad.js), alta con código QR,
   detalle, historial y prueba del torniquete. Solo funciona con el servidor. */
(function () {
  'use strict';
  const L = window.Logica, V = window.Vistas, C = window.Compartir, G = window.Gravedad;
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
  let yo = null; // { rol: 'medico' | 'dueno', nombre }
  let cuentas = null, registro = []; // solo con la clave del dueño
  let claveNueva = null; // { nombre, clave }: se muestra una sola vez
  const dueno = () => !!yo && yo.rol === 'dueno';
  const listo = () => dueno() ? !!cuentas : !!pacientes;
  let pacientes = null;
  let consultorio = '';
  let aviso = '';
  let invitacion = null; // { nombre, codigo, vence }
  let porConfirmar = null;
  let reloj = null, finReloj = 0, esperando = false;
  let actualizado = 0; // última vez que respondió el consultorio
  let servidor = null; // false: esta dirección no tiene la parte del consultorio
  let enAlarma = null; // quiénes ya estaban con aviso urgente
  const titulo = document.title;
  const puedeAvisar = () => 'Notification' in window && Notification.permission === 'granted';
  /* Sin nombres: el aviso lo puede ver cualquiera que mire la pantalla. */
  function revisarAlarmas() {
    const ahora = pacientes.filter(p => !p.cerrado && situacion(p).nivel >= 3).map(p => p.id);
    if (enAlarma && puedeAvisar() && ahora.some(id => !enAlarma.has(id))) {
      try { new Notification('Panel', { body: 'Hay algo por revisar ya. Abre el panel.' }); }
      catch (e) { /* algunos celulares no lo permiten: queda el número en la pestaña */ }
    }
    enAlarma = new Set(ahora);
    document.title = ahora.length ? `(${ahora.length}) ${titulo}` : titulo;
  }

  /* Muestra sin clave, solo en la versión de prueba: pacientes inventados que viven
     en esta pestaña. No pide ni envía nada al servidor. */
  const hayMuestra = () => !!(window.Inventados && window.Provisional && window.Provisional.PRUEBA);
  let muestra = null;
  function pedirMuestra(metodo, ruta, cuerpo) {
    if (metodo === 'GET') return { consultorio: 'Muestra con pacientes inventados', pacientes: muestra };
    const [, id, que] = ruta.split('/');
    const p = muestra.find(x => x.id === id);
    if (metodo === 'DELETE') muestra.splice(muestra.indexOf(p), 1);
    else if (que === 'cerrar') p.cerrado = Date.now();
    else if (que === 'torniquete') p.torniquetes = [...(p.torniquetes || []), { ts: Date.now(), ...cuerpo }];
    else if (que === 'resolver') {
      p.resueltas = [...(p.resueltas || []), ...cuerpo.claves];
      p.resoluciones = [...(p.resoluciones || []), { ts: Date.now(), nota: cuerpo.nota }];
    }
    return {};
  }
  function verMuestra() {
    muestra = window.Inventados.inventados(Date.now());
    aviso = ''; cargar().then(() => ir(''));
  }
  const pedir = async (metodo, ruta, cuerpo) => muestra ? pedirMuestra(metodo, ruta, cuerpo) : C.pedir(metodo, 'api/medico/' + ruta, cuerpo, clave);
  /* Una respuesta que llega tarde no pisa a otra pedida después. */
  let pedidos = 0, aplicado = 0;
  async function cargar() {
    const turno = ++pedidos;
    try {
      if (!yo && !muestra) { const quien = await pedir('GET', 'yo'); if (turno > aplicado) yo = quien; }
      const r = await pedir('GET', dueno() ? 'cuentas' : 'pacientes');
      if (turno <= aplicado) return listo();
      aplicado = turno;
      aviso = ''; actualizado = Date.now();
      if (dueno()) { cuentas = r.cuentas; registro = r.registro; return true; }
      pacientes = r.pacientes; consultorio = r.consultorio;
      revisarAlarmas();
      return true;
    } catch (e) {
      if (turno <= aplicado) return listo();
      aplicado = turno;
      if (e.estado === 401) { salir(); aviso = e.message; }
      else aviso = e.message;
      return false;
    }
  }
  function salir() { aplicado = pedidos; muestra = null; clave = ''; yo = null; cuentas = null; registro = []; claveNueva = null; pacientes = null; invitacion = null; actualizado = 0; sesion(null); enAlarma = null; document.title = titulo; }

  /* Siempre se ve de cuándo es lo que está en pantalla. */
  const frescura = () => aviso
    ? `<p class="error" role="alert">${esc(aviso)} Lo que ves es de ${cuando(actualizado)} y puede estar desactualizado.</p>`
    : `<p class="nota" id="actualizado">Actualizado ${cuando(actualizado)}</p>`;

  const partes = () => location.hash.slice(1).split('/');
  const ir = hash => { if (location.hash.slice(1) === hash) pintar(); else location.hash = hash; };

  /* Lo que se sabe de cada paciente a partir de lo que envió. */
  const situacion = p => {
    if (p.datos) return G.clasificar(p.datos, Date.now(), p.resueltas);
    const motivo = p.dejo ? 'Dejó de compartir' : p.esperaCodigo ? 'Esperando que se vincule' : p.cerrado ? 'Seguimiento cerrado' : 'El código venció';
    return { nivel: 1, etiqueta: 'Sin datos', motivos: [{ texto: motivo }], ultimo: null, atrasado: true, claves: [] };
  };
  const sello = (p, s) => p.cerrado ? '<span class="sello cerrado">Cerrado</span>'
    : `<span class="sello ${p.datos ? 'n' + s.nivel : 'cerrado'}">${esc(s.etiqueta)}</span>`;
  const ultimaInfo = s => s.ultimo ? `Última información: ${cuando(s.ultimo)}` : 'Todavía no hay información';

  const boton = (accion, texto, clase, valor) => `<button type="button" class="${clase || ''}" data-accion="${accion}"${valor != null ? ` data-valor="${esc(valor)}"` : ''}>${texto}</button>`;
  const campo = (id, etiqueta, atributos) => `<label for="${id}">${etiqueta}<input id="${id}" name="${id}" ${atributos || ''}></label>`;

  const entradaMuestra = () => hayMuestra() ? `<div class="bloque"><h2>Ver cómo funciona</h2>
      <p>Una muestra con pacientes inventados, sin clave.</p><p class="nota">El panel con pacientes reales siempre pide una clave.</p>
      ${boton('muestra', 'Ver la muestra', 'principal')}</div>` : '';
  const version = () => C.deprueba() || hayMuestra() ? 'Vigía Dengue · versión de pruebas' : 'Vigía Dengue';

  function vistaEntrar() {
    if (servidor === false) return `<header class="titular"><h1>Panel del médico</h1><p>${version()}</p></header>
      <div class="bloque"><p>Aquí el panel no está disponible.</p><p><a href="./">Ir a la app del paciente</a></p></div>${entradaMuestra()}`;
    if (C.cerrado()) return `<header class="titular"><h1>Panel del médico</h1><p>${version()}</p></header>
      <div class="bloque">${C.cerrado() === 'responsable' ? '<p>El panel está cerrado: la app todavía no publica quién responde por los datos de los pacientes.</p>'
        : '<p>Todavía no se puede entrar: falta poner la clave del panel en Cloudflare.</p><p>La pone el dueño de la app, una sola vez.</p>'}</div>${entradaMuestra()}`;
    return `<header class="titular"><h1>Panel del médico</h1><p>${version()}</p></header>
      ${entradaMuestra()}
      <form id="f-entrar" class="entrada" novalidate>
        ${campo('clave', 'Tu clave', 'type="password" autocomplete="current-password"')}
        <p class="error" role="alert">${esc(aviso)}</p><button class="${hayMuestra() ? '' : 'principal'}">Entrar</button>
        <p class="nota">Cada médico tiene la suya. No la compartas: el panel anota quién entra y qué abre. Usa los datos solo para atender.</p></form>`;
  }

  function vistaLista(historial) {
    const lista = pacientes.filter(p => !!p.cerrado === historial).map(p => ({ p, s: situacion(p) }));
    lista.sort(historial ? (a, b) => b.p.cerrado - a.p.cerrado : (a, b) => (b.s.ultimo || 0) - (a.s.ultimo || 0));
    const fila = ({ p, s }) => `<a class="paciente renglon" href="#p=${esc(p.id)}">
      <strong>${esc(p.nombre)}</strong>${sello(p, s)}
      <small>${esc(s.motivos.slice(0, 3).map(m => m.texto).join(' · ') || 'Sin avisos')}</small>
      <small>${historial ? `Cerrado ${cuando(p.cerrado)}` : ultimaInfo(s) + (s.atrasado && s.nivel >= 2 ? ' · <b class="atrasado">sin datos de salud al día</b>' : '')}</small></a>`;
    const grupos = G.GRUPOS.map(g => {
      const suyos = lista.filter(x => G.grupo(x.s) === g.id);
      return suyos.length ? `<h2 class="grupo g${g.id}">${g.titulo} (${suyos.length})</h2><div class="lista">${suyos.map(fila).join('')}</div>` : '';
    }).join('');
    return `<header class="titular"><h1>${historial ? 'Historial' : 'Pacientes'}</h1><p>${esc(consultorio === 'tu médico' ? 'Vigía Dengue' : consultorio)}</p></header>
      ${muestra ? '<p class="nota prueba">Pacientes inventados, sin clave. El panel real pide una clave: los datos de un paciente solo se ven con ella.</p>' : frescura()}
      <div class="fila">${historial ? '<a class="boton" href="#">Volver a pacientes</a>' : muestra ? '' : '<a class="boton principal" href="#nuevo">Nuevo paciente</a>'}
        ${muestra ? '' : boton('actualizar', 'Actualizar')}${historial ? '' : '<a class="boton" href="#historial">Historial</a>'}</div>
      ${muestra && !historial ? '<p class="nota">En el panel real, aquí se registra a cada paciente y se le da un código QR para que comparta.</p>' : ''}
      ${historial || muestra || !('Notification' in window) || Notification.permission === 'denied' ? '' : puedeAvisar()
        ? '<p class="nota">Si alguien pasa a evaluación inmediata, te avisamos aquí mientras dejes esta página abierta.</p>'
        : boton('avisar', 'Avisarme de signos de alarma')}
      ${!historial && !muestra && C.deprueba() ? boton('ejemplos', 'Cargar pacientes inventados') : ''}
      ${historial ? '' : '<p class="nota">Ordenados por gravedad, no por número de avisos. La app no pregunta si un sangrado es abundante, así que lo pone en evaluación inmediata. Falta validarlo: no reemplaza la evaluación.</p>'}
      ${!lista.length ? `<p class="nota vacio">${historial ? 'Nada en el historial.' : 'Todavía no hay pacientes.'}</p>`
        : historial ? `<div class="lista">${lista.map(fila).join('')}</div>` : grupos}
      ${boton('salir', muestra ? 'Salir de la muestra' : 'Cerrar sesión', 'enlace')}`;
  }

  /* ---------- Con la clave del dueño: cuentas y registro ---------- */
  function vistaDueno() {
    const activas = cuentas.filter(c => !c.baja);
    const fila = c => `<div class="renglon"><span><strong>${esc(c.nombre)}</strong><small>Creada ${cuando(c.creada)}</small></span></div>
      <div class="fila">${boton('claveNueva', porConfirmar === 'clave' + c.id ? 'Sí, cambiar' : 'Clave nueva', '', c.id)}${boton('anular', porConfirmar === 'anular' + c.id ? 'Sí, anular' : 'Anular', 'peligro', c.id)}</div>`;
    return `<header class="titular"><h1>Cuentas del panel</h1><p>Clave del dueño</p></header>
      ${frescura()}
      <p class="nota">Con esta clave se crean y anulan las cuentas. No se ven pacientes: para eso, entra con la clave de un médico.</p>
      ${claveNueva ? `<div class="bloque ambar"><h2>Clave de ${esc(claveNueva.nombre)}</h2>
        <p>Entrégasela solo a esa persona. Se muestra una sola vez.</p>
        <input id="clave-nueva" readonly aria-label="Clave nueva" value="${esc(claveNueva.clave)}">
        <div class="fila">${boton('copiarClave', 'Copiar', 'principal')}${boton('listoClave', 'Ya la guardé')}</div></div>` : ''}
      <form id="f-cuenta" class="entrada" novalidate>
        ${campo('medico', 'Nombre del médico', 'maxlength="80" autocomplete="off"')}
        <p class="error" role="alert"></p><button class="principal">Crear cuenta</button></form>
      <h2>Médicos con cuenta (${activas.length})</h2>
      ${activas.length ? `<div class="lista">${activas.map(fila).join('')}</div>` : '<p class="nota vacio">Todavía no hay cuentas.</p>'}
      <h2>Quién entró y qué abrió</h2>
      ${registro.length ? `<div class="lista">${registro.map(x => `<div class="renglon"><span><strong>${esc(x.quien)} ${esc(x.accion)}</strong><small>${cuando(x.ts)}${x.sobre ? ' · ' + esc(x.sobre) : ''}</small></span></div>`).join('')}</div>` : '<p class="nota vacio">Nada todavía.</p>'}
      ${boton('actualizar', 'Actualizar')} ${boton('salir', 'Cerrar sesión', 'enlace')}`;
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
      <p>${sello(p, s)}</p><p>${ultimaInfo(s)}${s.atrasado && d ? ' · sin datos de salud al día' : ''}</p></header>
      ${muestra ? '' : frescura()}${otroNombre(p)}
      ${muestra || !p.borraEl ? '' : `<p class="nota">${p.alta ? `Lo registró ${esc(p.alta)}. ` : ''}Si no llega nada nuevo, la ficha se borra sola el ${L.fechaDMA(L.fechaLocal(p.borraEl))}.</p>`}`;
    const sinDatos = !d;
    let cuerpo = '';
    if (s.motivos.length) cuerpo += `<div class="bloque${s.nivel >= 3 ? ' rojo' : s.nivel === 2 ? ' ambar' : ''}"><ul>${s.motivos.map(m => `<li>${esc(m.texto)}${m.ts ? ` (${cuando(m.ts)})` : ''}</li>`).join('')}</ul></div>`;
    if (s.claves.length && !p.cerrado) cuerpo += `<form id="f-resolver" class="entrada" data-paciente="${esc(p.id)}" data-claves="${esc(JSON.stringify(s.claves))}" novalidate>
        ${campo('nota', 'Qué encontraste o qué indicaste', 'maxlength="300" autocomplete="off"')}
        <p class="error" role="alert"></p><button>Dar los avisos por resueltos</button></form>
      <p class="nota">Los avisos siguen hasta que anotes esto. Un dato nuevo vuelve a avisar.</p>`;
    const hechas = (p.resoluciones || []).slice().reverse();
    if (hechas.length) cuerpo += `<h2>Avisos resueltos</h2><div class="lista">${hechas.map(r => `<div class="renglon"><span><strong>${cuando(r.ts)}</strong><small>${esc(r.nota)}</small></span></div>`).join('')}</div>`;
    if (d) {
      const f = d.ficha;
      const tel = String(f.telefono || '').replace(/[^\d+]/g, '');
      const dato = (nombre, valor) => valor ? `<p><strong>${nombre}:</strong> ${esc(valor)}</p>` : '';
      cuerpo += `<div class="columnas"><div class="bloque"><h2>Ficha</h2>
          ${dato('Edad', L.textoEdad(f))}${dato('Peso', f.peso ? f.peso + ' kg' : '')}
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
        ${p.cerrado ? '' : (muestra ? '' : boton('codigo', 'Nuevo código', '', p.id)) + boton('cerrar', porConfirmar === 'cerrar' ? 'Sí, cerrar' : 'Cerrar seguimiento', '', p.id)}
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

  function pararReloj() { clearInterval(reloj); reloj = null; finReloj = 0; esperando = false; }
  function tic() {
    const caja = document.getElementById('reloj');
    if (!caja) return pararReloj();
    const s = Math.max(0, Math.ceil((finReloj - Date.now()) / 1000));
    /* «Suelta el manguito» se queda a la vista unos segundos. */
    if (esperando && finReloj - Date.now() > (L.TORNIQUETE.espera * 60 - 5) * 1000) return;
    const hora = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    if (s) { caja.textContent = esperando ? `Espera ${hora}` : hora; return; }
    if (navigator.vibrate) navigator.vibrate([300, 150, 300]);
    if (esperando) { caja.textContent = 'Cuenta las petequias'; return pararReloj(); }
    /* Segundo tiempo: la espera antes de contar empieza sola al soltar. */
    esperando = true; finReloj = Date.now() + L.TORNIQUETE.espera * 60000;
    caja.textContent = 'Suelta el manguito';
  }

  function pintar() {
    const [primero, segundo] = partes();
    let html;
    if (!clave && !muestra) html = vistaEntrar();
    else if (dueno() && cuentas) html = vistaDueno();
    else if (!pacientes) html = `<p class="nota">${esc(aviso || 'Cargando…')}</p>${aviso ? boton('actualizar', 'Reintentar') : ''}`;
    else if (primero === 'nuevo' && !muestra) html = vistaNuevo();
    else if (primero.startsWith('p=')) {
      const p = pacientes.find(x => x.id === primero.slice(2));
      html = !p ? '<p>Ese paciente ya no está.</p><a class="boton" href="#">Volver</a>' : segundo === 'torniquete' ? vistaTorniquete(p) : vistaPaciente(p);
    } else html = vistaLista(primero === 'historial');
    app.innerHTML = html;
    anotarFicha();
  }

  /* El registro de accesos sabe qué ficha se abrió. Si el aviso falla, la ficha
     se ve igual: la lista que trajo los datos ya quedó anotada. */
  let anotada = '';
  function anotarFicha() {
    const [primero] = partes();
    const id = pacientes && !muestra && primero.startsWith('p=') ? primero.slice(2) : '';
    if (id === anotada) return;
    anotada = id;
    if (id) pedir('POST', `pacientes/${id}/visto`, { que: 'ficha' }).catch(() => {});
  }
  const anotarDescarga = id => { if (!muestra) pedir('POST', `pacientes/${id}/visto`, { que: 'descarga' }).catch(() => {}); };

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

  /* Lo que el consultorio anotó al dar avisos por resueltos. */
  const lineasResueltos = p => (p.resoluciones || []).map(x =>
    `Avisos evaluados en el consultorio (${L.fechaDMA(L.fechaLocal(x.ts))} ${L.horaLocal(x.ts)}): ${x.nota}`);

  /* La misma hoja que la app del paciente, con lo que anotó el consultorio. */
  function descargarPdf(p) {
    const datos = { ...p.datos, ficha: { ...p.datos.ficha, nombre: p.datos.ficha.nombre || p.nombre } };
    const hoja = V.modeloHoja(datos, Date.now());
    if (C.deprueba() || muestra) hoja.ejemplo = true;
    hoja.datos.push(...lineasTorniquete(p));
    hoja.atenciones.push(...lineasResueltos(p));
    descargar(nombreArchivo(p, 'pdf'), 'application/pdf', window.Pdf.hoja(hoja));
  }

  /* El nombre del archivo y el formato son provisionales: falta conectar con el
     sistema de historias clínicas de cada establecimiento. */
  function descargarHistoria(p) {
    const datos = { formato: 'vigia-dengue-provisional-1', generado: new Date().toISOString(), consultorio, paciente: p.datos, torniquetes: p.torniquetes || [], avisosResueltos: p.resoluciones || [] };
    descargar(nombreArchivo(p, 'json'), 'application/json', JSON.stringify(datos, null, 2));
  }

  const ACCIONES = {
    async actualizar() { await cargar(); pintar(); },
    async avisar() { await Notification.requestPermission(); pintar(); },
    salir() { salir(); aviso = ''; ir(''); },
    muestra() { verMuestra(); },
    listo() { invitacion = null; },
    punto(v, el) { el.closest('.tarjeta').querySelector('.lectura').textContent = v; },
    reloj() { pararReloj(); finReloj = Date.now() + L.TORNIQUETE.minutos * 60000; reloj = setInterval(tic, 500); tic(); },
    async copiar(id, el) {
      const p = pacientes.find(x => x.id === id);
      anotarDescarga(id);
      const texto = [L.resumenTexto(p.datos, Date.now()), ...lineasTorniquete(p), ...lineasResueltos(p)].join('\n');
      try { await navigator.clipboard.writeText(texto); el.textContent = 'Copiado'; }
      catch (e) {
        const caja = document.createElement('textarea');
        caja.readOnly = true; caja.rows = 12; caja.value = texto; caja.setAttribute('aria-label', 'Resumen para copiar');
        el.closest('.fila').after(caja); caja.select();
        el.textContent = 'Cópialo del cuadro';
      }
    },
    historia(id) { anotarDescarga(id); descargarHistoria(pacientes.find(x => x.id === id)); },
    pdf(id) { anotarDescarga(id); descargarPdf(pacientes.find(x => x.id === id)); },
    async copiarClave(v, el) {
      try { await navigator.clipboard.writeText(claveNueva.clave); el.textContent = 'Copiada'; }
      catch (e) { document.getElementById('clave-nueva').select(); el.textContent = 'Cópiala del cuadro'; }
    },
    listoClave() { claveNueva = null; pintar(); },
    async claveNueva(id) {
      if (porConfirmar !== 'clave' + id) { porConfirmar = 'clave' + id; return pintar(); }
      porConfirmar = null;
      claveNueva = await pedir('POST', `cuentas/${id}/clave`);
      await cargar(); pintar(); window.scrollTo(0, 0);
    },
    async anular(id) {
      if (porConfirmar !== 'anular' + id) { porConfirmar = 'anular' + id; return pintar(); }
      porConfirmar = null;
      claveNueva = null;
      await pedir('DELETE', `cuentas/${id}`);
      await cargar(); pintar();
    },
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
        /* Entrar queda anotado; volver a cargar la página, no. */
        try { yo = await pedir('POST', 'entrar'); }
        catch (x) { clave = ''; throw x; }
        if (await cargar()) sesion(clave); else { clave = ''; yo = null; }
        return pintar();
      }
      if (f.id === 'f-cuenta') {
        const nombre = v('medico');
        if (!nombre) { error.textContent = 'Escribe el nombre del médico.'; return; }
        claveNueva = await pedir('POST', 'cuentas', { nombre });
        await cargar(); pintar(); return window.scrollTo(0, 0);
      }
      if (f.id === 'f-nuevo') {
        const nombre = v('nombre');
        if (!nombre) { error.textContent = 'Escribe el nombre del paciente.'; return; }
        const r = await pedir('POST', 'pacientes', { nombre });
        invitacion = { ...r, nombre };
        await cargar(); return pintar();
      }
      if (f.id === 'f-resolver') {
        const nota = v('nota');
        if (!nota) { error.textContent = 'Escribe qué encontraste o qué indicaste.'; return; }
        /* Solo los avisos que estaban en pantalla: lo que llegó después sigue pendiente. */
        await pedir('POST', `pacientes/${f.dataset.paciente}/resolver`, { nota, claves: JSON.parse(f.dataset.claves) });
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
  /* Los puntos de la curva también se abren con el teclado. */
  app.addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('toque')) { e.preventDefault(); ACCIONES.punto(e.target.dataset.valor, e.target); }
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
    const escribiendo = !!(document.getElementById('nota') || {}).value;
    const quieto = primero === 'nuevo' || segundo === 'torniquete' || invitacion || porConfirmar || escribiendo || dueno();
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
    if (muestra) return;
    if (!hay) { salir(); return pintar(); }
    /* Sin repintar lo que ya se esté escribiendo. */
    const campoClave = document.getElementById('clave');
    if (C.cerrado()) { salir(); pintar(); } else if (clave ? listo() : campoClave && !campoClave.value) pintar();
  });
})();
