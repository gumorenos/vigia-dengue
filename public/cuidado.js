/* Pantallas y envíos de «Cuidar desde otro celular». El cifrado y el resumen
   están en familia.js; las reglas del servidor, en servidor/familia-nucleo.js.
   Hay dos lados: quien comparte («familia») y quien mira («cuidar»). */
(function (raiz) {
  'use strict';
  const CLAVE_MIRO = 'vigia-dengue:familia-miro';
  const CLAVE_INVITA = 'vigia-dengue:familia-invita';
  /* Marca para el service worker: el aviso de este celular es por su familiar.
     El nombre no empieza como las cachés de la app, para que no la borre. */
  const MARCA = 'vigia-familia';
  const REPETIR = 3600000; // aunque no cambie nada, cada hora con la app abierta

  raiz.Cuidado = function (app) {
    const F = raiz.Familia, C = raiz.Compartir, L = raiz.Logica;
    const { esc, cuando, boton } = app;
    let servidor = null;        // lo que contesta api/familia/estado; false si no hay
    let invitacion = null;      // la que se está mostrando: no se guarda
    let aviso = '';             // mensaje para la pantalla que se ve
    let sinRed = false;
    let ocupado = false;

    /* ---------- ¿Existe en esta web? ---------- */
    async function revisar() {
      if (servidor) return;
      try {
        const x = await C.pedir('GET', 'api/familia/estado');
        servidor = x.familia === true ? x : false;
      } catch (e) {
        if (e.sinRed || e.estado >= 500) return; // una caída no es un "no hay"
        servidor = false;
      }
      if (servidor) app.repintar();
    }

    /* ---------- Quien comparte ---------- */
    const sello = r => JSON.stringify({ ...r, armado: 0 });
    let reloj = null, enviando = false;
    const programar = () => { clearTimeout(reloj); reloj = setTimeout(enviar, 1200); };
    async function enviar() {
      if (enviando) return programar();
      enviando = true;
      let cambio = false;
      try {
        for (const p of app.libro().pacientes.filter(x => x.familia)) {
          const f = p.familia, ahora = Date.now();
          const r = F.resumen(p, ahora), firma = sello(r);
          if (firma === f.firma && ahora - f.enviado < REPETIR) continue;
          const marcas = F.marcas(r);
          const urgente = marcas.some(m => !f.marcas.includes(m));
          try {
            const x = await C.pedir('PUT', 'api/familia/datos', { urgente, ...await F.cifrar(f.llave, r) }, f.token);
            const q = app.libro().pacientes.find(y => y.id === p.id);
            if (!q || !q.familia || q.familia.token !== f.token) continue;
            Object.assign(q.familia, { firma, marcas, enviado: ahora, miradores: x.miradores, conAvisos: x.conAvisos });
            cambio = true;
          } catch (e) {
            const q = app.libro().pacientes.find(y => y.id === p.id);
            if (e.estado === 401 && q && q.familia) {
              delete q.familia; cambio = true;
              app.brindis('Se dejó de compartir con tu familia.');
            }
          }
        }
      } finally { enviando = false; }
      if (cambio) {
        app.guardarLibro();
        if (['familia', 'hoy'].includes(app.vista())) app.repintar();
      }
    }

    /* Cuántos miran: lo sabe el servidor. */
    async function situacion() {
      const p = app.estado();
      if (!p || !p.familia) return;
      try {
        const x = await C.pedir('GET', 'api/familia', null, p.familia.token);
        if (!p.familia) return;
        Object.assign(p.familia, { miradores: x.miradores, conAvisos: x.conAvisos });
        if (!x.esperaCodigo) invitacion = null;
        app.guardarLibro();
      } catch (e) {
        if (e.estado !== 401) return;
        delete p.familia; invitacion = null; aviso = 'Se dejó de compartir: pasó el plazo sin envíos.';
        app.guardarLibro();
      }
      if (app.vista() === 'familia') app.repintar();
    }

    let pidiendoQR = null;
    const cargarQR = () => raiz.qrcode ? Promise.resolve() : pidiendoQR || (pidiendoQR = new Promise(ok => {
      const s = document.createElement('script');
      s.src = 'vendor/qrcode.js';
      s.onload = s.onerror = () => { pidiendoQR = null; ok(); };
      document.body.appendChild(s);
    }));
    function dibujoQR(texto) {
      if (!raiz.qrcode) return '';
      const q = raiz.qrcode(0, 'M');
      q.addData(texto); q.make();
      return `<div class="qr" role="img" aria-label="Código QR de la invitación">${q.createSvgTag({ cellSize: 4, margin: 16, scalable: true })}</div>`;
    }

    const base = () => location.origin + location.pathname;

    async function crear() {
      const p = app.estado();
      const error = () => document.getElementById('error-familia');
      if (ocupado || !p) return;
      if (!p.familia && !document.getElementById('x-familia').checked) { error().textContent = 'Marca la casilla para aceptar.'; return; }
      ocupado = true; aviso = '';
      try {
        const ya = p.familia;
        const llave = ya ? ya.llave : F.nuevaLlave();
        let x;
        if (ya) x = await C.pedir('POST', 'api/familia/invitar', null, ya.token);
        else {
          const ahora = Date.now(), r = F.resumen(p, ahora);
          x = await C.pedir('POST', 'api/familia', { acepta: true, ...await F.cifrar(llave, r) });
          p.familia = { token: x.token, llave, desde: ahora, enviado: ahora, firma: sello(r), marcas: F.marcas(r), miradores: 0, conAvisos: 0 };
          app.guardarLibro();
        }
        await cargarQR();
        invitacion = { paciente: p.id, enlace: F.enlace(base(), x.codigo, llave), vence: x.vence };
        app.repintar();
      } catch (e) {
        if (error()) error().textContent = e.message;
      } finally { ocupado = false; }
    }

    async function cortar() {
      if (!app.confirmar('familia-cortar', app.repintar)) return;
      const p = app.estado();
      if (!p || !p.familia) return;
      try { await C.pedir('DELETE', 'api/familia', null, p.familia.token); aviso = 'Dejaste de compartir. Se borró lo que enviaste.'; }
      catch (e) {
        if (e.estado !== 401) { aviso = 'No se pudo. Inténtalo con internet.'; return app.repintar(); }
        aviso = 'Ya no se estaba compartiendo.';
      }
      delete p.familia; invitacion = null; app.guardarLibro(); app.pintar();
    }

    async function mandarEnlace() {
      if (!invitacion) return;
      try {
        if (navigator.share) await navigator.share({ text: invitacion.enlace });
        else { await navigator.clipboard.writeText(invitacion.enlace); app.brindis('Enlace copiado'); }
      } catch (e) {
        if (e.name !== 'AbortError') app.brindis('No se pudo. Usa el código QR.');
      }
    }

    function vistaFamilia() {
      const p = app.estado();
      const cabeza = `<header class="titular">${app.atras()}<h1>Cuidar desde otro celular</h1><p>${esc(app.nombreDe(p))}</p></header>`;
      const dicho = aviso ? `<div class="bloque" role="status"><p>${esc(aviso)}</p></div>` : '';
      const f = p.familia;
      if (!f) {
        if (!servidor) return `${cabeza}${dicho}<div class="bloque"><p>Aquí no se puede compartir ahora. Revisa tu internet.</p></div>`;
        return `${cabeza}${dicho}<div class="bloque"><p>Un familiar mira cómo vas desde su celular. Solo mira.</p></div>
          <h2>Va a ver</h2><ul><li>Las señales de alarma.</li><li>Fiebre, líquidos, orina, vómitos y remedios.</li><li>La hora del último dato.</li></ul>
          <p class="nota">Viaja cerrado: solo lo abre quien tiene tu invitación. No llega a ningún médico.</p>
          ${app.avisoDatos(`<p>Un servidor fuera del Perú guarda ese resumen cerrado y no lo puede leer. Sí sabe cuándo llegó y si traía algo urgente.</p>
            <p>Se borra cuando dejas de compartir, o a los ${servidor.plazoDias} días sin envíos. Quien mira puede tomar fotos de su pantalla.</p>`)}
          ${app.casilla('x-familia', 'Acepto compartirlo. Soy el paciente o quien lo cuida.')}
          <p class="error" id="error-familia" role="alert"></p>
          ${boton('familia-invitar', 'Crear invitación', 'principal')}`;
      }
      const v = invitacion && invitacion.paciente === p.id && invitacion.vence > Date.now() ? invitacion : null;
      const pendiente = sello(F.resumen(p, Date.now())) !== f.firma;
      const cuantos = f.miradores ? `Mirando: ${f.miradores === 1 ? '1 persona' : f.miradores + ' personas'}` : 'Todavía no acepta nadie';
      return `${cabeza}${dicho}
        ${v ? `<div class="bloque">${dibujoQR(v.enlace)}<p>Que tu familiar lo escanee con la cámara de su celular.</p>
          ${boton('familia-enlace', navigator.share ? 'Enviar el enlace' : 'Copiar el enlace')}
          <p class="nota">Sirve una sola vez y vence ${cuando(v.vence)}. Mándalo solo a tu familiar.</p></div>` : ''}
        <div class="bloque"><h2>${cuantos}</h2>
          <p class="control">${pendiente ? 'Falta enviar lo último. Se envía cuando haya internet.' : `Último envío ${cuando(f.enviado)}.`}</p>
          <p class="nota">Ante una señal de alarma, llámale. No esperes a que mire.</p></div>
        <p class="error" id="error-familia" role="alert"></p>
        ${!v && f.miradores < 3 ? boton('familia-invitar', f.miradores ? 'Invitar a otra persona' : 'Crear otra invitación') : ''}
        ${boton('familia-cortar', 'Dejar de compartir')}`;
    }

    /* ---------- Quien mira ---------- */
    const miro = () => {
      const m = app.leer(CLAVE_MIRO);
      return m && typeof m.token === 'string' && typeof m.llave === 'string' ? m : null;
    };
    const guardarMiro = m => { if (!app.escribir(CLAVE_MIRO, m)) app.brindis('No se pudo guardar en este celular.'); };
    const invitado = () => F.leerEnlace('#familia=' + (app.sesion(CLAVE_INVITA) || ''));

    /* El enlace de invitación abre la app con #familia=CÓDIGO.LLAVE. Se aparta
       de la barra de direcciones y del historial enseguida. */
    function tomar() {
      if (!location.hash.startsWith('#familia=')) return false;
      const e = F.leerEnlace(location.hash);
      if (e) app.sesion(CLAVE_INVITA, e.codigo + '.' + e.llave);
      else aviso = 'El enlace está incompleto. Pide que te lo manden otra vez.';
      history.replaceState(history.state, '', '#cuidar');
      return true;
    }

    async function marcaAvisos(si) {
      if (!raiz.caches) return;
      try {
        if (!si) return await caches.delete(MARCA);
        await (await caches.open(MARCA)).put(new URL('familia-avisa', location.href).href, new Response('si'));
      } catch (e) { /* sin caché: el aviso saldría con el texto de siempre */ }
    }
    async function quitarSuscripcion() {
      try {
        const registro = await navigator.serviceWorker.getRegistration();
        const sub = registro && await registro.pushManager.getSubscription();
        if (sub) await sub.unsubscribe();
      } catch (e) { /* sin notificaciones */ }
      await marcaAvisos(false);
    }

    async function olvidar(mensaje) {
      const m = miro();
      app.escribir(CLAVE_MIRO, null);
      if (mensaje) { aviso = mensaje; if (app.vista() !== 'cuidar') app.brindis(mensaje); }
      if (m && m.avisos) await quitarSuscripcion();
    }

    let bajando = false;
    async function actualizar() {
      const m = miro();
      if (!m || bajando) return;
      bajando = true;
      try {
        const x = await C.pedir('GET', 'api/familia/mirar', null, m.token);
        const datos = await F.descifrar(m.llave, x);
        const ya = miro();
        if (ya && ya.token === m.token) guardarMiro({ ...ya, datos, enviado: x.enviado });
        sinRed = false;
      } catch (e) {
        if (e.estado === 401) await olvidar('Dejaron de compartir contigo. Se borró de este celular.');
        else sinRed = true;
      } finally { bajando = false; }
      if (['cuidar', 'hoy', 'mas'].includes(app.vista())) app.repintar();
    }

    async function aceptar() {
      const e = invitado();
      const error = () => document.getElementById('error-cuidar');
      if (!e || ocupado) return;
      ocupado = true;
      try {
        const x = await C.pedir('POST', 'api/familia/unirse', { codigo: e.codigo });
        /* Solo se mira a una persona: se deja a la anterior. */
        const antes = miro();
        if (antes) {
          try { await C.pedir('DELETE', 'api/familia/mirar', null, antes.token); } catch (err) { /* ya no estaba */ }
          await olvidar();
        }
        guardarMiro({ token: x.token, llave: e.llave, datos: null, enviado: 0 });
        app.sesion(CLAVE_INVITA, null); aviso = '';
        app.pintar();
        await actualizar();
      } catch (err) {
        if (err.estado === 404) app.sesion(CLAVE_INVITA, null);
        aviso = err.message; app.pintar();
        if (error()) error().textContent = err.message;
      } finally { ocupado = false; }
    }

    async function salir() {
      if (!app.confirmar('cuidar-salir', app.repintar)) return;
      const m = miro();
      if (!m) return;
      try { await C.pedir('DELETE', 'api/familia/mirar', null, m.token); }
      catch (e) { if (e.estado !== 401) { app.brindis('No se pudo. Inténtalo con internet.'); return app.repintar(); } }
      await olvidar('Dejaste de mirar.');
      app.pintar();
    }

    const bytes = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    async function avisarme() {
      const m = miro();
      if (!m || ocupado) return;
      const decir = t => { aviso = t; app.repintar(); };
      if (app.usaRecordatorios()) return decir('Este celular ya usa los avisos para anotar. Apágalos primero en «Más», «Avisos para no olvidar».');
      ocupado = true;
      try {
        /* El permiso se pide justo al tocar: Safari no deja de otra forma. */
        const permiso = await Notification.requestPermission();
        if (permiso !== 'granted') return decir('El celular no dejó activar las notificaciones. Actívalas en los ajustes.');
        if (!servidor || !servidor.publica) await revisar();
        const registro = await navigator.serviceWorker.ready;
        const antes = await registro.pushManager.getSubscription();
        if (antes) await antes.unsubscribe(); // quedó de otro uso, con otra clave
        const sub = await registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(servidor.publica) });
        await marcaAvisos(true);
        await C.pedir('PUT', 'api/familia/avisos', { destino: sub.endpoint }, m.token);
        guardarMiro({ ...miro(), avisos: sub.endpoint });
        decir('');
      } catch (e) {
        await quitarSuscripcion();
        decir('No se pudo activar el aviso. Mira la app de vez en cuando.');
      } finally { ocupado = false; }
    }
    async function noAvisar() {
      const m = miro();
      if (!m) return;
      try { await C.pedir('DELETE', 'api/familia/avisos', null, m.token); } catch (e) { /* el envío fallará y se borra */ }
      await quitarSuscripcion();
      const ya = miro();
      if (ya) { delete ya.avisos; guardarMiro(ya); }
      app.repintar();
    }

    function pegar(form) {
      const e = F.leerEnlace(form.elements['k-familia'].value);
      if (!e) { form.querySelector('.error').textContent = 'Pega el enlace completo.'; return; }
      app.sesion(CLAVE_INVITA, e.codigo + '.' + e.llave);
      aviso = '';
      app.pintar();
    }

    const lineas = xs => `<ul>${xs.map(x => `<li>${x}</li>`).join('')}</ul>`;
    const seccion = (titulo, cuerpo) => `<div class="bloque"><h2>${titulo}</h2>${cuerpo}</div>`;
    function datosDe(d, hoy) {
      const temp = (d.temperaturas || []).map(t => `${t.temp != null ? esc(t.temp) + ' °C' : 'Fiebre: ' + (t.fiebre === 'si' ? 'sí' : t.fiebre === 'no' ? 'no' : 'no sabe')} · ${cuando(t.ts)}`);
      const liq = d.liquidos || {}, ori = d.orina, vom = d.vomitos || {};
      return [
        seccion('Temperatura', temp.length ? lineas(temp) : '<p>Nada anotado en 2 días.</p>'),
        seccion(liq.dia === hoy ? 'Líquidos hoy' : `Líquidos del ${L.fechaDMA(liq.dia || '')}`,
          `<p>${esc(liq.total || 0)} mL${liq.meta ? ` de ${esc(liq.meta)} mL` : ''}${liq.ultimo ? ` · última vez ${cuando(liq.ultimo)}` : ''}</p>`),
        seccion('Orina', ori ? `<p>${ori.ml != null ? esc(ori.ml) + ' mL' : ori.nose ? 'Orinó, sin medir' : 'Anotada'} · ${cuando(ori.ts)}</p>` : '<p>Nada anotado.</p>'),
        vom.dia ? seccion('Vómitos', `<p>${esc(vom.seis)} en 6 horas · ${esc(vom.dia)} en 24 horas</p><p class="nota">Contados a la hora del último envío.</p>`) : '',
        (d.remedios || []).length ? seccion('Remedios', lineas(d.remedios.map(r => `${esc(r.nombre)}${r.mg ? ` ${esc(r.mg)} mg` : ''} · ${cuando(r.ts)}`))) : ''
      ].join('');
    }

    function vistaMirar(m) {
      const d = m.datos;
      const nombre = d && d.nombre ? esc(d.nombre) : 'tu familiar';
      const cabeza = `<header class="titular">${app.estado() ? app.atras() : `<div class="barra-alta"><span></span>${app.samu}</div>`}<h1>Cómo está ${nombre}</h1>
        <p>${!d ? 'Buscando los datos…' : d.ultimoDato ? `Sin datos nuevos desde ${cuando(d.ultimoDato)}.` : 'Todavía no anotó nada.'}</p></header>`;
      const red = sinRed ? `<div class="bloque ambar" role="status"><p>Sin internet. Esto es lo último que llegó${m.enviado ? `, ${cuando(m.enviado)}` : ''}.</p></div>` : '';
      let cuerpo = '';
      if (d) {
        cuerpo = (d.alarmas || []).length
          ? `<div class="bloque rojo"><h2>Señales de alarma</h2>${lineas(d.alarmas.map(a => `${esc(a.texto)}${a.ts ? ` · ${cuando(a.ts)}` : ''}`))}
              <p><strong>Tiene que ir al hospital. Llámale ya.</strong></p><a class="boton principal" href="tel:106">Llamar al SAMU 106</a></div>`
          : '<div class="bloque"><p><strong>No hay señales de alarma anotadas.</strong></p><p>Eso no quiere decir que no las tenga. Llámale y pregunta.</p></div>';
        cuerpo += datosDe(d, L.fechaLocal(Date.now()));
      }
      const puede = app.soporte();
      const avisos = m.avisos ? `<p class="nota">Te avisaremos si anota una señal de alarma y tiene internet.</p>${boton('cuidar-no-avisar', 'Apagar este aviso', 'enlace')}`
        : puede === 'si' ? boton('cuidar-avisar', 'Avisarme si hay una señal de alarma')
          : puede === 'instalar' ? '<p class="nota">En iPhone, para que te avise, pon la app en la pantalla de inicio.</p>'
            : '<p class="nota">Este navegador no puede avisarte. Mira la app de vez en cuando.</p>';
      return `${cabeza}${aviso ? `<div class="bloque" role="status"><p>${esc(aviso)}</p></div>` : ''}${red}${cuerpo}
        ${boton('cuidar-actualizar', 'Actualizar')}${avisos}
        <p class="nota">Solo puedes mirar. Esto no llega a ningún médico.</p>
        ${boton('cuidar-salir', 'Dejar de mirar', 'enlace')}`;
    }

    function vistaInvitado() {
      const iphone = app.soporte() === 'instalar';
      return `<header class="titular">${app.estado() ? app.atras() : `<div class="barra-alta"><span></span>${app.samu}</div>`}<h1>Te invitaron a cuidar a alguien</h1><p>Vas a mirar cómo va. Solo mirar.</p></header>
        ${app.avisoPrueba()}<p>Verás sus señales de alarma, fiebre, líquidos, orina, vómitos y remedios.</p>
        ${miro() ? '<p class="nota">Solo se puede mirar a una persona: dejarás de ver a la anterior.</p>' : ''}
        ${iphone ? `<div class="bloque ambar"><p>Si quieres que te avise: primero pon la app en la pantalla de inicio, ábrela y pega ahí el enlace.</p>
          ${boton('cuidar-copiar', 'Copiar el enlace')}<a href="#instalar">Cómo ponerla en el inicio</a></div>` : ''}
        <p class="error" id="error-cuidar" role="alert"></p>
        ${boton('cuidar-aceptar', iphone ? 'Aceptar y mirar aquí, sin avisos' : 'Aceptar', 'principal')}
        ${boton('cuidar-no', 'No, gracias', 'enlace')}`;
    }

    function vistaPegar() {
      return `<header class="titular">${app.atras()}<h1>Cuidar a alguien</h1><p>Pídele que te invite desde su app, en «Más».</p></header>
        ${aviso ? `<div class="bloque" role="status"><p>${esc(aviso)}</p></div>` : ''}
        <form id="f-familia" class="entrada" novalidate><label for="k-familia">Pega aquí el enlace que te mandó<input id="k-familia" name="k-familia" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
        <p class="error" role="alert"></p><button class="principal">Seguir</button></form>`;
    }

    const vistaCuidar = () => invitado() ? vistaInvitado() : miro() ? vistaMirar(miro()) : vistaPegar();

    /* ---------- Lo que ve la app ---------- */
    const renglones = () => {
      const p = app.estado(), m = miro();
      const mio = p && (p.familia || servidor) ? app.enlaceFila('familia', 'Cuidar desde otro celular', p.familia ? 'Compartiendo con tu familia' : 'Un familiar mira cómo vas') : '';
      const suyo = m || servidor ? app.enlaceFila('cuidar', m ? `Cuidas a ${m.datos && m.datos.nombre ? esc(m.datos.nombre) : 'alguien'}` : 'Cuidar a alguien', m ? 'Mirar cómo va' : 'Con su invitación') : '';
      return mio + suyo;
    };
    const bloqueHoy = () => {
      const m = miro();
      if (!m) return '';
      const d = m.datos || {};
      const alarma = (d.alarmas || []).length;
      return `<a class="bloque ${alarma ? 'rojo' : 'vinculado'}" href="#cuidar">${alarma ? 'Señal de alarma de ' : 'Cuidas a '}${d.nombre ? esc(d.nombre) : 'tu familiar'} · Ver</a>`;
    };

    const alAbrir = () => {
      const v = app.vista();
      if (v !== 'familia') invitacion = null;
      if (v !== 'familia' && v !== 'cuidar') aviso = '';
      if (['mas', 'familia', 'cuidar'].includes(v) || !app.estado()) revisar();
      if (v === 'familia') situacion();
      if (['cuidar', 'hoy'].includes(v) || (!app.estado() && miro())) actualizar();
    };

    const acciones = {
      'familia-invitar': crear,
      'familia-cortar': cortar,
      'familia-enlace': mandarEnlace,
      'cuidar-aceptar': aceptar,
      'cuidar-no'() { app.sesion(CLAVE_INVITA, null); aviso = ''; app.ir('hoy'); },
      'cuidar-salir': salir,
      'cuidar-avisar': avisarme,
      'cuidar-no-avisar': noAvisar,
      async 'cuidar-actualizar'() { await actualizar(); if (!sinRed && miro()) app.brindis('Actualizado'); },
      async 'cuidar-copiar'() {
        const e = invitado();
        if (!e) return;
        try { await navigator.clipboard.writeText(F.enlace(base(), e.codigo, e.llave)); app.brindis('Enlace copiado'); }
        catch (err) { app.brindis('No se pudo copiar. Pide que te lo manden otra vez.'); }
      }
    };

    /* Con la app abierta en «cuidar», se vuelve a mirar cada minuto. */
    setInterval(() => { if (!document.hidden && app.vista() === 'cuidar') actualizar(); }, 60000);
    /* Mientras se muestra la invitación, se mira si ya la aceptaron. */
    setInterval(() => { if (!document.hidden && invitacion && app.vista() === 'familia') situacion(); }, 10000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { programar(); alAbrir(); } });
    window.addEventListener('online', () => { programar(); alAbrir(); });

    return {
      tomar, revisar, programar, alAbrir, acciones, pegar, vistaFamilia, vistaCuidar, renglones, bloqueHoy,
      hay: () => !!servidor,
      mirando: () => !!miro(),
      avisando: () => !!(miro() && miro().avisos),
      invitado: () => !!invitado(),
      /* «Borrar todos los datos»: también se deja de mirar. */
      async borrar() {
        const m = miro();
        if (!m) return;
        if (m.avisos) await quitarSuscripcion();
        try { await C.pedir('DELETE', 'api/familia/mirar', null, m.token); } catch (e) { /* se borrará solo */ }
      }
    };
  };
})(window);
