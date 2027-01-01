/* Dictado y lectura en voz alta con lo que trae el celular.
   Sin pantalla aquí: app.js pinta lo que estas dos piezas le avisan,
   y las pruebas las usan con un micrófono y una voz de mentira. */
(function (raiz) {
  'use strict';

  /* ---------- Dictado ----------
     Una sola sesión a la vez. El texto se entrega mientras se habla, porque
     algunos celulares nunca mandan el resultado final. */
  const ESPERA_INICIO = 8000; // sin nada oído
  const ESPERA_VOZ = 12000; // ya se oye algo, pero todavía no hay texto
  const SILENCIO = 3500; // después del último texto
  const ESPERA_CIERRE = 2000; // tras pedir que pare

  /* fin: 'listo' si hubo texto; si no, el motivo ('mudo', 'nada' o el del navegador). */
  function crearDictado(Voz, { alTexto, alEstado, alFin, reloj = setTimeout, quitar = clearTimeout }) {
    let s = null;

    const plazo = (ms, fn) => { quitar(s.t); const mia = s; s.t = reloj(() => { if (s === mia) fn(); }, ms); };

    function terminar(motivo) {
      if (!s) return;
      const { r, oido, t } = s;
      s = null;
      quitar(t);
      try { r.abort(); } catch (e) { /* ya estaba cerrada */ }
      alFin(oido ? 'listo' : motivo);
    }

    function detener() {
      if (!s) return;
      s.parando = true;
      plazo(ESPERA_CIERRE, () => terminar('nada'));
      try { s.r.stop(); } catch (e) { terminar('nada'); }
    }

    function empezar(idioma) {
      if (s) return detener();
      let r;
      try { r = new Voz(); } catch (e) { return alFin('otro'); }
      const yo = { r, oido: '', t: null, parando: false, sonido: false };
      s = yo;
      r.lang = idioma || 'es-PE';
      r.interimResults = true;
      const vale = fn => ev => { if (s === yo) fn(ev); };
      r.onstart = r.onaudiostart = vale(() => alEstado('escuchando'));
      r.onsoundstart = r.onspeechstart = vale(() => {
        if (!yo.sonido && !yo.oido && !yo.parando) plazo(ESPERA_VOZ, () => terminar('mudo'));
        yo.sonido = true;
      });
      r.onresult = vale(ev => {
        const texto = Array.from(ev.results).map(x => x[0].transcript.trim()).filter(Boolean).join(' ');
        if (!texto) return;
        yo.oido = texto;
        alTexto(texto);
        if (!yo.parando) plazo(SILENCIO, detener);
      });
      r.onerror = vale(ev => terminar(ev && ev.error === 'aborted' && yo.parando ? 'nada' : (ev && ev.error) || 'otro'));
      r.onend = vale(() => terminar('nada'));
      alEstado('abriendo');
      plazo(ESPERA_INICIO, () => terminar('mudo'));
      try { r.start(); } catch (e) { terminar('otro'); }
    }

    return {
      empezar,
      activo: () => !!s,
      /* Se sale de la pantalla: se corta sin avisar nada. */
      cancelar() {
        if (!s) return;
        const { r, t } = s;
        s = null;
        quitar(t);
        try { r.abort(); } catch (e) { /* ya estaba cerrada */ }
      }
    };
  }

  /* ---------- Escuchar ---------- */
  /* Voces de adorno o muy robóticas que traen iPhone, Mac y algunos equipos. */
  const MALAS = /eloquence|espeak|speech\.synthesis\.voice|\b(eddy|flo|grandma|grandpa|abuel[ao]|reed|rocko|sandy|shelley|albert|bahh|bells|boing|bubbles|cellos|jester|organ|superstar|trinoids|whisper|wobble|zarvox)\b/i;
  const REGIONES = { es: ['pe', 'us', '419', 'mx', 'co'], en: ['us', 'gb'] };

  /* La mejor voz del celular para el idioma, no la primera de la lista.
     Pesa más que no salga del celular; después, la calidad y el acento. */
  function elegirVoz(voces, idioma) {
    const partes = v => String(v.lang || '').toLowerCase().replace(/_/g, '-').split('-');
    const puntos = v => {
      const quien = `${v.voiceURI || ''} ${v.name || ''}`;
      const region = (REGIONES[idioma] || []).indexOf(partes(v).slice(1).join('-'));
      return (MALAS.test(quien) ? -100 : 0)
        + (v.localService === false ? 0 : 50)
        + (/premium/i.test(quien) ? 30 : /enhanced|mejorad/i.test(quien) ? 20 : /natural|neural|siri/i.test(quien) ? 15 : 0)
        + (region < 0 ? 0 : 12 - region);
    };
    let mejor = null, max = -Infinity;
    for (const v of voces || []) {
      if (partes(v)[0] !== idioma) continue;
      const p = puntos(v);
      if (p > max) { mejor = v; max = p; }
    }
    return mejor;
  }

  /* Se lee frase por frase: al seguir tras una pausa se repite solo la frase
     en curso. La pausa propia del navegador falla en varios celulares. */
  function frases(textos) {
    return textos.flatMap(t => String(t).replace(/\s+/g, ' ').trim().split(/([.?!…]+)\s+/)
      .reduce((lista, parte, i) => { if (i % 2) lista[lista.length - 1] += parte; else lista.push(parte); return lista; }, []))
      .filter(f => /[\p{L}\p{N}]/u.test(f));
  }

  /* estado: 'quieto', 'leyendo' o 'pausa'. */
  function crearLector(sintesis, Frase, { alEstado }) {
    let cola = [], paso = 0, voz = null, turno = 0, estado = 'quieto', actual = null;
    const pasar = e => { if (estado !== e) { estado = e; alEstado(e); } };

    function decir() {
      if (paso >= cola.length) { cola = []; return pasar('quieto'); }
      const mio = ++turno;
      actual = new Frase(cola[paso]); // la referencia evita que algunos navegadores pierdan el aviso de fin
      actual.voice = voz; actual.lang = voz.lang; actual.rate = 0.9;
      actual.onend = () => { if (mio === turno) { paso++; decir(); } };
      actual.onerror = () => { if (mio === turno) parar(); };
      pasar('leyendo');
      sintesis.speak(actual);
    }

    function cortar() { turno++; sintesis.cancel(); }
    function parar() { cortar(); cola = []; paso = 0; pasar('quieto'); }

    return {
      empezar(textos, conVoz) { cortar(); voz = conVoz; cola = frases(textos); paso = 0; estado = 'quieto'; if (cola.length) decir(); },
      pausar() { if (estado === 'leyendo') { cortar(); pasar('pausa'); } },
      seguir() { if (estado === 'pausa') decir(); },
      parar,
      estado: () => estado
    };
  }

  /* Lo mismo que el lector, con audios grabados. Usa un solo elemento de
     audio: el iPhone deja que suene solo el que ya arrancó con un toque, así
     que las frases siguientes tienen que salir por ese mismo. */
  function crearReproductor(audio, { alEstado, alFallo }) {
    let cola = [], paso = 0, turno = 0, estado = 'quieto';
    const pasar = e => { if (estado !== e) { estado = e; alEstado(e); } };

    function parar() { turno++; audio.pause(); cola = []; paso = 0; pasar('quieto'); }
    function fallar() { const desde = paso; parar(); if (alFallo) alFallo(desde); }
    function sonar() {
      const mio = turno;
      pasar('leyendo');
      const p = audio.play();
      if (p && p.catch) p.catch(e => {
        if (mio !== turno || (e && e.name === 'AbortError')) return;
        if (e && e.name === 'NotAllowedError') pasar('pausa'); // falta un toque: «Seguir»
        else fallar();
      });
    }
    function decir() {
      if (paso >= cola.length) return parar();
      const mio = ++turno;
      audio.onended = () => { if (mio === turno) { paso++; decir(); } };
      audio.onerror = () => { if (mio === turno) fallar(); };
      audio.src = cola[paso];
      sonar();
    }

    return {
      empezar(rutas) { parar(); cola = rutas.slice(); if (cola.length) decir(); },
      pausar() { if (estado === 'leyendo') { audio.pause(); pasar('pausa'); } },
      seguir() { if (estado === 'pausa') sonar(); },
      parar,
      estado: () => estado
    };
  }

  const api = { crearDictado, crearLector, crearReproductor, elegirVoz, frases };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else raiz.Habla = api;
})(typeof window !== 'undefined' ? window : globalThis);
