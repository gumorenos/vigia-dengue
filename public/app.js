/* Pantallas de Vigía Dengue. Los datos quedan solo en este navegador. */
(function () {
  'use strict';
  const L = window.Logica;
  const D = window.Datos;
  const V = window.Vistas;
  const C = window.Compartir;
  const R = window.Reporte;
  const P = window.Provisional;
  const I = window.Idioma;
  const version = window.VIGIA_VERSION || null;
  const letraGrande = () => document.documentElement.classList.contains('letra-grande');
  const CLAVE_INVITACION = 'vigia-dengue:invitacion';
  const { esc, fechaCorta, cuando } = V;
  const CLAVE = 'vigia-dengue:v2';
  const CLAVE_ANTERIOR = 'vigia-dengue:v1';
  const CLAVE_BORRADOR = 'vigia-dengue:borrador';
  const CLAVE_COPIA = 'vigia-dengue:ultima-copia';
  const CLAVE_REPORTE = 'vigia-dengue:reporte';
  const CLAVE_LETRA = 'vigia-dengue:letra';
  const CLAVE_AVISOS = 'vigia-dengue:avisos';
  /* Preferencias, no datos de salud: «Borrar todos los datos» las deja. */
  const PREFERENCIAS = ['vigia-dengue:idioma', CLAVE_LETRA, 'vigia-dengue:noche'];
  const app = document.getElementById('app');
  const capa = document.getElementById('capa');
  const hoja = document.getElementById('impresion');
  const avisoBajo = document.getElementById('brindis');
  const NO_GUARDADO = 'No se pudo guardar en este celular. Envía el resumen antes de cerrar la app.';
  let guarda = true;
  let danado = false;

  function leer(clave) {
    let crudo = null;
    try { crudo = localStorage.getItem(clave); return JSON.parse(crudo); } catch (e) {
      /* Lo que no se puede leer se aparta, para no escribir encima. */
      if (crudo) { danado = true; try { localStorage.setItem(clave + ':danado', crudo); } catch (e2) { guarda = false; } }
      else guarda = false;
      return null;
    }
  }
  function escribir(clave, valor) {
    try { localStorage.setItem(clave, JSON.stringify(valor)); return true; } catch (e) { return false; }
  }

  /* El ejemplo sin tocar se rehace para que siempre caiga en el día de hoy. */
  const casoEjemplo = id => D.limpiarPaciente({ ...L.ejemplo(Date.now()), id: id || D.nuevoId() });
  function cargarLibro() {
    const l = D.limpiarLibro(leer(CLAVE) || leer(CLAVE_ANTERIOR));
    l.pacientes = l.pacientes.map(p => p.ejemplo && !p.tocado ? casoEjemplo(p.id) : p);
    return l;
  }

  let libro = cargarLibro();
  let estado = null; // paciente que se está viendo
  const elegirActivo = () => {
    estado = libro.pacientes.find(p => p.id === libro.activo) || libro.pacientes[0] || null;
    libro.activo = estado ? estado.id : null;
    /* La hoja para imprimir se vuelve a armar al imprimir: no queda la de antes. */
    hoja.innerHTML = '';
  };
  elegirActivo();
  let borrador = leer(CLAVE_BORRADOR) || {};
  let control = null; // preguntas en curso
  let porConfirmar = null;
  let avisoMas = '';
  let pedidoInstalar = null;
  let sinInternet = false;
  let pestanaResumen = 'graficos';
  let pasos = 0; // pantallas abiertas desde la app, para saber si se puede volver
  /* «Cuidar desde otro celular» (cuidado.js), si ya cargó. */
  let cuidadoListo = null;
  const cuidado = () => cuidadoListo || (window.Cuidado && window.Familia && (cuidadoListo = window.Cuidado({
    esc, cuando, boton, atras, samu, enlaceFila, avisoPrueba, avisoDatos, casilla, leer, escribir, sesion,
    libro: () => libro, estado: () => estado, guardarLibro, nombreDe, vista: vistaActual,
    repintar: () => { if (capa.hidden) pintarEnSitio(); }, pintar: () => { pintar(); window.scrollTo(0, 0); }, ir,
    brindis, confirmar,
    soporte: () => window.Avisos ? window.Avisos.soporte(window) : 'no',
    usaRecordatorios: () => { const a = leer(CLAVE_AVISOS); return !!(a && a.destino); }
  })));

  const guardarLibro = () => {
    guarda = escribir(CLAVE, libro);
    if (cuidadoListo) cuidadoListo.programar();
    /* Ya pasado al formato actual, la copia del primer prototipo sobra. */
    if (guarda) try { localStorage.removeItem(CLAVE_ANTERIOR); } catch (e) { /* sin acceso */ }
    return guarda;
  };
  /* Dato que dura lo que dura la pestaña. */
  const sesion = (clave, valor) => {
    try {
      if (valor === undefined) return sessionStorage.getItem(clave);
      if (valor === null) sessionStorage.removeItem(clave); else sessionStorage.setItem(clave, valor);
    } catch (e) { return null; }
  };
  let pidioDurar = false;
  const guardar = () => {
    if (estado) estado.tocado = true;
    if (estado && estado.vinculo) { estado.vinculo.pendiente = true; programarEnvio(); }
    guardarLibro();
    /* Pide al navegador que no borre los datos si le falta espacio. */
    if (!pidioDurar && estado && !estado.ejemplo && navigator.storage && navigator.storage.persist) { pidioDurar = true; navigator.storage.persist().catch(() => {}); }
  };
  const nuevoId = D.nuevoId;
  const nombreDe = p => p.ficha.nombre || `Paciente ${libro.pacientes.indexOf(p) + 1}`;
  const miles = n => n.toLocaleString('es-PE');
  const ultimo = (lista, filtro) => L.porFecha(lista).filter(filtro || (() => true)).pop();
  const boton = (accion, texto, clase, valor) =>
    `<button type="button" class="${clase || ''}" data-accion="${accion}"${valor != null ? ` data-valor="${esc(valor)}"` : ''}>${porConfirmar === accion + (valor || '') ? 'Toca otra vez para confirmar' : texto}</button>`;

  /* ---------- Piezas ---------- */
  const DIBUJOS = {
    temp: '<path d="M14 14.8V5a2 2 0 1 0-4 0v9.8a4 4 0 1 0 4 0z"/>',
    orina: '<path d="M12 3s-6 6.7-6 11a6 6 0 0 0 12 0c0-4.3-6-11-6-11z"/>',
    vaso: '<path d="M6 4h12l-1.5 16h-9zM6.6 10h10.8"/>',
    voz: '<path d="M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM6 11a6 6 0 0 0 12 0M12 17v4M8.5 21h7"/>',
    atras: '<path d="M15 5l-7 7 7 7"/>',
    seguir: '<path d="M9 5l7 7-7 7"/>',
    cerrar: '<path d="M6 6l12 12M18 6 6 18"/>',
    calendario: '<path d="M4 6h16v14H4zM4 10h16M8 3v5M16 3v5"/>',
    audio: '<path d="M4 9h4l5-4v14l-5-4H4zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>'
  };
  const icono = n => `<svg class="icono" viewBox="0 0 24 24" aria-hidden="true">${DIBUJOS[n]}</svg>`;
  /* El número de emergencia, a un toque desde cualquier pantalla. */
  const samu = '<a class="samu" href="tel:106" aria-label="Llamar al SAMU 106"><span>SAMU&nbsp;</span>106</a>';
  const atras = (texto) => `<div class="barra-alta"><button type="button" class="atras" data-accion="volver">${icono('atras')}${texto || 'Volver'}</button>${samu}</div>`;
  /* La franja de arriba de las pantallas para anotar: volver, título y de quién es. */
  const barraAlta = (titulo, detalle) => `<header class="titular">${atras()}<h1>${titulo}</h1><p>${detalle || esc(nombreDe(estado))}</p></header>`;
  /* En las tres secciones, la franja lleva además el nombre del paciente. */
  const marca = derecha => `<div class="marca"><a class="quien" href="#pacientes" aria-label="Paciente: ${esc(nombreDe(estado))}. Cambiar"><span class="nombre">${esc(nombreDe(estado))}</span><span aria-hidden="true">▾</span></a><span class="derecha">${derecha} ${samu}</span></div>`;
  let problemas = '';
  /* Lo que va justo debajo de la franja en las tres secciones. */
  const bajoFranja = () => `${avisoMedico()}${estado.ejemplo ? `<div class="ejemplo"><span>Datos de ejemplo</span>${boton('borrar-paciente', 'Quitar el ejemplo', 'enlace', estado.id)}</div>` : ''}${problemas}`;
  /* Va en la primera pantalla, en las secciones y en las pantallas de alarma. */
  const avisoMedico = () => `${avisoPrueba()}<p class="aviso-medico">La app aún no está aprobada por médicos. No reemplaza al médico. Con una señal de alarma, ve al centro de salud u hospital, o llama al <a href="tel:106">106</a>.</p>`;
  /* En la copia de prueba no debe entrar ningún dato de una persona real. */
  const avisoPrueba = () => R.PRUEBA || C.deprueba() ? '<p class="nota prueba">Versión de prueba: usa solo datos inventados.</p>' : '';
  /* Lo que la Ley 29733 pide decir antes de que un dato salga del celular. */
  const derechos = sinBorrar => R.RESPONSABLE ? `<p><strong>Responsable de los datos:</strong> ${esc(R.RESPONSABLE)}, correo ${esc(R.CORREO)}.</p>
    <p><strong>Tus derechos:</strong> puedes pedir ver, corregir, borrar o llevarte tus datos, u oponerte a que se usen, escribiendo a ese correo. Si no te responden, puedes reclamar ante la Autoridad Nacional de Protección de Datos Personales.</p>`
    : `${sinBorrar ? '' : '<p><strong>Borrar tus datos:</strong> apaga las notificaciones o deja de compartir, con internet, y se borran del servidor.</p>'}
    <p><strong>Tus derechos:</strong> la ley te deja pedir ver, corregir o borrar tus datos. La app todavía no publica a quién escribir. Puedes reclamar ante la Autoridad Nacional de Protección de Datos Personales.</p>`;
  const avisoDatos = cuerpo => `<details class="aviso-datos"><summary>Leer el aviso de datos</summary>${cuerpo}${derechos()}
    <p><strong>Es tu decisión:</strong> si no aceptas, la app funciona igual.</p></details>`;
  const casilla = (id, texto, marcada) => `<label class="casilla" for="${id}"><input type="checkbox" id="${id}" name="${id}"${marcada ? ' checked' : ''}>${texto}</label>`;
  const dibujo = window.Dibujos;
  const enlaceFila = (hash, titulo, detalle) => `<a class="renglon" href="#${hash}"><span><strong>${titulo}</strong>${detalle ? `<small>${detalle}</small>` : ''}</span>${icono('seguir')}</a>`;
  const hayHueco = v => v != null && v !== '';

  /* Opciones de un toque: son radios o casillas con cara de botón. */
  const fichas = (nombre, opciones, marcado, tipo) => `<div class="fichas${tipo === 'checkbox' ? ' marcas' : ''}">${opciones.map(([v, t], i) =>
    `<label class="ficha" for="${nombre}-${i}"><input type="${tipo || 'radio'}" id="${nombre}-${i}" name="${tipo === 'checkbox' ? nombre + '-' + v : nombre}" value="${esc(v)}"${(Array.isArray(marcado) ? marcado.includes(v) : marcado === v) ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div>`;

  const campo = (id, texto, extra) => `<label for="${id}">${texto}<input id="${id}" name="${id}" ${extra || 'inputmode="decimal" autocomplete="off"'}></label>`;
  const grande = (id, texto, unidad, extra) => `<label class="grande" for="${id}"><span>${texto}</span><span class="caja"><input id="${id}" name="${id}" autocomplete="off" ${extra || 'inputmode="decimal"'}><em>${unidad}</em></span></label>`;
  const lista = (p, texto, opciones) => `<label for="${p}">${texto}<select id="${p}" name="${p}"><option value="">Sin dato</option>${opciones.map(o => `<option>${o}</option>`).join('')}</select></label>`;
  /* El campo de fecha del navegador ordena día y mes según su idioma, así que la
     fecha se escribe en una caja propia y el calendario queda para elegir. */
  const campoFecha = (id, t, valor, futura) => `<div class="fecha"><label for="${id}">${t}<input type="text" id="${id}" name="${id}" class="dma" inputmode="numeric" maxlength="10" placeholder="dd/mm/aaaa" autocomplete="off" value="${esc(L.fechaDMA(valor))}"></label>
    <span class="calendario">${icono('calendario')}<input type="date" data-para="${id}"${futura ? '' : ` max="${L.fechaLocal(Date.now())}"`} aria-label="Elegir en el calendario"></span></div>`;
  const cuandoCampo = p => `<details class="hora"><summary>Hora: ahora. Cambiar</summary>${campoFecha(p + '-fecha', 'Fecha')}${campo(p + '-hora', 'Hora', 'type="time"')}</details>`;

  const entrada = (titulo, id, cuerpo, pie) => `${barraAlta(titulo)}
    <form id="${id}" data-paciente="${estado.id}" class="entrada" novalidate>${cuerpo}
      <p class="error" role="alert"></p><button class="principal fijo">Guardar</button></form>${pie || ''}`;

  /* ---------- Envío al consultorio ---------- */
  let relojEnvio = null;
  let enviando = false;
  let consentimiento = null; // código revisado, a la espera del permiso
  let avisoCompartir = '';
  const programarEnvio = () => { clearTimeout(relojEnvio); relojEnvio = setTimeout(enviarPendientes, 1500); };
  async function enviarPendientes() {
    if (enviando) return programarEnvio();
    enviando = true;
    let cambio = false;
    /* Pase lo que pase, el envío no puede quedar trabado. */
    try {
      for (const p of libro.pacientes.filter(x => x.vinculo && x.vinculo.pendiente)) {
        if (!p.vinculo) continue; // se dejó de compartir mientras se enviaba otro
        const datos = C.datosDe(p), llave = p.vinculo.token;
        try {
          await C.pedir('PUT', 'api/mi', { datos }, llave);
          const q = libro.pacientes.find(x => x.id === p.id);
          if (q && q.vinculo) {
            q.vinculo.enviado = Date.now();
            q.vinculo.pendiente = JSON.stringify(C.datosDe(q)) !== JSON.stringify(datos);
            if (q.vinculo.pendiente) programarEnvio();
            cambio = true;
          }
        } catch (e) {
          const q = libro.pacientes.find(x => x.id === p.id);
          if (e.estado === 401 && q && q.vinculo) {
            avisoCompartir = `${q.vinculo.consultorio.replace(/^./, c => c.toUpperCase())} cerró el seguimiento. Lo nuevo ya no se envía.`;
            delete q.vinculo; cambio = true;
          }
        }
      }
    } finally { enviando = false; }
    if (cambio) {
      guardarLibro();
      if (capa.hidden && ['hoy', 'compartir'].includes(vistaActual())) pintarEnSitio();
    }
  }

  function vistaCompartir() {
    const cabeza = `<header class="titular">${atras()}<h1>Compartir con mi médico</h1></header>`;
    const aviso = avisoCompartir ? `<div class="bloque" role="status"><p>${esc(avisoCompartir)}</p></div>` : '';
    const v = estado.vinculo;
    if (v) return `${cabeza}${aviso}<div class="bloque"><h2>Compartiendo con ${esc(v.consultorio)}</h2>
        <p>Se envían la ficha y las anotaciones de ${esc(nombreDe(estado))}.</p>
        <p class="control">${v.pendiente ? 'Hay cambios sin enviar: se mandan cuando haya conexión.' : `Enviado ${cuando(v.enviado)}.`}</p></div>
      ${boton('enviar-ahora', 'Enviar ahora', 'principal')}
      <p class="nota">Compartir no avisa a nadie al momento. Si hay una señal de alarma, ve al hospital sin esperar respuesta.</p>
      ${boton('dejar-compartir', 'Dejar de compartir y borrar del consultorio', 'enlace rojo-texto')}`;
    if (hayServidor === null) return `${cabeza}<p class="nota">Revisando la conexión…</p>`;
    if (hayServidor === false) return `${cabeza}${aviso}<div class="bloque"><p>Desde esta dirección todavía no se puede conectar con un consultorio.</p><p>Para mostrar tus datos a tu médico, usa <a href="#resumen">Para el médico</a>.</p></div>`;
    if (estado.ejemplo) return `${cabeza}<div class="bloque"><p>Los datos de ejemplo no se comparten. Empieza con tus datos.</p></div>`;
    if (consentimiento && consentimiento.paciente === estado.id) return `${cabeza}<div class="bloque">
        <h2>¿Compartir con ${esc(consentimiento.consultorio)}?</h2>
        ${consentimiento.registrado ? `<p>Este código es para ${esc(consentimiento.registrado)}. Si no vas a compartir los datos de esa persona, toca «No compartir».</p>` : ''}
        <p><strong>Qué se envía:</strong> la ficha y las anotaciones de ${esc(nombreDe(estado))}, también lo que anotes después. Son datos de salud.</p>
        ${avisoPrueba()}
        <p><strong>Para qué:</strong> para que tu médico siga la evolución.</p>
        <p><strong>No es en vivo:</strong> enviar no avisa a nadie y nadie lo mira al momento. Con una señal de alarma, ve al hospital.</p>
        <p><strong>Puedes retirarlo:</strong> al dejar de compartir, se borra del consultorio lo que enviaste.</p>
        <p><strong>Qué se queda:</strong> el nombre con el que te registraron y el resultado de la prueba del torniquete, si te la hicieron. Si el consultorio cierra antes el seguimiento, también lo ya enviado.</p>
        ${avisoDatos(`<p><strong>Quién lo ve:</strong> el consultorio que te dio el código, y el responsable de la app, que cuida el servidor. Queda anotado quién lo abre.</p>
          <p><strong>Dónde se guarda:</strong> en un servidor de Cloudflare, fuera del Perú.</p>
          <p><strong>Hasta cuándo:</strong> hasta que dejes de compartir, el consultorio borre tu ficha o pasen 30 días sin que llegue nada nuevo. Las copias de seguridad del servidor duran hasta 7 días más.</p>`)}</div>
      ${casilla('x-consiento', 'Leí esto y acepto. Si la persona tiene menos de 14 años, acepto como su padre, madre o apoderado.')}
      ${boton('aceptar-compartir', 'Acepto compartir', 'principal')}
      ${boton('cancelar-compartir', 'No compartir', 'enlace')}
      <p class="error" id="error-compartir" role="alert"></p>`;
    const codigo = sesion(CLAVE_INVITACION) || '';
    return `${cabeza}${aviso}<p>Pide a tu médico el código, o escanea su código QR con la cámara.</p>
      <p class="nota">Compartes los datos de ${esc(nombreDe(estado))}. Si es otra persona, cámbiala en <a href="#pacientes">Pacientes</a>.</p>
      <form id="f-codigo" class="entrada" novalidate>
        <label for="k-codigo">Código<input id="k-codigo" name="k-codigo" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="12" value="${esc(codigo)}"></label>
        <p class="error" role="alert"></p><button class="principal">Continuar</button></form>
      <p class="nota">Nada se envía hasta que aceptes en la pantalla siguiente.</p>`;
  }

  let hayServidor = null;
  const revisarServidor = () => C.hayServidor().then(r => {
    hayServidor = r && !C.cerrado();
    if (capa.hidden && ['compartir', 'mas'].includes(vistaActual())) pintarEnSitio();
  });

  /* ---------- Centros e información ---------- */
  const mapa = q => 'https://www.google.com/maps/search/' + encodeURIComponent(q);
  const AFUERA = 'target="_blank" rel="noopener noreferrer"';
  const hospitalesCerca = (clase = '') => `<a class="boton${clase}" href="${mapa('hospital con emergencia cerca de mí')}" ${AFUERA}>Con señal de alarma: hospitales cerca</a>`;
  /* Tablero público del Minsa, de donde salen las camas de cada establecimiento. */
  const TABLERO_CAMAS = 'https://app.powerbi.com/view?r=eyJrIjoiODhjODhjN2ItMTFlYy00M2VjLWE2ZDAtNjAzODc1MzMwMmE1IiwidCI6Ijc5MDVjMWZjLTkzM2MtNDUyYS04YjgzLWIyZTU2NDU1ZDE2YSIsImMiOjl9';
  const camasMinsa = () => `<p class="nota"><a href="${TABLERO_CAMAS}" ${AFUERA}>Camas de dengue que reporta el Minsa</a>. Las cifras pueden no estar al día. No esperes ni dejes de ir por lo que digan.</p>`;

  /* La lista va con la app, para que sirva sin internet. La ubicación solo se usa
     en el celular, para ordenar y saber el distrito: no se guarda ni se envía.
     Para saber el distrito se bajan los límites de todo el país, así que el
     pedido no dice dónde está la persona. El mapa es aparte y solo si lo pide. */
  const H = window.Hospitales;
  const CLAVE_DEPARTAMENTO = 'vigia-dengue:departamento';
  let provinciaElegida = '';
  let distritoElegido = ''; // código del distrito
  let ubicacion = null; // null, 'buscando', 'error', 'sin-permiso' o { lat, lon, margen, distrito }
  let mapaAbierto = false;
  let limites = null; // promesa con los límites, se piden solo al usar el GPS
  const unicos = lista => [...new Set(lista)];
  const distritos = () => window.Distritos || [];

  /* Las camas se leen dos veces al día del tablero del Minsa en un servidor
     aparte, que solo entrega esos números. El pedido no lleva nada de la
     persona. Sin internet queda la última lectura, con su fecha. */
  const LECTOR_CAMAS = 'https://vigia-dengue-camas.gumorenos.workers.dev/';
  const CLAVE_CAMAS = 'vigia-dengue:camas';
  let pedidoCamas = 0;
  function datosCamas() {
    const guardada = leer(CLAVE_CAMAS);
    return { lectura: window.Camas.sirve(guardada, H.tablero) ? guardada : null, base: H.tablero, hoy: L.fechaLocal(Date.now()) };
  }
  function pedirCamas() {
    if (Date.now() - pedidoCamas < 10 * 60000) return;
    pedidoCamas = Date.now();
    fetch(LECTOR_CAMAS).then(r => r.ok ? r.json() : null).then(nueva => {
      const antes = leer(CLAVE_CAMAS);
      if (!window.Camas.sirve(nueva, H.tablero) || (antes && antes.leido === nueva.leido)) return;
      if (escribir(CLAVE_CAMAS, nueva)) repintarHospitales();
    }).catch(() => {});
  }
  function notaCamas({ lectura, base, hoy }) {
    const revisada = lectura && L.fechaLocal(Date.parse(lectura.leido));
    return `<p class="nota">${lectura ? `Última revisión de las camas en el tablero del Minsa: ${L.fechaDMA(revisada)} a las ${L.horaLocal(Date.parse(lectura.leido))}.` : `Las camas son las del tablero del Minsa del ${L.fechaDMA(base)}. Con internet se ponen al día.`}</p>
      ${lectura && window.Camas.vieja(revisada, hoy) ? '<p class="nota">Hace varios días que no se pueden revisar. Pueden haber cambiado mucho.</p>' : ''}
      <p class="nota">«2 de 12» quiere decir que, de 12 camas, 2 estaban libres el día que dice.</p>
      <p class="nota">Las camas cambian cada día. No esperes ni dejes de ir por lo que digan.</p>`;
  }
  const lugarDe = codigo => distritos().find(d => d[0] === codigo);
  /* El más cercano va primero siempre, para que una unidad de dengue lejana no
     lo tape. Después, las unidades de dengue que estén cerca, luego el resto y
     al final las unidades lejanas: en Iquitos salían unidades a más de 450 km
     antes que hospitales a 2 km. El número de cada uno es el mismo en la lista
     y en el mapa. */
  const LEJOS_KM = 50; // en línea recta
  function cercanos() {
    const { lat, lon } = ubicacion;
    const todos = V.masCercanos(H.lista, lat, lon);
    const primero = todos.slice(0, 1);
    const otro = c => !primero.some(p => p.x === c.x);
    const unidades = V.masCercanos(H.lista.filter(x => x[10]), lat, lon, 4).filter(otro).slice(0, 3);
    const uviclin = unidades.filter(u => u.km <= LEJOS_KM);
    const lejanas = unidades.filter(u => u.km > LEJOS_KM);
    const resto = todos.filter(c => otro(c) && !unidades.some(u => u.x === c.x));
    return { primero, uviclin, resto, lejanas, todos: [...primero, ...uviclin, ...resto, ...lejanas] };
  }

  function listaPorUbicacion(datos) {
    const aqui = ubicacion.distrito && lugarDe(ubicacion.distrito);
    /* Los que no tienen punto no salen por cercanía: se muestran aparte. */
    const sinPunto = aqui ? H.lista.filter(x => !x[8] && x[0] === aqui[1] && x[1] === aqui[2]) : [];
    const lejos = ubicacion.margen > 1000 ? `<p class="nota">La ubicación no es exacta. Puede fallar por unos ${Math.round(ubicacion.margen / 1000)} km.</p>` : '';
    const { primero, uviclin, resto, lejanas, todos } = cercanos();
    const tarjetas = (lista) => lista.map(c => V.lugar(c.x, datos, c.km, todos.indexOf(c) + 1)).join('');
    return `${aqui ? `<p class="donde">Parece que estás en <strong data-sin-traducir>${esc(aqui[3])}</strong>.<br><span>Provincia de</span> <span data-sin-traducir>${esc(aqui[2])}, ${esc(aqui[1])}</span></p>` : ''}${lejos}
      ${mapaAbierto ? '<div id="mapa" class="mapa" data-sin-traducir></div>' : boton('ver-mapa', 'Ver el mapa aquí')}
      <p class="nota">El mapa usa internet. Quien da el mapa puede ver la zona donde estás.</p>
      <h2>El más cercano a ti</h2><p class="nota">Solo entre los de esta lista. La distancia es en línea recta.</p>
      ${tarjetas(primero)}
      ${uviclin.length ? `<h2>Unidades de dengue más cercanas</h2>${tarjetas(uviclin)}` : ''}
      ${resto.length ? `<h2>Otros cercanos</h2>${tarjetas(resto)}` : ''}
      ${lejanas.length ? `<h2>Unidades de dengue lejos de ti</h2>${tarjetas(lejanas)}` : ''}
      ${sinPunto.length ? `<h2>También en tu provincia</h2><p class="nota">No sabemos a qué distancia están.</p>${sinPunto.map(x => V.lugar(x, datos)).join('')}` : ''}
      ${aqui ? boton('mi-provincia', 'Ver todos los de mi provincia') : ''}
      ${boton('por-departamento', 'Elegir otro lugar')}`;
  }

  function listaPorLugar(datos) {
    const departamentos = unicos(distritos().map(d => d[1]));
    const departamento = departamentos.includes(leer(CLAVE_DEPARTAMENTO)) ? leer(CLAVE_DEPARTAMENTO) : '';
    const delDep = distritos().filter(d => d[1] === departamento);
    const provincias = unicos(delDep.map(d => d[2]));
    const provincia = provincias.includes(provinciaElegida) ? provinciaElegida : '';
    const delProv = delDep.filter(d => d[2] === provincia);
    const distrito = delProv.some(d => d[0] === distritoElegido) ? distritoElegido : '';
    const { enDep, enProv, enDist, resto } = V.porLugar(H.lista, departamento, provincia, distrito);
    const opciones = (lista, elegido) => lista.map(([valor, texto]) => `<option value="${esc(valor)}"${valor === elegido ? ' selected' : ''} data-sin-traducir>${esc(texto)}</option>`).join('');
    const campo = (id, nombre, primera, lista, elegido) => `<label for="${id}">${nombre}<select id="${id}" name="${id}"><option value="">${primera}</option>${opciones(lista, elegido)}</select></label>`;
    const tarjetas = lista => lista.map(x => V.lugar(x, datos)).join('');
    let filas = '';
    if (departamento && !provincia) filas = tarjetas(enDep);
    else if (provincia && !enProv.length) filas = `<p class="donde">En esa provincia no hay ninguno en la lista. Estos son los del departamento.</p>${tarjetas(enDep)}`;
    else if (distrito && enDist.length) filas = `<h2>En tu distrito</h2>${tarjetas(enDist)}${resto.length ? `<h2>En el resto de la provincia</h2>${tarjetas(resto)}` : ''}`;
    else if (distrito) filas = `<p class="donde">En ese distrito no hay ninguno en la lista. Estos son los de la provincia.</p>${tarjetas(enProv)}`;
    else filas = tarjetas(enProv);
    return `<form class="entrada" id="f-hospitales" novalidate>
        ${campo('h-departamento', 'Tu departamento', 'Elige', departamentos.map(d => [d, d]), departamento)}
        ${departamento ? campo('h-provincia', 'Provincia', 'Todas', provincias.map(x => [x, x]), provincia) : ''}
        ${provincia ? campo('h-distrito', 'Distrito', 'Todos', delProv.map(d => [d[0], d[3]]), distrito) : ''}
      </form>
      ${filas}`;
  }

  function vistaHospitales() {
    pedirCamas();
    const datos = datosCamas();
    const conGps = typeof ubicacion === 'object' && ubicacion !== null;
    return `<header class="titular">${atras()}<h1>Centros de atención y unidades de dengue</h1><p>Con señal de alarma, ve al más cercano. No esperes.</p></header>
      ${conGps ? '' : boton('cerca-de-mi', ubicacion === 'buscando' ? 'Buscando dónde estás…' : 'Usar mi ubicación (GPS)', 'principal')}
      ${ubicacion === 'sin-permiso' ? '<p class="error" role="alert">No diste permiso para ver tu ubicación. Elige tu departamento.</p>' : ''}
      ${ubicacion === 'error' ? '<p class="error" role="alert">No se pudo saber dónde estás. Elige tu departamento.</p>' : ''}
      <p class="nota">Tu ubicación no se guarda ni se envía. «Cómo llegar» abre Google Maps, que es de otra empresa y puede ver dónde estás.</p>
      ${notaCamas(datos)}
      ${conGps ? listaPorUbicacion(datos) : listaPorLugar(datos)}
      <a class="boton" href="tel:106">Llamar al SAMU 106</a>
      <p class="nota">Hay hospitales del Minsa, de gobiernos regionales y de EsSalud, y centros con unidad de dengue. No hay clínicas privadas. Puede faltar alguno.</p>
      <p class="nota">El centro de salud Castilla (Piura) no está: el registro de Susalud lo da de baja.</p>
      <p class="nota">Datos: registro de Susalud al ${L.fechaDMA(H.registro)} y lista de unidades de dengue del Minsa al ${L.fechaDMA(H.tablero)}. No hemos probado los teléfonos.</p>
      <p class="nota">Límites de distritos: IGN, publicados por OCHA (CC BY-IGO).</p>`;
  }

  const repintarHospitales = () => { if (capa.hidden && vistaActual() === 'hospitales') pintarEnSitio(); };
  function pedirLimites() {
    if (!limites) limites = fetch('limites.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(() => { limites = null; return null; });
    return limites;
  }
  function buscarUbicacion() {
    const listo = valor => { ubicacion = valor; repintarHospitales(); };
    mapaAbierto = false;
    if (!navigator.geolocation) return listo('error');
    listo('buscando');
    const bajando = pedirLimites();
    navigator.geolocation.getCurrentPosition(p => {
      if (ubicacion !== 'buscando') return; // ya eligió a mano
      const aqui = { lat: p.coords.latitude, lon: p.coords.longitude, margen: p.coords.accuracy, distrito: null };
      listo(aqui);
      bajando.then(datos => {
        if (!datos || ubicacion !== aqui) return;
        aqui.distrito = window.Ubicacion.distritoDe(aqui.lat, aqui.lon, datos);
        repintarHospitales();
      });
    }, e => { if (ubicacion === 'buscando') listo(e.code === 1 ? 'sin-permiso' : 'error'); },
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  }

  /* Consejos contra el mosquito, con lo que escribió el epidemiólogo en palabras simples. */
  const MOSQUITO = '<p><strong>Cada 3 días</strong></p><ul><li>Floreros y bebederos: bota el agua, refriega por dentro y vuelve a llenar.</li></ul><p><strong>Cada semana</strong></p><ul><li>Vacía los baldes y refriega por dentro las paredes antes de volver a llenarlos.</li><li>Bota esa agua en tierra seca, donde no se junte.</li><li>El mosquito pega sus huevos en las paredes: cambiar solo el agua no los quita.</li><li>Tapa bien los tanques con agua.</li><li>Bota o voltea lo que no sirve y puede juntar agua.</li><li>Limpia el patio y las canaletas.</li><li>Si usas lejía para limpiar, nunca la mezcles con otros productos.</li></ul><p><strong>Si alguien tiene dengue</strong></p><ul><li>Que no lo piquen en toda la enfermedad.</li><li>Él y su familia: repelente autorizado como dice el envase, ropa que cubra y mosquitero, también al descansar de día.</li></ul><a class="boton" href="laminas">Ver las láminas para imprimir</a>';

  function vistaInformacion() {
    const tema = (titulo, cuerpo) => `<details class="bloque"><summary>${titulo}</summary>${cuerpo}</details>`;
    return `<header class="titular">${atras()}<h1>Ayuda e información</h1></header>
      <h2>Dónde atenderte</h2>
      ${hospitalesCerca(' principal')}
      <a class="boton" href="#hospitales">Centros de atención y unidades de dengue</a>
      <a class="boton" href="${mapa('centro de salud cerca de mí')}" ${AFUERA}>Sin señal de alarma: centros de salud cerca</a>
      <a class="boton" href="tel:106">Llamar al SAMU 106</a>
      <a class="boton" href="tel:113">Orientación: Línea 113 del Minsa</a>
      <p class="nota">Los mapas se abren en Google Maps, que usa tu ubicación. La app no la guarda ni la envía.</p>
      ${camasMinsa()}
      <h2>Para saber</h2>
      ${tema('Cómo avanza el dengue', '<p>Primero hay fiebre. Cuando baja la fiebre vienen los días de más peligro. Después viene la recuperación. Que baje la fiebre no quiere decir que ya pasó: es cuando más hay que cuidarse.</p>')}
      ${tema('Señales de alarma', `<ul>${L.SIGNOS.map(s => `<li>${s.nombre}</li>`).join('')}</ul><p>Con una sola, ve al hospital. No esperes a que confirmen que es dengue.</p>`)}
      ${tema('Líquidos y reposo', '<p>Mejor toma suero oral, la cantidad que te diga tu médico. Si tienes azúcar alta (diabetes), presión alta, mal del corazón o de los riñones, o estás embarazada, pregunta antes qué y cuánto tomar. Descansa y anota cada vez que orines.</p>')}
      ${tema('Remedios que no debes tomar', '<p>No tomes antiinflamatorios (aspirina, ibuprofeno, naproxeno, diclofenaco, ketorolaco, meloxicam) ni corticoides (prednisona, dexametasona). Metamizol solo si un médico te revisa. No tomes remedios por tu cuenta.</p>')}
      ${tema('Que no piquen los mosquitos', MOSQUITO)}
      ${tema('Leptospirosis', '<p>Se parece al dengue y se contagia por agua o barro con orina de animales, sobre todo ratas y ratones.</p><a class="boton" href="#lepto">Responder 5 preguntas</a>')}
      <p class="nota">Falta que un médico apruebe esta información.</p>`;
  }

  /* ---------- Reporte anónimo (hoy solo en staging: ver reporte.js) ---------- */
  let avisoReporte = '';
  let lugarReporte = { departamento: '', distrito: '' };
  function vistaReporte() {
    if (!R.ACTIVO) return vistaMas();
    const cabeza = `<header class="titular">${atras()}<h1>Reporte anónimo</h1><p>Ayuda a ver dónde hay más dengue. Es opcional.</p></header>
      ${R.PRUEBA ? '<div class="bloque ambar"><p><strong>Esto es una prueba.</strong></p><p>Usa datos inventados. Cualquiera con la dirección de esta página puede ver lo que llega.</p></div><a class="boton" href="reportes.html">Ver lo que llegó</a>' : ''}`;
    if (estado.ejemplo) return `${cabeza}<div class="bloque"><p>Con los datos de ejemplo no se envía nada.</p></div>`;
    const d = R.armar(estado, lugarReporte.distrito, Date.now());
    /* Uno por paciente y por semana. */
    if ((leer(CLAVE_REPORTE) || {})[estado.id] === d.semana) return `${cabeza}<div class="bloque"><p>Ya enviaste el reporte de ${esc(nombreDe(estado))} de esta semana.</p></div>`;
    if (!d.edad || !d.dia) return `${cabeza}<div class="bloque ambar"><p>Faltan la edad o la fecha en que empezaron los síntomas.</p><a class="boton" href="#ficha">Completar la ficha</a></div>`;
    return `${cabeza}<div class="bloque"><h3>Se envía solo esto</h3><ul>
        <li>Departamento y distrito</li><li>Semana: ${d.semana}</li><li>Edad: ${d.edad} años</li><li>Día de enfermedad: ${d.dia}</li><li>Signo de alarma: ${d.alarma ? 'sí' : 'no'}</li></ul>
        <p class="nota">No se envían tu nombre, DNI, teléfono ni ubicación. La app no guarda tu dirección de internet con el reporte.</p></div>
      <form id="f-reporte" data-paciente="${estado.id}" class="entrada" novalidate>
        ${campoLugar()}
        <input class="oculto" name="web" tabindex="-1" autocomplete="off" aria-hidden="true">
        <div class="bloque"><h3>Antes de enviar</h3>
          <p>Sirve para contar en qué distritos hay más dengue. Si no lo envías, la app funciona igual.</p>
          <p${R.RESPONSABLE ? ' data-sin-traducir' : ''}>${esc(quienRecibe())}</p>
          <p>Se guarda fuera del Perú. Como no lleva tu nombre, después no se puede buscar ni borrar.</p>
          <p>Para frenar envíos repetidos, se guarda una marca de tu conexión que sirve solo por ese día.</p>
          ${R.VERIFICADOR ? '<p>Un verificador de Cloudflare revisa que eres una persona. Para eso mira datos de tu navegador.</p>' : ''}
          <p class="nota">Texto en borrador. Falta revisarlo con un especialista.</p></div>
        <label class="casilla" for="x-acepto"><input type="checkbox" id="x-acepto" name="x-acepto">Acepto enviar estos datos</label>
        <div id="verificador"></div>
        <p class="error" role="alert">${esc(avisoReporte)}</p><button class="principal">Enviar reporte anónimo</button></form>`;
  }

  const quienRecibe = () => R.RESPONSABLE ? `Los datos los recibe ${R.RESPONSABLE}, correo ${R.CORREO}.` : 'Es una prueba: todavía no está definido quién recibe los datos.';

  /* El lugar se elige de la lista oficial: no hay texto libre. */
  function campoLugar() {
    const op = (valor, texto, elegido) => `<option value="${esc(valor)}"${valor === elegido ? ' selected' : ''} data-sin-traducir>${esc(texto)}</option>`;
    const delDep = distritos().filter(x => x[1] === lugarReporte.departamento);
    const provincias = unicos(delDep.map(x => x[2]));
    return `<label for="x-departamento">Departamento<select id="x-departamento" name="x-departamento"><option value="">Elige</option>${unicos(distritos().map(x => x[1])).map(x => op(x, x, lugarReporte.departamento)).join('')}</select></label>
      ${delDep.length ? `<label for="x-distrito">Distrito<select id="x-distrito" name="x-distrito"><option value="">Elige</option>${provincias.map(p => `<optgroup label="${esc(p)}" data-sin-traducir>${delDep.filter(x => x[2] === p).map(x => op(x[0], x[3], lugarReporte.distrito)).join('')}</optgroup>`).join('')}</select></label>` : ''}`;
  }

  /* El verificador se descarga solo al abrir esta pantalla. Cada respuesta suya
     sirve para un envío. */
  let verificado = '', cargandoVerificador = null;
  function ponerVerificador() {
    const caja = document.getElementById('verificador');
    if (!caja || !R.VERIFICADOR || caja.childElementCount) return;
    verificado = '';
    cargandoVerificador = cargandoVerificador || new Promise((listo, falla) => {
      const s = document.createElement('script');
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      s.onload = listo;
      s.onerror = () => { cargandoVerificador = null; s.remove(); falla(); };
      document.head.appendChild(s);
    });
    cargandoVerificador.then(() => {
      if (!caja.isConnected || caja.childElementCount || !window.turnstile) return;
      window.turnstile.render(caja, {
        sitekey: R.VERIFICADOR, appearance: 'interaction-only',
        callback: t => { verificado = t; }, 'expired-callback': () => { verificado = ''; }, 'error-callback': () => { verificado = ''; }
      });
    }).catch(() => {});
  }

  async function enviarReporte(form) {
    if (!R.ACTIVO || estado.ejemplo) return;
    const datos = R.armar(estado, lugarReporte.distrito, Date.now());
    const error = form.querySelector('.error');
    if (!datos.distrito) { error.textContent = 'Elige el departamento y el distrito.'; return; }
    if (!form.querySelector('#x-acepto').checked) { error.textContent = 'Marca que aceptas enviar estos datos.'; return; }
    if (R.VERIFICADOR && !verificado) { ponerVerificador(); error.textContent = navigator.onLine === false ? 'No hay conexión. Inténtalo de nuevo.' : 'Todavía se está comprobando el envío. Espera un momento y toca otra vez.'; return; }
    const id = estado.id, enviar = form.querySelector('button.principal');
    enviar.disabled = true;
    try {
      const trampa = form.elements.web.value;
      const envio = { ...datos, ...(verificado ? { v: verificado } : {}), ...(trampa ? { web: trampa } : {}) };
      verificado = '';
      await C.pedir('POST', 'api/reportes', envio);
      escribir(CLAVE_REPORTE, { ...(leer(CLAVE_REPORTE) || {}), [id]: datos.semana });
      avisoReporte = '';
      limpiarBorrador(id + ':f-reporte');
      brindis('Reporte enviado. Gracias.');
      if (vistaActual() === 'reporte') pintarEnSitio();
    } catch (e) {
      enviar.disabled = false;
      const caja = document.getElementById('verificador');
      if (window.turnstile && caja && caja.childElementCount) window.turnstile.reset(caja);
      error.textContent = e.sinRed ? 'No hay conexión. Inténtalo de nuevo.' : e.estado === 429 ? 'Hoy ya se enviaron muchos reportes desde tu conexión. Prueba mañana.' : 'No se pudo enviar el reporte.';
    }
  }

  function vistaLepto() {
    const e = estado.ficha.exposicion || {};
    return `<header class="titular">${atras()}<h1>¿Podría ser leptospirosis?</h1><p>Es para avisar a tu médico. No dice si la tienes o no.</p></header>
      <form id="f-lepto" data-paciente="${estado.id}" class="entrada" novalidate>
        ${L.PREGUNTAS_LEPTO.map(q => `<fieldset><legend>${q.pregunta}</legend>${fichas('e-' + q.id, [['si', 'Sí'], ['no', 'No']], e[q.id])}</fieldset>`).join('')}
        <p class="error" role="alert"></p><button class="principal">Guardar respuestas</button></form>
      ${estado.ficha.exposicion ? `<div class="bloque${L.ictericia(e) ? ' rojo' : L.PREGUNTAS_LEPTO.some(q => e[q.id] === 'si') ? ' ambar' : ''}"><p>${esc(L.lineaLepto(e))}</p>
        <p>${L.ictericia(e) ? '<strong>Piel u ojos amarillos: ve al hospital ahora.</strong>' : L.exposicionLepto(e) ? 'Si tienes fiebre, ve hoy mismo a un centro de salud para que revisen si es leptospirosis u otra cosa, como malaria. Solo se sabe con análisis.'
          : L.PREGUNTAS_LEPTO.some(q => e[q.id] === 'si') ? 'Cuéntale pronto a tu médico o ve a un centro de salud.'
          : 'Si pasa algo de esto, responde otra vez y cuéntale a tu médico.'}</p>${L.ictericia(e) ? '' : '<p><strong>Ve al hospital ya</strong> <span>si te cuesta respirar, orinas mucho menos, sangras, estás confundido o se te pone amarilla la piel.</span></p>'}${L.ictericia(e) ? verHospitales() : ''}</div>` : ''}
      <p class="nota">Falta que un médico apruebe esto.</p>`;
  }

  /* ---------- Dictar o escribir ---------- */
  let dictado = null; // lo entendido, a la espera de confirmación
  let textoDictado = '';
  /* En el iPhone, la app abierta desde su ícono no tiene dictado (fallo 225298 de WebKit). */
  const Voz = navigator.standalone === true ? null : window.SpeechRecognition || window.webkitSpeechRecognition;
  const TECLADO = 'Para dictar, toca el cuadro y luego el micrófono de tu teclado.';
  /* Qué decir según cómo terminó el dictado. */
  const FIN_DICTADO = {
    listo: 'Listo. Revisa lo escrito y toca Revisar.',
    nada: 'No te escuché. Toca Hablar otra vez o usa el micrófono de tu teclado.',
    'no-speech': 'No te escuché. Toca Hablar otra vez o usa el micrófono de tu teclado.',
    mudo: 'El dictado no responde en este celular. Toca el cuadro y usa el micrófono de tu teclado.',
    'not-allowed': 'No hay permiso para usar el micrófono. Toca el cuadro y usa el micrófono de tu teclado.',
    'service-not-allowed': 'Este celular no deja dictar desde la app. Toca el cuadro y usa el micrófono de tu teclado.',
    network: 'El dictado necesita internet. Escribe o usa el micrófono de tu teclado.',
    otro: 'No se pudo escuchar. Toca el cuadro y usa el micrófono de tu teclado.'
  };
  const ESTADO_DICTADO = { abriendo: 'Abriendo el micrófono…', escuchando: 'Escuchando… habla ahora.' };
  let estadoDictado = ''; // lo que se dice debajo del botón
  let antesDeDictar = '';
  const cajaDictado = () => document.getElementById('t-dictado');
  function avisoDictado(texto, mal) {
    estadoDictado = texto;
    const p = app.querySelector('#estado-dictado');
    if (p) { p.textContent = texto; p.className = mal ? 'error' : 'nota'; }
    const b = app.querySelector('[data-accion="hablar"]');
    if (b) b.textContent = dictador.activo() ? 'Detener' : 'Hablar';
  }
  const dictador = Voz && Habla.crearDictado(Voz, {
    alEstado: e => avisoDictado(ESTADO_DICTADO[e]),
    alTexto: t => {
      const c = cajaDictado();
      if (!c) return;
      textoDictado = [antesDeDictar, t].filter(Boolean).join(', ');
      c.value = textoDictado;
      olvidarEntendido(c);
    },
    alFin: motivo => {
      avisoDictado(FIN_DICTADO[motivo] || FIN_DICTADO.otro, motivo !== 'listo');
      const c = cajaDictado();
      if (c && motivo !== 'listo') c.focus();
    }
  });
  function vistaDictar() {
    const d = dictado && dictado.paciente === estado.id ? dictado : null;
    const signos = d && d.alarmas.length ? `<div class="bloque rojo" role="alert"><h2>Mencionaste una señal de alarma</h2>
        <p>${d.alarmas.map(a => esc(L.nombreSigno(a))).join(', ')}. No se anota solo.</p>
        <p><strong>Si pasa eso, ve al hospital sin esperar.</strong></p>
        <div class="columna">${boton('elegir-signo', 'Sí, hay esa señal', 'peligro lleno')}${boton('ver-hospitales', 'Ver hospitales y unidades de dengue')}</div></div>` : '';
    const duda = d ? dudaDictado(d.items) : null;
    const pideFiebre = d ? registrosDictados(d.items, Date.now()).some(r => r.temp != null && !r.fiebre) : false;
    const { evitar, metamizol } = d ? d.remedios : { evitar: [], metamizol: false };
    const remedios = (evitar.length ? `<div class="bloque rojo" role="alert"><h2>Mencionaste un remedio</h2><p>Entendí ${esc(evitar.join(', '))}. Con dengue no se deben tomar antiinflamatorios ni corticoides. Habla hoy con tu médico.</p><p class="nota">No se anota solo. Si lo tomas, ponlo en Datos del paciente.</p></div>` : '')
      + (metamizol ? `<div class="bloque rojo" role="alert"><h2>Pregunta antes de tomar metamizol</h2><p>Entendí metamizol (dipirona). Con dengue no se pone en inyección, y las pastillas solo si un médico te revisa.</p><p class="nota">Falta que un médico apruebe esto. Fuente: NTS 211 del Minsa.</p></div>` : '');
    return `${barraAlta('Dictar o escribir')}
      <form id="f-dictar" class="entrada" novalidate>
        <label for="t-dictado">Cuenta lo que quieres anotar<textarea id="t-dictado" name="t-dictado" rows="4" placeholder="Temperatura 38 y medio, tomé dos vasos, oriné 300">${esc(textoDictado)}</textarea></label>
        ${I.actual() === 'en' ? '<p class="nota">Por ahora solo entiende español.</p>' : ''}
        ${Voz ? (dictador.activo() ? boton('hablar', 'Detener') : boton('hablar', 'Hablar'))
          + `<p id="estado-dictado" class="nota" role="status">${estadoDictado}</p><p class="nota">Lo que hablas lo entiende tu navegador y puede salir del celular.</p><p class="nota">${TECLADO}</p>` : `<p><strong>${TECLADO}</strong></p>`}
        <p class="error" role="alert"></p><button class="principal">Revisar</button></form>
      ${signos}
      ${remedios}
      ${d ? (d.items.length ? `<h2>Esto entendí</h2><form id="f-confirmar" class="entrada" novalidate>
          <div class="lista">${d.items.map((x, i) => `<label class="renglon casilla" for="d-${i}"><span>${esc(x.etiqueta)}</span><input type="checkbox" id="d-${i}" name="d-${i}" checked></label>`).join('')}</div>
          ${pideFiebre ? `<fieldset><legend>¿Tienes fiebre?</legend>${fichas('d-fiebre', [['si', 'Sí'], ['no', 'No']])}</fieldset>` : ''}
          ${duda ? `<div class="bloque ambar" role="alert"><p>${esc(L.avisoFiebre(duda))}</p><p>Desmarca lo que esté mal.</p></div>` : ''}
          <p class="error" role="alert"></p><button class="principal">Guardar lo marcado</button></form>`
      : remedios ? '' : '<p>No entendí ningún dato. Prueba como en el ejemplo o usa los botones de Hoy.</p>') : ''}
      ${d && d.omitido ? '<p class="nota" role="status">Hay algo que no propongo porque no quedó claro. Anótalo con los botones de Hoy.</p>' : ''}`;
  }

  /* Lo dictado sobre fiebre y signos vitales, junto por el momento en que pasó
     («hace 2 horas» va en un registro aparte de lo de ahora). */
  function registrosDictados(items, ahora) {
    const grupos = new Map();
    for (const x of items) {
      if (x.lista !== 'registros') continue;
      const ts = ahora - (x.hace || 0) * 60000;
      grupos.set(ts, Object.assign(grupos.get(ts) || { ts }, x.datos));
    }
    const registros = [...grupos.values()];
    /* «Tengo fiebre, 39 hace 2 horas»: a la temperatura alta de antes no se le
       vuelve a preguntar por la fiebre. */
    if (registros.some(r => r.fiebre === 'si')) for (const r of registros) if (!r.fiebre && L.fiebreDudosa(r, [])) r.fiebre = 'si';
    return registros;
  }

  /* Lo que se dictó sobre la fiebre no coincide: se avisa antes de guardar. */
  function dudaDictado(items) {
    return registrosDictados(items, Date.now()).map(r => L.fiebreDudosa(r, estado.registros)).find(Boolean) || null;
  }

  /* Si el texto cambia, lo entendido antes ya no vale. */
  function olvidarEntendido(caja) {
    if (!dictado) return;
    dictado = null;
    const f = caja.closest('form');
    while (f.nextSibling) f.nextSibling.remove();
  }
  function escuchar() {
    if (!dictador) return;
    if (!dictador.activo()) {
      callar();
      const c = cajaDictado();
      antesDeDictar = c ? c.value.trim() : '';
    }
    dictador.empezar('es-PE');
    if (dictador.activo()) avisoDictado(estadoDictado);
  }
  function dejarDeDictar() {
    if (dictador) dictador.cancelar();
    estadoDictado = '';
  }

  /* ---------- Hoy ---------- */
  const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'set', 'oct', 'nov', 'dic'];
  const fechaHoy = () => { const h = new Date(); return `${DIAS[h.getDay()]} ${h.getDate()} ${MESES[h.getMonth()]}`; };
  /* La segunda línea del titular, según lo anotado hoy sobre la fiebre. */
  const TITULARES = { falta: '¿Tienes fiebre?', con_fiebre: 'Tienes fiebre.', revisar: 'Revisa la temperatura.', bajo: 'Sin fiebre ahora.', despues: 'Sin fiebre hoy.', sin_fiebre: 'Sin fiebre hoy.' };

  function ronda(hash, dibujo, nombre, valor, cuandoFue, aviso, unidad) {
    return `<a class="ronda${aviso ? ' aviso' : ''}" href="#${hash}"><i>${icono(dibujo)}</i><b>${valor || 'Anotar'}</b><span>${nombre}</span>${unidad ? `<small>${unidad}</small>` : ''}${cuandoFue ? `<small>${cuandoFue}</small>` : ''}</a>`;
  }

  /* Los avisos que mandan al hospital sin una señal marcada, también para los otros pacientes. */
  function pideHospital(p, ahora) {
    const orina = L.avisoOrina(p, ahora);
    return (!!orina && orina.tipo === 'cero' && orina.confirmado) || L.ictericia((p.ficha || {}).exposicion) || L.avisosGraves(p, ahora).length > 0
      || P.avisos(p, ahora).some(x => x.nivel === 'rojo') || P.anteriores(p, ahora).length > 0;
  }

  /* Guía del día: dice qué se anotó hoy y qué falta. No pone frecuencias. */
  function loDeHoy(control, liquidos, proximo, ahora) {
    const hoy = L.fechaLocal(ahora);
    const temps = (estado.registros || []).filter(x => L.fechaLocal(x.ts) === hoy && (x.temp != null || x.fiebre)).length;
    const veces = n => n ? `Anotado ${n} ${n === 1 ? 'vez' : 'veces'}` : 'Falta anotar';
    const filas = [
      [control === 'todo_no', 'Señales de alarma', control === 'todo_no' ? 'Revisadas hoy' : control === 'dudas' ? 'Revisadas con dudas' : 'Falta revisar', 'empezar-control'],
      [temps > 0, 'Temperatura', veces(temps), '#anotar-temp'],
      [orinasDeHoy() > 0, 'Orina', veces(orinasDeHoy()), '#anotar-orina'],
      [liquidos > 0, 'Líquidos', liquidos ? `${miles(liquidos)} mL` : 'Falta anotar', '#anotar-liquido']
    ];
    if (proximo === hoy) filas.push([false, 'Control médico', 'Toca hoy', '#resumen']);
    const dentro = ([ok, titulo, detalle]) => `<span><strong>${ok ? '✓ ' : ''}${titulo}</strong><small>${detalle}</small></span>${icono('seguir')}`;
    return `<h2>Lo de hoy</h2><div class="lista">${filas.map(x => x[3][0] === '#'
      ? `<a class="renglon" href="${x[3]}">${dentro(x)}</a>`
      : `<button type="button" class="renglon" data-accion="${x[3]}">${dentro(x)}</button>`).join('')}</div>`;
  }

  function vistaHoy() {
    const ahora = Date.now();
    const f = estado.ficha;
    const s = L.estadoHoy(estado, ahora);
    const dia = L.diaEnfermedad(f.inicio, ahora);
    const temp = ultimo(estado.registros, r => r.temp != null || r.fiebre);
    const tempDudosa = !!temp && !!L.fiebreDudosa(temp, estado.registros);
    const ori = ultimo(estado.orina);
    const flujo = ori && L.flujoUrinario(ori.ml, f.peso, ori.horas);
    const riesgo = L.motivosRiesgo(f);
    /* También cuentan los remedios anotados con su hora. */
    const tomados = [f.medicamentos, ...P.remediosDelDia(estado, ahora).lista.map(x => x.nombre)].join(', ');
    const meds = L.medicamentosAEvitar(tomados);
    const orina = L.avisoOrina(estado, ahora);
    const orinaAlerta = !!orina && orina.tipo !== 'sin_anotar';
    const liq = L.liquidosDelDia(estado, ahora);
    const alarma = s.control.tipo === 'alarma';
    /* Avisos que mandan al hospital aunque no haya una señal marcada. */
    const sinOrina = !!orina && orina.tipo === 'cero' && orina.confirmado;
    const amarillo = L.ictericia(f.exposicion);
    /* Presión, llenado, orina rojiza o transaminasas de las últimas 24 horas. */
    const graves = L.avisosGraves(estado, ahora);
    const prov = P.avisos(estado, ahora);
    const antes = P.anteriores(estado, ahora);
    const fase = alarma ? null : P.fase(estado, ahora);
    const porDato = graves.length > 0 || prov.some(a => a.nivel === 'rojo') || antes.length > 0;
    const urgente = !alarma && (sinOrina || amarillo || porDato);

    let h = libro.pacientes.filter(p => p !== estado && (L.senales(p).length || pideHospital(p, ahora))).map(p =>
      `<div class="bloque rojo"><h2>${esc(nombreDe(p))} ${L.senales(p).length ? 'tiene una señal de alarma anotada' : 'tiene un dato para ir al hospital'}</h2>${boton('activar', 'Ver ahora', 'peligro', p.id)}</div>`).join('');
    const segunda = alarma || urgente ? '<em>Ve al hospital.</em>' : `<em>${!alarma && fase && fase.tipo === 'una_lectura' && (s.fiebre.tipo === 'bajo' || s.fiebre.tipo === 'despues') ? 'Sigue vigilando.' : TITULARES[s.fiebre.tipo]}</em>`;
    /* Mientras la app no sabe si la fiebre bajó, el titular tampoco lo dice. */
    const sinConfirmar = !!fase && fase.tipo === 'una_lectura' && (s.fiebre.tipo === 'bajo' || s.fiebre.tipo === 'despues');
    const sub = urgente ? (porDato ? 'Por un dato que anotaste. No esperes tu cita.' : 'No esperes tu cita.')
      : !alarma && sinConfirmar ? 'Vuelve a medir más tarde.'
      : !alarma && s.fiebre.tipo === 'bajo' ? 'Todavía no pasó: ahora hay que cuidarse más.' : s.detalle;
    const revisar = s.fiebre.tipo === 'revisar';
    const curva = V.curva(estado, ahora);
    h += `<header class="titular hoy${alarma || urgente ? ' roja' : ''}">${marca(fechaHoy())}<h1>${dia >= 1 ? `Día ${dia}` : 'Hoy'}<br>${segunda}</h1><p>${esc(sub)}</p></header>`;
    const revisado = s.control.tipo === 'todo_no';
    const acciones = (s.nivel === 'rojo' ? boton('ver-alarma', 'Ver qué hacer', 'cta peligro lleno')
      : boton('empezar-control', revisado ? 'Revisar otra vez' : 'Revisar señales de alarma', 'cta principal'))
      + boton('elegir-signo', 'Tengo una señal de alarma', 'signo-alarma');
    /* Los botones de alarma van pegados al titular. Si un dato ya manda al
       hospital, van después de los avisos, para no taparlos. */
    if (!urgente) h += acciones;
    if (urgente && porDato && !sinOrina && !amarillo) h += verHospitales();
    h += bajoFranja();
    h += graves.map(a => `<div class="bloque rojo" role="alert"><h3>${esc(a.titulo)}</h3><p>${esc(a.texto)}</p><p class="nota">Falta que un médico apruebe esto. Fuente: ${esc(a.fuente)}.</p></div>`).join('');
    h += prov.map(a => `<div class="bloque ${a.nivel}"><h3>${esc(a.titulo)}</h3><p>${esc(a.texto)}</p><p class="nota">Falta que un médico apruebe esto. Fuente: ${esc(a.fuente)}.</p></div>`).join('');
    if (antes.length) {
      /* Ya anotó que lo vieron, pero faltan las preguntas: antes[0] es lo más nuevo. */
      const atendido = (estado.atenciones || []).some(a => a.atendido === 'si' && a.ts >= antes[0].ts && L.yaPaso(a, ahora));
      h += `<div class="bloque rojo" role="alert"><h3>Antes anotaste algo grave</h3><ul>${antes.map(a => `<li>${esc(a.texto)} · ${cuando(a.ts)}</li>`).join('')}</ul><p>${atendido ? 'Anotaste que te vieron. Para quitar este aviso, responde otra vez las ocho preguntas.' : 'Aunque ahora estés mejor, ve al hospital si todavía no te vio un médico.'}</p><p class="nota">Falta que un médico apruebe esto.</p>${atendido ? boton('empezar-control', 'Responder las preguntas') : '<a class="boton" href="#anotar-atencion">Ya me vio un médico</a>'}</div>`;
    }
    if (fase) h += bloqueFase(fase);
    /* La temperatura y lo marcado no coinciden: se pide revisar, sin tranquilizar. */
    if (revisar) h += `<div class="bloque ambar">${alarma || urgente ? `<h3>Revisa la temperatura</h3><p>${esc(L.avisoFiebre(s.fiebre))}</p>` : '<p>Si te sientes mal, ve al hospital sin esperar.</p>'}<p class="nota">Falta que un médico apruebe esto.</p><a class="boton" href="#anotar-temp">Anotar de nuevo</a></div>`;
    if (!(dia >= 1)) h += `<div class="bloque ambar"><p>Falta el día en que empezaste a sentirte mal.</p><a class="boton" href="#ficha">Completar la ficha</a></div>`;
    else if (dia > 10) h += `<p class="nota">La app llega hasta el día 10. Habla con tu médico.</p>`;

    /* Los avisos van antes de la curva, para que no queden escondidos. */
    if (amarillo) h += `<div class="bloque rojo" role="alert"><h3>Anotaste piel u ojos amarillos</h3><p>Ve al hospital ahora.</p><p class="nota">Falta que un médico apruebe esto.</p>${verHospitales()}</div>`;
    if (meds.length) h += `<div class="bloque rojo"><h3>Revisa tus medicamentos hoy</h3><p>Anotaste ${esc(meds.join(', '))}. Con dengue no se deben tomar antiinflamatorios ni corticoides. Habla hoy con tu médico.</p><p>${L.NO_DEJAR_REMEDIO}</p></div>`;
    if (L.mencionaMetamizol(tomados)) h += `<div class="bloque rojo"><h3>Pregunta antes de tomar metamizol</h3><p>Anotaste metamizol (dipirona). Con dengue no se pone en inyección, y las pastillas solo si un médico te revisa.</p><p class="nota">Falta que un médico apruebe esto. Fuente: NTS 211 del Minsa.</p></div>`;
    if (orinaAlerta) h += `<div class="bloque ${sinOrina ? 'rojo' : 'ambar'}"${sinOrina ? ' role="alert"' : ''}>${orina.tipo === 'cero'
      ? `<h3>Anotaste 0 mL de orina</h3><p>${orina.confirmado ? 'Llevas 6 horas o más sin orinar. Ve al hospital ahora.' : 'Si no has orinado en 6 horas o más, ve al hospital ahora.'}</p>`
      : orina.tipo === 'atraso'
      ? `<h3>Van ${orina.horas} h desde la última orina anotada</h3><p>¿Has orinado? Si orinaste, anótalo. Si no has orinado en 6 horas o más, ve al hospital ahora.</p>`
      : orina.tipo === 'nose'
      ? `<h3>No se sabe si orinó</h3><p>Fíjate la próxima vez que orine y anótalo. Si pasan 6 horas sin orinar, ve al hospital ahora.</p>`
      : `<h3>Pasaron ${orina.horas} h entre una orina y otra</h3><p>Si no orinaste en todo ese tiempo, ve al hospital ahora.</p>`}
      <p class="nota">Falta que un médico apruebe esto. Fuente: NTS 211 del Minsa.</p>${sinOrina ? verHospitales() : orina.tipo === 'atraso' ? '<a class="boton" href="#anotar-orina">Anotar orina</a>' : ''}</div>`;
    else if (orina) h += `<div class="bloque"><h3>Todavía no anotaste ninguna orina</h3><p>Si llevas 6 horas o más sin orinar, ve al hospital ahora.</p></div>`;
    const aclara = L.aclaraLaSangre(f);
    if (riesgo.length) h += `<div class="bloque ${aclara ? 'rojo' : 'ambar'}"><h3>${aclara ? 'Que te vea un médico hoy' : 'Ve a un centro de salud'}</h3><p>Anotaste: ${esc(riesgo.join(', '))}. Por eso te deben ver y vigilar en un centro de salud, aunque no tengas señales de alarma.</p>${aclara ? '<p>Con un remedio que aclara la sangre no esperes: ve hoy. No lo dejes ni lo cambies sin que te lo diga un médico.</p>' : ''}<p class="nota">Falta que un médico apruebe esto. Fuente: NTS 211 del Minsa${aclara ? ', guía de la OPS y un médico que revisó la app' : ' y guía de la OPS'}.</p></div>`;

    h += `<div class="tira">${curva}</div>`;
    /* Días 3 a 7: se explica por qué hay que seguir vigilando. */
    const vigilar = !alarma && dia >= 3 && dia <= 7;

    h += s.control.tipo === 'dudas' ? `<div class="bloque ambar"><p>${esc(L.lineaControl(s.control))}</p></div>`
      : `<p class="control">${esc(L.lineaControl(s.control))}</p>`;
    if (revisado) h += `<p class="nota">Pueden aparecer después. Si te sientes peor, revisa otra vez o ve al hospital.</p>`;
    if (urgente) h += acciones;
    /* Donde no cabe bajo la curva (celular bajo o letra grande), la explicación va aquí. */
    if (dia != null && (!vigilar || fase)) h += `<p class="nota nota-cuidado">Días 3 al 7: más cuidado, sobre todo si baja la fiebre. No son fijos: vigila siempre.</p>`;
    if (vigilar && !fase) h += `<div class="bloque ambar"><h3>Día ${dia}: vigila aunque se vaya la fiebre</h3><p>Lo más peligroso suele empezar cuando baja la fiebre, entre el día 3 y el 7. Que se vaya la fiebre no quiere decir que ya pasó el peligro.</p><p class="nota">Falta que un médico apruebe esto. Fuente: NTS 211 del Minsa.</p></div>`;

    const proximo = L.proximoControl(estado, ahora);
    if (proximo && !alarma && !urgente) h += `<p class="control">${proximo === L.fechaLocal(ahora) ? 'Hoy te toca volver a control.' : `Próximo control: ${L.fechaDMA(proximo)}.`}</p>`;
    if (L.hayFuturas(estado, ahora)) h += `<p class="control">${L.AVISO_FUTURAS} <a href="#resumen">Ver lo anotado</a></p>`;
    if (avisosPerdidos()) h += `<p class="control">${APAGADOS_SOLOS} <a href="#recordatorios">Volver a activarlas</a></p>`;
    if (!alarma && !urgente) h += loDeHoy(s.control.tipo, liq.total, proximo, ahora);
    const vencida = L.citaVencida(estado, ahora);
    if (vencida && !alarma && !urgente) h += `<p class="control">Tu control era el ${L.fechaDMA(vencida)}. Si no fuiste, ve. <a href="#anotar-atencion">Anotar qué pasó</a></p>`;

    h += `<h2 class="que-anotar">¿Qué quieres anotar?</h2><div class="rondas">
      ${ronda('anotar-temp', 'temp', 'Temperatura', temp && (temp.temp != null ? `${temp.temp}°` : temp.fiebre === 'si' ? 'Con fiebre' : 'Sin fiebre'), temp && cuando(temp.ts), tempDudosa)}
      ${ronda('anotar-orina', 'orina', 'Orina', ori && (ori.nose ? 'No sé' : ori.ml == null ? 'Sin medir' : `${ori.ml} mL`), ori && cuando(ori.ts), orinaAlerta)}
      ${ronda('anotar-liquido', 'vaso', 'Líquidos', `${miles(liq.total)} mL`, 'hoy')}
      ${ronda('dictar', 'voz', 'o escribir', 'Dictar')}
    </div>
    <div class="lista">${enlaceFila('anotar-remedio', '¿Tomaste un remedio?', 'Anota cuál, cuánto y la hora')}${enlaceFila('anotar-otros', '¿Fuiste a un control?', 'Anota qué te dijeron, tu presión o tus análisis')}</div>`;
    if (ori && flujo == null && ori.ml != null && ori.horas && !f.peso) h += `<p class="nota">Falta tu peso (en Datos del paciente) para calcular la orina por hora.</p>`;

    h += `<div class="liquidos"><a href="#anotar-liquido" class="liq-dato"><span>Líquidos de hoy: <b>${miles(liq.total)} mL</b>${liq.meta ? ` <i>de ${miles(liq.meta)}</i>` : ''}</span>
        ${liq.meta ? `<span class="barra" aria-hidden="true"><span style="width:${Math.min(100, liq.total / liq.meta * 100)}%"></span></span>` : ''}
        ${liq.cumplida ? '<small>Llegaste a la meta que indicó tu médico.</small>' : ''}</a>
      ${boton('vaso', '+ 1 vaso<small>200 mL</small>', 'apilado', 200)}</div>`;
    h += `<div class="liquidos"><a href="#anotar-vomito" class="liq-dato"><span>Vómitos en 6 horas: <b>${L.vomitosRecientes(estado, ahora).seis}</b></span><small>Ver o borrar</small></a>
      ${boton('vomito', '+ 1 vómito<small>ahora</small>', 'apilado')}</div>`;
    const veces = orinasDeHoy();
    if (veces) h += `<p class="nota">Orina anotada hoy: ${veces} ${veces === 1 ? 'vez' : 'veces'}.</p>`;
    if (!(dia > 10)) h += `<p class="nota">Cuida a tu casa desde ya: mosquitero de día y de noche, repelente para ti y tu familia, y sin agua estancada.</p>`;

    if (estado.familia) h += '<a class="bloque vinculado" href="#familia">Compartiendo con tu familia</a>';
    if (cuidado()) h += cuidado().bloqueHoy();
    if (estado.vinculo) h += `<a class="bloque vinculado" href="#compartir">Compartiendo con ${esc(estado.vinculo.consultorio)}${estado.vinculo.pendiente ? ' · hay cambios sin enviar' : ''}</a>`;
    h += `<details class="bloque"><summary>Cuidados en casa</summary><ul>
      <li>Mejor toma suero oral, la cantidad que te diga tu médico.</li><li>El suero de sobre se prepara como dice el envase, sin añadirle nada. Lo que sobre se bota a las 24 horas.</li><li>Mientras estés despierto, revisa las señales de alarma cada 4 a 6 horas.</li><li>Tómate la temperatura 3 veces al día.</li><li>Anota lo que tomas, tu orina y tus remedios.</li><li>Que te vea un médico cada día.</li><li>Si tienes azúcar alta (diabetes), presión alta, mal del corazón o de los riñones, o estás embarazada, pregunta antes qué y cuánto tomar.</li><li>Descansa.</li><li>Paracetamol solo si tu médico te lo dijo.</li><li>Para la fiebre también ayudan los paños de agua tibia y la ropa delgada.</li>
      <li>No tomes antiinflamatorios (aspirina, ibuprofeno, naproxeno, diclofenaco, ketorolaco, meloxicam) ni corticoides (prednisona, dexametasona).</li><li>No tomes metamizol (dipirona) si un médico no te ha revisado.</li><li>${L.NO_DEJAR_REMEDIO}</li><li>Debes orinar al menos cada 6 horas. Si pasan 6 horas sin orinar, ve al hospital ahora.</li><li>Usa mosquitero, de día y de noche, y repelente; también tu familia.</li><li>Ve a tus citas de control.</li></ul>
      <p class="nota">Con una sola señal de alarma, ve al hospital ya. No esperes a que confirmen que es dengue.</p><p class="nota">Falta que un médico apruebe esto.</p></details>`;
    return h;
  }

  /* Fases según la fiebre. Sin fiebre nunca se dice que ya pasó. */
  function bloqueFase(x) {
    const [titulo, texto] = {
      febril: ['Fase de fiebre', 'Sigue midiendo la temperatura y revisa las señales de alarma. Cuando baje la fiebre empieza el momento de más cuidado.'],
      sin_datos: ['No se sabe cuántas horas llevas sin fiebre', 'Mide tu temperatura y anótala.'],
      una_lectura: ['Todavía no se sabe si la fiebre bajó', 'Una sola medida no basta. Vuelve a medir más tarde y revisa las señales de alarma.'],
      critica: ['La fiebre bajó: momento de más cuidado', `Llevas ${x.horas} h sin fiebre ni remedios anotados. Las primeras 24 a 48 horas son las de más peligro.`]
    }[x.tipo];
    const critica = x.tipo === 'critica';
    return `<div class="bloque ambar"><h3>${titulo}</h3><p>${texto}</p>${critica && x.conRemedio ? '<p>Tomaste un remedio después de la fiebre: puede haber bajado por el remedio.</p>' : ''}${critica ? `<p>Sigue vigilando. Que no haya fiebre no quiere decir que ya estás sano.</p><p>${esc(P.NOTA_ALTA)}</p>` : ''}<p class="nota">Falta que un médico apruebe esto.</p></div>`;
  }

  function vistaAnotarRemedio() {
    const r = P.remediosDelDia(estado, Date.now());
    const tope = P.topeParacetamol(estado, Date.now());
    const todos = L.porFecha(estado.remedios).reverse();
    return `${entrada('Remedio', 'f-remedio',
      `<fieldset><legend>¿Qué tomaste?</legend>${fichas('r-cual', [['Paracetamol', 'Paracetamol'], ['otro', 'Otro']])}</fieldset>
       ${campo('r-otro', 'Si es otro, su nombre', 'autocomplete="off" maxlength="80"')}
       ${campo('r-mg', 'Cuántos mg (mira la caja)', 'inputmode="numeric" autocomplete="off"')}
       ${cuandoCampo('r')}
       <p class="nota">Paracetamol solo si tu médico te lo dijo. Muchos remedios para la gripe ya traen paracetamol: no los juntes sin preguntar.</p>
       <p class="nota">${estado.ficha.higado ? '<strong>Anotaste mal del hígado. Pregunta a tu médico antes de tomar paracetamol.</strong>' : 'Si tienes mal del hígado, pregunta antes a tu médico.'}</p>
       <p class="nota">No dejes los remedios que aclaran la sangre ni los que tomas siempre sin preguntar a tu médico.</p>
       <p class="nota">Falta que un médico apruebe esto.</p>`)}
      ${r.tomas ? `<p class="donde">Paracetamol en las últimas 24 horas: ${r.mg ? `${miles(r.mg)} mg en ` : ''}${r.tomas} ${r.tomas === 1 ? 'toma' : 'tomas'}${r.sinCantidad ? ` (${r.sinCantidad} sin cantidad)` : ''}.${r.doble ? ' No incluye lo que traen los remedios para la gripe.' : ''}</p>` : ''}
      ${tope && tope.sinCalculo ? '<div class="bloque ambar"><p><strong>La app no puede calcular cuánto paracetamol es demasiado en este caso.</strong> No tomes ni des más sin preguntar a tu médico.</p></div>' : ''}
      ${tope && !tope.sinCalculo ? `<div class="bloque rojo"><p><strong>${tope.porKilo ? `Ya van ${miles(tope.mg)} mg de paracetamol en 24 horas: es el tope para su peso.` : `Ya van ${miles(tope.mg)} mg de paracetamol en 24 horas: llegaste al tope de 3 g.`}</strong> No des ni tomes más sin preguntar a un médico.</p></div>` : ''}
      ${r.doble ? '<div class="bloque rojo"><p>Puede que estés tomando paracetamol dos veces. Pregunta a tu médico o en la farmacia antes de tomar más.</p></div>' : ''}
      <h2>Anotados</h2>
      <div class="lista">${todos.length ? todos.map(x => `<div class="renglon"><span><strong>${esc(x.nombre)}${x.mg ? ` · ${miles(x.mg)} mg` : ''}</strong><small>${cuando(x.ts)}</small></span>${boton('borrar', 'Borrar', 'enlace', 'remedios:' + x.id)}</div>`).join('') : '<p class="nota vacio">Nada todavía.</p>'}</div>`;
  }

  /* Las veces que orinó hoy, según lo anotado. Un "0 mL" o un "no sé" no cuentan. */
  const orinasDeHoy = () => estado.orina.filter(o => L.huboOrina(o) && L.fechaLocal(o.ts) === L.fechaLocal(Date.now())).length;

  /* Lo que mide el personal de salud: va aparte de lo que se anota en casa. */
  function vistaAnotarOtros() {
    const pa = ultimo(estado.registros, r => r.pas != null || r.pulso != null);
    const plt = ultimo(estado.lab, l => l.plt != null);
    const lab = ultimo(estado.lab);
    const detPa = pa && [pa.pas != null && `${pa.pas}/${pa.pad}`, pa.pulso != null && `${pa.pulso} lpm`, cuando(pa.ts)].filter(Boolean).join(' · ');
    const detLab = plt ? `${miles(plt.plt)} plaquetas · ${cuando(plt.ts)}` : lab && `Anotado · ${cuando(lab.ts)}`;
    const at = ultimo(estado.atenciones);
    const detAt = at && `${at.atendido === 'si' ? 'Anotado' : 'No hubo atención'} · ${cuando(at.ts)}`;
    return `${barraAlta('Del control')}
      <p class="donde">Llena solo lo que tengas. No lo necesitas para revisar las señales de alarma.</p>
      <div class="lista">
        ${enlaceFila('anotar-atencion', 'Qué te dijeron', detAt || 'Si te atendieron y tu próximo control')}
        ${enlaceFila('anotar-pulso', 'Pulso y presión', detPa || 'Sin datos')}
        ${enlaceFila('anotar-lab', 'Análisis', detLab || 'Sin datos')}
      </div>`;
  }

  function vistaAnotarAtencion() {
    return entrada('Qué te dijeron', 'f-atencion',
      `<fieldset><legend>¿Te atendieron?</legend>${fichas('c-atendido', [['si', 'Sí'], ['no', 'No']])}</fieldset>
       ${campo('c-donde', '¿Dónde fuiste?', 'autocomplete="off" maxlength="120"')}
       ${largo('c-indicaciones', '¿Qué te dijeron que hagas?', '', 500)}
       ${campoFecha('c-proximo', '¿Cuándo vuelves? Solo si te dieron fecha', '', true)}
       ${cuandoCampo('c')}
       <p class="nota">Si marcas que te atendieron, al guardar te haremos otra vez las ocho preguntas de alarma. El aviso de lo grave anotado antes solo se quita si respondes No a todas. No avisa a nadie. Si tienes una señal de alarma, ve al hospital, aunque ya te hayan atendido.</p>`);
  }

  /* ---------- Anotar: una pantalla por cosa ---------- */
  const REGLA = { desde: 35, hasta: 42, paso: 12 };
  const marcas = () => Array.from({ length: (REGLA.hasta - REGLA.desde) * 10 + 1 }, (_, i) =>
    `<span${i % 5 === 0 ? ` class="mayor" data-n="${(REGLA.desde + i / 10).toFixed(1)}"` : ''}></span>`).join('');
  function vistaAnotarTemp() {
    return entrada('Temperatura', 'f-temp',
      `<div class="lectura-temp"><input id="v-temp" name="v-temp" inputmode="decimal" autocomplete="off" maxlength="5" placeholder="--.-" aria-label="Temperatura"><em>°C</em></div>
       <div class="regla-caja" aria-hidden="true"><div class="regla">${marcas()}</div></div>
       <div class="pistas"><span aria-hidden="true">Desliza para ajustar</span>${boton('escribir', 'Escribir el número')}</div>
       <fieldset><legend>¿Tienes fiebre?</legend>${fichas('v-fiebre', [['si', 'Sí'], ['no', 'No']])}</fieldset>
       <fieldset><legend>¿Dónde la mediste? (si quieres)</legend>${fichas('v-donde', L.LUGARES_TEMP)}</fieldset>
       <p class="nota">En la axila puede salir más baja que la real.</p>
       <fieldset><legend>¿Tomaste algo para bajar la fiebre? (si quieres)</legend>${fichas('v-bajar', [['si', 'Sí'], ['no', 'No']])}</fieldset>
       ${cuandoCampo('v')}
       <p class="nota">Paracetamol solo si tu médico te lo dijo. Con dengue no tomes ibuprofeno, aspirina ni otros antiinflamatorios.</p>
       <p class="nota">${L.NO_DEJAR_REMEDIO}</p>
       <p class="nota">Falta que un médico apruebe esto.</p>`);
  }

  function vistaAnotarPulso() {
    return entrada('Pulso y presión', 'f-pulso',
      `${estado.ficha.edad == null ? '<p class="nota">Falta la edad. El aviso de presión baja es para adultos. <a href="#ficha">Anotar la edad</a></p>' : ''}${grande('v-pulso', 'Pulso', 'por minuto', 'inputmode="numeric"')}
       <div class="dos">${campo('v-pas', 'Presión máxima', 'inputmode="numeric" autocomplete="off" placeholder="120"')}${campo('v-pad', 'Presión mínima', 'inputmode="numeric" autocomplete="off" placeholder="80"')}</div>
       ${campo('v-llenado', 'Llenado capilar (segundos)')}
       <p class="nota">Anota solo lo que tengas.</p>${cuandoCampo('v')}`);
  }

  /* Horas entre la orina anterior y la hora que se está anotando. Se redondea
     hacia abajo, para que 5 h y unos minutos no cuenten como 6. */
  function horasHasta(ts) {
    const ant = ultimo(estado.orina, o => L.huboOrina(o) && o.ts < ts);
    /* A la centésima: redondear a la décima cambia el flujo por hora. */
    const horas = ant ? Math.floor((ts - ant.ts) / 36000) / 100 : null;
    return horas >= 0.25 && horas <= 24 ? { ant, horas } : { ant: null, horas: '' };
  }
  /* Si se cambia la hora, la sugerencia se recalcula. Lo escrito no se toca. */
  function ajustarHorasOrina() {
    const form = app.querySelector('#f-orina');
    if (!form) return;
    const caja = form.elements['o-horas'], nota = form.querySelector('#o-anterior');
    const elegida = momentoElegido(form, 'o') || Date.now();
    const { ant, horas } = horasHasta(elegida);
    const escrito = 'o-horas' in (borrador[claveBorrador(form)] || {});
    if (!escrito) caja.value = horas;
    nota.textContent = ant ? `La vez anterior fue ${cuando(ant.ts)}.` : '';
  }

  function vistaAnotarOrina() {
    const { ant, horas: sugeridas } = horasHasta(Date.now());
    const veces = orinasDeHoy();
    return entrada('Orina', 'f-orina',
      `${veces ? `<p class="nota">Orina anotada hoy: ${veces} ${veces === 1 ? 'vez' : 'veces'}.</p>` : ''}${grande('o-ml', 'Cuánto', 'mL', 'inputmode="numeric"')}
       <div class="rapidas">${[100, 200, 300, 400].map(v => boton('poner', `${v}`, '', 'o-ml:' + v)).join('')}</div>
       <label class="casilla" for="o-sinmedir"><input type="checkbox" id="o-sinmedir" name="o-sinmedir">Orinó, pero no medí cuánto</label>
       <label class="casilla" for="o-nose"><input type="checkbox" id="o-nose" name="o-nose">No sé si orinó</label>
       <div class="rapidas">${boton('poner', 'No orinó nada (0)', '', 'o-ml:0')}</div>
       ${grande('o-horas', 'Horas desde la vez anterior', 'h', `inputmode="decimal" value="${sugeridas}"`)}
       <p class="nota" id="o-anterior">${ant ? `La vez anterior fue ${cuando(ant.ts)}.` : ''}</p>
       <fieldset><legend>Color</legend>${fichas('o-color', L.COLORES_ORINA.map((c, i) => [c, `<i class="muestra m${i}"></i>${c}`]))}</fieldset>
       ${cuandoCampo('o')}
       <p class="nota">Con tu peso, la app calcula para tu médico cuánto orinas por hora.</p>`);
  }

  /* Marca "es suero oral" mientras se está en la pantalla de líquidos. */
  let sueroDe = null;
  const conSuero = datos => sueroDe === estado.id ? { ...datos, sro: true } : datos;
  /* El dato de la guía para un adulto. No se muestra a quien puede hacerle daño
     tomar de más, ni a niños, ni si su médico ya le dio una meta. */
  function referenciaLiquidos(f) {
    if (f.metaLiquidos || (f.edad != null && f.edad < 18) || f.dm || f.hta || f.gestante || f.corazon || f.rinon) return '';
    return '<p class="nota">Como referencia, un adulto suele necesitar de 2 a 3 litros de líquidos al día, contando todo. Si tu médico te dijo otra cantidad, sigue la suya.</p>';
  }

  function vistaAnotarLiquido() {
    const liq = L.liquidosDelDia(estado, Date.now());
    const hoyL = L.porFecha(estado.liquidos).filter(x => L.fechaLocal(x.ts) === L.fechaLocal(Date.now())).reverse();
    const suero = hoyL.filter(x => x.sro).reduce((s, x) => s + x.ml, 0);
    const orinaU = L.porFecha(estado.orina).filter(L.huboOrina).pop();
    return `${barraAlta('Líquidos', `${esc(nombreDe(estado))} · hoy ${miles(liq.total)} mL${liq.meta ? ` de ${miles(liq.meta)}` : ''}`)}
      <label class="casilla" for="q-sro"><input type="checkbox" id="q-sro"${sueroDe === estado.id ? ' checked' : ''}>Es suero oral (sales para rehidratar)</label>
      <div class="rejilla tres">${[['½ vaso', 100], ['1 vaso', 200], ['Botella', 500]].map(([t, v]) => boton('vaso', `${t}<small>${v} mL</small>`, 'apilado alto', v)).join('')}</div>
      <p class="donde">Suero oral hoy: ${miles(suero)} mL</p>
      <p class="donde">${orinaU ? `Última orina: ${cuando(orinaU.ts)}` : 'Todavía no anotaste ninguna orina'}</p>
      <p class="nota">Con un toque queda anotado. Mejor suero oral. Si tienes azúcar alta (diabetes), presión alta, mal del corazón o de los riñones, o estás embarazada, pregunta antes a tu médico.</p>
      ${referenciaLiquidos(estado.ficha)}
      <p class="nota">Falta que un médico apruebe esto.</p>
      <p class="nota">Prepara el suero como dice el envase y tómalo en poquitos y seguido.</p><details class="aviso-datos"><summary>Si no hay sobre: suero casero</summary><p>1 litro de agua limpia, 6 cucharaditas rasas de azúcar y media cucharadita de sal. Bota lo que sobre a las 24 horas.</p><p>Para un bebé, pregunta antes a un médico.</p><p class="nota">Falta que un médico apruebe esto.</p></details>${boton('no-tolera', 'No puedo tomar o lo vomito', 'peligro')}
      <form id="f-liq" data-paciente="${estado.id}" class="entrada" novalidate>
        ${grande('q-ml', 'Otra cantidad', 'mL', 'inputmode="numeric"')}${cuandoCampo('q')}
        <p class="error" role="alert"></p><button>Guardar</button></form>
      <h2>Anotado hoy</h2>
      <div class="lista">${hoyL.length ? hoyL.map(x => `<div class="renglon"><span><strong>${x.noTolera ? 'No pude tomar o lo vomité' : `${x.ml} mL`}</strong><small>${L.horaLocal(x.ts)}${x.sro ? ' · suero oral' : ''}</small></span>${boton('borrar', 'Borrar', 'enlace', 'liquidos:' + x.id)}</div>`).join('') : '<p class="nota vacio">Nada todavía.</p>'}</div>`;
  }

  /* Los vómitos se anotan con un toque y la app lleva la cuenta. */
  function vistaAnotarVomito() {
    const ahora = Date.now();
    const v = L.vomitosRecientes(estado, ahora);
    const anotados = L.porFecha(estado.vomitos).reverse().slice(0, 30);
    return `${barraAlta('Vómitos', `${esc(nombreDe(estado))} · en 6 horas: ${v.seis}`)}
      ${boton('vomito', 'Vomitó ahora<small>Queda anotada la hora</small>', 'apilado alto')}
      <p class="nota">Con 3 o más en 1 hora, o 4 o más en 6 horas, ve al hospital. Si no puedes retener líquidos, ve ya, sin esperar la cuenta.</p>
      <p class="nota">Falta que un médico apruebe esto.</p>
      <details class="hora"><summary>Anotar uno de antes</summary>
        <form id="f-vomito" data-paciente="${estado.id}" class="entrada" novalidate>
          ${campoFecha('m-fecha', 'Fecha')}${campo('m-hora', 'Hora', 'type="time"')}
          <p class="error" role="alert"></p><button>Guardar</button></form></details>
      <h2>Anotados</h2>
      <div class="lista">${anotados.length ? anotados.map(x => `<div class="renglon"><span><strong>Vómito</strong><small>${cuando(x.ts)}</small></span>${boton('borrar', 'Borrar', 'enlace', 'vomitos:' + x.id)}</div>`).join('') : '<p class="nota vacio">Nada todavía.</p>'}</div>`;
  }
  /* Anota el vómito y, si con él se cumple la regla, muestra qué hacer. */
  function anotarVomito(ts) {
    const dato = { id: nuevoId(), ts };
    anotar('vomitos', dato, 'Vómito anotado');
    pintarEnSitio();
    if (L.reglaCumplida(estado, dato.id)) pantallaAlarma();
  }

  function vistaAnotarLab() {
    const res = ['Positivo', 'Negativo', 'No hecho'];
    return entrada('Análisis', 'f-lab',
      `<p class="nota">Copia los números tal como salen en tu análisis. Deja vacío lo que no salga.</p>
       <div class="dos">${campo('l-plt', 'Plaquetas (/mm³)', 'inputmode="numeric" autocomplete="off"')}${campo('l-hto', 'Hematocrito (%)')}</div>
       <div class="dos">${campo('l-leu', 'Leucocitos (/mm³)', 'inputmode="numeric" autocomplete="off"')}<span></span></div>
       <details class="hora"><summary>Más resultados</summary>
         <div class="dos">${campo('l-tgo', 'TGO (U/L)', 'inputmode="numeric" autocomplete="off"')}${campo('l-tgp', 'TGP (U/L)', 'inputmode="numeric" autocomplete="off"')}</div>
         <div class="dos">${lista('l-ns1', 'NS1', res)}${lista('l-igm', 'IgM', res)}</div>
         <div class="dos">${lista('l-pcr', 'PCR dengue', res)}${lista('l-lepto', 'Leptospirosis', ['Sin evaluar', 'Por evaluar', 'Descartada', 'Sí'])}</div></details>
       ${cuandoCampo('l')}`);
  }

  const graficos = () => V.graficos(estado);
  const tablaCartilla = paraImprimir => V.tablaCartilla(estado, paraImprimir);
  const anotaciones = () => V.anotaciones(estado, x => boton('borrar', 'Borrar', 'enlace', x.l + ':' + x.id),
    x => porConfirmar === `borrar${x.l}:${x.id}` && L.esDeAlarma(estado, x.l, x.id) ? '<b class="alerta" role="alert">Bórrala solo si no tienes esa señal. Si dudas, ve al hospital.</b>' : '');

  /* ---------- Resumen para el médico ---------- */
  /* El texto que se envía va sin nombre ni teléfono, salvo que se marquen. */
  let conNombre = null;
  const opcionesResumen = () => ({ sinNombre: conNombre !== estado.id });
  function vistaResumen() {
    const wa = D.enlaceWhatsApp(estado, Date.now(), opcionesResumen());
    const pestanas = { graficos: ['Gráficos', graficos], cartilla: ['Por días', () => tablaCartilla() + '<p class="nota">Desliza la tabla para ver los 10 días.</p>'], todo: ['Todo', anotaciones] };
    return `<header class="titular">${marca('Vigía Dengue')}<h1>Para el médico</h1><p>Para mostrar o enviar a tu médico${estado.ejemplo ? ' (datos de ejemplo)' : ''}</p></header>${bajoFranja()}
      <label class="casilla" for="r-nombre"><input type="checkbox" id="r-nombre"${conNombre === estado.id ? ' checked' : ''}>Incluir nombre y teléfono</label>
      <a class="boton principal" href="${esc(wa.url)}" target="_blank" rel="noopener noreferrer">Enviar por WhatsApp</a>
      <div class="acciones">${boton('pdf', 'PDF')}${boton('copiar', 'Copiar')}${navigator.share ? boton('compartir', 'Compartir') : ''}</div>
      <p class="nota">Tiene datos de tu salud: tú eliges a quién mandarlo. Si no marcas la casilla, no salen tu nombre ni tu teléfono, tampoco en el PDF.${wa.recortado ? ' Como es largo, por WhatsApp no salen las anotaciones más viejas.' : ''}</p>
      <details class="bloque"><summary>Ver lo que se envía</summary><pre class="previa">${esc(L.resumenTexto(estado, Date.now(), opcionesResumen()))}</pre></details>
      <p class="nota">Lo que envíes queda con quien lo recibe. Desde aquí no se puede borrar.</p>
      <p class="nota" id="copiado" aria-live="polite"></p><textarea id="resumen-texto" rows="10" readonly hidden aria-label="Resumen"></textarea>
      <div class="segmentos" role="group" aria-label="Qué ver">${Object.entries(pestanas).map(([k, [t]]) => `<button type="button" data-accion="pestana" data-valor="${k}" aria-pressed="${k === pestanaResumen}">${t}</button>`).join('')}</div>
      ${pestanas[pestanaResumen][1]()}
      <details class="bloque"><summary>Por confirmar con un médico</summary>
        <p><strong>Orina de referencia.</strong> Un médico que revisó la app indicó usar la NTS 211 del Minsa: 0,5 a 1 mL/kg/h en adultos. En niños grandes, 1; en pequeños, 1,5 a 2.</p>
        <p>Falta decidir qué decirte si sale menos. Por ahora la app muestra el número sin calificarlo.</p>
        <p><strong>Esto lo revisa el personal de salud:</strong> líquido acumulado, hígado agrandado y hematocrito que sube.</p>
        <p>Si la barriga se hincha de golpe o te cuesta respirar, ve al hospital.</p></details>`;
  }

  /* ---------- Más ---------- */
  function vistaMas() {
    const f = estado.ficha;
    const copiaAnterior = leer(CLAVE_COPIA);
    return `<header class="titular">${marca('Vigía Dengue')}<h1>Más</h1></header>${bajoFranja()}
      <div class="lista">
        ${estado.vinculo || hayServidor ? enlaceFila('compartir', 'Compartir con mi médico', estado.vinculo ? 'Compartiendo con ' + esc(estado.vinculo.consultorio) : 'Con tu permiso') : ''}
        ${cuidado() ? cuidado().renglones() : ''}
        ${enlaceFila('informacion', 'Ayuda e información', 'Centros de salud, SAMU y consejos')}
        ${R.ACTIVO ? enlaceFila('reporte', 'Reporte anónimo', 'Para ver dónde hay más dengue') : ''}
        ${enlaceFila('ficha', 'Datos del paciente', esc(nombreDe(estado)) + (f.peso ? ` · ${f.peso} kg` : ''))}
        ${enlaceFila('pacientes', 'Pacientes', libro.pacientes.length === 1 ? 'Cuidar a otra persona' : `${libro.pacientes.length} pacientes`)}
        ${enlaceFila('recordatorios', 'Avisos para no olvidar', libro.recordatorios.horas.join(' · '))}
        ${enlaceFila('copia', 'Copia de tus datos', copiaAnterior ? `Última: ${fechaCorta(copiaAnterior)}` : 'Todavía no hay ninguna')}
        ${enlaceFila('instalar', 'Poner la app en el celular', sinInternet ? 'Ya abre sin internet' : 'Para usarla sin internet')}
        ${enlaceFila('privacidad', '¿Quién ve tus datos?', 'Se quedan en este celular')}
        ${R.PRUEBA ? `<a class="renglon" href="medico"><span><strong>Soy médico</strong><small>Panel del consultorio</small></span>${icono('seguir')}</a>` : ''}
      </div>
      <div class="segmentos" role="group" aria-label="Idioma / Language" data-sin-traducir>${[['es', 'Español'], ['en', 'English']].map(([k, t]) => `<button type="button" data-accion="idioma" data-valor="${k}" lang="${k}" aria-pressed="${I.actual() === k}">${t}</button>`).join('')}</div>
      <button type="button" data-accion="letra" aria-pressed="${letraGrande()}">Letra grande</button>
      ${window.Tema ? `<button type="button" data-accion="noche" aria-pressed="${window.Tema.activo()}">Modo noche</button>` : ''}
      ${I.actual() === 'en' ? '<p class="nota" data-sin-traducir>The summary for your doctor, the printed chart and reminders stay in Spanish. This translation is pending review.</p>' : ''}
      <p class="nota autoria">Vigía Dengue es un proyecto gratuito para la comunidad, hecho por Gustavo MS.</p>
      <p class="nota autoria">Inspirada en la cartilla de seguimiento del Dr. Juan C. Celis Salinas.</p>
      ${version ? `<p class="nota autoria">Versión del ${L.fechaDMA(version.fecha)}</p>` : ''}`;
  }

  const inicioChips = valor => {
    const dia = n => L.fechaLocal(Date.now() - n * 86400000);
    return `<fieldset><legend>¿Cuándo empezaste a sentirte mal?</legend>
      <div class="rapidas">${[['Hoy', 0], ['Ayer', 1], ['Hace 2 días', 2], ['Hace 3 días', 3]].map(([t, n]) => `<button type="button" data-accion="poner" data-valor="p-inicio:${L.fechaDMA(dia(n))}" aria-pressed="${valor === dia(n)}">${t}</button>`).join('')}</div>
      ${campoFecha('p-inicio', 'O escribe la fecha', valor)}</fieldset>`;
  };
  const largo = (id, t, valor, max) => `<label for="${id}">${t}<textarea id="${id}" name="${id}" class="linea" rows="1" maxlength="${max || 120}" autocomplete="off">${esc(valor)}</textarea></label>`;
  const texto = (id, t, valor, extra) => campo(id, t, `value="${esc(valor)}" ${extra || 'autocomplete="off"'}`);

  const antecedentesCampos = f => {
    const opciones = [['dm', 'Azúcar alta (diabetes)'], ['hta', 'Presión alta'], ['gestante', 'Embarazada'], ['obesidad', 'Obesidad'], ['riesgoSocial', 'Vive solo, lejos o sin transporte'], ...L.OTROS_RIESGOS.map(([clave, texto]) => [clave, texto])];
    return `<fieldset><legend>¿Tienes algo de esto? Marca lo que sí</legend>${fichas('p', opciones, opciones.map(o => o[0]).filter(k => f[k]), 'checkbox')}</fieldset>
        ${largo('p-otro', '¿Otra enfermedad?', f.otro)}
        <label for="p-medicamentos">Remedios que tomas<textarea id="p-medicamentos" name="p-medicamentos" rows="2">${esc(f.medicamentos)}</textarea></label>
        <p class="nota">La app no conoce todas las marcas. Muestra a tu médico todo lo que tomas.</p>`;
  };

  function vistaEmpezar() {
    const f = estado.ficha;
    return `<header class="titular">${atras()}<h1>Datos básicos</h1><p>Lo demás lo puedes llenar después.</p></header>
      ${avisoMedico()}
      <form id="f-ficha" data-paciente="${estado.id}" class="entrada" novalidate>
        ${largo('p-nombre', 'Nombre', f.nombre)}
        ${inicioChips(f.inicio)}
        <div class="dos">${texto('p-peso', 'Peso (kg)', f.peso, 'inputmode="decimal" autocomplete="off"')}${texto('p-edad', 'Edad (años)', f.edad, 'inputmode="numeric" autocomplete="off"')}</div>
        ${campoFecha('p-nacimiento', 'Si tiene menos de 2 años: fecha de nacimiento', f.nacimiento)}
        ${texto('p-meses', 'O cuántos meses tiene', f.edadMeses, 'inputmode="numeric" autocomplete="off"')}
        ${antecedentesCampos(f)}
        <p class="error" role="alert"></p><button class="principal fijo">Listo</button></form>`;
  }

  function vistaFicha() {
    const f = estado.ficha;
    return `<header class="titular">${atras()}<h1>Datos del paciente</h1></header>
      <form id="f-ficha" data-paciente="${estado.id}" class="entrada" novalidate>
        ${largo('p-nombre', 'Nombre', f.nombre)}
        ${inicioChips(f.inicio)}
        <div class="dos">${texto('p-peso', 'Peso (kg)', f.peso, 'inputmode="decimal" autocomplete="off"')}${texto('p-edad', 'Edad (años)', f.edad, 'inputmode="numeric" autocomplete="off"')}</div>
        ${campoFecha('p-nacimiento', 'Si tiene menos de 2 años: fecha de nacimiento', f.nacimiento)}
        ${texto('p-meses', 'O cuántos meses tiene', f.edadMeses, 'inputmode="numeric" autocomplete="off"')}
        ${antecedentesCampos(f)}
        ${texto('p-meta', 'Líquido al día en mL, solo si tu médico te dijo cuánto', f.metaLiquidos, 'inputmode="numeric" autocomplete="off"')}
        <div class="dos">${texto('p-talla', 'Talla (m)', f.talla, 'inputmode="decimal" autocomplete="off"')}${texto('p-telefono', 'Teléfono', f.telefono, 'type="tel" maxlength="20" autocomplete="off"')}</div>
        <p class="error" role="alert"></p><button class="principal fijo">Guardar</button></form>
      ${boton('borrar-paciente', 'Borrar este paciente y sus anotaciones', 'enlace rojo-texto', estado.id)}`;
  }

  function vistaPacientes() {
    return `<header class="titular">${atras()}<h1>Pacientes</h1><p>Para quien cuida a varias personas.</p></header>
      <div class="lista">${libro.pacientes.map(p => `<button type="button" class="renglon" data-accion="activar" data-valor="${esc(p.id)}"><span><strong>${esc(nombreDe(p))}${p.ejemplo ? ' (ejemplo)' : ''}</strong>
        <small>${L.senales(p).length || pideHospital(p, Date.now()) ? `<b class="alerta">${L.senales(p).length ? 'Señal de alarma anotada' : 'Dato para ir al hospital'}</b>` : p === estado ? 'Viendo ahora' : 'Tocar para ver'}</small></span>${icono('seguir')}</button>`).join('')}</div>
      ${boton('nuevo-paciente', 'Agregar paciente', 'principal')}`;
  }

  const diasSugeridos = () => {
    const dia = L.diaEnfermedad(estado.ficha.inicio, Date.now());
    return dia >= 1 ? Math.max(3, 11 - dia) : 10;
  };

  /* Notificaciones con la app cerrada. Lo guardado aquí: {destino, horas, hasta}. */
  const avisosActivos = () => { const a = leer(CLAVE_AVISOS); return a && a.destino && Array.isArray(a.horas) && a.hasta > Date.now() ? a : null; };
  /* Estaban activadas y el celular las quitó: hay que decirlo. */
  const avisosPerdidos = () => { const a = leer(CLAVE_AVISOS); return !!(a && a.perdidos && a.hasta > Date.now()); };
  const APAGADOS_SOLOS = 'Las notificaciones dejaron de funcionar en este celular.';

  function notificaciones() {
    const soporte = window.Avisos ? window.Avisos.soporte(window) : 'no';
    if (soporte === 'si') window.Avisos.preparar();
    return soporte;
  }

  function vistaRecordatorios() {
    const horas = libro.recordatorios.horas;
    const dias = diasSugeridos();
    const soporte = notificaciones();
    const activos = avisosActivos();
    return `<header class="titular">${atras()}<h1>Avisos para no olvidar</h1><p>Elige las horas y cómo quieres que te avisemos.</p></header>
      ${avisoMas ? `<div class="bloque" role="status"><p>${esc(avisoMas)}</p></div>` : ''}
      ${avisosPerdidos() ? `<div class="bloque ambar" role="status"><p>${APAGADOS_SOLOS} Actívalas otra vez o usa el calendario.</p></div>` : ''}
      ${activos ? `<div class="bloque"><h3>Notificaciones activadas</h3><p>Hasta el ${L.fechaDMA(L.fechaLocal(activos.hasta))}, a las ${esc(activos.horas.join(' · '))}.</p>${activos.sinConfirmar ? '<p class="error">El servidor no confirmó las horas. Se intentará otra vez al abrir la app con internet.</p>' : ''}${boton('probar-aviso', 'Enviar un aviso de prueba')}${boton('apagar-avisos', 'Apagar las notificaciones', 'enlace rojo-texto')}</div>` : ''}
      ${soporte === 'instalar' ? '<div class="bloque"><h3>iPhone</h3><p>Para recibir notificaciones, primero pon la app en la pantalla de inicio y ábrela desde ahí. Necesita iOS 16.4 o más nuevo.</p><a class="boton" href="#instalar">Cómo ponerla</a></div>' : ''}
      <form id="f-recordar" class="entrada" novalidate>
        <div class="dos horas">${[0, 1, 2, 3].map(i => `<label for="r-h${i}">Hora ${i + 1}<input type="time" id="r-h${i}" name="r-h${i}" value="${horas[i] || ''}"></label>`).join('')}</div>
        ${campo('r-dias', 'Por cuántos días', `value="${dias}" inputmode="numeric" autocomplete="off"`)}
        ${soporte === 'si' ? `<div class="bloque"><p>Para las notificaciones, un servidor fuera del Perú guarda solo las horas y un código de este celular. No guarda tu nombre ni lo que anotas.</p>
          ${avisoDatos(`<p><strong>Para qué:</strong> para mandarte el aviso a la hora que elijas.</p>
            <p><strong>Dónde se guarda:</strong> en un servidor de Cloudflare, fuera del Perú.</p>
            <p><strong>Hasta cuándo:</strong> hasta que apagues las notificaciones o terminen los días.</p>`)}</div>
          ${casilla('r-consiento', 'Acepto que se guarden las horas y un código de este celular para avisarme', activos && activos.aviso)}` : ''}
        <p class="error" role="alert"></p>
        ${soporte === 'si' ? `<button class="principal" name="via" value="notificacion">${activos ? 'Guardar las horas nuevas' : 'Avisarme con notificaciones'}</button>` : ''}
        <button class="${soporte === 'si' ? '' : 'principal'}" name="via" value="calendario">Poner en mi calendario</button></form>
      ${soporte === 'si' ? '<p class="nota">La notificación llega aunque la app esté cerrada, pero necesita internet y puede demorar.</p>' : ''}
      ${soporte === 'no' ? '<p class="nota">Este navegador no permite notificaciones. Usa el calendario.</p>' : ''}
      <p class="nota">Con el calendario se descarga un archivo: ábrelo con tu calendario. El recordatorio no lleva tus datos ni dice nada médico. La notificación puede mostrar el nombre de la app.</p>
      <details class="bloque"><summary>Usar Google Calendar</summary><p class="nota">Toca cada hora para agregarla. Si cambias las horas, guarda primero con el botón de arriba.</p>
        <div class="rapidas">${horas.map(h => `<a class="boton" href="${esc(D.enlaceGoogle(h, dias, Date.now()))}" target="_blank" rel="noopener noreferrer">${h}</a>`).join('')}</div></details>`;
  }

  /* Lo que se muestra al terminar, si la persona sigue en esa pantalla. */
  function decirAviso(texto) {
    avisoMas = texto;
    if (capa.hidden && vistaActual() === 'recordatorios') { pintarEnSitio(); window.scrollTo(0, 0); }
  }

  let activando = false;
  async function activarAvisos(horas, dias) {
    if (activando) return;
    if (cuidado() && cuidado().avisando()) return decirAviso('Este celular ya usa los avisos para mirar a tu familiar. Apaga ese aviso primero.');
    activando = true;
    const hasta = Date.now() + dias * 86400000;
    try {
      /* Primero el permiso: tiene que pedirse justo al tocar el botón. */
      const pedido = window.Avisos.activar(horas, hasta);
      decirAviso('Activando las notificaciones…');
      const destino = await pedido;
      escribir(CLAVE_AVISOS, { destino, horas, hasta, aviso: 1 });
      decirAviso('Listo. Te avisaremos aunque la app esté cerrada.');
    } catch (e) { decirAviso(e.message); }
    activando = false;
  }

  /* Al abrir la app: las horas al día en el servidor, o se olvida lo que ya no vale. */
  async function revisarAvisos() {
    const guardado = leer(CLAVE_AVISOS);
    if (!guardado || !window.Avisos || avisosPerdidos()) return;
    const activos = avisosActivos();
    try {
      const puesto = activos && window.Avisos.soporte(window) === 'si' ? await window.Avisos.ponerAlDia(activos) : null;
      let nuevo = null;
      if (puesto) nuevo = { ...activos, destino: puesto.destino, sinConfirmar: puesto.enviado ? 0 : 1 };
      else {
        if (guardado.destino) window.Avisos.apagar(guardado.destino);
        if (activos) nuevo = { perdidos: 1, hasta: activos.hasta };
      }
      /* Si mientras tanto se cambiaron o apagaron, vale lo nuevo. */
      if (JSON.stringify(leer(CLAVE_AVISOS)) !== JSON.stringify(guardado)) return;
      if (JSON.stringify(nuevo) === JSON.stringify(guardado)) return;
      escribir(CLAVE_AVISOS, nuevo);
      if (capa.hidden && ['hoy', 'recordatorios'].includes(vistaActual())) pintarEnSitio();
    } catch (e) { /* se intenta la próxima vez */ }
  }

  function vistaCopia() {
    const copiaAnterior = leer(CLAVE_COPIA);
    return `<header class="titular">${atras()}<h1>Copia de tus datos</h1><p>Si cambias de celular o borras el navegador, se pierde todo.</p></header>
      ${avisoMas ? `<div class="bloque" role="status"><p>${esc(avisoMas)}</p></div>` : ''}
      ${boton('guardar-copia', 'Guardar una copia', 'principal')}
      ${copiaPorConfirmar ? `<div class="bloque" role="status"><p>Mira en tus descargas que el archivo esté ahí.</p>${boton('copia-lista', 'Ya la guardé')}</div>` : ''}
      <p class="nota">${copiaAnterior ? `Última copia: ${fechaCorta(copiaAnterior)} a las ${L.horaLocal(copiaAnterior)}.` : 'Todavía no guardaste ninguna copia.'} Tiene datos de salud: guárdala en un lugar seguro.</p>
      <label for="c-archivo" class="boton">Traer datos de una copia<input type="file" id="c-archivo" accept=".json,application/json" class="oculto"></label>
      <p class="nota">Se suman los datos de la copia. No se borra nada de este celular.</p>
      ${boton('csv', 'Guardar hoja de cálculo (CSV)')}`;
  }

  function vistaInstalar() {
    const instalada = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    return `<header class="titular">${atras()}<h1>Poner la app en el celular</h1><p>Queda como una app y abre sin internet.</p></header>
      ${instalada ? '<div class="bloque"><p>Ya la tienes instalada.</p></div>' : pedidoInstalar ? boton('instalar', 'Instalar en este celular', 'principal') : `<div class="bloque"><h3>Android</h3><p>En Chrome, abre el menú ⋮ y elige «Instalar app» o «Agregar a pantalla principal».</p></div>
      <div class="bloque"><h3>iPhone</h3><p>En Safari, toca Compartir y luego «Agregar a inicio».</p><p class="nota">Instálala antes de empezar a anotar: lo anotado en Safari no pasa solo a la app instalada (usa una copia).</p></div>`}
      <p class="nota">${sinInternet ? 'Ya puede abrirse sin internet.' : 'El uso sin internet se activa cuando se abre desde su dirección web.'}</p>`;
  }

  /* Qué sale del celular, uno por uno, y cómo dejar de compartirlo o borrarlo. */
  function vistaPrivacidad() {
    const consultorio = !!(estado.vinculo || hayServidor);
    const renglon = ([que, detalle]) => `<li><strong>${que}:</strong> <span>${detalle}</span></li>`;
    const sale = [
      ['Notificaciones, si las activas', 'un servidor fuera del Perú guarda solo las horas, la fecha final y la dirección que da tu navegador para mandarte el aviso.'],
      ['Compartir con tu médico, si aceptas', consultorio && 'la ficha y las anotaciones, que son datos de salud, se guardan en un servidor fuera del Perú y las ve el consultorio que te dio el código.'],
      ['Cuidar desde otro celular, si lo usas', cuidado() && (cuidado().hay() || estado.familia || cuidado().mirando()) && 'un resumen de salud viaja cerrado a un servidor fuera del Perú. Solo lo abre quien tiene tu invitación. Se borra cuando dejas de compartir.'],
      ['Reporte anónimo', R.ACTIVO && 'solo se envía cuando tocas «Enviar», y no lleva tu nombre.'],
      ['Mapa', 'quien da el mapa (OpenStreetMap) puede ver la zona que miras.'],
      ['Cómo llegar y Google Maps', 'Google recibe el lugar que buscas.'],
      ['Calendario', 'el recordatorio queda en tu calendario. Si usas Google Calendar, Google recibe las horas.'],
      ['Dictar', 'tu navegador puede enviar tu voz fuera del celular para pasarla a texto.'],
      ['Compartir, WhatsApp, copiar o imprimir', 'el resumen, con datos de salud, va donde tú elijas.'],
      ['La conexión', 'como en toda web, la empresa que la publica (Cloudflare) ve la dirección de internet de tu celular.']
    ].filter(x => x[1]);
    return `<header class="titular">${atras()}<h1>¿Quién ve tus datos?</h1></header>
      <div class="bloque"><p>Lo que anotas queda en este celular. No necesitas cuenta.</p>${consultorio || R.ACTIVO ? '' : '<p>Ningún servidor de la app recibe tu ficha ni lo que anotas.</p>'}<p>Si pides los hospitales más cercanos, tu ubicación solo se usa en este celular. No se guarda ni se envía.</p></div>
      <div class="bloque"><h3>Qué sale del celular</h3><ul>${sale.map(renglon).join('')}</ul></div>
      <div class="bloque"><h3>Cómo dejar de compartir o borrar</h3><ul>
        <li>Notificaciones: toca «Apagar las notificaciones» en <a href="#recordatorios">Avisos para no olvidar</a>, con internet.</li>${consultorio ? '<li>Médico: toca «Dejar de compartir y borrar del consultorio», con internet.</li>' : ''}
        <li>En este celular: toca «Borrar todos los datos», aquí abajo.</li>
        <li>Los PDF, mensajes, copias y recordatorios que hiciste se borran donde los guardaste.</li></ul></div>
      <div class="bloque">${derechos(true)}<p><strong>Menores:</strong> si la persona tiene menos de 14 años, acepta su padre, madre o apoderado.</p></div>
      <p class="nota">La app anota y avisa. No dice qué enfermedad tienes ni reemplaza al médico.</p>
      ${boton('borrar-todo', 'Borrar todos los datos', 'peligro')}`;
  }

  /* ---------- Primera vez ---------- */
  function vistaBienvenida() {
    return `<header class="titular portada">${dibujo('mosquito')}<h1>Cuida el dengue en casa</h1>
      <p>Anota rápido, revisa las señales de alarma y muéstrale todo a tu médico.</p></header>
      ${avisoMedico()}
      ${sesion(CLAVE_INVITACION) ? '<div class="bloque"><p>Tu médico te invitó a compartir. Primero anota lo básico; después te pedirá permiso.</p></div>' : ''}
      ${boton('nuevo-paciente', 'Empezar', 'principal')}${boton('ver-ejemplo', 'Ver un ejemplo')}
      ${cuidado() && cuidado().hay() ? '<a class="boton enlace" href="#cuidar">Me invitaron a cuidar a alguien</a>' : ''}
      <label for="c-archivo" class="boton enlace">Ya tengo una copia<input type="file" id="c-archivo" accept=".json,application/json" class="oculto"></label>
      ${avisoMas ? `<p class="error" role="status">${esc(avisoMas)}</p>` : ''}
      <p class="nota">No dice qué tienes. Tus datos quedan en este celular.</p>
      <h2>Si crees que es dengue, cuida tu casa hoy</h2>
      <ul><li>Mosquitero, de día y de noche.</li><li>Repelente para el enfermo y su familia.</li><li>Tapa o vacía los baldes y tanques con agua.</li></ul>
      <button type="button" class="enlace" data-accion="idioma" data-valor="${I.actual() === 'en' ? 'es' : 'en'}" data-sin-traducir>${I.actual() === 'en' ? 'Español' : 'English'}</button>
      <p class="nota">Si tienes mucho dolor de barriga, vómitos que no paran, sangrado, mucho sueño o mal genio, mareo o desmayo, falta de aire, orinas muy poco o tienes manos o pies fríos, ve al hospital.</p>`;
  }

  /* ---------- Hoja para imprimir ---------- */
  function prepararHoja() {
    if (!estado) { hoja.innerHTML = ''; return; }
    /* Como el PDF y el resumen: nombre y teléfono solo si se marcó incluirlos. */
    const f = conNombre === estado.id ? estado.ficha : { ...estado.ficha, nombre: '', telefono: '' };
    const ant = L.antecedentes(f);
    const dato = (t, v) => `<span><b>${t}:</b> ${v != null && v !== '' ? esc(v) : '__________'}</span>`;
    hoja.innerHTML = `<h1>Cartilla de seguimiento de dengue</h1>
      ${estado.ejemplo ? '<p><b>DATOS DE EJEMPLO</b></p>' : ''}
      <p class="datos">${dato('Paciente', f.nombre)}${dato('Edad', f.edadMeses != null ? L.textoEdad(f) : f.edad)}${dato('Peso (kg)', f.peso)}${dato('Talla (m)', f.talla)}${dato('Teléfono', f.telefono)}</p>
      <p class="datos">${dato('Inicio de síntomas', L.fechaDMA(f.inicio))}${dato('Antecedentes', ant.join(', '))}${dato('Medicamentos', f.medicamentos)}</p>
      ${f.metaLiquidos || f.exposicion ? `<p class="datos">${f.metaLiquidos ? dato('Meta de líquidos indicada (mL al día)', f.metaLiquidos) : ''}${f.exposicion ? dato('Leptospirosis', L.lineaLepto(f.exposicion)) : ''}</p>` : ''}
      ${tablaCartilla(true)}
      <p><b>Señales de alarma, acudir de inmediato al hospital:</b> ${L.SIGNOS.map(s => s.nombre.toLowerCase()).join(', ')}.</p>
      <p class="pie">Anotado por el paciente o quien lo cuida con Vigía Dengue. Versión en pruebas, pendiente de revisión médica. Impreso el ${fechaCorta(Date.now())} a las ${L.horaLocal(Date.now())}.</p>`;
  }
  window.addEventListener('beforeprint', prepararHoja);

  /* ---------- Pantallas completas ---------- */
  /* Para teclado y lector de pantalla: al cerrar, el foco vuelve al botón que
     abrió la pantalla (o al título, si ese botón ya no está). */
  let volverA = null;
  function senaDe(el) {
    if (!el || !app.contains(el)) return null;
    if (el.dataset.accion) return `[data-accion="${el.dataset.accion}"]${el.dataset.valor != null ? `[data-valor="${CSS.escape(el.dataset.valor)}"]` : ''}`;
    return el.getAttribute('href') ? `a[href="${CSS.escape(el.getAttribute('href'))}"]` : el.id ? '#' + CSS.escape(el.id) : null;
  }
  function devolverFoco() {
    let el = volverA && app.querySelector(volverA);
    if (!el) { el = app.querySelector('h1'); if (el) el.tabIndex = -1; }
    volverA = null;
    if (el) el.focus({ preventScroll: true });
  }
  /* ---------- Escuchar ---------- */
  /* Usa la voz del propio celular. El botón solo aparece si tiene una voz en el
     idioma de la pantalla. Escuchar, Pausa y Seguir son el mismo botón. */
  const voces = () => window.speechSynthesis && window.SpeechSynthesisUtterance ? window.speechSynthesis : null;
  const voz = () => voces() && Habla.elegirVoz(voces().getVoices(), I.actual());
  const ROTULO = { quieto: 'Escuchar', leyendo: 'Pausa', pausa: 'Seguir' };
  const alEstadoLectura = e => capa.querySelectorAll('.escuchar').forEach(b => { b.innerHTML = icono('audio') + ROTULO[e]; });
  const lector = voces() && Habla.crearLector(voces(), window.SpeechSynthesisUtterance, { alEstado: alEstadoLectura });
  /* Voz grabada, solo en español. Si a algún texto de la pantalla le falta su
     audio, se lee todo con la voz del celular: nunca dos voces mezcladas. */
  const GRABADOS = (window.VIGIA_VOZ || {}).audios || {};
  const hayGrabados = () => !!window.Audio && !(I && I.actual() === 'en') && Object.keys(GRABADOS).length > 0;
  const grabados = textos => {
    if (!hayGrabados()) return null;
    const rutas = textos.map(t => { const a = GRABADOS[t.replace(/\s+/g, ' ').trim()]; return a && 'voz/' + a; });
    return rutas.length && rutas.every(Boolean) ? rutas : null;
  };
  let leidos = [];
  const reproductor = window.Audio && Habla.crearReproductor(new window.Audio(), {
    alEstado: alEstadoLectura,
    /* Si un audio no carga (sin internet y sin copia), sigue la voz del celular. */
    alFallo: paso => leerConCelular(leidos.slice(paso))
  });
  const botonEscuchar = () => hayGrabados() || voces() ? `<button type="button" class="escuchar" data-accion="escuchar"${hayGrabados() || voz() ? '' : ' hidden'}>${icono('audio')}Escuchar</button>` : '';
  const callar = () => { if (lector) lector.parar(); if (reproductor) reproductor.parar(); };
  function leerConCelular(textos) {
    const v = lector && voz();
    if (v) lector.empezar(textos, v);
  }
  function leerPantalla() {
    const activo = [reproductor, lector].find(x => x && x.estado() !== 'quieto');
    if (activo) return activo.estado() === 'leyendo' ? activo.pausar() : activo.seguir();
    leidos = [...capa.querySelectorAll('[data-leer]')].map(e => e.textContent);
    const rutas = reproductor && grabados(leidos);
    if (rutas) reproductor.empezar(rutas);
    else leerConCelular(leidos);
  }
  /* En algunos celulares la lista de voces llega un momento después. */
  if (voces() && voces().addEventListener) {
    voces().getVoices();
    voces().addEventListener('voiceschanged', () => { if (voz()) capa.querySelectorAll('.escuchar').forEach(b => { b.hidden = false; }); });
  }
  /* Si la app queda atrás, la lectura queda en pausa. */
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (lector) lector.pausar(); if (reproductor) reproductor.pausar(); } });

  function abrir(clase, html) {
    callar();
    dejarDeDictar();
    if (capa.hidden) volverA = senaDe(document.activeElement);
    capa.className = clase;
    capa.innerHTML = `<div class="pantalla">${html}</div>`;
    capa.hidden = false;
    app.inert = true;
    document.documentElement.classList.add('con-capa');
    ordenarTitulos(capa);
    capa.scrollTop = 0;
    const h = capa.querySelector('h1');
    if (h) { h.id = 'capa-titulo'; h.tabIndex = -1; h.focus(); }
  }
  function cerrar() { callar(); capa.hidden = true; capa.innerHTML = ''; app.inert = false; document.documentElement.classList.remove('con-capa'); control = null; porConfirmar = null; pantallaActual = null; pintar(); devolverFoco(); }
  let pantallaActual = null;

  function pintarPregunta() {
    const i = control.paso, s = L.SIGNOS[i], n = L.SIGNOS.length;
    pantallaActual = pintarPregunta;
    abrir('preguntas', `<header class="titular"><div class="barra-preg"><button type="button" class="atras" data-accion="salir" aria-label="Salir sin guardar">${icono('cerrar')}Salir</button><p>Pregunta ${i + 1} de ${n}</p>${samu}</div>
      ${dibujo(s.id)}
      ${control.nota ? `<p class="nota">${control.nota}</p>` : ''}<h1 data-leer>${s.pregunta}</h1><p class="nota" data-leer>${L.ayudaDeSigno(s)}</p>${botonEscuchar()}<p class="nota de-quien"><strong>${esc(nombreDe(estado))}</strong></p></header>
      <p class="uno">Con un solo Sí, la app te manda al hospital sin terminar las preguntas.</p>
      <div class="respuestas">${boton('responder', 'Sí', 'si', 'si')}${boton('responder', 'No', 'no', 'no')}${boton('responder', 'No estoy seguro', 'nose', 'nose')}
      ${i ? boton('anterior', 'Volver a la pregunta anterior', 'enlace') : ''}</div>
      ${avisoMedico()}`);
  }

  const llamar = `<a class="boton principal" href="tel:106">Llamar al SAMU 106</a><p class="nota">Si el botón no llama, marca 106 en tu teléfono. Es gratis.</p>`;

  const verHospitales = () => boton('ver-hospitales', 'Ver hospitales y unidades de dengue');

  /* Avisar a la familia: sale desde el propio celular, que deja
     elegir a quién. La app no guarda ningún número ni envía nada sola. */
  const textoFamilia = () => I && I.actual() === 'en' ? I.traducir(L.AVISO_FAMILIA) : L.AVISO_FAMILIA;
  const avisarFamilia = () => `${navigator.share ? boton('avisar-familia', 'Avisar a mi familia')
    : `<a class="boton" href="https://wa.me/?text=${encodeURIComponent(textoFamilia())}" target="_blank" rel="noopener">Avisar a mi familia</a>`}<p class="nota">Tú eliges a quién y lo envías. No lleva nombre ni ubicación.</p>`;

  function pantallaAlarma() {
    const a = L.senales(estado);
    if (!a.length) return cerrar();
    pantallaActual = pantallaAlarma;
    abrir('alarma', `<header class="titular"><p><strong>${esc(nombreDe(estado))}</strong></p><h1 data-leer>${L.TEXTOS_ALARMA.titulo}</h1><p data-leer>${L.TEXTOS_ALARMA.aviso}</p>${botonEscuchar()}</header>${guarda ? '' : `<p><strong>${NO_GUARDADO}</strong></p>`}
      <div class="tarjeta">${a.map(x => `<p><span class="nota">Señal anotada ${cuando(x.ts)}</span><br><strong data-leer>${L.nombreSigno(x.signo)}</strong></p>`).join('')}</div>
      ${a.some(x => x.signo === 'sangrado') ? `<p><strong data-leer>${L.TEXTOS_ALARMA.sangrado}</strong></p><p>Al llegar, di dónde sangra, cuánto y si sigue.</p>` : ''}
      ${a.some(x => x.porRevisar) ? '<p><strong>Revisa: respondiste Sí a una señal que no quedó en la lista.</strong></p>' : ''}
      ${a.some(x => x.porConteo) ? '<p class="nota">La de los vómitos sale de lo que anotaste. Si anotaste uno de más, bórralo.</p>' + boton('ver-vomitos', 'Ver los vómitos anotados') : ''}
      ${porConfirmar === 'error-alarma' ? '<p><strong>Bórrala solo si no tienes esa señal. Si dudas, ve al hospital.</strong></p>' : ''}
      <div class="columna">${llamar}${avisarFamilia()}${verHospitales()}${hospitalesCerca()}${boton('ver-resumen', 'Mostrar resumen al médico')}${a.some(x => !x.porConteo) ? boton('error-alarma', 'La marqué por error') : ''}${boton('salir', 'Cerrar', 'enlace')}</div>
      ${camasMinsa()}
      ${avisoMedico()}${estado.vinculo ? '<p class="nota">Compartir no avisa a nadie al instante.</p>' : ''}`);
  }

  function pantallaFin(c) {
    const estadoC = L.estadoControl(estado, Date.now());
    if (estadoC.tipo === 'dudas') {
      abrir('alarma', `<header class="titular"><h1>Si tienes dudas, no esperes</h1><p>No estás seguro sobre: ${estadoC.dudas.join(', ').toLowerCase()}.</p><p>Llama a tu médico ahora o ve al hospital.</p></header>
        <div class="columna">${llamar}${verHospitales()}${hospitalesCerca()}${boton('ver-resumen', 'Mostrar resumen al médico')}${boton('salir', 'Cerrar', 'enlace')}</div>
        ${avisoMedico()}`);
    } else {
      abrir('', `<header class="titular"><h1>${guarda ? 'Anotado' : 'No se guardó'}</h1></header>${guarda ? '' : `<p class="error">${NO_GUARDADO}</p>`}<p>A las ${L.horaLocal(c.ts)} respondiste No a las 8 señales de alarma.</p><p>Si aparece alguna o te sientes peor, anótalo aquí y ve al hospital.</p><p class="nota">Estas preguntas no revisan todo: hay señales que solo ve un médico.</p>${boton('salir', 'Volver', 'principal')}${avisoMedico()}`);
    }
    pantallaActual = null;
  }

  function pantallaElegir() {
    pantallaActual = pantallaElegir;
    abrir('', `<header class="titular"><h1>¿Qué señal tienes?</h1></header><div class="elegir">${L.SIGNOS.map(s => boton('signo', dibujo(s.id) + `<span>${s.nombre}</span>`, '', s.id)).join('')}</div>
      <p>¿Es otra cosa y te preocupa? Habla con tu médico o ve al hospital.</p>${boton('salir', 'Cancelar', 'enlace')}${avisoMedico()}`);
  }

  /* ---------- Navegación ---------- */
  const vistaFamilia = () => cuidado() ? cuidado().vistaFamilia() : vistaHoy();
  const vistaCuidar = () => cuidado() ? cuidado().vistaCuidar() : vistaHoy();
  const VISTAS = {
    familia: vistaFamilia, cuidar: vistaCuidar,
    hoy: vistaHoy, resumen: vistaResumen, mas: vistaMas,
    'anotar-otros': vistaAnotarOtros, 'anotar-atencion': vistaAnotarAtencion, 'anotar-temp': vistaAnotarTemp, 'anotar-pulso': vistaAnotarPulso, 'anotar-orina': vistaAnotarOrina, 'anotar-liquido': vistaAnotarLiquido, 'anotar-vomito': vistaAnotarVomito, 'anotar-remedio': vistaAnotarRemedio, 'anotar-lab': vistaAnotarLab,
    compartir: vistaCompartir, informacion: vistaInformacion, hospitales: vistaHospitales, lepto: vistaLepto, reporte: vistaReporte, dictar: vistaDictar, empezar: vistaEmpezar, ficha: vistaFicha, pacientes: vistaPacientes, recordatorios: vistaRecordatorios, copia: vistaCopia, instalar: vistaInstalar, privacidad: vistaPrivacidad
  };
  const PRINCIPALES = ['hoy', 'resumen', 'mas'];
  const vistaActual = () => VISTAS[location.hash.slice(1)] ? location.hash.slice(1) : 'hoy';

  /* Para lectores de pantalla: un subtítulo que va directo bajo el título es de nivel 2. */
  function ordenarTitulos(caja) {
    let hayDos = false;
    caja.querySelectorAll('h2, h3').forEach(h => { if (h.tagName === 'H2') hayDos = true; else if (!hayDos) h.setAttribute('aria-level', '2'); });
  }

  function pintar() {
    const v = vistaActual();
    if (window.Mapa && window.Mapa.quitar) window.Mapa.quitar();
    problemas = `${guarda ? '' : `<div role="alert"><p class="error">${NO_GUARDADO}</p>${boton('reintentar-guardar', 'Volver a intentar', 'enlace')}</div>`}${danado ? '<p class="error">No se pudieron abrir unos datos de antes. Quedaron guardados aparte.</p>' : ''}`;
    app.dataset.vista = v;
    app.dataset.principal = estado && PRINCIPALES.includes(v) ? '1' : '';
    if (!estado) {
      /* Un celular que solo mira a un familiar no necesita anotar nada. */
      const c = cuidado();
      const pantalla = c && (v === 'cuidar' || (v === 'hoy' && (c.invitado() || c.mirando()))) ? vistaCuidar
        : c && c.invitado() && v === 'instalar' ? vistaInstalar : vistaBienvenida;
      app.innerHTML = `${problemas}${pantalla()}`;
      return;
    }
    const principal = PRINCIPALES.includes(v);
    /* Las tres secciones ponen sus avisos debajo de su propia franja. */
    app.innerHTML = `${principal ? '' : problemas}${VISTAS[v]()}
      ${principal ? `<nav aria-label="Secciones">${[['hoy', 'Hoy'], ['resumen', 'Para el médico'], ['mas', 'Más']].map(([k, t]) => `<a href="#${k}"${k === v ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav>` : ''}`;
    ponerBorrador();
    ordenarTitulos(app);
    if (v === 'hospitales' && mapaAbierto) ponerMapa();
    if (v === 'reporte') ponerVerificador();
    ajustarHorasOrina();
    ponerRegla();
    app.querySelectorAll('textarea:not([readonly])').forEach(crecer);
    app.querySelectorAll('input[inputmode="numeric"]:not(.dma), input[inputmode="decimal"]').forEach(c => { c.maxLength = 9; });
    const t = app.querySelector('.desliza');
    const dia = L.diaEnfermedad(estado.ficha.inicio, Date.now());
    if (t && dia > 2) {
      const celdas = t.querySelectorAll('tr:first-child > *');
      const col = celdas[Math.min(dia, 10) - 1];
      if (col) t.scrollLeft = col.offsetLeft - celdas[0].offsetWidth;
    }
  }

  function ponerMapa() {
    const caja = app.querySelector('#mapa');
    if (!caja) return;
    /* En orden de distancia: el mapa encuadra a los tres primeros. */
    const lugares = cercanos().todos.map((c, i) => ({ lat: c.x[8], lon: c.x[9], numero: i + 1, nombre: c.x[3], km: c.km })).sort((a, b) => a.km - b.km);
    window.Mapa.dibujar(caja, ubicacion, lugares)
      .catch(() => { caja.textContent = 'No se pudo abrir el mapa. Revisa tu internet.'; caja.removeAttribute('data-sin-traducir'); });
  }

  /* La regla y la casilla muestran el mismo número. La regla solo escribe cuando
     la persona la mueve: abrir la pantalla no anota nada. */
  function ponerRegla() {
    const regla = app.querySelector('.regla'), caja = app.querySelector('#v-temp');
    if (!regla || !caja) return;
    let laMueve = false;
    const irA = v => {
      const n = Number(String(v).replace(',', '.'));
      const x = Number.isFinite(n) && n >= REGLA.desde && n <= REGLA.hasta ? n : 37;
      regla.scrollLeft = Math.round((x - REGLA.desde) * 10) * REGLA.paso;
    };
    irA(caja.value);
    ['pointerdown', 'touchstart', 'wheel'].forEach(t => regla.addEventListener(t, () => { laMueve = true; }, { passive: true }));
    const escribirValor = i => {
      const v = (REGLA.desde + Math.max(0, Math.min((REGLA.hasta - REGLA.desde) * 10, i)) / 10).toFixed(1);
      if (caja.value === v) return;
      caja.value = v; anotarBorrador(caja);
    };
    regla.addEventListener('scroll', () => { if (laMueve) escribirValor(Math.round(regla.scrollLeft / REGLA.paso)); });
    regla.addEventListener('click', e => {
      const m = e.target.closest('span');
      if (!m) return;
      const i = [...regla.children].indexOf(m);
      laMueve = false; regla.scrollLeft = i * REGLA.paso; escribirValor(i);
    });
    caja.addEventListener('input', () => { laMueve = false; irA(caja.value); });
  }

  /* Lo escrito y aún no guardado sobrevive a una recarga. */
  const claveBorrador = form => form.dataset.paciente + ':' + form.id;
  /* Aceptar se marca cada vez: no se guarda con lo demás. */
  const SIN_BORRADOR = /^(x-acepto|web)$/;
  function ponerBorrador() {
    app.querySelectorAll('form[data-paciente]').forEach(form => {
      const d = borrador[claveBorrador(form)];
      if (!d) return;
      for (const [n, v] of Object.entries(d)) {
        if (SIN_BORRADOR.test(n)) continue;
        const el = form.elements[n];
        /* Un borrador dañado no debe dejar la pantalla en blanco. */
        if (!(el instanceof Element || el instanceof RadioNodeList)) continue;
        if (el.type === 'checkbox') el.checked = v; else el.value = v;
        const uno = el instanceof Element ? el : el[0];
        const det = uno && uno.closest('details');
        if (det && v) det.open = true;
      }
    });
  }
  function anotarBorrador(el) {
    const form = el.form;
    if (!form || !form.dataset.paciente || !el.name || SIN_BORRADOR.test(el.name)) return;
    (borrador[claveBorrador(form)] = borrador[claveBorrador(form)] || {})[el.name] = el.type === 'checkbox' ? el.checked : el.value;
    escribir(CLAVE_BORRADOR, borrador);
  }
  app.addEventListener('input', e => anotarBorrador(e.target));
  const limpiarBorrador = prefijo => {
    for (const k of Object.keys(borrador)) if (k.startsWith(prefijo || '')) delete borrador[k];
    escribir(CLAVE_BORRADOR, borrador);
  };

  /* ---------- Aviso con Deshacer ---------- */
  let reloj = null;
  function brindis(mensaje, deshacer) {
    clearTimeout(reloj);
    avisoBajo.innerHTML = `<div><span>${esc(mensaje)}</span>${deshacer ? '<button type="button" data-accion="deshacer">Deshacer</button>' : ''}</div>`;
    ultimoAnotado = deshacer || null;
    reloj = setTimeout(cerrarBrindis, 6000);
  }
  /* No se dice "anotado" si no quedó guardado en el celular. */
  const avisoGuardado = mensaje => guarda ? mensaje : NO_GUARDADO;
  function cerrarBrindis() { clearTimeout(reloj); avisoBajo.innerHTML = ''; ultimoAnotado = null; }
  let ultimoAnotado = null;
  let copiaPorConfirmar = 0;
  function anotar(listaNombre, dato, mensaje) {
    estado[listaNombre].push(dato);
    guardar();
    brindis(avisoGuardado(mensaje), { paciente: estado.id, lista: listaNombre, id: dato.id });
  }

  /* ---------- Guardar formularios ---------- */
  function leerNumero(form, nombre, texto, min, max, entero) {
    const n = L.numero(form.elements[nombre].value, entero);
    if (n === null) return null;
    if (Number.isNaN(n) || n < min || n > max) throw new Error(`Revisa ${texto}: escribe un número entre ${min} y ${max}.`);
    return n;
  }
  const REVISA_FECHA = 'Revisa la fecha. Se escribe día/mes/año, por ejemplo 05/01/2027.';
  /* Lo que está vacío se toma de ahora. NaN si la fecha no existe. */
  function momentoElegido(form, prefijo) {
    const f = form.elements[prefijo + '-fecha'].value.trim(), h = form.elements[prefijo + '-hora'].value;
    if (!f && !h) return Date.now();
    const dia = f ? L.leerFecha(f) : L.fechaLocal(Date.now());
    return dia ? new Date(`${dia}T${h || L.horaLocal(Date.now())}`).getTime() : NaN;
  }
  function momento(form, prefijo) {
    const ts = momentoElegido(form, prefijo);
    if (Number.isNaN(ts)) throw new Error(REVISA_FECHA);
    if (!(ts <= Date.now() + 60000)) throw new Error('La fecha no puede ser futura.');
    return ts;
  }
  const soloConDatos = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== ''));

  const FORMULARIOS = {
    'f-temp'(f) {
      let crudo = f.elements['v-temp'].value.trim();
      /* "385" se entiende como 38.5: es como se suele teclear con apuro. */
      if (/^(3\d|4[0-5])\d$/.test(crudo)) f.elements['v-temp'].value = crudo.slice(0, 2) + '.' + crudo[2];
      const r = soloConDatos({ fiebre: f.elements['v-fiebre'].value, temp: leerNumero(f, 'v-temp', 'la temperatura', 30, 45) });
      if (!Object.keys(r).length) throw new Error('Escribe la temperatura o marca si hay fiebre.');
      if (r.temp != null && !r.fiebre) throw new Error('Marca si tienes fiebre: Sí o No.');
      const donde = f.elements['v-donde'] ? f.elements['v-donde'].value : '';
      const bajar = f.elements['v-bajar'] ? f.elements['v-bajar'].value : '';
      const registro = { id: nuevoId(), ts: momento(f, 'v'), ...r, ...(donde && r.temp != null ? { donde } : {}), ...(bajar ? { bajar } : {}) };
      const duda = L.fiebreDudosa(registro, estado.registros);
      anotar('registros', registro, duda ? 'Anotado. Revisa la temperatura y la fiebre' : 'Temperatura anotada');
    },
    'f-pulso'(f) {
      const r = soloConDatos({
        pulso: leerNumero(f, 'v-pulso', 'el pulso', 20, 250, true),
        llenado: leerNumero(f, 'v-llenado', 'el llenado capilar', 0, 15),
        pas: leerNumero(f, 'v-pas', 'la presión máxima', 40, 260, true),
        pad: leerNumero(f, 'v-pad', 'la presión mínima', 20, 180, true)
      });
      if (!Object.keys(r).length) throw new Error('Anota al menos un dato.');
      if ((r.pas == null) !== (r.pad == null)) throw new Error('Anota los dos números de la presión.');
      if (r.pas != null && r.pas <= r.pad) throw new Error('La presión máxima debe ser mayor que la mínima.');
      anotar('registros', { id: nuevoId(), ts: momento(f, 'v'), ...r }, 'Anotado');
    },
    'f-orina'(f) {
      const sinMedir = f.elements['o-sinmedir'].checked;
      if (f.elements['o-nose'].checked) {
        if (sinMedir || f.elements['o-ml'].value.trim()) throw new Error('Marcaste «No sé si orinó»: deja vacío cuánto y no marques que orinó.');
        return anotar('orina', { id: nuevoId(), ts: momento(f, 'o'), ml: null, horas: null, color: '', nose: true }, 'Anotado');
      }
      const ml = sinMedir ? null : leerNumero(f, 'o-ml', 'el volumen', 0, 3000, true);
      const horas = leerNumero(f, 'o-horas', 'las horas', 0.25, 72);
      if (!sinMedir && (ml === null || horas === null)) throw new Error('Anota cuánto y las horas, o marca que no lo mediste.');
      anotar('orina', { id: nuevoId(), ts: momento(f, 'o'), ml, horas, color: f.elements['o-color'].value }, 'Orina anotada');
    },
    'f-remedio'(f) {
      const cual = f.elements['r-cual'].value;
      const nombre = cual === 'otro' ? f.elements['r-otro'].value.replace(/\s+/g, ' ').trim() : cual;
      if (!nombre) throw new Error('Marca qué tomaste. Si es otro, escribe su nombre.');
      const mg = leerNumero(f, 'r-mg', 'los mg', 1, 5000, true);
      anotar('remedios', { id: nuevoId(), ts: momento(f, 'r'), nombre, ...soloConDatos({ mg }) }, 'Anotado');
    },
    'f-liq'(f) {
      const ml = leerNumero(f, 'q-ml', 'la cantidad', 10, 3000, true);
      if (ml === null) throw new Error('Anota la cantidad.');
      anotar('liquidos', conSuero({ id: nuevoId(), ts: momento(f, 'q'), ml }), `${ml} mL anotados`);
    },
    'f-vomito'(f) {
      if (!f.elements['m-hora'].value) throw new Error('Anota la hora.');
      anotarVomito(momento(f, 'm'));
    },
    'f-atencion'(f) {
      const atendido = f.elements['c-atendido'].value;
      if (!atendido) throw new Error('Marca si te atendieron: Sí o No.');
      const crudo = f.elements['c-proximo'].value.trim();
      const proximo = crudo ? L.leerFecha(crudo) : '';
      if (proximo === null) throw new Error(REVISA_FECHA);
      const ts = momento(f, 'c');
      if (proximo && proximo < L.fechaLocal(ts)) throw new Error('El próximo control no puede ser antes de ese día.');
      const limpio = n => f.elements[n].value.replace(/\s+/g, ' ').trim();
      anotar('atenciones', { id: nuevoId(), ts, ...soloConDatos({ atendido, donde: limpio('c-donde'), indicaciones: limpio('c-indicaciones'), proximo }) }, 'Anotado');
    },
    'f-lab'(f) {
      const r = soloConDatos({
        hto: leerNumero(f, 'l-hto', 'el hematocrito', 10, 75),
        leu: leerNumero(f, 'l-leu', 'los leucocitos', 100, 200000, true),
        plt: leerNumero(f, 'l-plt', 'las plaquetas', 1000, 1500000, true),
        tgo: leerNumero(f, 'l-tgo', 'la TGO', 1, 20000, true),
        tgp: leerNumero(f, 'l-tgp', 'la TGP', 1, 20000, true),
        ns1: f.elements['l-ns1'].value, igm: f.elements['l-igm'].value, pcr: f.elements['l-pcr'].value, lepto: f.elements['l-lepto'].value
      });
      if (!Object.keys(r).length) throw new Error('Anota al menos un resultado.');
      anotar('lab', { id: nuevoId(), ts: momento(f, 'l'), ...r }, 'Análisis anotado');
    },
    'f-ficha'(f) {
      const a = estado.ficha;
      /* La pantalla "Datos básicos" trae solo algunos campos: el resto se conserva. */
      const hay = n => !!f.elements[n];
      const v = (n, antes) => hay(n) ? f.elements[n].value.trim() : antes;
      const num = (n, antes, ...resto) => hay(n) ? leerNumero(f, n, ...resto) : antes;
      const marcado = (n, antes) => hay(n) ? f.elements[n].checked : antes;
      let talla = a.talla;
      if (hay('p-talla')) {
        talla = L.numero(v('p-talla'));
        if (talla > 3) talla = talla / 100;
        if (talla !== null && !(talla >= 0.3 && talla <= 2.5)) throw new Error('Revisa la talla: en metros, por ejemplo 1.65.');
      }
      let inicio = a.inicio;
      if (hay('p-inicio')) {
        inicio = v('p-inicio') ? L.leerFecha(v('p-inicio')) : '';
        if (inicio === null) throw new Error(REVISA_FECHA);
      }
      if (inicio && inicio > L.fechaLocal(Date.now())) throw new Error('Ese día todavía no llega. Elige otro.');
      let nacimiento = a.nacimiento;
      if (hay('p-nacimiento')) {
        nacimiento = v('p-nacimiento') ? L.leerFecha(v('p-nacimiento')) : '';
        if (nacimiento === null) throw new Error(REVISA_FECHA);
        if (nacimiento && nacimiento > L.fechaLocal(Date.now())) throw new Error('Ese día todavía no llega. Elige otro.');
        if (nacimiento && L.mesesCumplidos(nacimiento, Date.now()) > 1440) throw new Error(REVISA_FECHA);
      }
      let edad = num('p-edad', a.edad, 'la edad', 0, 120, true);
      let edadMeses = num('p-meses', a.edadMeses, 'los meses', 0, 23, true);
      if (edadMeses != null) {
        if (edad != null && edad >= 2) edadMeses = null;
        else edad = Math.floor(edadMeses / 12);
      }
      estado.ficha = {
        ...(edadMeses != null ? { edadMeses } : {}),
        nombre: v('p-nombre', a.nombre).replace(/\s+/g, ' '), telefono: v('p-telefono', a.telefono), inicio, talla,
        edad,
        peso: num('p-peso', a.peso, 'el peso', 1, 300),
        metaLiquidos: num('p-meta', a.metaLiquidos, 'la meta de líquidos', 200, 8000, true),
        dm: marcado('p-dm', a.dm), hta: marcado('p-hta', a.hta), gestante: marcado('p-gestante', a.gestante),
        obesidad: marcado('p-obesidad', a.obesidad), riesgoSocial: marcado('p-riesgoSocial', a.riesgoSocial),
        ...Object.fromEntries(L.OTROS_RIESGOS.map(([clave]) => [clave, marcado('p-' + clave, a[clave])])),
        otro: v('p-otro', a.otro).replace(/\s+/g, ' '), medicamentos: v('p-medicamentos', a.medicamentos),
        exposicion: a.exposicion
      };
      if (nacimiento) estado.ficha = L.conEdad({ ...estado.ficha, nacimiento }, Date.now());
      guardar();
    },
    'f-lepto'(f) {
      const e = { ts: Date.now() };
      for (const q of L.PREGUNTAS_LEPTO) e[q.id] = f.elements['e-' + q.id].value;
      if (!L.PREGUNTAS_LEPTO.some(q => e[q.id])) throw new Error('Responde al menos una pregunta.');
      estado.ficha.exposicion = e;
      guardar();
    }
  };

  function recordar(form, via) {
    const horas = [0, 1, 2, 3].map(i => form.elements['r-h' + i].value).filter(D.horaValida);
    if (!horas.length) throw new Error('Anota al menos una hora.');
    const dias = leerNumero(form, 'r-dias', 'los días', 1, 30, true);
    if (dias === null) throw new Error('Anota cuántos días.');
    if (via === 'notificacion' && !form.elements['r-consiento'].checked) throw new Error('Marca la casilla para activar las notificaciones.');
    libro.recordatorios = D.limpiarRecordatorios({ horas });
    guardarLibro();
    if (via === 'notificacion') return activarAvisos(libro.recordatorios.horas, dias);
    descargar('recordatorios.ics', 'text/calendar', D.ics(libro.recordatorios.horas, dias, Date.now()));
    avisoMas = 'Archivo creado. Ábrelo con tu calendario para agregar los avisos.';
    pintar(); window.scrollTo(0, 0);
  }

  function revisarCodigo(form) {
    const codigo = form.elements['k-codigo'].value.trim();
    const error = form.querySelector('.error');
    if (!codigo) { error.textContent = 'Escribe el código.'; return; }
    const paciente = estado.id;
    error.textContent = 'Revisando…';
    C.pedir('POST', 'api/invitacion', { codigo }).then(r => {
      consentimiento = { codigo, paciente, consultorio: r.consultorio, registrado: r.nombre };
      avisoCompartir = '';
      pintar(); window.scrollTo(0, 0);
    }, e => { error.textContent = e.message; });
  }
  /* Estos avisos se ven en «Hoy»: si lo anotado en otra pantalla deja uno, se vuelve ahí. */
  const hayAvisoGrave = () => L.avisosGraves(estado, Date.now()).length > 0 || P.avisos(estado, Date.now()).length > 0;

  function guardarDictado(form) {
    const elegidos = dictado.items.filter((x, i) => form.elements['d-' + i].checked);
    if (!elegidos.length) throw new Error('Marca al menos uno.');
    const ts = Date.now();
    const registros = registrosDictados(elegidos, ts);
    const sinFiebre = registros.filter(r => r.temp != null && !r.fiebre);
    if (sinFiebre.length) {
      const fiebre = form.elements['d-fiebre'] && form.elements['d-fiebre'].value;
      if (!fiebre) throw new Error('Marca si tienes fiebre: Sí o No.');
      for (const r of sinFiebre) r.fiebre = fiebre;
    }
    for (const x of elegidos) if (x.lista !== 'registros') estado[x.lista].push({ id: nuevoId(), ts: ts - (x.hace || 0) * 60000, ...x.datos });
    for (const r of registros) estado.registros.push({ id: nuevoId(), ...r });
    const alarmas = dictado.alarmas;
    dictado = null; textoDictado = '';
    guardar();
    const duda = registros.some(r => r.temp != null && L.fiebreDudosa(r, estado.registros));
    brindis(avisoGuardado(duda ? 'Anotado. Revisa la temperatura y la fiebre' : elegidos.length === 1 ? 'Anotado' : `${elegidos.length} datos anotados`));
    if (alarmas.length) { pintarEnSitio(); pantallaElegir(); } else if (hayAvisoGrave()) reemplazar('hoy'); else volver();
  }

  app.addEventListener('submit', e => {
    e.preventDefault();
    const form = e.target;
    if (form.id === 'f-familia') return cuidado().pegar(form);
    /* Un formulario pintado para otro paciente no se guarda. */
    if (form.dataset.paciente && form.dataset.paciente !== estado.id) return pintar();
    try {
      if (form.id === 'f-recordar') return recordar(form, e.submitter && e.submitter.value);
      if (form.id === 'f-codigo') return revisarCodigo(form);
      if (form.id === 'f-reporte') return enviarReporte(form);
      if (form.id === 'f-dictar') {
        dejarDeDictar();
        textoDictado = form.elements['t-dictado'].value.trim();
        if (!textoDictado) throw new Error('Escribe o di algo primero.');
        dictado = { paciente: estado.id, ...L.interpretarDictado(textoDictado) };
        return pintarEnSitio();
      }
      if (form.id === 'f-confirmar') return guardarDictado(form);
      FORMULARIOS[form.id](form);
    } catch (err) {
      form.querySelector('.error').textContent = err.message;
      return;
    }
    limpiarBorrador(claveBorrador(form));
    if (form.id === 'f-lepto') {
      pintarEnSitio();
      const r = app.querySelector('#f-lepto + .bloque');
      if (r) r.scrollIntoView({ block: 'center' });
      return;
    }
    /* Después de una atención se vuelve a preguntar por las señales de alarma. */
    if (form.id === 'f-atencion' && form.elements['c-atendido'].value === 'si') {
      reemplazar('hoy');
      control = { paso: 0, respuestas: {}, nota: 'Anotaste que te vieron. Revisemos las señales de alarma otra vez.' };
      return pintarPregunta();
    }
    /* El aviso sobre el paracetamol se ve al momento de guardar. */
    if (form.id === 'f-remedio' && (P.topeParacetamol(estado, Date.now()) || P.remediosDelDia(estado, Date.now()).doble)) {
      pintarEnSitio();
      const aviso = app.querySelector('#f-remedio ~ .bloque');
      if (aviso) aviso.scrollIntoView({ block: 'center' });
      return;
    }
    if (form.id === 'f-ficha' && vistaActual() === 'empezar') return reemplazar(sesion(CLAVE_INVITACION) ? 'compartir' : 'hoy');
    if (form.id === 'f-ficha') brindis(avisoGuardado('Datos guardados'));
    if (['f-pulso', 'f-orina', 'f-lab'].includes(form.id) && hayAvisoGrave()) return reemplazar('hoy');
    volver();
  });

  /* ---------- Archivos ---------- */
  function descargar(nombre, tipo, contenido) {
    const url = URL.createObjectURL(new Blob([contenido], { type: tipo + ';charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = nombre;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  /* En el nombre del archivo no caben barras: dd-mm-aaaa. */
  const fechaArchivo = () => L.fechaDMA(L.fechaLocal(Date.now())).replace(/\//g, '-');

  /* Las cajas de texto crecen para que se vea todo lo escrito. */
  function crecer(t) { if (!t.offsetParent) return; t.style.height = 'auto'; t.style.height = t.scrollHeight + 3 + 'px'; }
  app.addEventListener('input', e => { if (e.target.matches('textarea:not([readonly])')) crecer(e.target); });
  app.addEventListener('toggle', e => e.target.querySelectorAll('textarea:not([readonly])').forEach(crecer), true);
  app.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('textarea.linea')) e.preventDefault(); });

  app.addEventListener('input', e => {
    if (e.target.id !== 't-dictado') return;
    /* Quien escribe encima manda: el dictado se corta para no pisarlo. */
    if (dictador && dictador.activo()) { dejarDeDictar(); avisoDictado(''); }
    textoDictado = e.target.value;
    olvidarEntendido(e.target);
  });
  function elegirFecha(calendario) {
    const caja = document.getElementById(calendario.dataset.para);
    if (!calendario.value) return;
    caja.value = L.fechaDMA(calendario.value);
    caja.dispatchEvent(new Event('input', { bubbles: true }));
    caja.dispatchEvent(new Event('change', { bubbles: true }));
    app.querySelectorAll(`[data-accion="poner"][data-valor^="${caja.id}:"]`).forEach(b => b.setAttribute('aria-pressed', b.dataset.valor === `${caja.id}:${caja.value}`));
  }
  /* En la computadora, tocar el dibujo del calendario lo abre. */
  app.addEventListener('click', e => {
    if (e.target.matches('.calendario input') && e.target.showPicker) { try { e.target.showPicker(); } catch (err) { /* ya está abierto */ } }
  });
  app.addEventListener('input', e => {
    const c = e.target;
    if (c.matches('input.dma') && c.selectionStart === c.value.length) c.value = L.formatoFecha(c.value);
  });
  app.addEventListener('change', async e => {
    anotarBorrador(e.target);
    if (e.target.matches('.calendario input')) return elegirFecha(e.target);
    if (e.target.id === 'o-fecha' || e.target.id === 'o-hora') ajustarHorasOrina();
    if (e.target.id === 'x-departamento') { lugarReporte = { departamento: e.target.value, distrito: '' }; avisoReporte = ''; limpiarBorrador(estado.id + ':f-reporte'); return pintarEnSitio(); }
    if (e.target.id === 'x-distrito') { lugarReporte.distrito = e.target.value; return; }
    if (e.target.id === 'h-departamento') { escribir(CLAVE_DEPARTAMENTO, e.target.value); ubicacion = null; provinciaElegida = distritoElegido = ''; return pintarEnSitio(); }
    if (e.target.id === 'h-provincia') { ubicacion = null; provinciaElegida = e.target.value; distritoElegido = ''; return pintarEnSitio(); }
    if (e.target.id === 'h-distrito') { ubicacion = null; distritoElegido = e.target.value; return pintarEnSitio(); }
    if (e.target.id === 'r-nombre') { conNombre = e.target.checked ? estado.id : null; return pintarEnSitio(); }
    if (e.target.id === 'q-sro') { sueroDe = e.target.checked ? estado.id : null; return; }
    if (e.target.id !== 'c-archivo' || !e.target.files[0]) return;
    const archivo = e.target.files[0];
    try {
      if (archivo.size > 5e6) throw new Error('El archivo es demasiado grande para ser una copia.');
      const r = D.unir(libro, D.leerCopia(await archivo.text()));
      libro = r.libro; elegirActivo(); guardarLibro();
      programarEnvio();
      avisoMas = avisoGuardado(`Copia restaurada: ${r.pacientes} paciente(s) y ${r.anotaciones} anotación(es) que faltaban.${r.omitidas ? ` No se trajo lo que habías borrado o corregido (${r.omitidas}).` : ''}${r.porEnviar ? ' Lo recuperado también se envía al consultorio.' : ''}`);
    } catch (err) { avisoMas = err.message; }
    if (estado) ir('copia'); else pintar();
    window.scrollTo(0, 0);
  });

  /* ---------- Acciones ---------- */
  function confirmar(clave, repintar) {
    if (porConfirmar === clave) { porConfirmar = null; return true; }
    porConfirmar = clave;
    repintar();
    return false;
  }

  const ACCIONES = {
    hablar() { escuchar(); },
    escribir() { const c = document.getElementById('v-temp'); c.focus(); c.select(); },
    idioma(v) { if (v !== I.actual()) I.cambiar(v); },
    letra() {
      const si = !letraGrande();
      document.documentElement.classList.toggle('letra-grande', si);
      escribir(CLAVE_LETRA, si);
      pintarEnSitio();
    },
    noche() { window.Tema.alternar(); pintarEnSitio(); },
    async 'apagar-avisos'() {
      const a = leer(CLAVE_AVISOS);
      escribir(CLAVE_AVISOS, null);
      if (!a || !a.destino) return decirAviso('Notificaciones apagadas.');
      decirAviso('Apagando…');
      const enServidor = await window.Avisos.apagar(a.destino);
      decirAviso(enServidor ? 'Notificaciones apagadas.' : 'Este celular ya no las pide. El servidor no respondió: borra las horas más tarde.');
    },
    async 'probar-aviso'() {
      const a = avisosActivos();
      if (!a) return;
      try {
        const r = await window.Avisos.probar(a.destino);
        decirAviso(r.ok ? 'Enviamos un aviso de prueba. Debe llegar en unos segundos.' : 'No se pudo enviar el aviso de prueba. Apaga las notificaciones y actívalas otra vez.');
      } catch (e) {
        if (e.estado === 404) { await revisarAvisos(); return decirAviso('Espera un momento e inténtalo otra vez.'); }
        decirAviso(e.estado === 429 ? 'Espera un minuto antes de probar otra vez.' : 'No se pudo enviar. Revisa tu internet.');
      }
    },
    actualizar() { location.reload(); },
    'enviar-ahora'() { if (estado.vinculo) { estado.vinculo.pendiente = true; guardarLibro(); enviarPendientes(); } },
    'cancelar-compartir'() { consentimiento = null; sesion(CLAVE_INVITACION, null); ir('mas'); },
    async 'aceptar-compartir'() {
      const c = consentimiento, p = estado;
      if (!c || c.paciente !== p.id) return;
      if (!document.getElementById('x-consiento').checked) { document.getElementById('error-compartir').textContent = 'Marca la casilla para aceptar.'; return; }
      try {
        const r = await C.pedir('POST', 'api/vincular', { codigo: c.codigo, acepta: true, datos: C.datosDe(p) });
        p.vinculo = { token: r.token, consultorio: r.consultorio, desde: Date.now(), enviado: Date.now(), pendiente: false };
        p.tocado = true; consentimiento = null; sesion(CLAVE_INVITACION, null); guardarLibro(); pintar(); window.scrollTo(0, 0);
      } catch (e) {
        const caja = document.getElementById('error-compartir');
        if (caja) caja.textContent = e.message;
      }
    },
    async 'dejar-compartir'() {
      if (!confirmar('dejar-compartir', pintarEnSitio)) return;
      const p = estado;
      try { await C.pedir('DELETE', 'api/mi', null, p.vinculo.token); avisoCompartir = 'Dejaste de compartir. Se borró del consultorio lo que enviaste.'; }
      catch (e) {
        if (e.estado !== 401) { avisoCompartir = 'No se pudo avisar al consultorio. Inténtalo con conexión.'; return pintarEnSitio(); }
        avisoCompartir = 'Este celular ya no estaba vinculado.';
      }
      delete p.vinculo; guardarLibro(); pintar(); window.scrollTo(0, 0);
    },
    'empezar-control'() { control = { paso: 0, respuestas: {} }; pintarPregunta(); },
    responder(v) {
      const s = L.SIGNOS[control.paso];
      control.respuestas[s.id] = v;
      const ts = Date.now();
      if (v === 'si') {
        const c = { id: nuevoId(), ts, respuestas: control.respuestas };
        estado.controles.push(c);
        estado.alarmas.push({ id: nuevoId(), ts, signo: s.id, control: c.id });
        control = null; guardar(); pantallaAlarma();
      } else if (control.paso < L.SIGNOS.length - 1) { control.paso++; pintarPregunta(); }
      else {
        const c = { id: nuevoId(), ts, respuestas: control.respuestas };
        estado.controles.push(c); control = null; guardar(); pantallaFin(c);
      }
    },
    anterior() { control.paso--; pintarPregunta(); },
    salir() { cerrar(); },
    escuchar() { leerPantalla(); },
    'elegir-signo'() { pantallaElegir(); },
    signo(v) { estado.alarmas.push({ id: nuevoId(), ts: Date.now(), signo: v }); guardar(); pantallaAlarma(); },
    'ver-alarma'() { pantallaAlarma(); },
    'cerca-de-mi'() { if (ubicacion !== 'buscando') buscarUbicacion(); },
    'por-departamento'() { ubicacion = null; mapaAbierto = false; pintarEnSitio(); },
    'ver-mapa'() { mapaAbierto = true; pintarEnSitio(); },
    'mi-provincia'() {
      const aqui = lugarDe(ubicacion.distrito);
      escribir(CLAVE_DEPARTAMENTO, aqui[1]); provinciaElegida = aqui[2]; distritoElegido = aqui[0];
      ubicacion = null; mapaAbierto = false; pintar(); window.scrollTo(0, 0);
    },
    'error-alarma'() {
      if (!confirmar('error-alarma', pantallaAlarma)) return;
      L.quitarSenal(estado, L.senales(estado).filter(x => !x.porConteo).pop());
      guardar(); pantallaAlarma();
    },
    async 'avisar-familia'() {
      try { await navigator.share({ text: textoFamilia() }); }
      catch (e) { if (e.name !== 'AbortError') brindis('No se pudo abrir. Llama a tu familia.'); }
    },
    'ver-resumen'() { cerrar(); ir('resumen'); },
    'ver-vomitos'() { cerrar(); ir('anotar-vomito'); },
    'ver-hospitales'() { cerrar(); ir('hospitales'); },
    volver() { volver(); },
    'reintentar-guardar'() { if (guardarLibro()) brindis('Guardado'); pintarEnSitio(); },
    pestana(v) { pestanaResumen = v; pintarEnSitio(); },
    poner(v) {
      const i = v.indexOf(':'), c = document.getElementById(v.slice(0, i));
      c.value = v.slice(i + 1);
      anotarBorrador(c);
      app.querySelectorAll(`[data-accion="poner"][data-valor^="${v.slice(0, i)}:"]`).forEach(b => b.setAttribute('aria-pressed', b.dataset.valor === v));
    },
    punto(v, el) { el.closest('.tarjeta').querySelector('.lectura').textContent = v; },
    borrar(v) {
      if (!confirmar('borrar' + v, pintarEnSitio)) return;
      const [l, id] = v.split(':');
      L.quitarAnotacion(estado, l, id);
      guardar(); pintarEnSitio();
    },
    deshacer() {
      const u = ultimoAnotado;
      const p = u && libro.pacientes.find(x => x.id === u.paciente);
      if (p) { L.quitarAnotacion(p, u.lista, u.id); if (p.vinculo) { p.vinculo.pendiente = true; programarEnvio(); } guardarLibro(); }
      brindis('Se quitó la anotación');
      pintarEnSitio();
    },
    'nuevo-paciente'() {
      /* Si hay un paciente en blanco, se usa ese. */
      let p = libro.pacientes.find(x => !x.ejemplo && !x.tocado);
      if (!p) { p = D.paciente(); libro.pacientes.push(p); }
      ver(p.id, 'empezar');
    },
    'ver-ejemplo'() { const p = casoEjemplo(); libro.pacientes.push(p); ver(p.id, 'hoy'); },
    activar(v) { ver(v, 'hoy'); },
    'borrar-paciente'(v) {
      const p = libro.pacientes.find(x => x.id === v);
      if (!p) return;
      if (p.vinculo) return brindis('Primero deja de compartir con el médico.');
      if (p.familia) return brindis('Primero deja de compartir con tu familia.');
      if (!(p.ejemplo && !p.tocado) && !confirmar('borrar-paciente' + v, pintarEnSitio)) return;
      libro.pacientes = libro.pacientes.filter(x => x !== p);
      limpiarBorrador(p.id + ':'); elegirActivo(); guardarLibro(); ir('hoy');
    },
    'borrar-todo'() {
      if (libro.pacientes.some(p => p.vinculo)) return brindis('Primero deja de compartir con el médico.');
      if (libro.pacientes.some(p => p.familia)) return brindis('Primero deja de compartir con tu familia.');
      if (!confirmar('borrar-todo', pintarEnSitio)) return;
      if (cuidado()) cuidado().borrar();
      const avisos = leer(CLAVE_AVISOS);
      if (avisos && avisos.destino && window.Avisos) window.Avisos.apagar(avisos.destino);
      libro = D.limpiarLibro(null); borrador = {}; avisoMas = ''; danado = false; copiaPorConfirmar = 0;
      try { Object.keys(localStorage).filter(k => k.startsWith('vigia-dengue:') && !PREFERENCIAS.includes(k)).forEach(k => localStorage.removeItem(k)); } catch (e) { guarda = false; }
      /* Lo temporal de esta visita (la invitación del médico) también se va. */
      try { Object.keys(sessionStorage).filter(k => k.startsWith('vigia-dengue:')).forEach(k => sessionStorage.removeItem(k)); } catch (e) { /* sin almacenamiento */ }
      elegirActivo(); ir('hoy');
    },
    vaso(v) {
      const d = { id: nuevoId(), ts: Date.now(), ml: Number(v) };
      /* La casilla solo vale en la pantalla de líquidos, donde se ve. */
      const enPantalla = vistaActual() === 'anotar-liquido';
      anotar('liquidos', enPantalla ? conSuero(d) : d, `${v} mL anotados`); pintarEnSitio();
      /* Desde Hoy no hay casilla de suero: se puede marcar en el aviso. */
      if (!enPantalla && guarda) avisoBajo.firstElementChild.insertAdjacentHTML('beforeend', '<button type="button" data-accion="fue-suero">Era suero oral</button>');
    },
    vomito() { anotarVomito(Date.now()); },
    'fue-suero'() {
      const u = ultimoAnotado;
      const x = u && estado.id === u.paciente && estado.liquidos.find(l => l.id === u.id);
      if (!x) return;
      x.sro = true;
      guardar(); brindis('Anotado como suero oral'); pintarEnSitio();
    },
    'no-tolera'() {
      anotar('liquidos', { id: nuevoId(), ts: Date.now(), ml: 0, noTolera: true }, 'Anotado'); reemplazar('hoy');
    },
    async pdf() {
      const aviso = document.getElementById('copiado');
      try {
        const bytes = window.Pdf.hoja(V.modeloHoja(estado, Date.now(), opcionesResumen()));
        const nombre = `vigia-dengue-${fechaArchivo()}.pdf`;
        /* En el celular se abre «Compartir», que deja guardarlo o enviarlo. */
        if (window.File && navigator.canShare && matchMedia('(pointer: coarse)').matches) {
          const archivo = new File([bytes], nombre, { type: 'application/pdf' });
          if (navigator.canShare({ files: [archivo] })) {
            try { await navigator.share({ files: [archivo] }); return; }
            catch (e) { if (e.name === 'AbortError') return; }
          }
        }
        descargar(nombre, 'application/pdf', bytes);
        aviso.textContent = 'Se pidió la descarga del PDF. Búscalo en Descargas. Si no está, abre la app en Chrome o Safari.';
      } catch (e) { aviso.textContent = 'No se pudo crear el PDF. Usa Copiar.'; }
    },
    async compartir() {
      try { await navigator.share({ title: 'Resumen Vigía Dengue', text: L.resumenTexto(estado, Date.now(), opcionesResumen()) }); }
      catch (e) { if (e.name !== 'AbortError') document.getElementById('copiado').textContent = 'No se pudo compartir. Usa Copiar resumen.'; }
    },
    'guardar-copia'() {
      if (!libro.pacientes.some(p => !p.ejemplo)) { avisoMas = 'Solo hay datos de ejemplo: no hay nada que copiar.'; pintar(); window.scrollTo(0, 0); return; }
      const ahora = Date.now();
      descargar(`vigia-dengue-copia-${fechaArchivo()}.json`, 'application/json', D.copia(libro, ahora));
      /* El navegador no dice si el archivo llegó a guardarse: lo confirma la persona. */
      copiaPorConfirmar = ahora; pintarEnSitio();
    },
    'copia-lista'() { if (copiaPorConfirmar) escribir(CLAVE_COPIA, copiaPorConfirmar); copiaPorConfirmar = 0; pintarEnSitio(); },
    csv() { descargar(`vigia-dengue-${fechaArchivo()}.csv`, 'text/csv', D.csv(estado)); },
    async instalar() {
      const p = pedidoInstalar;
      if (!p) return;
      pedidoInstalar = null; p.prompt(); await p.userChoice; pintarEnSitio();
    },
    async copiar() {
      const texto = L.resumenTexto(estado, Date.now(), opcionesResumen());
      const aviso = document.getElementById('copiado');
      try { await navigator.clipboard.writeText(texto); aviso.textContent = 'Resumen copiado. Pégalo en un mensaje para tu médico.'; }
      catch (e) {
        const caja = document.getElementById('resumen-texto');
        caja.value = texto; caja.hidden = false; caja.select();
        aviso.textContent = 'No se pudo copiar solo. Mantén presionado el texto y cópialo.';
      }
    }
  };

  function pintarEnSitio() { const y = window.scrollY; pintar(); window.scrollTo(0, y); }
  function ir(vista) { if (location.hash === '#' + vista) { pintar(); window.scrollTo(0, 0); } else location.hash = vista; }
  /* Volver sin dejar el formulario ya guardado en el historial. */
  function volver() { if (pasos > 0) history.back(); else reemplazar(PRINCIPALES.includes(vistaActual()) ? vistaActual() : 'hoy'); }
  function reemplazar(vista) {
    history.replaceState(history.state, '', '#' + vista);
    porConfirmar = null; pintar(); window.scrollTo(0, 0);
  }
  function ver(id, vista) {
    libro.activo = id; elegirActivo(); avisoMas = ''; porConfirmar = null; cerrarBrindis(); guardarLibro(); ir(vista);
  }

  function alTocar(e) {
    const el = e.target.closest('[data-accion]');
    if (!el) return;
    const accion = el.dataset.accion, valor = el.dataset.valor;
    if (porConfirmar && porConfirmar !== accion + (valor || '')) porConfirmar = null;
    if (ACCIONES[accion]) ACCIONES[accion](valor, el);
    else if (cuidado() && cuidado().acciones[accion]) cuidado().acciones[accion](valor, el);
  }
  document.addEventListener('click', alTocar);
  document.addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('toque')) { e.preventDefault(); alTocar(e); }
    /* Escape hace lo mismo que el botón de cerrar de la pantalla que está encima. */
    if (e.key === 'Escape' && !capa.hidden) {
      const salida = capa.querySelector('[data-accion="salir"]');
      if (salida) { e.preventDefault(); salida.click(); }
    }
  });
  /* Cuenta cuántas pantallas se abrieron desde la app. */
  window.addEventListener('popstate', e => { pasos = (e.state && e.state.pasos) || 0; });
  window.addEventListener('hashchange', () => {
    hoja.innerHTML = '';
    if (!history.state) { pasos++; history.replaceState({ pasos }, ''); }
    porConfirmar = null;
    tomarInvitacion();
    if (cuidado()) cuidado().tomar();
    if (['compartir', 'mas'].includes(vistaActual())) revisarServidor();
    dejarDeDictar();
    if (vistaActual() !== 'dictar') { dictado = null; textoDictado = ''; }
    if (vistaActual() !== 'anotar-liquido') sueroDe = null;
    if (vistaActual() !== 'compartir') { consentimiento = null; avisoCompartir = ''; }
    if (!['copia', 'recordatorios'].includes(vistaActual())) avisoMas = '';
    /* El aviso de "Deshacer" no debe tapar la pantalla de anotar otra cosa. */
    if (![...PRINCIPALES, 'anotar-otros'].includes(vistaActual())) cerrarBrindis();
    if (!capa.hidden) cerrar(); else pintar();
    window.scrollTo(0, 0);
    if (cuidado()) cuidado().alAbrir();
  });
  /* Otra pestaña cambió los datos: se vuelven a leer antes de escribir encima. */
  window.addEventListener('storage', e => {
    if (e.key !== null && e.key !== CLAVE) return;
    const yo = estado && estado.id;
    libro = cargarLibro();
    if (libro.pacientes.some(p => p.id === yo)) libro.activo = yo;
    elegirActivo();
    borrador = leer(CLAVE_BORRADOR) || {};
    if (!capa.hidden && (!estado || estado.id !== yo)) cerrar(); else if (capa.hidden) pintarEnSitio();
  });
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); pedidoInstalar = e; if (capa.hidden && ['mas', 'instalar'].includes(vistaActual())) pintarEnSitio(); });
  /* Al volver a la app otro día, la pantalla Hoy se actualiza. */
  document.addEventListener('visibilitychange', () => { if (!document.hidden) enviarPendientes(); if (!document.hidden && capa.hidden && vistaActual() === 'hoy') pintarEnSitio(); });
  setInterval(() => { if (!document.hidden && capa.hidden && vistaActual() === 'hoy' && !(document.activeElement && app.contains(document.activeElement) && document.activeElement.matches('input, textarea, select'))) pintarEnSitio(); }, 5 * 60000);

  /* El código QR del médico abre la app con #vincular=CÓDIGO. */
  function tomarInvitacion() {
    const m = /^#vincular=([A-Za-z0-9-]{4,16})$/.exec(location.hash);
    if (!m) return false;
    sesion(CLAVE_INVITACION, m[1].toUpperCase());
    history.replaceState(history.state, '', '#compartir');
    revisarServidor();
    return true;
  }

  if (leer(CLAVE_LETRA) === true) document.documentElement.classList.add('letra-grande');

  /* Si ya se publicó otra versión, se ofrece recargar. Nunca solo: podría
     cortar lo que la persona está anotando. */
  async function buscarVersion() {
    if (!version || !/^https?:$/.test(location.protocol)) return;
    try {
      const r = await fetch('version.js?comprobar', { cache: 'no-store' });
      const m = r.ok && /huella: '([0-9a-f]+)'/.exec(await r.text());
      if (m && m[1] !== version.huella) document.getElementById('nueva').hidden = false;
    } catch (e) { /* sin conexión */ }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) buscarVersion(); });
  window.addEventListener('online', buscarVersion);

  guardarLibro();
  tomarInvitacion();
  if (cuidado()) cuidado().tomar();
  /* Al actualizar con mala señal puede llegar la portada anterior, que no pide
     los archivos nuevos: se cargan aquí y se vuelve a pintar. */
  for (const [nombre, archivo] of [['Tema', 'tema.js'], ['Pdf', 'pdf.js'], ['Camas', 'camas.js'], ['Distritos', 'distritos.js'], ['Ubicacion', 'ubicacion.js'], ['Mapa', 'mapa.js'], ['Avisos', 'avisos.js'], ['Familia', 'familia.js'], ['Cuidado', 'cuidado.js']]) {
    if (window[nombre]) continue;
    const s = document.createElement('script');
    s.src = archivo;
    s.async = false;
    s.onload = () => { if (capa.hidden) pintarEnSitio(); };
    document.body.appendChild(s);
  }
  pintar();
  buscarVersion();
  if (['compartir', 'mas'].includes(vistaActual())) revisarServidor();
  enviarPendientes();
  revisarAvisos();
  if (cuidado()) { cuidado().alAbrir(); cuidado().programar(); }
  window.addEventListener('online', () => { revisarAvisos(); });
  window.addEventListener('online', () => { enviarPendientes(); if (vistaActual() === 'compartir') revisarServidor(); });

  /* Sin conexión: solo funciona desde una dirección web segura. */
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(registro => {
      /* Los audios se guardan después, para no demorar la primera carga. */
      setTimeout(() => registro.active && registro.active.postMessage({ voz: Object.values(GRABADOS).map(a => 'voz/' + a) }), 3000);
      sinInternet = true;
      if (capa.hidden && vistaActual() === 'mas') pintarEnSitio();
    }).catch(() => {});
  }
})();
