/* Reglas de Vigía Dengue. Sin pantalla: se prueban con `node --test pruebas/`.
   No se agregan umbrales médicos: lo que no está en la cartilla se marca
   como pendiente de validación médica. */
(function (raiz) {
  'use strict';

  const SIGNOS = [
    { id: 'abdomen', nombre: 'Dolor abdominal intenso', pregunta: '¿Tienes dolor de barriga fuerte o que no se pasa?', ayuda: 'También cuenta si te duele al tocar la barriga.' },
    { id: 'vomitos', nombre: 'Vómitos persistentes', pregunta: '¿Vomitas una y otra vez?' },
    { id: 'sangrado', nombre: 'Sangrado', pregunta: '¿Has tenido algún sangrado?', ayuda: 'De cualquier tipo: encías, nariz, moretones en la piel, sangrado vaginal o menstruación muy abundante.' },
    { id: 'sueno', nombre: 'Somnolencia o irritabilidad', pregunta: '¿Tienes mucho sueño, estás muy decaído, inquieto o irritable?' },
    { id: 'mareo', nombre: 'Mareo o desmayo', pregunta: '¿Te has mareado o desmayado?' },
    { id: 'respirar', nombre: 'Dificultad respiratoria', pregunta: '¿Te cuesta respirar?' },
    { id: 'orina', nombre: 'Orina muy escasa', pregunta: '¿Estás orinando muy poco?' },
    { id: 'frio', nombre: 'Extremidades frías', pregunta: '¿Tienes las manos o los pies fríos?' }
  ];

  const COLORES_ORINA = ['Transparente', 'Amarillo claro', 'Amarillo oscuro', 'Marrón', 'Rojizo'];

  const dos = n => String(n).padStart(2, '0');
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

  /* Día 1 = fecha de inicio de síntomas. */
  function diaEnfermedad(inicio, ts) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(inicio || '')) return null;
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

  /* Grupo B1 de la NTS 211 (Minsa) y de la OPS: pendiente de validación médica. */
  function motivosRiesgo(ficha) {
    const f = ficha || {};
    const m = [];
    if (f.dm) m.push('diabetes');
    if (f.hta) m.push('hipertensión');
    if (f.gestante) m.push('embarazo');
    if (f.obesidad) m.push('obesidad');
    if (f.riesgoSocial) m.push('vive solo, lejos o sin transporte');
    if (typeof f.edad === 'number' && f.edad >= 65) m.push('65 años o más');
    if (typeof f.edad === 'number' && f.edad < 1) m.push('menos de 1 año');
    if (hayOtro(f.otro)) m.push('otro antecedente');
    return m;
  }

  /* "Ninguno" o "no" en el campo libre no cuenta como antecedente. */
  function hayOtro(texto) {
    const t = String(texto || '').trim();
    return !!t && !/^(no|ninguno|ninguna|nada|-)\.?$/i.test(t);
  }

  function antecedentes(ficha) {
    const f = ficha || {};
    return [f.dm && 'diabetes', f.hta && 'hipertensión', f.gestante && 'gestante', f.obesidad && 'obesidad',
      f.riesgoSocial && 'vive solo, lejos o sin transporte', f.otro].filter(Boolean);
  }

  /* La cartilla pide evitar los antiinflamatorios (AINE) y los corticoides. La
     lista de nombres y marcas no es completa. */
  function medicamentosAEvitar(texto) {
    const t = sinTildes(texto);
    const lista = [
      ['aspirina', /aspirin|acetilsalicil|ecotrin/], ['ibuprofeno', /ibuprofen|\badvil|\bmotrin/], ['naproxeno', /naproxen|apronax|\baleve/],
      ['diclofenaco', /diclofenac|voltaren|cataflam/], ['ketorolaco', /ketorolac|toradol/], ['ketoprofeno', /ketoprofen/],
      ['meloxicam', /meloxicam|\bmobic/], ['piroxicam', /piroxicam|feldene/], ['indometacina', /indometacin/],
      ['ácido mefenámico', /mefenamic|ponstan/], ['nimesulida', /nimesulid/], ['aceclofenaco', /aceclofenac/],
      ['celecoxib', /celecoxib|celebrex/], ['etoricoxib', /etoricoxib|arcoxia/],
      ['prednisona', /prednison/], ['prednisolona', /prednisolon/], ['dexametasona', /dexametason/],
      ['betametasona', /betametason/], ['hidrocortisona', /hidrocortison/], ['deflazacort', /deflazacort/]
    ];
    return lista.filter(([, re]) => re.test(t)).map(([n]) => n);
  }

  /* Metamizol (dipirona): la NTS 211 lo contraindica inyectable y en pastillas
     solo con evaluación médica. Pendiente de validación médica. */
  function mencionaMetamizol(texto) {
    return /metamizol|dipirona|antalgina|novalgina/.test(sinTildes(texto));
  }

  const porFecha = lista => [...(lista || [])].sort((a, b) => a.ts - b.ts);
  const delDia = (lista, ahora) => porFecha(lista).filter(x => fechaLocal(x.ts) === fechaLocal(ahora));

  /* Qué se sabe hoy de los signos de alarma. Solo "todo_no" permite decir que
     se respondió No a todo. */
  function estadoControl(estado, ahora) {
    const alarmas = porFecha(estado.alarmas);
    if (alarmas.length) return { tipo: 'alarma', alarmas };
    const hoy = delDia(estado.controles, ahora);
    const ultimo = hoy[hoy.length - 1];
    if (!ultimo) return { tipo: 'sin_revisar' };
    const dudas = SIGNOS.filter(s => ultimo.respuestas[s.id] === 'nose').map(s => s.nombre);
    if (dudas.length) return { tipo: 'dudas', ts: ultimo.ts, dudas };
    const todoNo = SIGNOS.every(s => ultimo.respuestas[s.id] === 'no');
    return todoNo ? { tipo: 'todo_no', ts: ultimo.ts } : { tipo: 'sin_revisar' };
  }

  function estadoFiebre(estado, ahora) {
    const conFiebre = porFecha(estado.registros).filter(r => r.fiebre === 'si' || r.fiebre === 'no');
    const hoy = conFiebre.filter(r => fechaLocal(r.ts) === fechaLocal(ahora));
    const ultimo = hoy[hoy.length - 1];
    if (!ultimo) return { tipo: 'falta' };
    if (ultimo.fiebre === 'si') return { tipo: 'con_fiebre', ts: ultimo.ts };
    const antes = conFiebre.some(r => r.ts < ultimo.ts && r.fiebre === 'si');
    return { tipo: antes ? 'bajo' : 'sin_fiebre', ts: ultimo.ts };
  }

  function estadoHoy(estado, ahora) {
    const control = estadoControl(estado, ahora);
    const fiebre = estadoFiebre(estado, ahora);
    if (control.tipo === 'alarma') {
      return { nivel: 'rojo', titulo: 'Acude al hospital', detalle: 'Anotaste un signo de alarma. No esperes al próximo control.', control, fiebre };
    }
    const textos = {
      falta: ['neutro', 'Falta anotar si tienes fiebre hoy', 'Anótalo aunque no tengas termómetro.'],
      con_fiebre: ['ambar', 'Tienes fiebre hoy', 'Sigue anotando y revisa los signos de alarma.'],
      bajo: ['ambar', 'La fiebre bajó. Vigila de cerca', 'La fase crítica se relaciona con la desaparición de la fiebre.'],
      sin_fiebre: ['neutro', 'Hoy anotaste que no tienes fiebre', 'Sigue revisando los signos de alarma.']
    };
    const [nivel, titulo, detalle] = textos[fiebre.tipo];
    return { nivel: control.tipo === 'dudas' ? 'ambar' : nivel, titulo, detalle, control, fiebre };
  }

  const HORA = 3600000;

  /* La norma pide orinar al menos cada 6 horas. Solo se puede saber cuándo se
     anotó la última orina, no cuándo orinó la persona. */
  function orinaPendiente(estado, ahora) {
    const ult = porFecha(estado.orina).pop();
    if (!ult) return null;
    const horas = Math.floor((ahora - ult.ts) / HORA);
    return horas >= 6 ? { horas, ts: ult.ts } : null;
  }

  /* Además del atraso, avisa si nunca se anotó orina y si la última anotada llegó
     después de más de 6 horas. */
  function avisoOrina(estado, ahora) {
    const lista = porFecha(estado.orina);
    const ult = lista[lista.length - 1];
    if (!ult) return { tipo: 'sin_anotar' };
    const atraso = orinaPendiente(estado, ahora);
    if (atraso) return { tipo: 'atraso', horas: atraso.horas };
    const ant = lista[lista.length - 2];
    const horas = ult.horas ?? (ant ? Math.floor((ult.ts - ant.ts) / HORA) : null);
    return horas > 6 ? { tipo: 'hueco', horas } : null;
  }

  function liquidosDelDia(estado, ahora) {
    const total = delDia(estado.liquidos, ahora).reduce((s, x) => s + x.ml, 0);
    const meta = (estado.ficha || {}).metaLiquidos || null;
    return { total, meta, cumplida: meta != null && total >= meta };
  }

  function lineaControl(control) {
    if (control.tipo === 'todo_no') return `A las ${horaLocal(control.ts)} respondiste No a los 8 signos de alarma.`;
    if (control.tipo === 'dudas') return `Tienes dudas sobre: ${control.dudas.join(', ').toLowerCase()}. Consulta a tu médico o acude al hospital.`;
    if (control.tipo === 'alarma') {
      return 'Signos anotados: ' + control.alarmas.map(a => nombreSigno(a.signo).toLowerCase()).join(', ') + '.';
    }
    return 'Todavía no revisaste los signos de alarma hoy.';
  }

  const nombreSigno = id => (SIGNOS.find(s => s.id === id) || { nombre: id }).nombre;

  const textoOrina = o => o.ml == null ? 'orinó, sin medir' : `${o.ml} mL${o.horas != null ? ` en ${o.horas} h` : ''}`;

  /* Texto plano para enviar o leer al médico. */
  function resumenTexto(estado, ahora) {
    const f = estado.ficha || {};
    const L = [];
    const cuando = ts => {
      const d = diaEnfermedad(f.inicio, ts);
      const [, m, dia] = fechaLocal(ts).split('-');
      return `${d ? 'D' + d + ' ' : ''}${dia}/${m} ${horaLocal(ts)}`;
    };
    L.push('Vigía Dengue: resumen para el médico' + (estado.ejemplo ? ' (DATOS DE EJEMPLO)' : ''));
    L.push(`Paciente: ${f.nombre || 'sin nombre'}${f.edad != null ? ', ' + f.edad + ' años' : ''}${f.peso ? ', ' + f.peso + ' kg' : ''}${f.talla ? ', ' + f.talla + ' m' : ''}`);
    if (f.telefono) L.push('Teléfono: ' + f.telefono);
    const ant = antecedentes(f);
    L.push('Antecedentes: ' + (ant.join(', ') || 'no anotados'));
    L.push('Medicamentos: ' + (f.medicamentos || 'no anotados'));
    if (f.exposicion) L.push('Preguntas de leptospirosis: ' + lineaLepto(f.exposicion));
    const dia = diaEnfermedad(f.inicio, ahora);
    if (dia) L.push(`Inicio de síntomas: ${f.inicio} (hoy es el día ${dia})`);
    L.push('');
    L.push('Signos de alarma: ' + (estado.alarmas.length ? '' : lineaControl(estadoControl(estado, ahora))));
    porFecha(estado.alarmas).forEach(a => L.push(`- ${cuando(a.ts)}: ${nombreSigno(a.signo)}`));
    const bloque = (titulo, lista, fila) => {
      if (!lista.length) return;
      L.push('', titulo);
      porFecha(lista).forEach(x => L.push(`- ${cuando(x.ts)}: ${fila(x)}`));
    };
    bloque('Controles', estado.registros, r => [
      r.fiebre === 'si' ? 'con fiebre' : r.fiebre === 'no' ? 'sin fiebre' : null,
      r.temp != null && `${r.temp} °C`, r.pulso != null && `pulso ${r.pulso}`,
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
      for (const x of liq) {
        const k = fechaLocal(x.ts);
        dias.set(k, { ts: x.ts, ml: (dias.get(k) || { ml: 0 }).ml + x.ml });
      }
      L.push('', 'Líquidos tomados por día' + (f.metaLiquidos ? ` (meta indicada: ${f.metaLiquidos} mL)` : ''));
      for (const [k, v] of dias) {
        const d = diaEnfermedad(f.inicio, v.ts);
        L.push(`- ${d >= 1 ? 'D' + d + ' ' : ''}${k.slice(8)}/${k.slice(5, 7)}: ${v.ml} mL`);
      }
    }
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
      controles: [], alarmas: []
    };
  }

  function vacio() {
    return { ejemplo: false, ficha: { nombre: '', edad: null, telefono: '', peso: null, talla: null, dm: false, hta: false, gestante: false, obesidad: false, riesgoSocial: false, otro: '', medicamentos: '', inicio: '', metaLiquidos: null }, registros: [], orina: [], lab: [], liquidos: [], controles: [], alarmas: [] };
  }

  /* ---------- Para el panel del médico ----------
     Ordena solo con lo que está anotado. No mide gravedad clínica y no usa
     umbrales propios: pendiente de validación médica. */
  const NIVELES = ['Sin avisos', 'Vigilar', 'Revisar pronto', 'Signo de alarma'];
  function prioridad(estado, ahora) {
    const f = estado.ficha || {};
    const motivos = [];
    let nivel = 0;
    const sumar = (n, texto) => { motivos.push({ n, texto }); nivel = Math.max(nivel, n); };
    for (const a of porFecha(estado.alarmas)) sumar(3, nombreSigno(a.signo));
    const control = estadoControl(estado, ahora);
    if (control.tipo === 'dudas') sumar(2, 'Tiene dudas sobre signos de alarma');
    if (estadoFiebre(estado, ahora).tipo === 'bajo') sumar(2, 'La fiebre bajó hoy');
    const orina = avisoOrina(estado, ahora);
    if (orina && orina.tipo === 'atraso') sumar(2, 'Sin orina anotada en 6 h o más');
    if (orina && orina.tipo === 'hueco') sumar(2, 'Más de 6 h entre una orina y otra');
    if (mencionaMetamizol(f.medicamentos)) sumar(2, 'Anotó metamizol');
    const meds = medicamentosAEvitar(f.medicamentos);
    if (meds.length) sumar(2, 'Anotó ' + meds.join(', '));
    const riesgo = motivosRiesgo(f);
    if (riesgo.length) sumar(1, 'Riesgo: ' + riesgo.join(', '));
    if (estadoFiebre(estado, ahora).tipo === 'con_fiebre') sumar(1, 'Con fiebre hoy');
    if (exposicionLepto(f.exposicion)) sumar(1, 'Posible exposición a leptospirosis');
    const tiempos = ['registros', 'orina', 'lab', 'liquidos', 'controles', 'alarmas'].flatMap(k => (estado[k] || []).map(x => x.ts));
    const ultimo = tiempos.length ? Math.max(...tiempos) : null;
    if (ultimo === null) sumar(1, 'Todavía no anota nada');
    else if (ahora - ultimo > 24 * HORA) sumar(1, 'Sin anotaciones hace más de un día');
    motivos.sort((a, b) => b.n - a.n);
    return { nivel, etiqueta: NIVELES[nivel], motivos: motivos.map(m => m.texto), ultimo };
  }

  /* ---------- Leptospirosis ----------
     Preguntas para que el médico la tenga presente. No la descarta ni la
     diagnostica. Fuente: recomendaciones del Minsa; pendiente de validación. */
  const PREGUNTAS_LEPTO = [
    { id: 'agua', pregunta: '¿Tuviste contacto con agua estancada, de inundación o con barro en las últimas semanas?', exposicion: true },
    { id: 'roedores', pregunta: '¿Hay ratas o ratones donde vives o trabajas?', exposicion: true },
    { id: 'dolor', pregunta: '¿Te duelen mucho las pantorrillas, las piernas o la parte baja de la espalda?' },
    { id: 'ojos', pregunta: '¿Tienes los ojos rojos?' }
  ];
  const exposicionLepto = e => !!e && PREGUNTAS_LEPTO.some(q => q.exposicion && e[q.id] === 'si');
  function lineaLepto(e) {
    if (!e) return '';
    const si = PREGUNTAS_LEPTO.filter(q => e[q.id] === 'si').map(q => ({ agua: 'contacto con agua estancada o barro', roedores: 'roedores cerca', dolor: 'dolor en piernas o espalda baja', ojos: 'ojos rojos' }[q.id]));
    return si.length ? 'Respondió Sí a: ' + si.join(', ') + '.' : 'No respondió Sí a ninguna pregunta.';
  }

  /* ---------- Dictado ----------
     Convierte una frase ("temperatura 38 y medio, tomé dos vasos") en
     anotaciones para revisar antes de guardar. Nunca guarda un signo de alarma
     por su cuenta: solo avisa que se mencionó. */
  const NUMEROS = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10 };
  const MENCIONES = [
    ['abdomen', /dolor[^.,;]{0,20}(barriga|estomago|abdomen|abdominal|panza)|(barriga|estomago|abdomen)[^.,;]{0,12}duele|duele[^.,;]{0,20}(barriga|estomago|abdomen|panza)/],
    ['vomitos', /vomit/],
    ['sangrado', /sangr|moreton|(sali\w+|tengo) (unos |muchos )?morados|(menstruacion|regla)[^.,;]{0,12}abundante|abundante (menstruacion|regla)/],
    ['sueno', /somnol|mucho sueno|muy dormid|no despierta|irritab|decai|inquiet|letarg/],
    ['mareo', /mare[oa]|desmay/],
    ['respirar', /(dificultad|cuesta|trabajo)[^.,;]{0,12}respirar|falta (de )?aire|falta el aire|no puedo respirar/],
    ['orina', /orin\w* (muy )?poc|no he orinado|no puedo orinar/],
    ['frio', /(manos|pies|piernas|brazos) (muy )?(frias|frios)|extremidades frias/]
  ];
  function normalizar(texto) {
    let t = String(texto || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    t = t.replace(/\btreinta y (uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve)\b/g, (m, n) => 30 + NUMEROS[n])
      .replace(/\bcuarenta y (uno|dos)\b/g, (m, n) => 40 + NUMEROS[n]);
    t = t.replace(/(\d)\s*(?:punto|coma)\s*(\d)/g, '$1.$2').replace(/(\d),(\d)(?!\d)/g, '$1.$2')
      .replace(/(\d+) y medio/g, '$1.5').replace(/(\d)[ .](\d{3})\b/g, '$1$2');
    return t;
  }
  function interpretarDictado(texto) {
    const t = normalizar(texto);
    const items = [];
    let resto = t;
    const tomar = (re, fn) => {
      resto = resto.replace(re, (...m) => { const item = fn(m); if (!item) return m[0]; items.push(item); return ' | '; });
    };
    const rango = (v, min, max) => v >= min && v <= max;
    const registro = (datos, etiqueta) => ({ lista: 'registros', datos, etiqueta });

    tomar(/(?:presion(?: arterial)?(?: de| en)?)\s*(\d{2,3})\s*(?:\/|sobre|con|por|-| )\s*(\d{2,3})\b/g, m => {
      const pas = +m[1], pad = +m[2];
      return rango(pas, 40, 260) && rango(pad, 20, 180) && pas > pad && registro({ pas, pad }, `Presión ${pas}/${pad}`);
    });
    tomar(/(?:pulso|latidos)(?: de| en)?\s*(\d{2,3})\b/g, m => rango(+m[1], 20, 250) && registro({ pulso: +m[1] }, `Pulso ${+m[1]}`));
    tomar(/plaquetas(?: en| de)?\s*(\d+(?:\.\d)?)\s*(mil)?\b/g, m => {
      const v = Math.round(+m[1] * (m[2] ? 1000 : 1));
      return rango(v, 1000, 1000000) && { lista: 'lab', datos: { plt: v }, etiqueta: `Plaquetas ${v}` };
    });
    tomar(/hematocrito(?: en| de)?\s*(\d{2}(?:\.\d)?)\b/g, m => rango(+m[1], 10, 75) && { lista: 'lab', datos: { hto: +m[1] }, etiqueta: `Hematocrito ${+m[1]}%` });
    tomar(/(?:temperatura|fiebre)(?: de| en| esta en| es)?\s*(\d{2}(?:\.\d)?)(?: grados)?\b|\b(\d{2}(?:\.\d)?) (?:de )?(?:grados|temperatura|fiebre)\b/g, m => {
      const v = +(m[1] || m[2]);
      return rango(v, 30, 45) && registro({ temp: v }, `Temperatura ${v} °C`);
    });
    if (/sin fiebre|no (?:tengo|tiene|hay) fiebre|ya no (?:tengo|tiene) fiebre/.test(t)) items.push(registro({ fiebre: 'no' }, 'Sin fiebre'));
    else if (/(?:tengo|tiene|con|hay) (?:mucha |algo de )?fiebre/.test(t)) items.push(registro({ fiebre: 'si' }, 'Con fiebre'));

    const orina = (ml) => ({ lista: 'orina', datos: { ml, horas: null, color: '' }, etiqueta: ml == null ? 'Orinó, sin medir' : `Orina ${ml} mL` });
    tomar(/(?:orine|orino|orinado|orina(?: de)?|hice pis|pichi)\s*(?:de |unos |como |aproximadamente )*(\d{2,4})\s*(?:ml|mililitros|cc)?\b/g, m => rango(+m[1], 1, 3000) && orina(+m[1]));
    tomar(/\b(\d{2,4})\s*(?:ml|mililitros|cc) de (?:orina|pis)\b/g, m => rango(+m[1], 1, 3000) && orina(+m[1]));
    if (!items.some(i => i.lista === 'orina') && /(?<!no (?:he )?)\b(?:orine|hice pis)\b/.test(resto)) items.push(orina(null));

    const liquido = ml => ({ lista: 'liquidos', datos: { ml }, etiqueta: `Líquido ${ml} mL` });
    tomar(/\b(\d+(?:\.5)?|un|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|medio|media) (vasos?|botellas?|litros?)( y medio)?\b/g, m => {
      let n = NUMEROS[m[1]] || (m[1] === 'medio' || m[1] === 'media' ? 0.5 : +m[1]);
      if (m[3]) n += 0.5;
      const unidad = m[2].startsWith('vaso') ? 200 : m[2].startsWith('botella') ? 500 : 1000;
      const ml = Math.round(n * unidad);
      return rango(ml, 1, 5000) && liquido(ml);
    });
    tomar(/\b(\d{2,4})\s*(?:ml|mililitros|cc)\b/g, m => rango(+m[1], 1, 3000) && liquido(+m[1]));

    const alarmas = MENCIONES.filter(([, re]) => re.test(t)).map(([id]) => id);
    return { items, alarmas };
  }

  /* ---------- Prueba del torniquete (solo profesionales) ----------
     Procedimiento y umbral de la guía de los CDC (EE. UU.); pendiente de
     validación con la norma peruana antes de usarse con pacientes. */
  const TORNIQUETE = { minutos: 5, espera: 2, positivaDesde: 10 };
  function torniquete(pas, pad, petequias) {
    const a = Number(pas), b = Number(pad), n = Number(petequias);
    if (pas === '' || pad === '' || petequias === '') return null;
    if (!(a >= 50 && a <= 260 && b >= 30 && b < a) || !(Number.isInteger(n) && n >= 0 && n <= 500)) return null;
    return { pas: a, pad: b, presion: Math.round((a + b) / 2), petequias: n, positiva: n >= TORNIQUETE.positivaDesde };
  }

  const api = { SIGNOS, COLORES_ORINA, fechaLocal, horaLocal, diaEnfermedad, faseCartilla, flujoUrinario, numero, motivosRiesgo, antecedentes, medicamentosAEvitar, porFecha, estadoControl, estadoFiebre, estadoHoy, lineaControl, nombreSigno, resumenTexto, ejemplo, vacio, mencionaMetamizol, orinaPendiente, avisoOrina, liquidosDelDia, textoOrina, prioridad, PREGUNTAS_LEPTO, exposicionLepto, lineaLepto, interpretarDictado, TORNIQUETE, torniquete };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else raiz.Logica = api;
})(typeof window !== 'undefined' ? window : globalThis);
