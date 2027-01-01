/* Reglas de Vigía Dengue. Sin pantalla: se prueban con `node --test pruebas/`.
   No se agregan umbrales médicos: lo que no está en la cartilla se marca
   como pendiente de validación médica. */
(function (raiz) {
  'use strict';

  const SIGNOS = [
    { id: 'abdomen', nombre: 'Dolor fuerte de barriga', pregunta: '¿Te duele mucho la barriga, o el dolor no se quita?', ayuda: 'También cuenta si te duele al tocar la barriga.' },
    { id: 'vomitos', nombre: 'Vómitos que no paran', pregunta: '¿Vomitas una y otra vez?' },
    { id: 'sangrado', nombre: 'Sangrado', pregunta: '¿Has tenido algún sangrado?', ayuda: 'Cualquier sangre: en las encías o la nariz, moretones, sangre por la vagina o regla muy fuerte.' },
    { id: 'sueno', nombre: 'Mucho sueño, inquietud o mal genio', pregunta: '¿Tienes mucho sueño o estás muy decaído, inquieto o de mal genio?' },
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
     solo con evaluación médica. Falta que un médico apruebe esto. */
  function mencionaMetamizol(texto) {
    return /metamizol|dipirona|antalgina|novalgina/.test(sinTildes(texto));
  }

  const porFecha = lista => [...(lista || [])].sort((a, b) => a.ts - b.ts);
  const delDia = (lista, ahora) => porFecha(lista).filter(x => fechaLocal(x.ts) === fechaLocal(ahora));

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
    return sueltas.length ? porFecha([...filas, ...sueltas]) : filas;
  }
  const textoSenal = a => nombreSigno(a.signo) + (a.porRevisar ? ' (revisar: falta la señal en lo anotado)' : '');

  function estadoControl(estado, ahora) {
    const alarmas = senales(estado);
    if (alarmas.length) return { tipo: 'alarma', alarmas };
    const hoy = delDia(estado.controles, ahora);
    const ultimo = hoy[hoy.length - 1];
    if (!ultimo) return { tipo: 'sin_revisar' };
    const dudas = SIGNOS.filter(s => ultimo.respuestas[s.id] === 'nose').map(s => s.nombre);
    if (dudas.length) return { tipo: 'dudas', ts: ultimo.ts, dudas };
    const todoNo = SIGNOS.every(s => ultimo.respuestas[s.id] === 'no');
    return todoNo ? { tipo: 'todo_no', ts: ultimo.ts } : { tipo: 'sin_revisar' };
  }

  /* Un número que contradice lo marcado sobre la fiebre. No decide si hay fiebre:
     solo pide revisar los dos datos. Cifra: la fiebre se considera cedida con 38 °C
     o menos (Malaysian Family Physician, 2014). Falta que un médico lo apruebe. */
  const TEMP_REVISAR = 38;
  const cuentaFiebre = r => r.fiebre === 'si' || r.fiebre === 'no' || r.temp > TEMP_REVISAR;
  /* `registros` son los del paciente, para comparar con lo que él mismo anotó antes. */
  function fiebreDudosa(r, registros) {
    if (r.fiebre === 'si' || r.temp == null) return null;
    if (r.temp > TEMP_REVISAR) return { temp: r.temp, marcado: r.fiebre === 'no' };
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
    const todos = porFecha(estado.registros).filter(cuentaFiebre);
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
      bajo: ['ambar', 'La fiebre bajó. Vigila de cerca', 'El peligro suele llegar cuando se va la fiebre.'],
      despues: ['ambar', 'Sin fiebre hoy. Sigue vigilando', 'Ya tuviste fiebre. El peligro suele llegar cuando se va.'],
      sin_fiebre: ['neutro', 'Hoy anotaste que no tienes fiebre', 'Sigue revisando las señales de alarma.']
    };
    const [nivel, titulo, detalle] = textos[fiebre.tipo];
    return { nivel: control.tipo === 'dudas' ? 'ambar' : nivel, titulo, detalle, control, fiebre };
  }

  const HORA = 3600000;

  /* Anotar 0 mL es decir que no orinó: no cuenta como orina ni apaga el aviso. */
  const huboOrina = o => o.ml !== 0;

  /* La norma pide orinar al menos cada 6 horas (NTS 211). Pendiente de validación. */
  function orinaPendiente(estado, ahora) {
    const ult = porFecha(estado.orina).filter(huboOrina).pop();
    if (!ult) return null;
    const horas = Math.floor((ahora - ult.ts) / HORA);
    return horas >= 6 ? { horas, ts: ult.ts } : null;
  }

  /* Qué avisar sobre la orina. Las horas se comparan sin redondear. */
  function avisoOrina(estado, ahora) {
    const todas = porFecha(estado.orina);
    const lista = todas.filter(huboOrina);
    const atraso = orinaPendiente(estado, ahora);
    if (atraso) return { tipo: 'atraso', horas: atraso.horas };
    const ult = lista[lista.length - 1];
    const ceros = todas.filter(o => o.ml === 0 && (!ult || o.ts >= ult.ts));
    if (ceros.length) return { tipo: 'cero', horas: Math.max(0, ...ceros.map(o => o.horas || 0)) };
    if (!ult) return { tipo: 'sin_anotar' };
    const ant = lista[lista.length - 2];
    const horas = ult.horas ?? (ant ? (ult.ts - ant.ts) / HORA : null);
    return horas > 6 ? { tipo: 'hueco', horas: Math.ceil(horas * 10) / 10 } : null;
  }

  function liquidosDelDia(estado, ahora) {
    const total = delDia(estado.liquidos, ahora).reduce((s, x) => s + x.ml, 0);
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

  const textoOrina = o => o.ml == null ? 'orinó, sin medir' : `${o.ml} mL${o.horas != null ? ` en ${o.horas} h` : ''}`;

  /* Lo que se anota al volver de un control. Es solo un registro: no cambia ni
     quita ningún aviso, y no dice que alguien esté vigilando. */
  const textoAtencion = a => [
    a.atendido === 'si' ? 'Sí hubo atención' : 'No hubo atención',
    a.donde && `Lugar: ${a.donde}`,
    a.indicaciones && `Indicaciones: ${a.indicaciones.replace(/\s+/g, ' ')}`,
    a.proximo && `Próximo control: ${fechaDMA(a.proximo)}`
  ].filter(Boolean).join(' · ');

  /* La fecha del próximo control según la última atención anotada, si no pasó. */
  function proximoControl(estado, ahora) {
    const ultima = porFecha(estado.atenciones || []).pop();
    return ultima && ultima.proximo && ultima.proximo >= fechaLocal(ahora) ? ultima.proximo : '';
  }

  /* Texto plano para enviar o leer al médico. */
  /* Con `sinNombre` no salen el nombre ni el teléfono: es lo que se envía por
     mensaje, salvo que la persona marque que los quiere incluir. */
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
    const quien = [!sinNombre && (f.nombre || 'sin nombre'), f.edad != null && f.edad + ' años', f.peso && f.peso + ' kg', f.talla && f.talla + ' m'].filter(Boolean).join(', ');
    L.push('Paciente: ' + (quien || 'nombre no incluido'));
    if (f.telefono && !sinNombre) L.push('Teléfono: ' + f.telefono);
    const ant = antecedentes(f);
    L.push('Antecedentes: ' + (ant.join(', ') || 'no anotados'));
    L.push('Medicamentos: ' + (f.medicamentos || 'no anotados'));
    if (f.exposicion) L.push('Preguntas de leptospirosis: ' + lineaLepto(f.exposicion));
    const dia = diaEnfermedad(f.inicio, ahora);
    if (dia >= 1) L.push(`Inicio de síntomas: ${fechaDMA(f.inicio)} (hoy es el día ${dia})`);
    L.push('');
    const alarmas = senales(estado);
    L.push('Señales de alarma: ' + (alarmas.length ? '' : lineaControl(estadoControl(estado, ahora))));
    alarmas.forEach(a => L.push(`- ${cuando(a.ts)}: ${textoSenal(a)}`));
    const bloque = (titulo, lista, fila) => {
      if (!lista.length) return;
      L.push('', titulo);
      porFecha(lista).forEach(x => L.push(`- ${cuando(x.ts)}: ${fila(x)}`));
    };
    bloque('Atención en un servicio de salud', estado.atenciones || [], textoAtencion);
    bloque('Controles', estado.registros, r => [
      textoFiebre(r, estado.registros),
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
        const antes = dias.get(k) || { ml: 0, sro: 0 };
        dias.set(k, { ts: x.ts, ml: antes.ml + x.ml, sro: antes.sro + (x.sro ? x.ml : 0) });
      }
      L.push('', 'Líquidos tomados por día' + (f.metaLiquidos ? ` (meta indicada: ${f.metaLiquidos} mL)` : ''));
      for (const [k, v] of dias) {
        const d = diaEnfermedad(f.inicio, v.ts);
        L.push(`- ${d >= 1 ? 'D' + d + ' ' : ''}${k.slice(8)}/${k.slice(5, 7)}: ${v.ml} mL${v.sro ? ` (${v.sro} mL de suero oral)` : ''}`);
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
      atenciones: [{ id: id(), ts: en(1, 12), atendido: 'si', donde: 'Centro de salud (ejemplo)', indicaciones: 'Tomar líquidos y volver a control.', proximo: fechaLocal(ahora) }],
      controles: [], alarmas: []
    };
  }

  function vacio() {
    return { ejemplo: false, ficha: { nombre: '', edad: null, telefono: '', peso: null, talla: null, dm: false, hta: false, gestante: false, obesidad: false, riesgoSocial: false, otro: '', medicamentos: '', inicio: '', metaLiquidos: null }, registros: [], orina: [], lab: [], liquidos: [], atenciones: [], controles: [], alarmas: [], borrados: [] };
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
    for (const a of senales(estado)) sumar(3, nombreSigno(a.signo) + (a.porRevisar ? ' (revisar)' : ''));
    const control = estadoControl(estado, ahora);
    if (control.tipo === 'dudas') sumar(2, 'Tiene dudas sobre signos de alarma');
    const fiebre = estadoFiebre(estado, ahora).tipo;
    if (fiebre === 'revisar') sumar(2, 'Temperatura y fiebre no coinciden: revisar');
    if (fiebre === 'bajo') sumar(2, 'La fiebre bajó hoy');
    if (fiebre === 'despues') sumar(2, 'Sin fiebre hoy, después de haber tenido');
    const orina = avisoOrina(estado, ahora);
    if (orina && orina.tipo === 'atraso') sumar(2, 'Sin orina anotada en 6 h o más');
    if (orina && orina.tipo === 'hueco') sumar(2, 'Más de 6 h entre una orina y otra');
    if (orina && orina.tipo === 'cero') sumar(2, 'Anotó 0 mL de orina');
    if (mencionaMetamizol(f.medicamentos)) sumar(2, 'Anotó metamizol');
    const meds = medicamentosAEvitar(f.medicamentos);
    if (meds.length) sumar(2, 'Anotó ' + meds.join(', '));
    const riesgo = motivosRiesgo(f);
    if (riesgo.length) sumar(1, 'Riesgo: ' + riesgo.join(', '));
    if (fiebre === 'con_fiebre') sumar(1, 'Con fiebre hoy');
    if (exposicionLepto(f.exposicion)) sumar(1, 'Posible exposición a leptospirosis');
    const tiempos = ['registros', 'orina', 'lab', 'liquidos', 'atenciones', 'controles', 'alarmas'].flatMap(k => (estado[k] || []).map(x => x.ts));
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
    ['sueno', /somnol|mucho sueno|muy dormid|no (se |lo |la )?(quiere |puedo |puede )?(despierta|despertar)|no reacciona|irritab|decai|inquiet|letarg/],
    ['mareo', /mare[oa]|desmay/],
    ['respirar', /(dificultad|cuesta|trabajo)[^.,;]{0,12}respirar|falta (de )?aire|falta el aire|no (puedo|puede) respirar|(me|se) ahoga|me ahogo|ahogando/],
    /* En primera persona y como lo cuenta quien cuida ("no orina desde ayer"). */
    ['orina', /(orin\w*|hac\w* (pis|pichi)) (muy |bien )?poc|poc[oa] (orina|pis|pichi)|no (se )?(me |le )?((he|ha|han|pude|pudo|puedo|puede|quiere) )?(ido a )?(orinado|orinar|orina|orinan|orine|orino)\b|no ((he|ha|han|quiere|puede) )?(ido a )?(hecho|hacer|hace|hago|hice|hizo) (el |la )?(pis|pichi)\b|(sin|dejo de) (orinar|hacer (pis|pichi))|no ((ha|han) )?(moja|mojado|mojo) (el |los |su |un )?panal|panal(es)? secos?/],
    ['frio', /(manos|pies|piernas|brazos) (estan? |se sienten? )?(muy )?(frias|frios|heladas|helados)|(frias|frios|heladas|helados) (las |los |sus |mis )?(manos|pies|piernas|brazos)|extremidades frias/]
  ];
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
      .replace(/((?:temperatura|fiebre)(?: de| en| es)? \d{2}) (?:y|con) (\d)\b/g, '$1.$2');
    return t;
  }

  /* Ante la duda no se propone nada: lo negado, lo de otra hora o lo que no
     está claro se deja para anotarlo con los botones. */
  const CORTES = /[;!?\n]|[.,](?!\d)|\by\b(?! medio)|\b(?:pero|luego|despues|tambien|aunque)\b/;
  const FRASES_CLARAS = /\bsin medir(?:lo)?\b|\bno (?:lo |la )?(?:pude |he )?(?:medi|medido|medir)\b|\b(?:ya )?no (?:tengo|tiene|hay) fiebre\b|\bsin fiebre\b/g;
  const NEGACION = /\b(?:no|ni|nunca|tampoco|sin|nada|ninguno?|ninguna)\b/;
  const DUDA = /\b(?:creo|quizas?|tal vez|no se|voy a|quiero|debo|deberia|tengo que|hay que|cuando|me dijo|me dijeron|entre)\b/;
  const OTRO_DIA = /\b(?:ayer|anoche|anteayer|antier|semana pasada|ultima vez|hace \w+ (?:dias?|semanas?))\b/;
  const OTRA_HORA = /\bhace (?:\d|un|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|varias|muchas|rato|poco)|\ben la (?:manana|madrugada|tarde|noche)\b|\besta manana\b|\bal mediodia\b|\ba las \d/;
  const DESDE = /\bdesde (?:ayer|anoche|anteayer|antier|hace \w+ (?:horas?|dias?))\b/g;
  const VERBOS = /\b(?:((?:tom|beb|consum|inger)\w*)|((?:orin\w*|pis|pichi|miccion))|((?:vomit|sangr|diarrea|arroj|escup)\w*))\b/g;
  const BEBIDA = 'agua|suero|jugo|refresco|leche|te|infusion|caldo|sopa|liquidos?|bebida|mate|manzanilla|chicha|limonada';
  const CANTIDAD = new RegExp('\\b(?:(un|una|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|medio|media|\\d+(?:\\.\\d+)?)\\s+(vasos?|botellas?|litros?)( y medio)?(?:(?:\\s+de\\s+(?:' + BEBIDA + '))?\\s+de\\s+(\\d+(?:\\.\\d+)?)\\s*(?:ml|mililitros|cc)\\b)?|(\\d+(?:\\.\\d+)?)\\s*(?:ml|mililitros|cc))\\b', 'g');
  const URINA_SOLA = /\b(?:orine|orino|orinado|orina(?: de)?|hice pis|hice pichi|pichi)\s*(?:(?:de|unos|como|aproximadamente) )*(\d{1,4})(?![\d.])/;
  const VITALES = [
    ['presion', /(?:presion(?: arterial)?(?: de| en)?)\s*(\d{2,3})\s*(?:\/|sobre|con|por|-| )\s*(\d{2,3})\b/g, m => {
      const pas = +m[1], pad = +m[2];
      return pas >= 40 && pas <= 260 && pad >= 20 && pad <= 180 && pas > pad && { lista: 'registros', datos: { pas, pad }, etiqueta: `Presión ${pas}/${pad}` };
    }],
    ['pulso', /(?:pulso|latidos)(?: de| en)?\s*(\d{2,3})\b/g, m => +m[1] >= 20 && +m[1] <= 250 && { lista: 'registros', datos: { pulso: +m[1] }, etiqueta: `Pulso ${+m[1]}` }],
    ['plt', /plaquetas(?: en| de)?\s*(\d+(?:\.\d)?)\s*(mil)?\b/g, m => {
      const v = Math.round(+m[1] * (m[2] ? 1000 : 1));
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
    let ceroOrina = false;
    let anterior = null; // verbo y dudas de un trozo que aún no dio cantidad
    const vital = (campo, item) => { if (!vitales.has(campo)) vitales.set(campo, []); vitales.get(campo).push(item); };
    const orina = ml => ({ lista: 'orina', datos: { ml, horas: null, color: '' }, etiqueta: ml == null ? 'Orinó, sin medir' : `Orina ${ml} mL` });

    for (const s of t.split(CORTES)) {
      if (!s || !s.trim()) continue;
      const claro = s.replace(FRASES_CLARAS, ' ');
      const verbos = Array.from(claro.matchAll(VERBOS), m => ({ i: m.index, tipo: m[1] ? 'bebe' : m[2] ? 'orina' : 'otro' }));
      const propio = { neg: NEGACION.test(claro), duda: DUDA.test(s), dia: OTRO_DIA.test(s), hora: OTRA_HORA.test(s) };
      const hereda = !verbos.length && anterior;
      const marca = hereda ? { neg: propio.neg || anterior.neg, duda: propio.duda || anterior.duda, dia: propio.dia || anterior.dia, hora: propio.hora || anterior.hora } : propio;

      /* Presión, pulso, análisis, temperatura y fiebre. Cada uno se nombra en su
         trozo: un «no» del trozo anterior («no orina, temperatura 39») no lo niega. */
      const sinDesde = s.replace(DESDE, ' ');
      const vitalDudoso = propio.neg || marca.duda || OTRO_DIA.test(sinDesde) || OTRA_HORA.test(sinDesde);
      for (const [campo, re, leer] of VITALES) {
        for (const m of s.matchAll(re)) {
          const item = leer(m);
          if (!item) continue;
          const sigue = s.slice(m.index + m[0].length);
          if (vitalDudoso || /^\.?\d|^\s*\d|^\s*(?:o|a|-)\s*\d/.test(sigue)) omitido = true;
          else vital(campo, item);
        }
      }
      const sinFiebre = /sin fiebre|no (?:tengo|tiene|hay) fiebre/.test(s);
      const conFiebre = /(?:tengo|tiene|con|hay) (?:mucha |algo de )?fiebre/.test(claro);
      if (sinFiebre || conFiebre) {
        if (marca.duda || OTRO_DIA.test(sinDesde) || (!sinFiebre && propio.neg)) omitido = true;
        else vital('fiebre', sinFiebre ? { lista: 'registros', datos: { fiebre: 'no' }, etiqueta: 'Sin fiebre' } : { lista: 'registros', datos: { fiebre: 'si' }, etiqueta: 'Con fiebre' });
      }

      /* Cantidades: cada una es orina o bebida según el verbo que la acompaña. */
      const orinaDudosa = marca.neg || marca.duda || marca.dia || marca.hora;
      const bebidaDudosa = marca.neg || marca.duda || marca.dia;
      let cantidades = 0;
      let resto = claro;
      let orinaAqui = false;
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
          else if (ml <= 3000) { orinas.push(orina(ml)); orinaAqui = true; }
          else omitido = true;
        } else if (enDuda || bebidaDudosa || !(verbo === 'bebe' || nombraBebida || unidad === 'vaso' || unidad === 'botella') || ml < 1 || ml > 5000) omitido = true;
        else {
          const sro = /^\s*(?:de )?suero\b/.test(despues) || /\bsuero(?: oral)?(?: como| unos)?\s*$/.test(antes);
          liquidos.push({ lista: 'liquidos', datos: sro ? { ml, sro: true } : { ml }, etiqueta: sro ? `Suero oral ${ml} mL` : `Líquido ${ml} mL` });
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
          else { orinas.push(orina(n)); orinaAqui = true; }
        }
      }
      if (!orinaAqui && /\b(?:orine|hice pis|hice pichi)\b/.test(claro)) {
        if (orinaDudosa) omitido = true;
        else sinMedir = true;
      }

      const ultimoVerbo = verbos.length ? verbos[verbos.length - 1].tipo : hereda ? anterior.verbo : null;
      anterior = ultimoVerbo && !cantidades ? { verbo: ultimoVerbo, ...marca } : null;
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
    if (!orinas.length && sinMedir) orinas.push(orina(null));
    items.push(...orinas.filter((o, i) => orinas.findIndex(x => x.etiqueta === o.etiqueta) === i), ...liquidos);

    const alarmas = MENCIONES.filter(([id, re]) => re.test(t) || (id === 'orina' && ceroOrina)).map(([id]) => id);
    return { items, alarmas, omitido };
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

  const api = { textoAtencion, proximoControl, SIGNOS, COLORES_ORINA, fechaDMA, formatoFecha, leerFecha, fechaLocal, horaLocal, fechaReal, diaEnfermedad, faseCartilla, flujoUrinario, numero, motivosRiesgo, antecedentes, medicamentosAEvitar, porFecha, senales, textoSenal, fiebreDudosa, textoFiebre, avisoFiebre, quitarSenal, estadoControl, estadoFiebre, estadoHoy, lineaControl, nombreSigno, resumenTexto, ejemplo, vacio, mencionaMetamizol, orinaPendiente, avisoOrina, esDeAlarma, quitarAnotacion, liquidosDelDia, textoOrina, prioridad, PREGUNTAS_LEPTO, exposicionLepto, lineaLepto, interpretarDictado, TORNIQUETE, torniquete };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else raiz.Logica = api;
})(typeof window !== 'undefined' ? window : globalThis);
