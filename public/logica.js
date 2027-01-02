/* Reglas de Vigía Dengue. Sin pantalla: se prueban con `node --test pruebas/`.
   No se agregan umbrales médicos: lo que no está en la cartilla se marca
   como pendiente de validación médica. */
(function (raiz) {
  'use strict';

  const SIGNOS = [
    { id: 'abdomen', nombre: 'Dolor fuerte de barriga', pregunta: '¿Te duele mucho la barriga, o el dolor no se quita?', ayuda: 'También cuenta si te duele al tocar la barriga, o si la barriga se hinchó de golpe.' },
    { id: 'vomitos', nombre: 'Vómitos que no paran', pregunta: '¿Vomitas una y otra vez?', ayuda: 'Cuenta si son 3 o más en 1 hora, o 4 o más en 6 horas. Si no puedes retener líquidos, no esperes a llegar a esa cuenta.' },
    { id: 'sangrado', nombre: 'Sangrado', pregunta: '¿Has tenido algún sangrado?', ayuda: 'Cualquier sangre: en las encías o la nariz, en el vómito, moretones, sangre por la vagina o regla muy fuerte.' },
    { id: 'sueno', nombre: 'Mucho sueño, inquietud o mal genio', pregunta: '¿Tienes mucho sueño o estás muy decaído, inquieto o de mal genio?', ayuda: 'También cuenta si estás muy confundido o tuviste convulsiones.' },
    { id: 'mareo', nombre: 'Mareo o desmayo', pregunta: '¿Te has mareado o desmayado?' },
    { id: 'respirar', nombre: 'Cuesta respirar', pregunta: '¿Te cuesta respirar?' },
    { id: 'orina', nombre: 'Orina muy poco', pregunta: '¿Estás orinando muy poco?' },
    { id: 'frio', nombre: 'Manos o pies fríos', pregunta: '¿Tienes las manos o los pies fríos?' }
  ];

  const COLORES_ORINA = ['Transparente', 'Amarillo claro', 'Amarillo oscuro', 'Marrón', 'Rojizo'];

  const dos = n => String(n).padStart(2, '0');
  /* En pantalla las fechas van como en Perú: dd/mm/aaaa. Por dentro, aaaa-mm-dd. */
  const fechaDMA = iso => /^\d{4}-\d{2}-\d{2}$/.test(iso || '') ? iso.split('-').reverse().join('/') : '';
  /* Pone las barras mientras se escribe: 5/1/2027 y 05012027 quedan 05/01/2027. */
  const formatoFecha = texto => {
    const t = String(texto).replace(/[-. ]/g, '/').replace(/[^\d/]/g, '')
      .replace(/^(\d)\//, '0$1/').replace(/^(\d\d\/)(\d)\//, (m, dia, mes) => `${dia}0${mes}/`);
    const d = t.replace(/\//g, '').slice(0, 8);
    const barra = t.endsWith('/') && (d.length === 2 || d.length === 4) ? '/' : '';
    return [d.slice(0, 2), d.slice(2, 4), d.slice(4)].filter(Boolean).join('/') + barra;
  };
  /* Devuelve aaaa-mm-dd, o null si no es un día que exista. */
  const leerFecha = texto => {
    const m = /^(\d\d)\/(\d\d)\/(\d{4})$/.exec(formatoFecha(texto));
    const iso = m && `${m[3]}-${m[2]}-${m[1]}`;
    return iso && fechaReal(iso) ? iso : null;
  };
  const fechaLocal = ts => {
    const d = new Date(ts);
    return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
  };
  const horaLocal = ts => {
    const d = new Date(ts);
    return `${dos(d.getHours())}:${dos(d.getMinutes())}`;
  };
  const diaUTC = iso => {
    const [a, m, d] = iso.split('-').map(Number);
    return Date.UTC(a, m - 1, d) / 86400000;
  };

  /* Una fecha que existe en el calendario: "2027-02-31" no vale. */
  const fechaReal = iso => /^\d{4}-\d{2}-\d{2}$/.test(iso || '') && new Date(diaUTC(iso) * 86400000).toISOString().slice(0, 10) === iso;

  /* Día 1 = fecha de inicio de síntomas. */
  function diaEnfermedad(inicio, ts) {
    if (!fechaReal(inicio)) return null;
    return diaUTC(fechaLocal(ts)) - diaUTC(inicio) + 1;
  }

  /* Columnas de la cartilla. El día 7 no figura en el original. */
  function faseCartilla(dia) {
    if (dia >= 1 && dia <= 4) return 'Febril';
    if (dia === 5 || dia === 6) return 'Crítica';
    if (dia >= 8 && dia <= 10) return 'Recuperación';
    return null;
  }

  /* mL / (kg × h), la fórmula de la cartilla. */
  function flujoUrinario(ml, peso, horas) {
    if (typeof ml !== 'number' || !(ml >= 0) || !(peso > 0) || !(horas > 0)) return null;
    return Math.round((ml / (peso * horas)) * 100) / 100;
  }

  /* Convierte lo escrito en número. Con `entero`, "140,000" y "140 000" valen 140000. */
  function numero(texto, entero) {
    let t = String(texto == null ? '' : texto).trim();
    if (!t) return null;
    if (entero) {
      if (!/^\d{1,3}([.,\s]\d{3})+$|^\d+$/.test(t)) return NaN;
      t = t.replace(/[.,\s]/g, '');
    } else {
      t = t.replace(',', '.');
      if (!/^\d+(\.\d+)?$/.test(t)) return NaN;
    }
    return Number(t);
  }

  const sinTildes = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  /* Más antecedentes que ponen en riesgo, según el epidemiólogo que revisó la
     app: campo de la ficha, cómo se marca y cómo se nombra. */
  const OTROS_RIESGOS = [
    ['rinon', 'Mal de los riñones', 'mal de los riñones'],
    ['corazon', 'Mal del corazón', 'mal del corazón'],
    ['higado', 'Mal del hígado', 'mal del hígado'],
    ['coagulacion', 'Problemas de coagulación', 'problemas de coagulación'],
    ['defensas', 'Defensas bajas', 'defensas bajas'],
    ['anticoagulante', 'Toma remedios que aclaran la sangre', 'toma remedios que aclaran la sangre']
  ];
  const otrosRiesgos = f => OTROS_RIESGOS.filter(([clave]) => f[clave]).map(r => r[2]);

  /* Marcado en la ficha o escrito entre los medicamentos. */
  const aclaraLaSangre = f => !!(f && (f.anticoagulante || dicho(sinTildes(f.medicamentos), ACLARAN_LA_SANGRE)));

  /* Grupo B1 de la NTS 211 (Minsa) y de la OPS: pendiente de validación médica. */
  function motivosRiesgo(ficha) {
    const f = ficha || {};
    const m = [];
    if (f.dm) m.push('diabetes');
    if (f.hta) m.push('hipertensión');
    if (f.gestante) m.push('embarazo');
    if (f.obesidad) m.push('obesidad');
    if (f.riesgoSocial) m.push('vive solo, lejos o sin transporte');
    m.push(...otrosRiesgos(f));
    /* Si escribió el nombre del remedio y no marcó la casilla, cuenta igual. */
    const aclara = OTROS_RIESGOS.find(x => x[0] === 'anticoagulante');
    if (!f.anticoagulante && dicho(sinTildes(f.medicamentos), ACLARAN_LA_SANGRE)) m.push(aclara[2]);
    if (typeof f.edad === 'number' && f.edad >= 65) m.push('65 años o más');
    if (typeof f.edad === 'number' && f.edad < 1) m.push('menos de 1 año');
    if (hayOtro(f.otro)) m.push('otro antecedente');
    return m;
  }

  /* "Ninguno", "no tengo" o "sin antecedentes" en el campo libre no cuentan como
     antecedente. Solo se descarta si todas las palabras son de ese tipo: «no
     tengo bazo» sí cuenta. */
  const NIEGAN_ANTECEDENTE = new Set('no ninguno ninguna ningun nada sin niega na'.split(' '));
  const RELLENO = new Set('tengo tiene hay refiere presenta padezco padece sufro sufre aplica de del en la el que yo sepa antecedente antecedentes enfermedad enfermedades otro otra otros otras problema problemas salud especial importante importantes relevante relevantes gracias'.split(' '));
  function hayOtro(texto) {
    const palabras = String(texto || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/\bn\/a\b/g, 'na').split(/[^a-z0-9]+/).filter(Boolean);
    if (!palabras.length) return false;
    return !(palabras.some(p => NIEGAN_ANTECEDENTE.has(p)) && palabras.every(p => NIEGAN_ANTECEDENTE.has(p) || RELLENO.has(p)));
  }

  function antecedentes(ficha) {
    const f = ficha || {};
    return [f.dm && 'diabetes', f.hta && 'hipertensión', f.gestante && 'gestante', f.obesidad && 'obesidad',
      f.riesgoSocial && 'vive solo, lejos o sin transporte', ...otrosRiesgos(f), hayOtro(f.otro) ? f.otro : ''].filter(Boolean);
  }

  /* La cartilla pide evitar los antiinflamatorios (AINE) y los corticoides. La
     lista de nombres y marcas no es completa. «Mejoral Antigripal» es paracetamol
     y no entra. */
  const A_EVITAR = [
      ['aspirina', /aspirin|acetilsalicil|ecotrin|\baas\b|\bmejoral\b(?!\s*(?:antigripal|gripe))/], ['ibuprofeno', /ibuprofen|\badvil|\bmotrin|\bdoloral\b|doloflam|nurofen/], ['naproxeno', /naproxen|apronax|\baleve|naprosyn|flanax/],
      ['diclofenaco', /diclofenac|voltaren|cataflam|dolo[ -]?cordralan|dolo[ -]?neurobion/], ['ketorolaco', /ketorolac|toradol/], ['ketoprofeno', /ketoprofen|profenid/],
      ['meloxicam', /meloxicam|\bmobic/], ['piroxicam', /piroxicam|feldene/], ['indometacina', /indometacin/],
      ['ácido mefenámico', /mefenamic|ponstan/], ['nimesulida', /nimesulid/], ['aceclofenaco', /aceclofenac/],
      ['celecoxib', /celecoxib|celebrex/], ['etoricoxib', /etoricoxib|arcoxia/],
      /* Los que pidió sumar el médico que revisó la app. */
      ['flurbiprofeno', /flurbiprofen/], ['sulindaco', /sulindac/], ['diflunisal', /diflunisal/], ['tolmetina', /tolmetin/], ['nabumetona', /nabumeton/],
      ['subsalicilato de bismuto', /subsalicilat|salicilato de bismuto|bismutol|pepto[ -]?bismol/],
      ['prednisona', /prednison/], ['prednisolona', /prednisolon/], ['dexametasona', /dexametason/],
      ['betametasona', /betametason/], ['hidrocortisona', /hidrocortison/], ['deflazacort', /deflazacort/]
  ];
  /* Anticoagulantes y antiagregantes. Solo suman el factor de riesgo que ya
     existe: la app no dice que se dejen. */
  const ACLARAN_LA_SANGRE = /warfarin|acenocumarol|sintrom|clopidogrel|prasugrel|ticagrelor|rivaroxaban|xarelto|apixaban|eliquis|dabigatran|pradaxa|enoxaparin|clexane|\bheparina/;
  /* «No tomo ibuprofeno» o «soy alérgico a la aspirina» no es haberlo tomado.
     Ante la duda se avisa: «ya no tomo», «no tomo … desde ayer» o «no puedo
     dormir sin tomar…» pueden ser de alguien que sí lo tomó. */
  const NIEGA_REMEDIO = /\b(?:no|ni|nunca|tampoco|sin|alergic[oa] al?)\s+(?:(?:me|le|se|he|ha) )*(?:(?:debo|debe|puedo|puede|voy a) )?(?:(?:tom|us|pus|recib)\w* |doy |da |dio |dado )?(?:(?:el|la|un|una|nada de|ningun) )?$/;
  const ALERGIA = /\balergi(?:a|co|ca)(?: al?| ?:)\s*(?:(?:el|la|los|las) )?$/;
  const PARA_LA_ALERGIA = /\bpara (?:la |mi |su |una )?alergi/;
  const ORACION = /[.,;!?\n]|\b(?:pero|aunque|sino)\b/;
  function negado(t, m) {
    const antes = t.slice(0, m.index).split(ORACION).pop();
    if (ALERGIA.test(antes) && !PARA_LA_ALERGIA.test(antes)) return true;
    if (!NIEGA_REMEDIO.test(antes)) return false;
    const despues = t.slice(m.index + m[0].length).split(ORACION)[0];
    return !/\bya no\b|\bno\b.*\bsin\b/.test(antes) && !/\b(?:desde|hasta)\b/.test(despues);
  }
  const dicho = (t, re) => [...t.matchAll(new RegExp(re.source, 'g'))].some(m => !negado(t, m));
  function medicamentosAEvitar(texto) {
    const t = sinTildes(texto);
    return A_EVITAR.filter(([, re]) => dicho(t, re)).map(([n]) => n);
  }

  /* Lo pidió el médico que revisó la app: nada recetado se suspende sin consultar. */
  const NO_DEJAR_REMEDIO = 'No dejes un remedio recetado sin preguntar a tu médico.';
  /* Mensaje para la familia: sin nombre, enfermedad ni ubicación. */
  const AVISO_FAMILIA = 'Hay una señal de alarma y hay que ir al hospital ahora. ¿Puedes ayudar?';

  /* Metamizol (dipirona): la NTS 211 lo contraindica inyectable y en pastillas
     solo con evaluación médica. Falta que un médico apruebe esto. */
  const METAMIZOL = /metamizol|dipirona|antalgina|novalgina/;
  function mencionaMetamizol(texto) {
    return dicho(sinTildes(texto), METAMIZOL);
  }

  const porFecha = lista => [...(lista || [])].sort((a, b) => a.ts - b.ts);
  /* Diferencia de reloj que se tolera. Lo anotado con una fecha más adelantada
     (reloj mal puesto o copia dañada) se conserva, pero no cuenta como dato de hoy. */
  const MARGEN_RELOJ = 10 * 60000;
  const yaPaso = (x, ahora) => x.ts <= ahora + MARGEN_RELOJ;
  const LISTAS_ANOTADAS = ['registros', 'orina', 'lab', 'liquidos', 'vomitos', 'remedios', 'atenciones', 'controles', 'alarmas'];
  const hayFuturas = (estado, ahora) => LISTAS_ANOTADAS.some(k => (estado[k] || []).some(x => !yaPaso(x, ahora)));
  const AVISO_FUTURAS = 'Hay algo anotado con una fecha que todavía no llega. Revisa la fecha del celular y lo anotado.';
  const delDia = (lista, ahora) => porFecha(lista).filter(x => fechaLocal(x.ts) === fechaLocal(ahora));

  /* La regla de los vómitos, la misma que dice la ayuda de la señal: 3 o más en
     1 hora, o 4 o más en 6 horas. Se compara por minutos, como se ven en la
     pantalla, y en el borde cuenta. Falta que un médico la apruebe así. */
  const REGLA_VOMITOS = [{ veces: 3, horas: 1 }, { veces: 4, horas: 6 }];
  const minuto = x => Math.floor(x.ts / 60000);
  /* Cada vez que se empieza a cumplir la regla es un episodio: sale con la hora
     del vómito que completó la cuenta. */
  function episodiosDeVomitos(lista) {
    const v = porFecha(lista || []);
    const salida = [];
    let antes = false;
    v.forEach((x, i) => {
      const hasta = v.slice(0, i + 1);
      const regla = REGLA_VOMITOS.find(r => hasta.filter(y => minuto(x) - minuto(y) <= r.horas * 60).length >= r.veces);
      if (regla && !antes) salida.push({ id: x.id, ts: x.ts, regla });
      antes = !!regla;
    });
    return salida;
  }
  /* Cuántos hubo en las últimas horas y si con el último se cumple la regla. */
  function vomitosRecientes(estado, ahora) {
    const v = porFecha(estado.vomitos || []).filter(x => yaPaso(x, ahora));
    const en = horas => v.filter(x => ahora - x.ts <= horas * 3600000).length;
    return { hora: en(1), seis: en(6), dia: en(24) };
  }
  const reglaCumplida = (estado, id) => {
    const v = porFecha(estado.vomitos || []);
    const i = v.findIndex(x => x.id === id);
    if (i < 0) return false;
    return REGLA_VOMITOS.some(r => v.slice(0, i + 1).filter(y => minuto(v[i]) - minuto(y) <= r.horas * 60).length >= r.veces);
  };

  /* Qué se sabe hoy de los signos de alarma. Solo "todo_no" permite decir que
     se respondió No a todo. */
  /* Las señales anotadas, y los "Sí" de las preguntas que se quedaron sin su señal
     (una copia incompleta): cuentan igual y se marcan para revisar. */
  function senales(estado) {
    const filas = porFecha(estado.alarmas);
    const sueltas = [];
    for (const c of porFecha(estado.controles)) for (const s of SIGNOS) {
      if (!c.respuestas || c.respuestas[s.id] !== 'si') continue;
      if (filas.some(a => a.signo === s.id && (a.control === c.id || a.ts === c.ts))) continue;
      sueltas.push({ id: c.id, ts: c.ts, signo: s.id, porRevisar: true });
    }
    /* La cuenta de vómitos enciende la señal sola. No se guarda: si se borra un
       vómito anotado de más, la señal se va con él. Si la persona ya la marcó
       cerca de esa hora, no se repite. */
    const marcadas = [...filas, ...sueltas].filter(a => a.signo === 'vomitos');
    for (const e of episodiosDeVomitos(estado.vomitos)) {
      if (marcadas.some(a => Math.abs(a.ts - e.ts) <= 6 * 3600000)) continue;
      sueltas.push({ id: e.id, ts: e.ts, signo: 'vomitos', porConteo: e.regla });
    }
    return sueltas.length ? porFecha([...filas, ...sueltas]) : filas;
  }
  const textoSenal = a => nombreSigno(a.signo) + (a.porRevisar ? ' (revisar: falta la señal en lo anotado)' : '')
    + (a.porConteo ? ` (por la cuenta: ${a.porConteo.veces} o más en ${a.porConteo.horas} h)` : '');

  function estadoControl(estado, ahora) {
    const alarmas = senales(estado);
    if (alarmas.length) return { tipo: 'alarma', alarmas };
    const hoy = delDia(estado.controles, ahora).filter(c => yaPaso(c, ahora));
    const ultimo = hoy[hoy.length - 1];
    if (!ultimo) return { tipo: 'sin_revisar' };
    const dudas = SIGNOS.filter(s => ultimo.respuestas[s.id] === 'nose').map(s => s.nombre);
    if (dudas.length) return { tipo: 'dudas', ts: ultimo.ts, dudas };
    const todoNo = SIGNOS.every(s => ultimo.respuestas[s.id] === 'no');
    return todoNo ? { tipo: 'todo_no', ts: ultimo.ts } : { tipo: 'sin_revisar' };
  }

  /* Un número que contradice lo marcado sobre la fiebre. No decide si hay fiebre:
     solo pide revisar los dos datos. Cifra: fiebre es 38,0 °C o más, según el
     epidemiólogo que revisó la app. Falta la validación formal. */
  const TEMP_REVISAR = 38;
  const cuentaFiebre = r => r.fiebre === 'si' || r.fiebre === 'no' || r.temp >= TEMP_REVISAR;
  /* `registros` son los del paciente, para comparar con lo que él mismo anotó antes. */
  function fiebreDudosa(r, registros) {
    if (r.fiebre === 'si' || r.temp == null) return null;
    if (r.temp >= TEMP_REVISAR) return { temp: r.temp, marcado: r.fiebre === 'no' };
    if (r.fiebre !== 'no') return null;
    const si = porFecha(registros).filter(x => x.ts < r.ts && x.fiebre === 'si').pop();
    return si && si.temp != null && r.temp >= si.temp ? { temp: r.temp, marcado: true, antes: si.temp } : null;
  }
  /* "con fiebre" / "sin fiebre", con la marca de revisar, para listas y resúmenes. */
  function textoFiebre(r, registros) {
    const t = r.fiebre === 'si' ? 'con fiebre' : r.fiebre === 'no' ? 'sin fiebre' : '';
    return t && fiebreDudosa(r, registros) ? t + ' (revisar: no coincide con la temperatura)' : t;
  }
  function avisoFiebre(d) {
    if (!d.marcado) return `Anotaste ${d.temp} °C y no marcaste si tienes fiebre. Revisa el dato.`;
    if (d.antes != null) return `Anotaste ${d.temp} °C y que no tienes fiebre, pero con ${d.antes} °C marcaste que sí. Revisa ambos datos.`;
    return `Anotaste ${d.temp} °C y marcaste que no tienes fiebre. Revisa ambos datos.`;
  }

  function estadoFiebre(estado, ahora) {
    const todos = porFecha(estado.registros).filter(r => cuentaFiebre(r) && yaPaso(r, ahora));
    const hoy = todos.filter(r => fechaLocal(r.ts) === fechaLocal(ahora));
    const ultimo = hoy[hoy.length - 1];
    if (!ultimo) return { tipo: 'falta' };
    const duda = fiebreDudosa(ultimo, todos);
    if (duda) return { tipo: 'revisar', ts: ultimo.ts, ...duda };
    if (ultimo.fiebre === 'si') return { tipo: 'con_fiebre', ts: ultimo.ts };
    const si = todos.filter(r => r.ts < ultimo.ts && r.fiebre === 'si').pop();
    if (!si) return { tipo: 'sin_fiebre', ts: ultimo.ts };
    /* "La fiebre bajó" se dice el día en que pasó de Sí a No. Después se sigue
       avisando, sin decir que acaba de bajar. */
    const primerNo = todos.find(r => r.ts > si.ts && r.fiebre === 'no' && !fiebreDudosa(r, todos));
    return { tipo: fechaLocal(primerNo.ts) === fechaLocal(ahora) ? 'bajo' : 'despues', ts: ultimo.ts };
  }

  function estadoHoy(estado, ahora) {
    const control = estadoControl(estado, ahora);
    const fiebre = estadoFiebre(estado, ahora);
    if (control.tipo === 'alarma') {
      return { nivel: 'rojo', titulo: 'Ve al hospital', detalle: 'Anotaste una señal de alarma. No esperes tu cita.', control, fiebre };
    }
    const textos = {
      falta: ['neutro', 'Falta anotar si tienes fiebre hoy', 'Anótalo aunque no tengas termómetro.'],
      con_fiebre: ['ambar', 'Tienes fiebre hoy', 'Sigue anotando y revisa las señales de alarma.'],
      revisar: ['ambar', 'Revisa la temperatura', fiebre.tipo === 'revisar' ? avisoFiebre(fiebre) : ''],
      bajo: ['ambar', 'Sin fiebre ahora. Vigila de cerca', 'El peligro suele llegar cuando se va la fiebre.'],
      despues: ['ambar', 'Sin fiebre hoy. Sigue vigilando', 'Ya tuviste fiebre. El peligro suele llegar cuando se va.'],
      sin_fiebre: ['neutro', 'Hoy anotaste que no tienes fiebre', 'Sigue revisando las señales de alarma.']
    };
    const [nivel, titulo, detalle] = textos[fiebre.tipo];
    return { nivel: control.tipo === 'dudas' ? 'ambar' : nivel, titulo, detalle, control, fiebre };
  }

  const HORA = 3600000;

  /* Anotar 0 mL es decir que no orinó, y «no sé» no confirma nada: ninguno cuenta
     como orina ni apaga un aviso. */
  const huboOrina = o => o.ml !== 0 && !o.nose;

  /* Seis horas sin orinar es para ir al hospital (NTS 211 y el epidemiólogo que
     revisó la app). Falta la validación formal. */
  function orinaPendiente(estado, ahora) {
    const ult = porFecha(estado.orina).filter(o => huboOrina(o) && yaPaso(o, ahora)).pop();
    if (!ult) return null;
    const horas = Math.floor((ahora - ult.ts) / HORA);
    return horas >= 6 ? { horas, ts: ult.ts } : null;
  }

  /* Qué avisar sobre la orina. Las horas se comparan sin redondear. */
  function avisoOrina(estado, ahora) {
    const todas = porFecha(estado.orina).filter(o => yaPaso(o, ahora));
    const lista = todas.filter(huboOrina);
    const atraso = orinaPendiente(estado, ahora);
    const ult = lista[lista.length - 1];
    /* Un 0 mL anotado dice más que «no hay orinas»: se muestra aunque además haya
       atraso, con las horas desde la última orina. */
    const ceros = todas.filter(o => o.ml === 0 && (!ult || o.ts >= ult.ts));
    /* «Confirmado» solo si quien anotó el 0 mL puso 6 horas o más. Que falten
       anotaciones no confirma que no haya orinado. */
    if (ceros.length) return { tipo: 'cero', horas: Math.max(atraso ? (ahora - ult.ts) / HORA : 0, ...ceros.map(o => o.horas || 0)), confirmado: ceros.some(o => o.horas >= 6) };
    if (atraso) return { tipo: 'atraso', horas: atraso.horas };
    const ultima = todas[todas.length - 1];
    if (ultima && ultima.nose) return { tipo: 'nose' };
    if (!ult) return { tipo: 'sin_anotar' };
    const ant = lista[lista.length - 2];
    const horas = ult.horas ?? (ant ? (ult.ts - ant.ts) / HORA : null);
    return horas >= 6 ? { tipo: 'hueco', horas: Math.floor(horas * 10) / 10 } : null;
  }

  function liquidosDelDia(estado, ahora) {
    const total = delDia(estado.liquidos, ahora).filter(x => yaPaso(x, ahora)).reduce((s, x) => s + x.ml, 0);
    const meta = (estado.ficha || {}).metaLiquidos || null;
    return { total, meta, cumplida: meta != null && total >= meta };
  }

  function lineaControl(control) {
    if (control.tipo === 'todo_no') return `A las ${horaLocal(control.ts)} respondiste No a las 8 señales de alarma.`;
    if (control.tipo === 'dudas') return `Tienes dudas sobre: ${control.dudas.join(', ').toLowerCase()}. Habla con tu médico o ve al hospital.`;
    if (control.tipo === 'alarma') {
      return 'Señales anotadas: ' + control.alarmas.map(a => nombreSigno(a.signo).toLowerCase()).join(', ') + '.';
    }
    return 'Hoy todavía no revisaste las señales de alarma.';
  }

  const nombreSigno = id => (SIGNOS.find(s => s.id === id) || { nombre: id }).nombre;

  /* Una alarma y las preguntas que dieron ese Sí se quitan juntas: si quedara
     una sin la otra, la app diría dos cosas distintas. */
  function esDeAlarma(estado, lista, id) {
    const x = (estado[lista] || []).find(e => e.id === id);
    return !!x && (lista === 'alarmas' || (lista === 'controles' && Object.values(x.respuestas || {}).includes('si')));
  }
  /* Lo quitado queda apuntado con su código y la hora, para que al traer una copia
     anterior no vuelva como si nada. */
  function sacar(estado, lista, x, ahora) {
    estado[lista] = estado[lista].filter(e => e !== x);
    estado.borrados = [...(estado.borrados || []), { id: x.id, lista, ts: ahora }];
  }
  const delControl = (a, c) => a.control === c.id || a.ts === c.ts;
  function quitarAnotacion(estado, lista, id, ahora = Date.now()) {
    const x = (estado[lista] || []).find(e => e.id === id);
    if (!x) return;
    if (lista === 'alarmas') {
      sacar(estado, lista, x, ahora);
      for (const c of (estado.controles || []).filter(c => delControl(x, c))) {
        if (!c.respuestas || c.respuestas[x.signo] !== 'si') continue;
        /* Si esas preguntas tienen otro Sí, se quita solo esta respuesta. */
        if (Object.values(c.respuestas).filter(v => v === 'si').length > 1) delete c.respuestas[x.signo];
        else sacar(estado, 'controles', c, ahora);
      }
      return;
    }
    const juntas = esDeAlarma(estado, lista, id);
    sacar(estado, lista, x, ahora);
    if (juntas) for (const a of (estado.alarmas || []).filter(a => delControl(a, x))) sacar(estado, 'alarmas', a, ahora);
  }
  /* "La marqué por error", también para un Sí que se quedó sin su señal. */
  function quitarSenal(estado, senal, ahora = Date.now()) {
    if (!senal.porRevisar) return quitarAnotacion(estado, 'alarmas', senal.id, ahora);
    const c = (estado.controles || []).find(e => e.id === senal.id);
    if (!c) return;
    if (Object.values(c.respuestas).filter(v => v === 'si').length > 1) delete c.respuestas[senal.signo];
    else sacar(estado, 'controles', c, ahora);
  }

  const textoOrina = o => o.nose ? 'no sabe si orinó' : o.ml == null ? 'orinó, sin medir' : `${o.ml} mL${o.horas != null ? ` en ${o.horas} h` : ''}`;

  /* Lo que se anota al volver de un control. Es solo un registro: no cambia ni
     quita ningún aviso, y no dice que alguien esté vigilando. */
  const textoAtencion = a => [
    a.atendido === 'si' ? 'Sí hubo atención' : 'No hubo atención',
    a.donde && `Lugar: ${a.donde}`,
    a.indicaciones && `Indicaciones: ${a.indicaciones.replace(/\s+/g, ' ')}`,
    a.proximo && `Próximo control: ${fechaDMA(a.proximo)}`
  ].filter(Boolean).join(' · ');

  /* La fecha del próximo control según la última atención anotada, si no pasó. */
  /* La cita dada sigue hasta que otra la reemplace o se anote una atención sin
     nueva fecha. Anotar que no atendieron no la borra. */
  function citaAnotada(estado) {
    let cita = '';
    for (const a of porFecha(estado.atenciones || [])) {
      if (a.proximo) cita = a.proximo;
      else if (a.atendido === 'si') cita = '';
    }
    return cita;
  }
  function proximoControl(estado, ahora) {
    const cita = citaAnotada(estado);
    return cita && cita >= fechaLocal(ahora) ? cita : '';
  }
  function citaVencida(estado, ahora) {
    const cita = citaAnotada(estado);
    return cita && cita < fechaLocal(ahora) ? cita : '';
  }
  /* Para el médico: la cita que ya pasó sin que se anotara nada después. */
  function textoCitaVencida(estado, ahora) {
    const cita = citaVencida(estado, ahora);
    return cita ? `Control indicado para el ${fechaDMA(cita)}: la fecha ya pasó y no hay atención anotada después` : '';
  }

  /* Texto plano para enviar o leer al médico. */
  /* Con `sinNombre` no salen el nombre ni el teléfono: es lo que se envía por
     mensaje, salvo que la persona marque que los quiere incluir. */
  /* Dónde se midió la temperatura: opcional, no cambia ningún aviso. */
  const LUGARES_TEMP = [['axila', 'Axila'], ['boca', 'Boca'], ['oido', 'Oído'], ['frente', 'Frente']];
  const lugarTemp = r => { const l = LUGARES_TEMP.find(x => x[0] === r.donde); return l ? ` (${l[1].toLowerCase()})` : ''; };
  /* Si antes de medir tomó algo para la fiebre, la cifra puede salir más baja. */
  const remedioTemp = r => r.bajar === 'si' ? ', tomó algo para la fiebre' : r.bajar === 'no' ? ', sin remedio para la fiebre' : '';

  /* Edad del bebé a partir de la fecha de nacimiento: meses cumplidos. */
  function mesesCumplidos(nacimiento, ts) {
    if (!fechaReal(nacimiento)) return null;
    const [a1, m1, d1] = nacimiento.split('-').map(Number);
    const [a2, m2, d2] = fechaLocal(ts).split('-').map(Number);
    const meses = (a2 - a1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0);
    return meses >= 0 ? meses : null;
  }
  /* Con fecha de nacimiento, la edad sale de ella y no de lo escrito a mano. */
  function conEdad(ficha, ahora) {
    const meses = mesesCumplidos(ficha.nacimiento, ahora);
    if (meses == null) return ficha;
    const { edadMeses, ...resto } = ficha;
    return { ...resto, ...(meses < 24 ? { edadMeses: meses } : {}), edad: Math.floor(meses / 12) };
  }

  /* Lo que el médico debe ver primero. La versión de prueba suma lo suyo aquí. */
  const EXTRA_DESTACADOS = [];
  function destacados(estado, ahora) {
    const f = estado.ficha || {};
    const salida = [];
    const sumar = (tipo, texto) => salida.push({ tipo, texto });
    const alarmas = senales(estado);
    if (alarmas.length) sumar('alarma', 'Señales de alarma anotadas: ' + [...new Set(alarmas.map(textoSenal))].join(', '));
    const graves = {};
    for (const g of datosGraves(estado, ahora)) if (ahora - g.ts < 24 * 3600000 && !(graves[g.id] && graves[g.id].ts > g.ts)) graves[g.id] = g;
    for (const g of Object.values(graves).sort((a, b) => b.ts - a.ts)) {
      const titulo = g.titulo.replace(/^Anotaste /, '');
      sumar('dato', `${titulo.charAt(0).toUpperCase()}${titulo.slice(1)} (${fechaDMA(fechaLocal(g.ts))} ${horaLocal(g.ts)})`);
    }
    const vom = vomitosRecientes(estado, ahora);
    if (vom.dia) sumar('dato', `Vómitos anotados en las últimas 24 horas: ${vom.dia}`);
    if (aclaraLaSangre(f)) sumar('remedio', 'Toma remedios que aclaran la sangre');
    const tomados = [f.medicamentos, ...porFecha(estado.remedios || []).filter(x => yaPaso(x, ahora) && ahora - x.ts < 24 * 3600000).map(x => x.nombre)].join(', ');
    const evitar = medicamentosAEvitar(tomados);
    if (evitar.length) sumar('remedio', `Anotó ${evitar.join(', ')} (con dengue se evita)`);
    if (mencionaMetamizol(tomados)) sumar('remedio', 'Anotó metamizol (dipirona)');
    for (const extra of EXTRA_DESTACADOS) for (const x of extra(estado, ahora)) sumar(x.tipo, x.texto);
    return salida;
  }
  const textoEdad = f => f.edadMeses != null ? (f.edadMeses === 1 ? '1 mes' : `${f.edadMeses} meses`) : f.edad != null ? `${f.edad} años` : '';

  function resumenTexto(estado, ahora, opciones) {
    const sinNombre = !!(opciones && opciones.sinNombre);
    const f = estado.ficha || {};
    const L = [];
    const cuando = ts => {
      const d = diaEnfermedad(f.inicio, ts);
      const fecha = fechaDMA(fechaLocal(ts));
      return `${d >= 1 ? 'D' + d + ' ' : ''}${fecha} ${horaLocal(ts)}`;
    };
    L.push('Vigía Dengue: resumen para el médico' + (estado.ejemplo ? ' (DATOS DE EJEMPLO)' : ''));
    const quien = [!sinNombre && (f.nombre || 'sin nombre'), textoEdad(f), f.peso && f.peso + ' kg', f.talla && f.talla + ' m'].filter(Boolean).join(', ');
    L.push('Paciente: ' + (quien || 'nombre no incluido'));
    if (f.telefono && !sinNombre) L.push('Teléfono: ' + f.telefono);
    const ant = antecedentes(f);
    L.push('Antecedentes: ' + (ant.join(', ') || 'no anotados'));
    L.push('Medicamentos: ' + (f.medicamentos || 'no anotados'));
    if (f.exposicion) L.push('Preguntas de leptospirosis: ' + lineaLepto(f.exposicion));
    const dia = diaEnfermedad(f.inicio, ahora);
    if (dia >= 1) L.push(`Inicio de síntomas: ${fechaDMA(f.inicio)} (hoy es el día ${dia})`);
    const sinIr = textoCitaVencida(estado, ahora);
    if (sinIr) L.push(sinIr);
    if (hayFuturas(estado, ahora)) L.push('Ojo: hay anotaciones con una fecha que todavía no llega. Revísalas.');
    const importante = (opciones && opciones.destacados) || destacados(estado, ahora);
    if (importante.length) L.push('', 'LO IMPORTANTE (según lo anotado)', ...importante.map(x => '* ' + x.texto));
    L.push('');
    const alarmas = senales(estado);
    L.push('Señales de alarma: ' + (alarmas.length ? '' : lineaControl(estadoControl(estado, ahora))));
    alarmas.forEach(a => L.push(`- ${cuando(a.ts)}: ${textoSenal(a)}`));
    const control = estadoControl(estado, ahora);
    if (!alarmas.length && control.tipo === 'todo_no') datosGraves(estado, ahora).filter(g => g.ts > control.ts)
      .forEach(g => L.push(`- Después anotó, ${cuando(g.ts)}: ${g.titulo.replace(/^Anotaste /, '')}`));
    const bloque = (titulo, lista, fila) => {
      if (!lista.length) return;
      L.push('', titulo);
      porFecha(lista).forEach(x => L.push(`- ${cuando(x.ts)}: ${fila(x)}`));
    };
    bloque('Atención en un servicio de salud', estado.atenciones || [], textoAtencion);
    bloque('Controles', estado.registros, r => [
      textoFiebre(r, estado.registros),
      r.temp != null && `${r.temp} °C${lugarTemp(r)}${remedioTemp(r)}`, r.pulso != null && `pulso ${r.pulso}`,
      r.llenado != null && `llenado capilar ${r.llenado} s`,
      (r.pas != null && r.pad != null) && `PA ${r.pas}/${r.pad}`
    ].filter(Boolean).join(', '));
    bloque('Orina', estado.orina, o => {
      const fl = flujoUrinario(o.ml, f.peso, o.horas);
      return `${textoOrina(o)}${fl != null ? `, ${fl} mL/kg/h` : ''}${o.color ? ', ' + o.color.toLowerCase() : ''}`;
    });
    const liq = porFecha(estado.liquidos);
    if (liq.length) {
      const dias = new Map();
      for (const x of liq.filter(x => !x.noTolera)) { // «no pudo tomar» va en su propia lista
        const k = fechaLocal(x.ts);
        const antes = dias.get(k) || { ml: 0, sro: 0 };
        dias.set(k, { ts: x.ts, ml: antes.ml + x.ml, sro: antes.sro + (x.sro ? x.ml : 0) });
      }
      if (dias.size) L.push('', 'Líquidos tomados por día' + (f.metaLiquidos ? ` (meta indicada: ${f.metaLiquidos} mL)` : ''));
      for (const [k, v] of dias) {
        const d = diaEnfermedad(f.inicio, v.ts);
        L.push(`- ${d >= 1 ? 'D' + d + ' ' : ''}${k.slice(8)}/${k.slice(5, 7)}: ${v.ml} mL${v.sro ? ` (${v.sro} mL de suero oral)` : ''}`);
      }
    }
    bloque('Vómitos anotados', estado.vomitos || [], () => 'vómito');
    bloque('Remedios tomados', estado.remedios || [], x => `${x.nombre}${x.mg ? ` · ${x.mg} mg` : ''}`);
    bloque('No pudo tomar líquidos o los vomitó', liq.filter(x => x.noTolera), () => 'anotado');
    bloque('Laboratorio', estado.lab, l => [
      l.hto != null && `Hto ${l.hto}%`, l.leu != null && `leucocitos ${l.leu}/mm3`,
      l.plt != null && `plaquetas ${l.plt}/mm3`, l.tgo != null && `TGO ${l.tgo}`, l.tgp != null && `TGP ${l.tgp}`,
      l.ns1 && `NS1 ${l.ns1}`, l.igm && `IgM ${l.igm}`, l.pcr && `PCR ${l.pcr}`, l.lepto && `leptospirosis: ${l.lepto}`
    ].filter(Boolean).join(', '));
    return L.join('\n');
  }

  /* Caso inventado: hoy es el día 5. */
  function ejemplo(ahora) {
    const hoy = new Date(ahora);
    const en = (hace, h, m) => new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - hace, h, m || 0).getTime();
    const hoyA = minutosAtras => Math.max(en(0, 0, 1), ahora - minutosAtras * 60000);
    let n = 0;
    const id = () => 'ej' + (++n);
    const reg = (ts, fiebre, temp, pulso, llenado, pas, pad) => ({ id: id(), ts, fiebre, temp, pulso, llenado, pas, pad });
    const ori = (ts, ml, horas, color) => ({ id: id(), ts, ml, horas, color });
    return {
      ejemplo: true,
      ficha: { nombre: 'Paciente de ejemplo', edad: 34, telefono: '', peso: 68, talla: 1.65, dm: false, hta: false, gestante: false, obesidad: false, riesgoSocial: false, otro: '', medicamentos: 'Paracetamol', inicio: fechaLocal(en(4, 12)), metaLiquidos: 2500 },
      registros: [
        reg(en(4, 18), 'si', 39.1, 96, 2, 116, 76), reg(en(3, 9), 'si', 38.8, 92, 2, 114, 74),
        reg(en(2, 9), 'si', 38.6, 90, 2, 112, 74), reg(en(1, 9), 'si', 38.2, 88, 2, 110, 72),
        reg(hoyA(60), 'no', 37.2, 84, 2, 108, 70)
      ],
      orina: [ori(en(1, 16), 220, 4, 'Amarillo oscuro'), ori(hoyA(180), 300, 6, 'Amarillo oscuro'), ori(hoyA(30), 180, 2.5, 'Amarillo claro')],
      lab: [
        { id: id(), ts: en(3, 11), hto: 41, leu: 4200, plt: 190000, ns1: 'Positivo' },
        { id: id(), ts: en(1, 11), hto: 42, leu: 3400, plt: 142000, tgo: 58, tgp: 49 },
        { id: id(), ts: hoyA(120), hto: 44, leu: 3100, plt: 110000 }
      ],
      liquidos: [{ id: id(), ts: hoyA(240), ml: 200 }, { id: id(), ts: hoyA(150), ml: 200 }, { id: id(), ts: hoyA(45), ml: 250 }],
      atenciones: [{ id: id(), ts: en(1, 12), atendido: 'si', donde: 'Centro de salud (ejemplo)', indicaciones: 'Tomar líquidos y volver a control.', proximo: fechaLocal(ahora) }],
      controles: [], alarmas: []
    };
  }

  function vacio() {
    return { ejemplo: false, ficha: { nombre: '', edad: null, telefono: '', peso: null, talla: null, dm: false, hta: false, gestante: false, obesidad: false, riesgoSocial: false, ...Object.fromEntries(OTROS_RIESGOS.map(([clave]) => [clave, false])), otro: '', medicamentos: '', inicio: '', metaLiquidos: null }, registros: [], orina: [], lab: [], liquidos: [], vomitos: [], remedios: [], atenciones: [], controles: [], alarmas: [], borrados: [] };
  }

  /* ---------- Leptospirosis ----------
     Preguntas para que el médico la tenga presente. No la descarta ni la
     diagnostica. Fuente: recomendaciones del Minsa; pendiente de validación. */
  const PREGUNTAS_LEPTO = [
    { id: 'agua', pregunta: '¿En el último mes tuviste contacto con agua estancada o de inundación, con barro o con orina de animales?', exposicion: true },
    { id: 'roedores', pregunta: '¿Hay ratas o ratones donde vives o trabajas?', exposicion: true },
    { id: 'dolor', pregunta: '¿Te duelen mucho las pantorrillas, las piernas o la parte baja de la espalda?' },
    { id: 'ojos', pregunta: '¿Tienes los ojos rojos?' },
    { id: 'amarillo', pregunta: '¿Tienes la piel o los ojos amarillos?' }
  ];
  /* Con la piel o los ojos amarillos se va al hospital de inmediato (epidemiólogo
     que revisó la app). */
  const ictericia = e => !!e && e.amarillo === 'si';
  const exposicionLepto = e => !!e && PREGUNTAS_LEPTO.some(q => q.exposicion && e[q.id] === 'si');
  function lineaLepto(e) {
    if (!e) return '';
    const si = PREGUNTAS_LEPTO.filter(q => e[q.id] === 'si').map(q => ({ agua: 'contacto con agua, barro u orina de animales', roedores: 'roedores cerca', dolor: 'dolor en piernas o espalda baja', ojos: 'ojos rojos', amarillo: 'piel u ojos amarillos' }[q.id]));
    return si.length ? 'Respondió Sí a: ' + si.join(', ') + '.' : 'No respondió Sí a ninguna pregunta.';
  }

  /* ---------- Dictado ----------
     Convierte una frase ("temperatura 38 y medio, tomé dos vasos") en
     anotaciones para revisar antes de guardar. Nunca guarda un signo de alarma
     por su cuenta: solo avisa que se mencionó. */
  const NUMEROS = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10 };
  const MENCIONES = [
    ['abdomen', /(barriga|abdomen|panza) (muy |se (me |le )?)?hinch|dolor[^.,;]{0,20}(barriga|estomago|abdomen|abdominal|panza)|(barriga|estomago|abdomen)[^.,;]{0,12}duele|duele[^.,;]{0,20}(barriga|estomago|abdomen|panza)/],
    /* También «no puedo retener líquidos», dicho sin la palabra vómito. */
    ['vomitos', /vomit|\bno (?:(?:me|le|se) )?(?:(?:puedo|puede|pueden|logro|logra|consigo|consigue) )?(?:retener|retiene|retengo|aguantar|aguanta|aguanto|tolerar|tolera|tolero)\b[^.,;]{0,20}?\b(?:nada|liquidos?|agua|suero|comida|alimentos?)\b|\bno (?:puedo|puede|logro|logra) (?:tomar|beber|pasar) (?:nada(?! de )\b|(?:ni )?(?:el |los )?(?:agua|liquidos?|suero)\b)/],
    ['sangrado', /sangr|moreton|(sali\w+|tengo) (unos |muchos )?morados|(menstruacion|regla)[^.,;]{0,12}abundante|abundante (menstruacion|regla)/],
    ['sueno', /somnol|mucho sueno|muy dormid|no (se |lo |la )?(quiere |puedo |puede )?(despierta|despertar)|no reacciona|irritab|decai|inquiet|letarg|convulsi|muy confundid|desorientad/],
    ['mareo', /mare[oa]|desmay/],
    ['respirar', /(dificultad|cuesta|trabajo)[^.,;]{0,12}respirar|falta (de )?aire|falta el aire|no (puedo|puede) respirar|(me|se) ahoga|me ahogo|ahogando/],
    /* En primera persona y como lo cuenta quien cuida ("no orina desde ayer"). */
    ['orina', /(orin\w*|hac\w* (pis|pichi)) (muy |bien )?poc|poc[oa] (orina|pis|pichi)|no (se )?(me |le )?((he|ha|han|pude|pudo|puedo|puede|quiere) )?(ido a )?(orinado|orinar|orina|orinan|orine|orino)\b|no ((he|ha|han|quiere|puede) )?(ido a )?(hecho|hacer|hace|hago|hice|hizo) (el |la )?(pis|pichi)\b|(sin|dejo de) (orinar|hacer (pis|pichi))|no ((ha|han) )?(moja|mojado|mojo) (el |los |su |un )?panal|panal(es)? secos?/],
    ['frio', /(manos|pies|piernas|brazos) (estan? |se sienten? )?(muy )?(frias|frios|heladas|helados)|(frias|frios|heladas|helados) (las |los |sus |mis )?(manos|pies|piernas|brazos)|extremidades frias|piel (muy )?(fria|helada)/]
  ];
  /* «Niega sangrado» o «sin vómitos» no es decir que lo tiene. Solo se descarta
     si la negación va pegada al signo: ante la duda se pregunta («no para de
     vomitar», «no puede comer sin vomitar»). */
  const NIEGA = /\b(?:niega|niego|sin|ni|nada de|ningun[ao]?|(?:no|tampoco|nunca)(?: (?:me|le|se))?(?: (?:ha tenido|he tenido|tiene|tengo|tienen|hay|presenta|esta|estan|ha|he|han))?)(?: ningun[ao]?| signos? de)?(?: (?:el|la|los|las|un|una))?\s+$/;
  function mencionado(t, re) {
    for (const m of t.matchAll(new RegExp(re.source, 'g'))) {
      const antes = t.slice(0, m.index).split(/[.,;!?\n]|\b(?:pero|aunque|sino)\b/).pop();
      const dobleNegacion = /\bsin\s+$/.test(antes) && /\bno\b/.test(antes);
      if (!/\bno (?:me |le )?duele\b/.test(m[0]) && (!NIEGA.test(antes) || dobleNegacion)) return true;
    }
    return false;
  }
  function normalizar(texto) {
    let t = String(texto || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    t = t.replace(/\btreinta y (uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve)\b/g, (m, n) => 30 + NUMEROS[n])
      .replace(/\bcuarenta y (uno|dos)\b/g, (m, n) => 40 + NUMEROS[n])
      .replace(/\bcuarenta\b/g, '40');
    t = t.replace(/(\d)\s*(?:punto|coma)\s*(uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve)\b/g, (m, a, n) => `${a}.${NUMEROS[n]}`)
      .replace(/(\d)\s*(?:punto|coma)\s*(\d)/g, '$1.$2')
      .replace(/(\d)[ .,](\d{3})(?!\d)/g, '$1$2')
      .replace(/(\d),(\d)/g, '$1.$2')
      .replace(/(\d+) y medio\b/g, '$1.5')
      .replace(/(\d{2}) grados y medio\b/g, '$1.5 grados')
      .replace(/((?:temperatura|fiebre)(?: de| en| es)? \d{2}) (?:y|con) (\d)\b/g, '$1.$2');
    return t;
  }

  /* Ante la duda no se propone nada: lo negado, lo de otra hora o lo que no
     está claro se deja para anotarlo con los botones. */
  const SUERO = '(?:suero(?: oral)?|sales de rehidratacion(?: oral(?:es)?)?|sro)';
  const CORTES = /[;!?\n]|[.,](?!\d)|\by\b(?! medi[oa]\b)|\b(?:pero|luego|despues|tambien|aunque)\b/;
  const FRASES_CLARAS = /\bsin medir(?:lo)?\b|\bno (?:lo |la )?(?:pude |he )?(?:medi|medido|medir)\b|\b(?:ya )?no (?:tengo|tiene|hay) fiebre\b|\bsin fiebre\b/g;
  const NEGACION = /\b(?:no|ni|nunca|tampoco|sin|nada|ninguno?|ninguna)\b/;
  const DUDA = /\b(?:creo|quizas?|tal vez|no se|voy a|quiero|debo|deberia|tengo que|hay que|cuando|me dijo|me dijeron|entre)\b/;
  const OTRO_DIA = /\b(?:ayer|anoche|anteayer|antier|semana pasada|ultima vez|hace \w+ (?:dias?|semanas?))\b/;
  const OTRA_HORA = /\bhace (?:\d|un|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|varias|muchas|rato|poco)|\ben la (?:manana|madrugada|tarde|noche)\b|\besta manana\b|\bal mediodia\b|\ba las \d/;
  /* «Hace 2 horas», «hace media hora»: se sabe cuándo fue. «Tengo fiebre hace 2
     horas» o «hace 3 horas que…» cuentan cuánto lleva, no cuándo se midió. */
  const HORAS_EN_LETRAS = { ...NUMEROS, once: 11, doce: 12 };
  const HACE = new RegExp('\\bhace (?:como |unos |unas |aproximadamente |casi )?(?:media (hora)|(\\d{1,2}(?:\\.5)?|' + Object.keys(HORAS_EN_LETRAS).join('|') + '|quince|veinte|treinta|40|45) (horas?|minutos?|min)\\b( y media\\b)?)', 'g');
  const SIGUE_ASI = /\b(?:tengo|tiene|estoy|esta|estan|sigo|sigue|llevo|lleva|empec\w*|empez\w*|comenz\w*)\b/;
  /* Devuelve los minutos y el trozo sin esa expresión, o null si no está claro. */
  function haceCuanto(trozo) {
    const halladas = [...trozo.matchAll(HACE)];
    if (halladas.length !== 1 || SIGUE_ASI.test(trozo)) return null;
    const m = halladas[0];
    if (/^\s*que\b/.test(trozo.slice(m.index + m[0].length))) return null;
    const n = m[1] ? 0 : HORAS_EN_LETRAS[m[2]] || { quince: 15, veinte: 20, treinta: 30 }[m[2]] || +m[2];
    const minutos = m[1] ? 30 : Math.round(m[3].startsWith('h') ? n * 60 + (m[4] ? 30 : 0) : n);
    if (!(minutos > 0 && minutos <= 48 * 60)) return null;
    return { minutos, sin: trozo.slice(0, m.index) + ' ' + trozo.slice(m.index + m[0].length) };
  }
  const textoHace = min => min < 60 ? `${min} min` : min % 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min / 60} h`;
  const conHora = (item, minutos) => minutos ? { ...item, hace: minutos, etiqueta: `${item.etiqueta} · hace ${textoHace(minutos)}` } : item;
  /* «Orina roja», «oriné rojizo». */
  const ORINA_ROJA = /\b(?:orin\w*|pis|pichi)\b[^.,;]{0,20}?\b(?:roj[oa]s?|rojiz[oa]s?)\b/;

  /* Remedios que no se deben tomar, dichos sin negarlos («no tomé ibuprofeno»). */
  function remediosDichos(t) {
    return { evitar: A_EVITAR.filter(([, re]) => dicho(t, re)).map(([n]) => n), metamizol: dicho(t, METAMIZOL) };
  }

  const DESDE = /\bdesde (?:ayer|anoche|anteayer|antier|hace \w+ (?:horas?|dias?))\b/g;
  const VERBOS = /\b(?:((?:tom|beb|consum|inger)\w*)|((?:orin\w*|pis|pichi|miccion))|((?:vomit|sangr|diarrea|arroj|escup)\w*))\b/g;
  const BEBIDA = 'sales de rehidratacion(?: oral(?:es)?)?|sro|agua|suero|jugo|refresco|leche|te|infusion|caldo|sopa|liquidos?|bebida|mate|manzanilla|chicha|limonada';
  const CANTIDAD = new RegExp('\\b(?:(un|una|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|medio|media|\\d+(?:\\.\\d+)?)\\s+(vasos?|botellas?|litros?)( y medio)?(?:(?:\\s+de\\s+(?:' + BEBIDA + '))?\\s+de\\s+(\\d+(?:\\.\\d+)?)\\s*(?:ml|mililitros|cc)\\b)?|(\\d+(?:\\.\\d+)?)\\s*(?:ml|mililitros|cc))\\b', 'g');
  const URINA_SOLA = /\b(?:orine|orino|orinado|orina(?: de)?|hice pis|hice pichi|pichi)\s*(?:(?:de|unos|como|aproximadamente) )*(\d{1,4})(?![\d.])/;
  const VITALES = [
    ['presion', /(?:presion(?: arterial)?(?: de| en)?)\s*(\d{2,3})\s*(?:\/|sobre|con|por|-| )\s*(\d{2,3})\b/g, m => {
      const pas = +m[1], pad = +m[2];
      return pas >= 40 && pas <= 260 && pad >= 20 && pad <= 180 && pas > pad && { lista: 'registros', datos: { pas, pad }, etiqueta: `Presión ${pas}/${pad}` };
    }],
    ['pulso', /(?:pulso|latidos)(?: de| en)?\s*(\d{2,3})\b/g, m => +m[1] >= 20 && +m[1] <= 250 && { lista: 'registros', datos: { pulso: +m[1] }, etiqueta: `Pulso ${+m[1]}` }],
    ['plt', /plaquetas(?: en| de)?\s*(\d+(?:\.\d)?)\s*(mil)?\b|\b(?:(\d{4,7})|(\d{1,3}(?:\.\d)?)\s*mil) (?:de )?plaquetas\b/g, m => {
      const v = m[3] ? +m[3] : m[4] ? Math.round(+m[4] * 1000) : Math.round(+m[1] * (m[2] ? 1000 : 1));
      return v >= 1000 && v <= 1000000 && { lista: 'lab', datos: { plt: v }, etiqueta: `Plaquetas ${v}` };
    }],
    ['hto', /hematocrito(?: en| de)?\s*(\d{2}(?:\.\d)?)\b/g, m => +m[1] >= 10 && +m[1] <= 75 && { lista: 'lab', datos: { hto: +m[1] }, etiqueta: `Hematocrito ${+m[1]}%` }],
    ['temp', /(?:temperatura|fiebre)(?: de| en| esta en| es)?\s*(\d{2}(?:\.\d)?)(?: grados)?\b|\b(\d{2}(?:\.\d)?) (?:de )?(?:grados|temperatura|fiebre)\b/g, m => {
      const v = +(m[1] || m[2]);
      return v >= 30 && v <= 45 && { lista: 'registros', datos: { temp: v }, etiqueta: `Temperatura ${v} °C` };
    }]
  ];

  function interpretarDictado(texto) {
    const t = normalizar(texto);
    const vitales = new Map();
    const orinas = [];
    const liquidos = [];
    let omitido = false;
    let sinMedir = false;
    let haceSinMedir = 0;
    let ceroOrina = false;
    let anterior = null; // verbo y dudas de un trozo que aún no dio cantidad
    const vital = (campo, item) => { if (!vitales.has(campo)) vitales.set(campo, []); vitales.get(campo).push(item); };
    const orina = (ml, rojiza) => ({ lista: 'orina', datos: { ml, horas: null, color: rojiza ? 'Rojizo' : '' },
      etiqueta: rojiza ? `Orina rojiza, ${ml == null ? 'sin medir' : `${ml} mL`}` : ml == null ? 'Orinó, sin medir' : `Orina ${ml} mL` });

    for (const s of t.split(CORTES)) {
      if (!s || !s.trim()) continue;
      const claro = s.replace(FRASES_CLARAS, ' ');
      const verbos = Array.from(claro.matchAll(VERBOS), m => ({ i: m.index, tipo: m[1] ? 'bebe' : m[2] ? 'orina' : 'otro' }));
      const cuando = haceCuanto(s.replace(DESDE, ' '));
      const propio = { neg: NEGACION.test(claro), duda: DUDA.test(s), dia: OTRO_DIA.test(s), hora: OTRA_HORA.test(cuando ? cuando.sin : s) };
      const hereda = !verbos.length && anterior;
      const marca = hereda ? { neg: propio.neg || anterior.neg, duda: propio.duda || anterior.duda, dia: propio.dia || anterior.dia, hora: propio.hora || anterior.hora } : propio;
      const hace = cuando ? cuando.minutos : hereda ? anterior.hace : 0;

      /* Presión, pulso, análisis, temperatura y fiebre. Cada uno se nombra en su
         trozo: un «no» del trozo anterior («no orina, temperatura 39») no lo niega. */
      const sinDesde = s.replace(DESDE, ' ');
      const vitalDudoso = propio.neg || marca.duda || OTRO_DIA.test(sinDesde) || OTRA_HORA.test(cuando ? cuando.sin : sinDesde);
      for (const [campo, re, leer] of VITALES) {
        for (const m of s.matchAll(re)) {
          const item = leer(m);
          if (!item) continue;
          const sigue = s.slice(m.index + m[0].length);
          if (vitalDudoso || /^\.?\d|^\s*\d|^\s*(?:o|a|-)\s*\d/.test(sigue)) omitido = true;
          else vital(campo, conHora(item, hace));
        }
      }
      const sinFiebre = /sin fiebre|no (?:tengo|tiene|hay) fiebre/.test(s);
      const conFiebre = /(?:tengo|tiene|con|hay) (?:mucha |algo de )?fiebre/.test(claro);
      if (sinFiebre || conFiebre) {
        if (marca.duda || OTRO_DIA.test(sinDesde) || (!sinFiebre && propio.neg)) omitido = true;
        else vital('fiebre', conHora(sinFiebre ? { lista: 'registros', datos: { fiebre: 'no' }, etiqueta: 'Sin fiebre' } : { lista: 'registros', datos: { fiebre: 'si' }, etiqueta: 'Con fiebre' }, hace));
      }

      /* Cantidades: cada una es orina o bebida según el verbo que la acompaña. */
      const orinaDudosa = marca.neg || marca.duda || marca.dia || marca.hora;
      const bebidaDudosa = marca.neg || marca.duda || marca.dia;
      let cantidades = 0;
      let resto = claro;
      let orinaAqui = false;
      const rojiza = ORINA_ROJA.test(claro);
      for (const m of claro.matchAll(CANTIDAD)) {
        cantidades++;
        resto = resto.slice(0, m.index) + ' '.repeat(m[0].length) + resto.slice(m.index + m[0].length);
        const antes = claro.slice(0, m.index), despues = claro.slice(m.index + m[0].length);
        const previos = verbos.filter(v => v.i < m.index), siguientes = verbos.filter(v => v.i > m.index);
        const verbo = previos.length ? previos[previos.length - 1].tipo : siguientes.length ? siguientes[0].tipo : hereda ? anterior.verbo : null;
        const unidad = !m[2] ? 'ml' : m[2].startsWith('vaso') ? 'vaso' : m[2].startsWith('botella') ? 'botella' : 'litro';
        let ml;
        if (unidad === 'ml') ml = +m[5];
        else {
          let n = NUMEROS[m[1]] || (m[1] === 'medio' || m[1] === 'media' ? 0.5 : +m[1]);
          if (m[3]) n += 0.5;
          ml = n * (m[4] ? +m[4] : unidad === 'vaso' ? 200 : unidad === 'botella' ? 500 : 1000);
        }
        const exacto = Math.abs(ml - Math.round(ml)) < 1e-6;
        ml = Math.round(ml);
        const enDuda = /(?:\/|-|\bo|\ba)\s*$/.test(antes) || (unidad === 'litro' && !!m[4]) || !exacto || verbo === 'otro' || /\b(?:veces|cada)\b/.test(claro);
        const esOrina = verbo === 'orina' || /^\s*de (?:orina|pis|pichi)\b/.test(despues);
        const nombraBebida = new RegExp('^\\s*(?:de )?(?:' + BEBIDA + ')\\b').test(despues) || new RegExp('\\b(?:' + BEBIDA + ')(?: como| unos)?\\s*$').test(antes);
        if (esOrina) {
          if (enDuda || orinaDudosa || nombraBebida || unidad === 'vaso' || unidad === 'botella') omitido = true;
          else if (ml === 0) ceroOrina = true;
          else if (ml <= 3000) { orinas.push(conHora(orina(ml, rojiza), hace)); orinaAqui = true; }
          else omitido = true;
        } else if (enDuda || bebidaDudosa || !(verbo === 'bebe' || nombraBebida || unidad === 'vaso' || unidad === 'botella') || ml < 1 || ml > 5000) omitido = true;
        else {
          const sro = new RegExp('^\\s*(?:de )?' + SUERO + '\\b').test(despues) || new RegExp('\\b' + SUERO + '(?: como| unos)?\\s*$').test(antes);
          liquidos.push(conHora({ lista: 'liquidos', datos: sro ? { ml, sro: true } : { ml }, etiqueta: sro ? `Suero oral ${ml} mL` : `Líquido ${ml} mL` }, hace));
        }
      }

      /* "Oriné 300", sin unidad. */
      const sola = URINA_SOLA.exec(resto);
      if (sola) {
        const sigue = resto.slice(sola.index + sola[0].length);
        const n = +sola[1];
        if (!/^\s*(?:horas?|h\b|veces|vez|dias?|minutos?|min\b|grados|litros?|vasos?|botellas?|tazas?|am\b|pm\b|de la)/.test(sigue)) {
          cantidades++;
          if (orinaDudosa || /^\s*(?:o|a|-)\s*\d/.test(sigue) || (n > 0 && n < 10) || n > 3000) omitido = true;
          else if (n === 0) ceroOrina = true;
          else { orinas.push(conHora(orina(n, rojiza), hace)); orinaAqui = true; }
        }
      }
      if (!orinaAqui && rojiza) {
        /* El color es lo que importa: se anota aunque no diga cuánto. */
        if (marca.neg || marca.duda || marca.dia || marca.hora) omitido = true;
        else { orinas.push(conHora(orina(null, true), hace)); orinaAqui = true; }
      } else if (!orinaAqui && /\b(?:orine|hice pis|hice pichi)\b/.test(claro)) {
        if (orinaDudosa) omitido = true;
        else { sinMedir = true; haceSinMedir = hace; }
      }

      const ultimoVerbo = verbos.length ? verbos[verbos.length - 1].tipo : hereda ? anterior.verbo : null;
      anterior = ultimoVerbo && !cantidades ? { verbo: ultimoVerbo, ...marca, hace } : null;
    }

    /* Dos valores distintos para lo mismo: no se elige por la persona. */
    const items = [];
    for (const campo of ['presion', 'pulso', 'plt', 'hto', 'temp', 'fiebre']) {
      const lista = vitales.get(campo);
      if (!lista) continue;
      if (lista.every(x => x.etiqueta === lista[0].etiqueta)) items.push(lista[0]);
      else omitido = true;
    }
    if (ceroOrina) sinMedir = false;
    if (!orinas.length && sinMedir) orinas.push(conHora(orina(null), haceSinMedir));
    items.push(...orinas.filter((o, i) => orinas.findIndex(x => x.etiqueta === o.etiqueta) === i), ...liquidos);

    const alarmas = [...new Set(MENCIONES.filter(([id, re]) => mencionado(t, re) || (id === 'orina' && ceroOrina)).map(([id]) => id))];
    return { items, alarmas, omitido, remedios: remediosDichos(t) };
  }

  /* ---------- Prueba del torniquete (solo profesionales) ----------
     Procedimiento y umbral de la guía de los CDC (EE. UU.); pendiente de
     validación con la norma peruana antes de usarse con pacientes. */
  const TORNIQUETE = { minutos: 5, espera: 2, positivaDesde: 10 };
  function torniquete(pas, pad, petequias) {
    /* Un dato que falta no es un cero: daría una prueba negativa que nadie hizo. */
    if ([pas, pad, petequias].some(v => (typeof v !== 'number' && typeof v !== 'string') || String(v).trim() === '')) return null;
    const a = Number(pas), b = Number(pad), n = Number(petequias);
    if (!(a >= 50 && a <= 260 && b >= 30 && b < a) || !(Number.isInteger(n) && n >= 0 && n <= 500)) return null;
    return { pas: a, pad: b, presion: Math.round((a + b) / 2), petequias: n, positiva: n >= TORNIQUETE.positivaDesde };
  }

  /* Cifras de la NTS 211 que usan los avisos, la hoja y el orden del panel. */
  const CIFRAS = { pasMinima: 90, adulto: 18, presionJunta: 20, llenadoMaximo: 2, transaminasas: 1000, lactanteMeses: 3, fiebre: 38 };

  /* Datos anotados que por sí solos son para ir al hospital. La cifra mínima de
     presión es para adultos: sin edad anotada se avisa igual. */
  function datosGraves(estado, ahora) {
    const edad = (estado.ficha || {}).edad;
    const salida = [];
    const pasado = lista => porFecha(lista || []).filter(x => yaPaso(x, ahora));
    const sumar = (id, x, titulo) => salida.push({ id, ts: x.ts, titulo, dato: x });
    for (const r of pasado(estado.registros)) {
      const nacimiento = (estado.ficha || {}).nacimiento;
      const meses = nacimiento ? mesesCumplidos(nacimiento, r.ts) : (estado.ficha || {}).edadMeses;
      if (meses != null && meses < CIFRAS.lactanteMeses && r.temp != null && r.temp >= CIFRAS.fiebre) sumar('fiebre_lactante', r, `Bebé menor de 3 meses con ${String(r.temp).replace('.', ',')} °C`);
      if (r.pas != null && r.pad != null) {
        if (r.pas < CIFRAS.pasMinima && (edad == null || edad >= CIFRAS.adulto)) sumar('presion_baja', r, `Presión baja: ${r.pas}/${r.pad}`);
        else if (r.pas - r.pad <= CIFRAS.presionJunta) sumar('presion_junta', r, `Presión: ${r.pas}/${r.pad}`);
      }
      if (r.llenado != null && r.llenado > CIFRAS.llenadoMaximo) sumar('llenado', r, `Llenado capilar lento: ${r.llenado} s`);
    }
    for (const o of pasado(estado.orina)) {
      if (o.color === 'Rojizo') sumar('orina_rojiza', o, 'Anotaste orina rojiza');
      if (o.ml === 0) sumar('orina_cero', o, 'Anotaste 0 mL de orina');
    }
    for (const l of pasado(estado.lab)) {
      const alta = Math.max(l.tgo || 0, l.tgp || 0);
      if (alta >= CIFRAS.transaminasas) sumar('transaminasas', l, `TGO o TGP muy alta: ${alta}`);
    }
    return porFecha(salida);
  }

  /* Avisos al paciente: la última medida de cada cosa, si es de las últimas 24
     horas. El 0 mL tiene su propio aviso (avisoOrina). Falta la validación. */
  const TEXTOS_GRAVES = {
    fiebre_lactante: ['Un bebé de menos de 3 meses con 38 °C o más debe ir al hospital ahora.', 'un médico que revisó la app'],
    presion_baja: ['Con menos de 90 de presión máxima, ve al hospital ahora.', 'NTS 211 del Minsa'],
    presion_junta: ['Las dos cifras están muy juntas (20 o menos de diferencia). Ve al hospital ahora.', 'NTS 211 del Minsa'],
    llenado: ['Si el color tarda más de 2 segundos en volver, ve al hospital ahora.', 'NTS 211 del Minsa'],
    orina_rojiza: ['Puede ser sangre. Ve al hospital ahora.', 'guía de bolsillo del CDC'],
    transaminasas: ['Con 1000 o más, ve al hospital ahora.', 'NTS 211 del Minsa']
  };
  function avisosGraves(estado, ahora) {
    const reciente = x => !!x && ahora - x.ts < 24 * HORA;
    const ultimo = (lista, hay) => porFecha(lista || []).filter(x => hay(x) && yaPaso(x, ahora)).pop();
    const pa = ultimo(estado.registros, r => r.pas != null && r.pad != null);
    const ultimas = { presion_baja: pa, presion_junta: pa, llenado: ultimo(estado.registros, r => r.llenado != null), transaminasas: ultimo(estado.lab, l => l.tgo != null || l.tgp != null) };
    /* La orina rojiza y la fiebre del bebé de las últimas 24 horas siguen contando aunque después salga bien. */
    const vale = g => g.id === 'orina_rojiza' || g.id === 'fiebre_lactante' || ultimas[g.id] === g.dato;
    const porId = new Map(datosGraves(estado, ahora).filter(g => reciente(g) && g.id !== 'orina_cero' && vale(g)).map(g => [g.id, g]));
    return Object.keys(TEXTOS_GRAVES).filter(id => porId.has(id))
      .map(id => ({ id, nivel: 'rojo', titulo: porId.get(id).titulo, texto: TEXTOS_GRAVES[id][0], fuente: TEXTOS_GRAVES[id][1] }));
  }

  /* Lo que lee «Escuchar». Los audios grabados se atan a estas frases letra
     por letra: si una cambia, hay que volver a grabarla (herramientas/voz.py). */
  const TEXTOS_ALARMA = {
    titulo: 'Ve ahora al hospital',
    aviso: 'Anotaste una señal de alarma. No esperes tu cita ni que confirmen que es dengue.',
    sangrado: 'Si sangra mucho o no para, o hay mareo, desmayo, mucha debilidad o palidez, es una emergencia: llama al 106.'
  };
  const ayudaDeSigno = s => `${s.nombre}. ${s.ayuda || ''}`.trim();
  const textosDeVoz = () => [...SIGNOS.flatMap(s => [s.pregunta, ayudaDeSigno(s)]), TEXTOS_ALARMA.titulo, TEXTOS_ALARMA.aviso, ...SIGNOS.map(s => s.nombre), TEXTOS_ALARMA.sangrado];

  const api = { TEXTOS_ALARMA, ayudaDeSigno, textosDeVoz, aclaraLaSangre, NO_DEJAR_REMEDIO, AVISO_FAMILIA, remedioTemp, mesesCumplidos, conEdad, destacados, EXTRA_DESTACADOS, LUGARES_TEMP, lugarTemp, textoEdad, CIFRAS, datosGraves, avisosGraves, textoAtencion, proximoControl, citaVencida, textoCitaVencida, yaPaso, hayFuturas, AVISO_FUTURAS, SIGNOS, COLORES_ORINA, fechaDMA, formatoFecha, leerFecha, fechaLocal, horaLocal, fechaReal, diaEnfermedad, faseCartilla, flujoUrinario, numero, motivosRiesgo, antecedentes, medicamentosAEvitar, porFecha, senales, textoSenal, fiebreDudosa, textoFiebre, avisoFiebre, quitarSenal, estadoControl, estadoFiebre, estadoHoy, lineaControl, nombreSigno, resumenTexto, ejemplo, vacio, mencionaMetamizol, orinaPendiente, avisoOrina, esDeAlarma, quitarAnotacion, liquidosDelDia, textoOrina, PREGUNTAS_LEPTO, exposicionLepto, lineaLepto, ictericia, OTROS_RIESGOS, huboOrina, interpretarDictado, MENCIONES, TORNIQUETE, torniquete, REGLA_VOMITOS, episodiosDeVomitos, vomitosRecientes, reglaCumplida };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else raiz.Logica = api;
})(typeof window !== 'undefined' ? window : globalThis);
