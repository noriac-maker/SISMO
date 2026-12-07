/* SismoEscuela Lima–Callao · tablero interactivo estilo Power BI (versión 3, sin servidor)
   - Páginas formadas por mosaicos en una cuadrícula de 12 columnas.
   - Segmentadores (botones, listas, deslizadores) y filtrado cruzado: clic en barras, sectores, celdas o distritos.
   - Cada mosaico: «cómo leer», ver como tabla, descargar imagen y modo foco.
   - INF[página] guarda lo necesario para el informe PDF formal (parámetros, indicadores, gráficos, tablas y conclusión). */
(function () {
  'use strict';
  const S = window.SISMO, X = window.SISMO_EXTRA || {}, GEO = window.DISTRITOS_GEO, DEP = window.DEPARTAMENTOS_GEO, CFG = window.SISMO_CONFIG || {};
  if (!S) { document.body.innerHTML = '<p style="padding:20px">No se encontró data/datos.js.</p>'; return; }

  // ===================== Utilidades =====================
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const NB = ' ';
  const fmtN = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, NB);
  const fmt1 = n => (Math.round(n * 10) / 10).toFixed(1);
  const fmt2 = n => (Math.round(n * 100) / 100).toFixed(2);
  const pct = (p, d = 0) => (p * 100).toFixed(d) + NB + '%';
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const texto = html => { const d = document.createElement('div'); d.innerHTML = html; return d.textContent.replace(/\s+/g, ' ').trim(); };
  const sum = a => a.reduce((x, y) => x + y, 0);
  const media = a => a.length ? sum(a) / a.length : 0;
  const soles = v => 'S/' + NB + fmtN(v);
  const icono = id => `<svg class="svg-i"><use href="#i-${id}"/></svg>`;
  const guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento */ } };
  const leer = (k, def) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch (e) { return def; } };
  function aviso(m) { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(aviso.t); aviso.t = setTimeout(() => { t.hidden = true; }, 3600); }
  function hav(a1, o1, a2, o2) { const r = Math.PI / 180, p1 = a1 * r, p2 = a2 * r; const h = Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin((o2 - o1) * r / 2) ** 2; return 2 * 6371 * Math.asin(Math.sqrt(h)); }
  const COL = { tinta: '#252423', tinta2: '#605E5C', naval: '#0E2A47', naval3: '#23507F', verde: '#0B7A47', verdeC: '#5DB58A', rojo: '#C2362B', ambar: '#B86E00', azul: '#2A78D6', azulC: '#9CB9DA', naranja: '#E8743B', gris: '#B3B0AD', sel: '#F2C811',
    mag: ['#9CC3F0', '#3987E5', '#1C5CAB', '#0D366B'], zonas: { 'Interfaz marina sur': '#C2362B', 'Interfaz marina norte': '#2A78D6', 'Intraplaca continental norte': '#B86E00' }, nivel: { 'Muy alto': '#C2362B', 'Alto': '#E8743B', 'Medio': '#2A78D6' } };
  const tenue = (c, on) => on ? c : c + '38';
  const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
  const catMag = m => m < 5 ? 'Leve' : m < 6 ? 'Moderado' : m < 7 ? 'Fuerte' : 'Mayor';
  const CATS = ['Leve', 'Moderado', 'Fuerte', 'Mayor'];
  const decLbl = a => { const d = Math.floor(a / 10) * 10; return d === 2020 ? '2020–26' : d + 's'; };
  const DECS = ['1960s', '1970s', '1980s', '1990s', '2000s', '2010s', '2020–26'];
  const DISTB = ['< 50 km', '50–75 km', '75–100 km', '> 100 km'];
  const distBin = k => k < 50 ? DISTB[0] : k < 75 ? DISTB[1] : k < 100 ? DISTB[2] : DISTB[3];
  const magBin = m => { const b = Math.floor((m + 1e-9) * 5) / 5; return b.toFixed(1); };

  // ===================== Datos =====================
  const EV = S.eventos.map(r => {
    const [y, m, d] = r[1].slice(0, 10).split('-').map(Number);
    return { id: r[0], fecha: r[1], anio: y, t: Date.UTC(y, m - 1, d), anioF: y + (m - 1) / 12 + (d - 1) / 365, lat: r[2], lon: r[3], prof: r[4], mag: r[5],
      cprof: r[7] === 'S' ? 'Superficial' : r[7] === 'I' ? 'Intermedio' : 'Profundo', dist: r[8], ambito: r[9] === 'M' ? 'Marino' : 'Continental', prov: r[10], distrito: r[11], esc: !!r[12], zona: r[13],
      dia: (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7, hora: +r[1].slice(11, 13) };
  });
  const DIST = S.distritos, M = S.modelo, PR = S.pronostico, SA = S.serie_anual;
  const porClave = Object.fromEntries(DIST.map(d => [d.clave, d]));
  const fechaCorta = f => { const [y, m, d] = f.slice(0, 10).split('-'); return `${d}/${m}/${y}`; };
  const ubic = e => e.ambito === 'Marino' ? 'Mar, frente a la costa' : (e.distrito ? `${e.distrito} (${e.prov})` : e.prov);
  const KNB = M.k_distrito, probT = (lam, T) => 1 - Math.pow(1 + lam / KNB, -KNB * T);
  const PROM = { p1: media(DIST.map(d => d.P_m5_1a)), p5: media(DIST.map(d => d.P_m5_5a)), p10: media(DIST.map(d => d.P_m5_10a)), m6: media(DIST.map(d => d.P_m6_10a)) };
  const rankP = [...DIST].sort((a, b) => b.P_m5_1a - a.P_m5_1a), puesto = d => rankP.indexOf(d) + 1;
  const ugeles = [...new Set(DIST.map(d => d.ugel).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
  const FECHA_CORTE = S.meta.fuente.match(/\d{2}\/\d{2}\/\d{4}/)?.[0] || '';
  const ANIO_FIN = 2026 + 8.5 / 12;
  const pMin = Math.min(...DIST.map(d => d.P_m5_1a)), pMax = Math.max(...DIST.map(d => d.P_m5_1a));
  const INF = {}, LECT = {}, CH = {};
  // Niveles de peligro: mismos cortes (terciles de la probabilidad anual de los 50 distritos) que usa el notebook
  const cuantil = (arr, q) => { const v = [...arr].sort((a, b) => a - b), pos = (v.length - 1) * q, lo = Math.floor(pos); return v[lo] + (v[Math.min(lo + 1, v.length - 1)] - v[lo]) * (pos - lo); };
  const Q33 = cuantil(DIST.map(d => d.P_m5_1a), 0.33), Q66 = cuantil(DIST.map(d => d.P_m5_1a), 0.66);
  const nivelDe = p => p >= Q66 ? 'Muy alto' : p >= Q33 ? 'Alto' : 'Medio';
  // ===================== Padrón de colegios (Minedu – ESCALE), generado por el notebook (§6.1b) =====================
  const CO = window.SISMO_COLEGIOS;
  const COLS = CO ? CO.filas.map(r => ({ id: r[0] + '|' + r[2].split('|')[0], cl: r[0], nombre: r[1], cods: r[2], niveles: r[3], pub: !!r[4], dep: r[5], clave: r[6], ugelP: r[7], dir: r[8], lat: r[9], lon: r[10], lam: r[11], m5: r[12] })) : [];
  const colPorId = Object.fromEntries(COLS.map(c => [c.id, c]));
  const colsDe = {}; COLS.forEach(c => (colsDe[c.clave] || (colsDe[c.clave] = [])).push(c));
  const nPub = k => (colsDe[k] || []).filter(c => c.pub).length;
  const N_PUB = COLS.filter(c => c.pub).length;
  const pCol = (c, T = 1) => probT(c.lam, T);
  const COL_PUB = '#00A651', COL_PRIV = '#A19F9D';
  const OBJETIVOS = [
    ['OE1', 'Depurar y estructurar la base de datos', 'Registros sin nulos, duplicados ni fuera de rango', '100 %', '1 083 registros: 0 nulos, 0 duplicados, 0 fuera de rango'],
    ['OE2', 'Construir variables derivadas', 'Variables derivadas documentadas', '≥ 6', '12 variables derivadas'],
    ['OE3', 'Describir la sismicidad', 'Distribuciones analizadas; eventos M ≥ 6.0', '5; todos', '5 distribuciones y 9 sismos M ≥ 6.0'],
    ['OE4', 'Entrenar y validar modelos de ML', 'Ganancia de información; Brier vs línea base', '> 0 nats; ≤ base', `${fmt2(M.ganancia_nats)} nats; Brier ${M.brier_modelo.toFixed(3)} vs ${M.brier_base.toFixed(3)}`],
    ['OE5', 'Desplegar la web y su financiamiento', 'Tablero desplegable; planes ≤ 8 UIT', '1 web; 3 planes', 'Tablero de 9 páginas con informes PDF; 3 planes ≤ 8 UIT'],
    ['OE6', 'Formular recomendaciones', 'Acción, responsable, indicador y frecuencia', '≥ 8', '10 recomendaciones (R1–R10)'],
  ];
  const RECS = [
    ['R1', 'Realizar simulacros inopinados en el ingreso, el recreo, la salida y el turno tarde.', 'Director y CGCO', 'Simulacros por turno registrados en el COES Educación', '≥ 1 por trimestre y turno'],
    ['R2', 'Señalizar y verificar rutas de evacuación y zonas seguras.', 'Brigada de GRD', 'Plano de evacuación actualizado', 'Anual y tras sismo M ≥ 5.0'],
    ['R3', 'Inspeccionar el local tras cada sismo sentido.', 'CGCO', 'Ficha de inspección registrada', 'Tras cada evento'],
    ['R4', 'Incluir el reporte de SismoEscuela en el plan de gestión del riesgo y de contingencia.', 'Director', 'Plan con sección de datos sísmicos', 'Anual'],
    ['R5', 'Completar la autoevaluación de 10 preguntas y atender primero las respuestas «No».', 'CGCO y brigada', 'Puntaje de preparación ≥ 80/100', 'Semestral'],
    ['R6', 'Revisar mochilas de emergencia y botiquín.', 'Brigada de GRD', 'Lista de verificación completa', 'Bimestral'],
    ['R7', 'Fijar estantes, armarios y equipos pesados.', 'CGCO', '% de elementos fijados', 'Anual'],
    ['R8', 'Desarrollar una sesión de aprendizaje con el mapa y la línea de tiempo de sismos.', 'Docentes', 'Sesiones ejecutadas por grado', '1 por grado al año'],
    ['R9', 'Ejecutar un piloto de 60 días en los distritos de mayor probabilidad y medir el puntaje de preparación.', 'UGEL / DRE', 'Puntaje promedio antes y después', 'Una vez (60 días)'],
    ['R10', 'Cruzar estas probabilidades con la vulnerabilidad de los locales del Minedu para priorizar reforzamientos.', 'UGEL, DRE y municipalidad', 'Lista de IIEE con peligro y vulnerabilidad altos', 'Anual'],
  ];
  const PREG = [
    ['plan', 'Plan de gestión del riesgo y de contingencia ante sismo actualizados este año.', 'Actualice el plan de gestión del riesgo y el de contingencia con los datos de este reporte.', 'Plan actualizado'],
    ['rutas', 'Rutas de evacuación y zonas seguras señalizadas y libres de obstáculos.', 'Señalice rutas y zonas seguras y retire obstáculos de pasadizos y escaleras.', 'Rutas'],
    ['simulacro', 'Al menos un simulacro de sismo por turno en el último trimestre.', 'Programe un simulacro inopinado por turno cada trimestre, incluido uno en el recreo.', 'Simulacros'],
    ['brigada', 'Brigada de Educación Ambiental y GRD conformada y capacitada.', 'Conforme o renueve la brigada y pida a la UGEL capacitación en primeros auxilios.', 'Brigada'],
    ['kits', 'Mochilas de emergencia por aula y botiquín revisados en el último bimestre.', 'Revise mochilas y botiquín cada dos meses (agua, linterna, silbato, radio, lista).', 'Mochilas'],
    ['noestructural', 'Estantes, armarios, televisores y equipos pesados fijados.', 'Fije estantes, armarios, televisores y proyectores; aleje objetos pesados de las salidas.', 'Mobiliario'],
    ['familias', 'Directorio de familias actualizado y protocolo de entrega de estudiantes.', 'Actualice el directorio de familias y defina el protocolo de entrega.', 'Familias'],
    ['externa', 'Zona segura externa y punto de reunión con la comunidad definidos.', 'Acuerde con la municipalidad la zona segura externa y comuníquela.', 'Zona externa'],
    ['inspeccion', 'Inspección visual del local después del último sismo sentido.', 'Tras cada sismo sentido, inspeccione grietas y reporte a la UGEL.', 'Inspección'],
    ['aula', 'Los estudiantes trabajaron en clase la sismicidad de su entorno.', 'Desarrolle una sesión de aprendizaje con el mapa y la línea de tiempo del tablero.', 'Sesión en aula'],
  ];
  const PRIOR = { 'Muy alto': { B: 'Alta', M: 'Alta', A: 'Media' }, 'Alto': { B: 'Alta', M: 'Media', A: 'Baja' }, 'Medio': { B: 'Media', M: 'Baja', A: 'Baja' } };
  const PLANES = [
    { n: 'Plan Colegio', p: 290, para: 'IE pública', f: ['Reporte del colegio', 'Autoevaluación', 'Nota tras cada sismo M ≥ 5.0', '1 taller virtual'] },
    { n: 'Plan Municipal', p: 18000, para: 'Municipalidad distrital', f: ['Plan Colegio para las IIEE públicas del distrito', 'Panel distrital', 'Insumos para el plan local de GRD', '2 talleres'] },
    { n: 'Plan UGEL', p: 39500, para: 'UGEL, DRELM o DRE Callao', f: ['Plan Colegio para todas las IIEE de la UGEL', 'Panel por red educativa', 'Reporte trimestral', '4 talleres'], dest: true },
  ];

  // ===================== Chart.js =====================
  Chart.defaults.locale = 'es-PE';
  Chart.defaults.font.family = "'Archivo', 'Segoe UI', system-ui, sans-serif";
  Chart.defaults.font.size = 11;
  Chart.defaults.color = COL.tinta2;
  Chart.defaults.plugins.legend.display = false;
  Chart.defaults.plugins.legend.labels.boxWidth = 10;
  Chart.defaults.plugins.tooltip.backgroundColor = COL.tinta;
  Chart.defaults.maintainAspectRatio = false;
  Chart.defaults.animation.duration = 250;
  Chart.register({ id: 'fondo', beforeDraw(c) { const { ctx } = c; ctx.save(); ctx.globalCompositeOperation = 'destination-over'; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.restore(); } });
  Chart.register({
    id: 'etiquetas',
    afterDatasetsDraw(chart, _a, o) {
      if (!o || !o.mostrar) return;
      const { ctx } = chart; ctx.save(); ctx.font = '600 10.5px Archivo, sans-serif'; ctx.fillStyle = COL.tinta;
      chart.data.datasets.forEach((ds, i) => {
        if ((ds.type && ds.type !== 'bar') || (o.solo !== undefined && o.solo !== i) || !chart.isDatasetVisible(i)) return;
        chart.getDatasetMeta(i).data.forEach((el, j) => {
          const v = ds.data[j]; if (v == null || (o.ocultarCero && !v)) return;
          const t = o.formato ? o.formato(v, j, i) : String(v);
          if (chart.options.indexAxis === 'y') { ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(t, el.x + 4, el.y); } else { ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.fillText(t, el.x, el.y - 2); }
        });
      });
      ctx.restore();
    }
  });
  Chart.register({
    id: 'lineaRef',
    afterDatasetsDraw(chart, _a, o) {
      if (!o || o.valor == null) return;
      const { ctx, chartArea: a } = chart, eje = o.eje || 'x', sc = chart.scales[o.escala || eje]; if (!sc) return;
      const p = sc.getPixelForValue(o.valor);
      ctx.save(); ctx.strokeStyle = o.color || COL.tinta; ctx.setLineDash([4, 3]); ctx.lineWidth = 1.2; ctx.beginPath();
      if (eje === 'x') { ctx.moveTo(p, a.top); ctx.lineTo(p, a.bottom); } else { ctx.moveTo(a.left, p); ctx.lineTo(a.right, p); }
      ctx.stroke(); ctx.fillStyle = o.color || COL.tinta; ctx.font = '600 10px Archivo, sans-serif';
      if (o.texto) { if (eje === 'x') { ctx.textAlign = 'left'; ctx.fillText(o.texto, p + 3, o.arriba ? a.top + 9 : a.bottom - 5); } else { ctx.textAlign = 'right'; ctx.fillText(o.texto, a.right - 3, p - 3); } }
      ctx.restore();
    }
  });
  Chart.register({
    id: 'centro',
    afterDraw(chart, _a, o) {
      if (!o || !o.texto) return;
      const { ctx, chartArea: a } = chart, m = chart.getDatasetMeta(0).data[0]; if (!m) return;
      ctx.save(); ctx.textAlign = 'center'; ctx.fillStyle = COL.tinta; ctx.font = `800 ${o.tam || 26}px Archivo, sans-serif`;
      const y = o.semi ? m.y - 8 : m.y + 6; ctx.fillText(o.texto, m.x, y); ctx.font = '600 10.5px Archivo, sans-serif'; ctx.fillStyle = COL.tinta2; if (o.sub) ctx.fillText(o.sub, m.x, y + 15);
      if (o.semi && o.min) { ctx.fillText(o.min, a.left + 14, m.y + 12); ctx.fillText(o.max, a.right - 18, m.y + 12); }
      ctx.restore();
    }
  });
  const grid = { color: '#EDEBE9' }, sinGrid = { display: false };
  function grafico(id, cfg) {
    const el = document.getElementById('g-' + id); if (!el) return null;
    const ch = CH[id];
    if (ch && ch.config.type === cfg.type) { ch.data = cfg.data; ch.options = cfg.options || {}; ch.update(); return ch; }
    if (ch) ch.destroy();
    CH[id] = new Chart(el, cfg); return CH[id];
  }
  function lectura(id, html) { LECT[id] = texto(html); const el = document.getElementById('lec-' + id); if (el) el.innerHTML = html; }
  const cursor = (e, els) => { if (e.native) e.native.target.style.cursor = els.length ? 'pointer' : 'default'; };

  // ===================== Mosaicos =====================
  /* o: {id, t (título), s (subtítulo), w, h, tipo: chart|mapc|leaflet|html|kpi|slicer|narr, info, cls, cuerpo} */
  function tile(o) {
    const st = `grid-column:span ${o.w};grid-row:span ${o.h}`;
    if (o.tipo === 'kpi') return `<div class="tile kpi" id="t-${o.id}" style="${st}"></div>`;
    if (o.tipo === 'slicer') return `<div class="tile slicer" id="t-${o.id}" style="${st}"><div class="sl-t">${o.t}<span id="slv-${o.id}"></span></div>${o.cuerpo}</div>`;
    const conTabla = o.tipo === 'chart', conPng = o.tipo === 'chart' || o.tipo === 'mapc';
    let cuerpo = '';
    if (o.tipo === 'chart') cuerpo = `<div class="tile-b"><canvas class="ch" id="g-${o.id}"></canvas></div>`;
    else if (o.tipo === 'mapc') cuerpo = `<div class="tile-b"><canvas class="mapa-c" id="m-${o.id}"></canvas></div>`;
    else if (o.tipo === 'leaflet') cuerpo = `<div class="tile-b"><div class="mapa-l" id="l-${o.id}"></div></div>`;
    else cuerpo = `<div class="tile-b scroll ${o.tipo === 'narr' ? 'narrativa' : ''}" id="h-${o.id}">${o.cuerpo || ''}</div>`;
    return `<div class="tile ${o.tipo === 'narr' ? 'narr' : ''} ${o.cls || ''}" id="t-${o.id}" style="${st}" data-tipo="${o.tipo}">
      <div class="tile-h"><div style="min-width:0"><div class="tile-t">${o.t}</div>${o.s ? `<div class="tile-s" id="sub-${o.id}">${o.s}</div>` : ''}</div>
        <div class="tile-acc">
          <button type="button" data-info aria-label="Cómo leer este mosaico">${icono('info')}<span class="tip-info">${o.info || ''}${o.info ? '<br><br>' : ''}<b>Ahora:</b> <span id="lec-${o.id}">—</span></span></button>
          ${conTabla ? `<button type="button" data-vertabla="${o.id}" title="Ver como tabla">${icono('tabla')}</button>` : ''}
          ${conPng ? `<button type="button" data-png="${o.id}" title="Descargar imagen (PNG)">${icono('png')}</button>` : ''}
          <button type="button" data-foco title="Modo foco">${icono('foco')}</button>
        </div></div>${cuerpo}</div>`;
  }
  function kpi(id, nombre, valor, detalle, color, clsD = '') {
    const el = $('#t-' + id); if (!el) return [nombre, valor, detalle];
    el.style.setProperty('--ac', color || COL.naval);
    el.innerHTML = `<div class="n" title="${esc(texto(nombre))}">${nombre}</div><div class="v ${texto(String(valor)).length > 8 ? 'largo' : ''}">${valor}</div><div class="d ${clsD}" title="${esc(texto(detalle))}">${detalle}</div>`;
    return [texto(nombre), texto(String(valor)), texto(detalle)];
  }
  const botones = (grupo, ops, actual) => `<div class="botones" data-grupo="${grupo}">${ops.map(([v, t]) => `<button type="button" data-v="${esc(v)}" aria-pressed="${String(v) === String(actual)}">${t}</button>`).join('')}</div>`;
  function marcarBotones(grupo, actual) { $$(`.botones[data-grupo="${grupo}"] button`).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === String(actual)))); }
  function rangoAnios(id, desde, hasta) {
    return `<div class="rango" id="rg-${id}"><div class="pista-r"><i></i></div><input type="range" min="1963" max="2026" value="${desde}" data-r="a" aria-label="Desde"><input type="range" min="1963" max="2026" value="${hasta}" data-r="b" aria-label="Hasta"></div>`;
  }
  function pintarRango(id, a, b) {
    const r = $('#rg-' + id); if (!r) return; const [ia, ib] = $$('input', r); ia.value = a; ib.value = b;
    const i = $('.pista-r i', r), f = v => (v - 1963) / (2026 - 1963) * 100; i.style.left = f(a) + '%'; i.style.width = (f(b) - f(a)) + '%';
  }

  // ===================== Mapa en canvas (clic y tooltip por distrito) =====================
  function anillos(g) { return g.type === 'Polygon' ? g.coordinates : g.type === 'MultiPolygon' ? g.coordinates.flat() : []; }
  const geoB = (() => { let a = [90, 180, -90, -180]; GEO.features.forEach(f => anillos(f.geometry).forEach(r => r.forEach(([x, y]) => { a = [Math.min(a[0], y), Math.min(a[1], x), Math.max(a[2], y), Math.max(a[3], x)]; }))); return a; })();
  const RAMPA = ['#FDF0D5', '#F8C88A', '#F5B062', '#E8743B', '#D9503A', '#C2362B'];
  const rampa = (v, lo, hi) => RAMPA[Math.max(0, Math.min(RAMPA.length - 1, Math.floor((v - lo) / (hi - lo + 1e-9) * RAMPA.length)))];
  function dibujarMapa(cv, o = {}) {
    const W0 = o.w || cv.clientWidth, H0 = o.h || cv.clientHeight; if (!W0 || !H0) return cv;
    const k = o.w ? 2 : (window.devicePixelRatio || 1); cv.width = W0 * k; cv.height = H0 * k;
    const ctx = cv.getContext('2d'); ctx.setTransform(k, 0, 0, k, 0, 0);
    const [la0, lo0, la1, lo1] = o.bounds || [geoB[0] - 0.02, geoB[1] - 0.04, geoB[2] + 0.02, geoB[3] + 0.04];
    const bot = o.leyenda === false ? 6 : 30, latc = (la0 + la1) / 2 * Math.PI / 180, cx = Math.cos(latc);
    const w = (lo1 - lo0) * cx, h = la1 - la0, sc = Math.min((W0 - 8) / w, (H0 - 6 - bot) / h), ox = (W0 - w * sc) / 2, oy = 4 + (H0 - 6 - bot - h * sc) / 2;
    const P = (lon, lat) => [ox + (lon - lo0) * cx * sc, oy + (la1 - lat) * sc];
    ctx.fillStyle = '#E3EEF8'; ctx.fillRect(0, 0, W0, H0);
    const ruta = g => { const p = new Path2D(); anillos(g).forEach(r => r.forEach(([x, y], i) => { const [px, py] = P(x, y); i ? p.lineTo(px, py) : p.moveTo(px, py); })); return p; };
    if (DEP) DEP.features.forEach(f => { const p = ruta(f.geometry); ctx.fillStyle = '#F6F5F0'; ctx.fill(p, 'evenodd'); ctx.strokeStyle = '#C8C6C4'; ctx.lineWidth = .7; ctx.stroke(p); });
    const hits = [];
    GEO.features.forEach(f => {
      const d = porClave[f.properties.NOMBDIST], p = ruta(f.geometry); hits.push({ p, d });
      ctx.fillStyle = o.color ? o.color(d) : (d ? rampa(d.P_m5_1a, pMin, pMax) : '#ddd'); ctx.globalAlpha = o.opacidad ?? .95; ctx.fill(p, 'evenodd'); ctx.globalAlpha = 1; ctx.strokeStyle = '#fff'; ctx.lineWidth = .7; ctx.stroke(p);
    });
    hits.forEach(hh => { if (o.comp && hh.d && o.comp.has(hh.d.clave)) { ctx.strokeStyle = COL.naval; ctx.lineWidth = 2.2; ctx.stroke(hh.p); } });
    hits.forEach(hh => { if (o.resaltar && hh.d && o.resaltar.has(hh.d.clave)) { ctx.strokeStyle = o.colorRes || COL.tinta; ctx.lineWidth = 2.6; ctx.stroke(hh.p); } });
    if (o.circulo) { const [x0, y0] = P(o.circulo.lon, o.circulo.lat); ctx.beginPath(); ctx.arc(x0, y0, o.circulo.km / 111.2 * sc, 0, Math.PI * 2); ctx.setLineDash([5, 4]); ctx.strokeStyle = COL.rojo; ctx.lineWidth = 1.5; ctx.stroke(); ctx.setLineDash([]); }
    (o.puntos || []).forEach(q => { const [x, y] = P(q.lon, q.lat); ctx.beginPath(); ctx.arc(x, y, q.r || 2.5, 0, Math.PI * 2); ctx.fillStyle = q.color || COL.azul; ctx.globalAlpha = .78; ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = '#fff'; ctx.lineWidth = .4; ctx.stroke(); });
    if (o.marcador) { const [x, y] = P(o.marcador.lon, o.marcador.lat); ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fillStyle = COL.verde; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); }
    (o.etiquetas || []).forEach(t => { const [x, y] = P(t.lon, t.lat); ctx.font = '700 10.5px Archivo, sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,.92)'; ctx.strokeText(t.texto, x, y - 7); ctx.fillStyle = COL.tinta; ctx.fillText(t.texto, x, y - 7); });
    ctx.fillStyle = COL.tinta; ctx.font = '700 11px Archivo, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('N', W0 - 14, 16); ctx.beginPath(); ctx.moveTo(W0 - 14, 19); ctx.lineTo(W0 - 18, 28); ctx.lineTo(W0 - 10, 28); ctx.closePath(); ctx.fill();
    if (o.leyenda !== false) {
      const y = H0 - 22; ctx.font = '600 10px Archivo, sans-serif'; ctx.textAlign = 'left';
      if (o.items) { let x = 8; o.items.forEach(([c, t]) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x + 5, y + 8, 5, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = COL.tinta; ctx.fillText(t, x + 13, y + 11.5); x += 22 + ctx.measureText(t).width; }); }
      else { const lo = o.min ?? pMin, hi = o.max ?? pMax, gw = Math.min(150, W0 * .42), g = ctx.createLinearGradient(8, 0, 8 + gw, 0); RAMPA.forEach((c, i) => g.addColorStop(i / (RAMPA.length - 1), c)); ctx.fillStyle = g; ctx.fillRect(8, y + 2, gw, 8); ctx.fillStyle = COL.tinta2; ctx.fillText(pct(lo).replace(NB, ' '), 8, y + 20); ctx.textAlign = 'right'; ctx.fillText(pct(hi).replace(NB, ' '), 8 + gw, y + 20); ctx.textAlign = 'left'; ctx.fillStyle = COL.tinta; ctx.fillText(o.titulo || 'Probabilidad anual', 14 + gw, y + 10); }
    }
    if (!o.w) {
      cv._hits = hits; cv._o = o; cv._k = 1;
      if (!cv._eventos) {
        cv._eventos = true;
        const hit = ev => { const r = cv.getBoundingClientRect(), kk = cv.width / r.width, x = (ev.clientX - r.left) * kk, y = (ev.clientY - r.top) * kk, c2 = cv.getContext('2d'); c2.save(); c2.setTransform(kk, 0, 0, kk, 0, 0); const f = cv._hits.find(q => q.d && c2.isPointInPath(q.p, x, y)); c2.restore(); return f; };
        cv.addEventListener('mousemove', ev => { const f = hit(ev), tt = $('#tt-mapa'); if (!f || !cv._o.tooltip) { tt.hidden = true; cv.style.cursor = 'default'; return; } cv.style.cursor = 'pointer'; tt.hidden = false; tt.innerHTML = cv._o.tooltip(f.d); tt.style.left = ev.clientX + 14 + 'px'; tt.style.top = ev.clientY + 12 + 'px'; });
        cv.addEventListener('mouseleave', () => { $('#tt-mapa').hidden = true; });
        cv.addEventListener('click', ev => { const f = hit(ev); if (f && cv._o.onClick) cv._o.onClick(f.d, ev); });
      }
    }
    return cv;
  }
  const canvasTmp = (w, h) => { const c = document.createElement('canvas'); return c; };
  const ttDist = d => `<b>${esc(d.distrito)}</b> · ${esc(d.ugel)}<br>1 año: <b>${pct(d.P_m5_1a)}</b> · 5 años: ${pct(d.P_m5_5a)} · 10 años: ${pct(d.P_m5_10a)}<br>Nivel ${d.nivel.toLowerCase()} · puesto ${puesto(d)} de 50<br><i>Clic: seleccionar · Ctrl+clic: comparar</i>`;

  // ===================== Leaflet =====================
  const LM = {};
  function teselas(m) { L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', { maxZoom: 18, subdomains: 'abcd', attribution: '&copy; OpenStreetMap &copy; CARTO' }).addTo(m); }
  function leaflet(id, centro = [-12.1, -77.0], zoom = 9) {
    if (LM[id]) return LM[id];
    const m = L.map('l-' + id, { preferCanvas: true, zoomSnap: .25, attributionControl: true }).setView(centro, zoom); teselas(m);
    if (DEP) L.geoJSON(DEP, { interactive: false, style: { color: '#A19F9D', weight: 1, fillColor: '#F7F7F4', fillOpacity: .55 } }).addTo(m);
    LM[id] = m; new ResizeObserver(() => m.invalidateSize()).observe($('#l-' + id)); return m;
  }
  function crearDensidad() {
    const { lat, lon, z } = S.kde, n = lat.length, m = lon.length, c0 = document.createElement('canvas'); c0.width = m; c0.height = n;
    const c = c0.getContext('2d'), img = c.createImageData(m, n), st = [[253, 240, 213], [245, 176, 98], [232, 116, 59], [194, 54, 43]];
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const v = z[i][j], k = ((n - 1 - i) * m + j) * 4, s = Math.min(2.999, v * 3), a = Math.floor(s), f = s - a, A = st[a], B = st[a + 1]; img.data[k] = A[0] + (B[0] - A[0]) * f; img.data[k + 1] = A[1] + (B[1] - A[1]) * f; img.data[k + 2] = A[2] + (B[2] - A[2]) * f; img.data[k + 3] = Math.round(40 + 200 * Math.sqrt(v)); }
    c.putImageData(img, 0, 0); const dLa = (lat[1] - lat[0]) / 2, dLo = (lon[1] - lon[0]) / 2;
    return L.imageOverlay(c0.toDataURL(), [[lat[0] - dLa, lon[0] - dLo], [lat[n - 1] + dLa, lon[m - 1] + dLo]], { opacity: .72 });
  }

  // ===================== Estado y filtrado cruzado =====================
  const ST = {
    inicio: { clave: 'CHORRILLOS' },
    historial: { desde: 1963, hasta: 2026, magMin: 0, prof: 'todas', amb: 'todos', esc: false, sel: {}, evento: null },
    mapa: { desde: 1963, hasta: 2026, magMin: 0, color: 'prof', kde: false, dist: true, clave: '', zona: '', cPub: true, cPriv: false },
    distritos: { horiz: '1', mag: '5', ugel: '', nivel: '', clave: 'CHORRILLOS', comp: [] },
    modelos: { mCalc: 6.0, tCalc: 10, modelo: '' },
    colegio: Object.assign({ ugel: '', clave: 'CHORRILLOS', radio: 50, cole: '', gest: 'todos' }, leer('sismoescuela:seleccion', {})),
    ugel: { u: leer('sismoescuela:ugel', 'UGEL 01 San Juan de Miraflores'), resp: '', clave: '' },
    planes: { u: 1, m: 2, c: 20 },
  };
  if (!porClave[ST.colegio.clave]) ST.colegio.clave = 'CHORRILLOS';
  delete ST.colegio.nombre; if (!ST.colegio.gest) ST.colegio.gest = 'todos'; if (ST.colegio.cole && !colPorId[ST.colegio.cole]) ST.colegio.cole = '';
  ST.inicio.clave = ST.distritos.clave = ST.colegio.clave; ST.ugel.u = porClave[ST.colegio.clave].ugel; ST.ugel.clave = ST.colegio.clave;
  // Una sola «consulta» para todo el tablero: el distrito (y colegio) elegido en cualquier página se refleja en las demás y en el informe PDF.
  function fijarDistrito(clave) {
    const d = porClave[clave]; if (!d) return;
    ST.inicio.clave = clave; ST.distritos.clave = clave; ST.distritos.comp = ST.distritos.comp.filter(c => c !== clave);
    ST.mapa.clave = clave; ST.ugel.u = d.ugel; ST.ugel.clave = clave;
    if (ST.colegio.clave !== clave) { ST.colegio.clave = clave; ST.colegio.cole = ''; if (ST.colegio.ugel && ST.colegio.ugel !== d.ugel) ST.colegio.ugel = ''; }
  }
  if (!ugeles.includes(ST.ugel.u)) ST.ugel.u = ugeles[0];
  // Selección tipo Power BI: clic = solo ese valor (o quitar si ya era el único); Ctrl/Cmd+clic = agregar o quitar.
  function alternar(sel, dim, v, multi) {
    const s = sel[dim] || (sel[dim] = new Set());
    if (multi) { if (s.has(v)) s.delete(v); else s.add(v); }
    else if (s.has(v) && s.size === 1) s.clear(); else { s.clear(); s.add(v); }
    if (!s.size) delete sel[dim];
  }
  const multiEv = e => !!(e && (e.ctrlKey || e.metaKey || e.shiftKey || (e.native && (e.native.ctrlKey || e.native.metaKey || e.native.shiftKey))));

  // ===================== Barra de filtros activos =====================
  let PAG = 'inicio';
  function barraFiltros() {
    const ch = (PAGINAS[PAG].chips ? PAGINAS[PAG].chips() : []);
    const dq = porClave[ST.colegio.clave], cq = ST.colegio.cole && colPorId[ST.colegio.cole];
    const consulta = `<span class="chip" style="background:#E8F1FC;border-color:#2A78D6;padding-right:9px">Consulta: ${esc(dq.distrito)}${cq ? ' · ' + esc(cq.nombre) : ''}</span>`;
    $('#barra-filtros').innerHTML = consulta + (ch.length ? `<span class="etq">Filtros activos:</span>${ch.map((c, i) => `<span class="chip">${esc(c.t)}<button type="button" data-quitar="${i}" aria-label="Quitar filtro">×</button></span>`).join('')}<button class="limpiar" type="button" data-limpiar>Borrar todo</button>`
      : '<span class="etq">Sin filtros activos.</span>') + `<span class="pista">${icono('clic')} ${PAGINAS[PAG].pista || 'Haga clic en los gráficos para filtrar; Ctrl+clic para selección múltiple.'}</span>`;
    barraFiltros.lista = ch;
  }
  $('#barra-filtros').addEventListener('click', ev => {
    const q = ev.target.closest('[data-quitar]'); if (q) { barraFiltros.lista[+q.dataset.quitar].quitar(); render(); return; }
    if (ev.target.closest('[data-limpiar]')) { PAGINAS[PAG].reset && PAGINAS[PAG].reset(); render(); }
  });

  // ============================================================
  //  PÁGINA 1 · RESUMEN
  // ============================================================
  const P_INICIO = {
    titulo: 'Resumen ejecutivo', grupo: 'General', icono: 'inicio', oe: 'Todos',
    pista: 'Haga clic en un distrito del mapa o del top 10 para ver su ficha.',
    html: () => ['k1', 'k2', 'k3', 'k4', 'k5', 'k6'].map(k => tile({ id: 'i-' + k, tipo: 'kpi', w: 2, h: 2 })).join('') +
      tile({ id: 'i-mapa', tipo: 'mapc', w: 4, h: 12, t: 'Probabilidad anual de sismo M ≥ 5.0 por distrito', s: 'Clic en un distrito para ver su ficha', info: 'Probabilidad de al menos un sismo M ≥ 5.0 con epicentro a ≤ 50 km del distrito en un año. Más rojo = más probable.' }) +
      tile({ id: 'i-anual', tipo: 'chart', w: 8, h: 5, t: 'Sismos M ≥ 5.0 por año', s: 'Área de estudio', info: 'Conteo anual de sismos de magnitud 5.0 o más. Si selecciona un distrito, se cuentan solo los ocurridos a ≤ 50 km de él.' }) +
      tile({ id: 'i-top', tipo: 'chart', w: 4, h: 7, t: 'Top 10 distritos por probabilidad anual', s: 'Clic para seleccionar', info: 'Los diez distritos con mayor probabilidad anual. El seleccionado aparece en amarillo.' }) +
      tile({ id: 'i-ficha', tipo: 'html', w: 4, h: 7, t: 'Ficha del distrito seleccionado', info: 'Probabilidades del modelo combinado KDE + binomial negativa para el distrito.' }) +
      tile({ id: 'i-obj', tipo: 'html', w: 8, h: 6, t: 'Cumplimiento de objetivos específicos', info: 'Indicador, meta y resultado de cada objetivo del proyecto.' }) +
      tile({ id: 'i-narr', tipo: 'narr', w: 4, h: 6, t: 'Narrativa inteligente', info: 'Resumen automático de los hallazgos y del distrito seleccionado.' }),
    reset() { ST.inicio.clave = 'CHORRILLOS'; },
    chips() { return ST.inicio.clave !== 'CHORRILLOS' ? [{ t: 'Distrito: ' + porClave[ST.inicio.clave].distrito, quitar: () => { ST.inicio.clave = 'CHORRILLOS'; } }] : []; },
    render() {
      const st = ST.inicio, d = porClave[st.clave], m5 = EV.filter(e => e.mag >= 5), max = EV.reduce((a, e) => (!a || e.mag > a.mag ? e : a), null);
      const sup = EV.filter(e => e.cprof === 'Superficial').length / EV.length, mar = EV.filter(e => e.ambito === 'Marino').length / EV.length, escN = EV.filter(e => e.esc).length / EV.length, min5 = Math.min(...DIST.map(x => x.P_m5_5a));
      const K = [kpi('i-k1', 'Sismos registrados', fmtN(EV.length), `de ${fmtN(X.catalogo_nacional || 25728)} del catálogo nacional`, COL.naval),
        kpi('i-k2', 'Sismos M ≥ 5.0', fmtN(m5.length), `${fmt1(m5.length / (ANIO_FIN - 1960))} por año`, COL.rojo),
        kpi('i-k3', 'Colegios públicos analizados', fmtN(N_PUB), `de ${fmtN(COLS.length)} colegios (padrón Minedu)`, COL.verde),
        kpi('i-k4', 'Sismos superficiales', pct(sup, 1), `${pct(mar, 1)} con epicentro en el mar`, COL.azul),
        kpi('i-k5', 'En horario escolar', pct(escN, 1), 'Esperado al azar: 32.7 %', COL.verde),
        kpi('i-k6', 'Probabilidad anual por distrito', `${Math.round(pMin * 100)}–${Math.round(pMax * 100)}${NB}%`, `En 5 años: ≥ ${Math.floor(min5 * 100)}${NB}% en todos`, COL.rojo)];
      dibujarMapa($('#m-i-mapa'), { resaltar: new Set([d.clave]), colorRes: COL.sel, tooltip: ttDist, onClick: x => { fijarDistrito(x.clave); render(); }, etiquetas: [{ lat: d.lat, lon: d.lon, texto: `${d.distrito} ${Math.round(d.P_m5_1a * 100)}%` }] });
      lectura('i-mapa', `de ${pct(pMin)} (norte y este) a ${pct(pMax)} (sur). Seleccionado: ${esc(d.distrito)} (${pct(d.P_m5_1a)}).`);
      const sel = st.clave !== 'CHORRILLOS' || true, A = []; for (let a = 1963; a <= 2026; a++) A.push(a);
      const base = m5.filter(e => hav(d.lat, d.lon, e.lat, e.lon) <= 50), cA = A.map(a => m5.filter(e => e.anio === a).length), cD = A.map(a => base.filter(e => e.anio === a).length);
      grafico('i-anual', { type: 'bar', data: { labels: A, datasets: [{ label: 'Área de estudio', data: cA, backgroundColor: COL.azulC, borderRadius: 1, grouped: false, order: 2 }, { label: `A ≤ 50 km de ${d.distrito}`, data: cD, backgroundColor: COL.naval, borderRadius: 1, grouped: false, barPercentage: .55, order: 1 }] },
        options: { interaction: { mode: 'index', intersect: false }, plugins: { legend: { display: true, position: 'top', align: 'end' } }, scales: { y: { beginAtZero: true, grid }, x: { grid: sinGrid, ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 14 } } } } });
      lectura('i-anual', `${m5.length} sismos M ≥ 5.0 en el área; ${base.length} de ellos a ≤ 50 km de ${esc(d.distrito)}. Máximo anual: 1974 (réplicas del terremoto).`);
      const top = rankP.slice(0, 10);
      grafico('i-top', { type: 'bar', data: { labels: top.map(x => x.distrito), datasets: [{ data: top.map(x => +(x.P_m5_1a * 100).toFixed(1)), backgroundColor: top.map(x => x.clave === d.clave ? COL.sel : COL.nivel[x.nivel]), borderRadius: 2 }] },
        options: { indexAxis: 'y', onHover: cursor, onClick: (e, els) => { if (els.length) { fijarDistrito(top[els[0].index].clave); render(); } }, scales: { x: { beginAtZero: true, max: 58, grid, ticks: { callback: v => v + '%' } }, y: { grid: sinGrid } }, plugins: { etiquetas: { mostrar: true, formato: v => Math.round(v) + '%' } } } });
      lectura('i-top', `los diez primeros pertenecen a la UGEL 01 y la UGEL 07 (costa sur).`);
      const lin = (t, p) => `<div class="linea"><span>${t}</span><div class="pista"><i style="width:${p * 100}%"></i></div><b>${pct(p)}</b></div>`;
      $('#h-i-ficha').innerHTML = `<div class="ficha"><div class="nombre">${esc(d.distrito)} <span class="nivel nivel-${d.nivel.toLowerCase().replace(' ', '-')}">${d.nivel}</span></div>
        <div class="aviso-mini">${esc(d.ugel)} · puesto ${puesto(d)} de 50 · ${d.m5_50km} sismos M ≥ 5.0 a ≤ 50 km desde 1963</div>
        ${lin('1 año', d.P_m5_1a)}${lin('5 años', d.P_m5_5a)}${lin('10 años', d.P_m5_10a)}${lin('M ≥ 6 · 10 a.', d.P_m6_10a)}
        <div><a href="#colegio" data-ir-colegio="${d.clave}">Abrir el reporte de colegios de ${esc(d.distrito)} →</a></div></div>`;
      lectura('i-ficha', `${esc(d.distrito)}: ${pct(d.P_m5_1a)} en 1 año.`);
      $('#h-i-obj').innerHTML = `<table class="tabla"><thead><tr><th>Objetivo</th><th>Indicador</th><th>Meta</th><th>Resultado</th><th>Estado</th></tr></thead><tbody>${OBJETIVOS.map(o => `<tr><td><b>${o[0]}</b> ${esc(o[1])}</td><td>${esc(o[2])}</td><td>${esc(o[3])}</td><td>${esc(o[4])}</td><td><span class="ok">${icono('check')}Cumplido</span></td></tr>`).join('')}</tbody></table>`;
      lectura('i-obj', 'los seis objetivos específicos alcanzaron su meta.');
      const txt = `Entre 1963 y 2026 se registraron <b>${fmtN(EV.length)} sismos</b> en el área de Lima y el Callao, <b>${m5.length} de magnitud ≥ 5.0</b> (casi dos por año), mayoritariamente superficiales (${pct(sup, 0)}) y marinos (${pct(mar, 0)}). Los 50 distritos tienen entre <b>${pct(pMin)} y ${pct(pMax)}</b> de probabilidad anual de un sismo M ≥ 5.0 cercano y al menos <b>${pct(min5)}</b> en 5 años. <b>${esc(d.distrito)}</b> tiene ${pct(d.P_m5_1a)} en 1 año (puesto ${puesto(d)}). Según el padrón del Minedu, <b>${fmtN(COLS.filter(c => c.pub && nivelDe(pCol(c)) === 'Muy alto').length)} de ${fmtN(N_PUB)} colegios públicos</b> de Lima están en ubicaciones de peligro muy alto.`;
      const recs = ['Preparación continua en todos los turnos: el 30 % de los sismos ocurre en horario escolar.', 'Priorizar los distritos del sur (UGEL 01 y UGEL 07) para el piloto de 60 días.', 'Adjuntar el reporte de cada colegio al plan de gestión del riesgo y de contingencia.'];
      $('#h-i-narr').innerHTML = `<p>${txt}</p><ul>${recs.map(r => `<li>${r}</li>`).join('')}</ul>`;
      INF.inicio = { titulo: 'Resumen ejecutivo', params: [['Fuente', S.meta.fuente], ['Área de estudio', '11.3°–13.0° S y 76.5°–77.8° O'], ['Distrito seleccionado', d.distrito]], kpis: K,
        conclusion: { titulo: 'Conclusión general: respuesta a la pregunta de investigación', texto: texto(txt) + ' Para un colegio público de Lima, la pregunta no es si temblará cerca, sino si estará preparado cuando ocurra.', recs },
        graficos: [{ id: 'i-mapa', canvas: () => dibujarMapa(canvasTmp(), { w: 560, h: 600, resaltar: new Set([d.clave]), colorRes: COL.tinta, etiquetas: [{ lat: d.lat, lon: d.lon, texto: d.distrito }] }) }, 'i-anual', 'i-top'],
        tablas: [{ titulo: 'Cumplimiento de los objetivos específicos', cab: ['Objetivo', 'Meta', 'Resultado', 'Estado'], anchos: [52, 30, 76, 22], filas: OBJETIVOS.map(o => [o[0] + ' ' + o[1], o[3], o[4], 'Cumplido']) }],
        csv: { nombre: 'probabilidad_distritos', cab: ['puesto', 'distrito', 'ugel', 'P_1_anio', 'P_5_anios', 'P_10_anios', 'P_M6_10_anios', 'nivel'], filas: rankP.map((x, i) => [i + 1, x.distrito, x.ugel, x.P_m5_1a, x.P_m5_5a, x.P_m5_10a, x.P_m6_10a, x.nivel]) } };
    },
  };

  // ============================================================
  //  PÁGINA 2 · SISMICIDAD HISTÓRICA (filtrado cruzado completo)
  // ============================================================
  const DIMS = { anio: e => e.anio, dec: e => decLbl(e.anio), cat: e => catMag(e.mag), cprof: e => e.cprof, ambito: e => e.ambito, zona: e => e.zona, dia: e => DIAS[e.dia], hora: e => e.hora, dist: e => distBin(e.dist), magbin: e => magBin(e.mag) };
  const DIMN = { anio: 'Año', dec: 'Década', cat: 'Magnitud', cprof: 'Profundidad', ambito: 'Ámbito', zona: 'Zona', dia: 'Día', hora: 'Hora', dist: 'Distancia', magbin: 'Rango de magnitud' };
  function filtH(excepto) {
    const s = ST.historial, sel = s.sel;
    return EV.filter(e => e.anio >= s.desde && e.anio <= s.hasta && e.mag >= s.magMin && (s.prof === 'todas' || e.cprof === s.prof) && (s.amb === 'todos' || e.ambito === s.amb) && (!s.esc || e.esc)
      && Object.keys(sel).every(d => d === excepto || sel[d].has(DIMS[d](e))));
  }
  const onSel = dim => (e, els, chart) => { if (!els.length) return; const v = chart.data.labels[els[0].index]; alternar(ST.historial.sel, dim, v, multiEv(e)); render(); };
  const on = (dim, v) => { const s = ST.historial.sel[dim]; return !s || s.has(v); };
  let capaH = null;
  const P_HIST = {
    titulo: 'Sismicidad histórica', grupo: 'Análisis', icono: 'historial', oe: 'OE3',
    html: () => tile({ id: 'h-s-anios', tipo: 'slicer', w: 3, h: 2, t: 'Años', cuerpo: rangoAnios('h', 1963, 2026) }) +
      tile({ id: 'h-s-mag', tipo: 'slicer', w: 3, h: 2, t: 'Magnitud mínima', cuerpo: botones('h-mag', [[0, 'Todas'], [4, '≥ 4.0'], [4.5, '≥ 4.5'], [5, '≥ 5.0'], [6, '≥ 6.0']], 0) }) +
      tile({ id: 'h-s-prof', tipo: 'slicer', w: 2, h: 2, t: 'Profundidad', cuerpo: botones('h-prof', [['todas', 'Todas'], ['Superficial', 'Superficial'], ['Intermedio', 'Intermedia']], 'todas') }) +
      tile({ id: 'h-s-amb', tipo: 'slicer', w: 2, h: 2, t: 'Ámbito', cuerpo: botones('h-amb', [['todos', 'Todos'], ['Marino', 'Mar'], ['Continental', 'Tierra']], 'todos') }) +
      tile({ id: 'h-s-esc', tipo: 'slicer', w: 2, h: 2, t: 'Horario', cuerpo: '<label class="toggle"><input type="checkbox" id="h-esc"> Solo horario escolar</label>' }) +
      ['k1', 'k2', 'k3', 'k4', 'k5', 'k6'].map(k => tile({ id: 'h-' + k, tipo: 'kpi', w: 2, h: 2 })).join('') +
      tile({ id: 'h-anual', tipo: 'chart', w: 8, h: 6, t: 'Sismos por año', s: 'Barras: total registrado · línea: M ≥ 5.0 · clic en un año para filtrar', info: 'El total crece por la mejora de la red del IGP; la línea M ≥ 5.0 es comparable en todo el periodo.' }) +
      tile({ id: 'h-cat', tipo: 'chart', w: 4, h: 6, t: 'Por categoría de magnitud', s: 'Clic en un sector para filtrar', info: 'Leve < 5.0 · Moderado 5.0–5.9 · Fuerte 6.0–6.9 · Mayor ≥ 7.0.' }) +
      tile({ id: 'h-dec', tipo: 'chart', w: 4, h: 6, t: 'M ≥ 5.0 por año, según década', s: 'Línea: magnitud media', info: 'Tasa anual de sismos M ≥ 5.0 en cada década (la de 2020 abarca 6.7 años). Si la magnitud media baja, el aumento del total es por detección.' }) +
      tile({ id: 'h-prof', tipo: 'chart', w: 2, h: 6, t: 'Profundidad', info: 'Superficial: foco ≤ 60 km (interplaca). Intermedio: 61–350 km.' }) +
      tile({ id: 'h-amb', tipo: 'chart', w: 2, h: 6, t: 'Ámbito', info: 'Epicentro en el mar o en el continente.' }) +
      tile({ id: 'h-zona', tipo: 'chart', w: 4, h: 6, t: 'Zonas sismogénicas (K-means)', s: 'Todos y M ≥ 5.0', info: 'Grupos hallados por K-means con latitud, longitud y profundidad.' }) +
      tile({ id: 'h-calor', tipo: 'html', w: 6, h: 7, t: 'Día de la semana × hora local', s: 'Borde rojo: horario escolar · clic en celda, día u hora', info: 'Más oscuro = más sismos. Si las celdas oscuras están repartidas, no hay horas seguras.' }) +
      tile({ id: 'h-hora', tipo: 'chart', w: 3, h: 7, t: 'Por hora del día', s: 'Verde: horas de clase', info: 'Suma de todos los días.' }) +
      tile({ id: 'h-dist', tipo: 'chart', w: 3, h: 7, t: 'Distancia a la Plaza Mayor', info: 'Un sismo moderado a menos de 100 km se siente en toda la ciudad.' }) +
      tile({ id: 'h-mapa', tipo: 'leaflet', w: 5, h: 9, t: 'Epicentros filtrados', s: 'Azul: superficial · naranja: intermedio', info: 'Muestra solo los sismos que cumplen los filtros y selecciones actuales.' }) +
      tile({ id: 'h-tl', tipo: 'chart', w: 4, h: 9, t: 'Línea de tiempo de sismos M ≥ 5.0', s: 'Clic en un círculo para ubicarlo en el mapa', info: 'Tamaño y color según magnitud; destacan 1974 (M 7.7) y 2025 (M 6.1).' }) +
      tile({ id: 'h-narr', tipo: 'narr', w: 3, h: 9, t: 'Narrativa inteligente' }) +
      tile({ id: 'h-hmag', tipo: 'chart', w: 4, h: 6, t: 'Distribución de magnitudes', s: 'Intervalos de 0.2 · clic para filtrar', info: 'El pico en 4.5 refleja el umbral histórico de reporte del IGP.' }) +
      tile({ id: 'h-disp', tipo: 'chart', w: 4, h: 6, t: 'Profundidad frente a magnitud', info: 'Si no hay tendencia, la magnitud no depende de la profundidad (Spearman muy débil).' }) +
      tile({ id: 'h-top', tipo: 'html', w: 4, h: 6, t: 'Sismos más fuertes', s: 'Clic en una fila para ubicarlo', info: 'Los diez de mayor magnitud con los filtros actuales.' }),
    init() {
      const s = ST.historial;
      $('#rg-h').addEventListener('input', ev => { const [a, b] = $$('#rg-h input').map(i => +i.value); s.desde = Math.min(a, b); s.hasta = Math.max(a, b); render(); });
      $('#t-h-s-mag').addEventListener('click', ev => { const b = ev.target.closest('button[data-v]'); if (b) { s.magMin = +b.dataset.v; render(); } });
      $('#t-h-s-prof').addEventListener('click', ev => { const b = ev.target.closest('button[data-v]'); if (b) { s.prof = b.dataset.v; render(); } });
      $('#t-h-s-amb').addEventListener('click', ev => { const b = ev.target.closest('button[data-v]'); if (b) { s.amb = b.dataset.v; render(); } });
      $('#h-esc').addEventListener('change', ev => { s.esc = ev.target.checked; render(); });
      $('#h-h-calor').addEventListener('click', ev => {
        const c = ev.target.closest('[data-d],[data-h]'); if (!c) return; const m = multiEv(ev);
        if (c.dataset.d !== undefined && c.dataset.h !== undefined) { const sel = s.sel, dv = DIAS[+c.dataset.d], hv = +c.dataset.h; const yaD = sel.dia && sel.dia.size === 1 && sel.dia.has(dv), yaH = sel.hora && sel.hora.size === 1 && sel.hora.has(hv);
          if (m) { (sel.dia || (sel.dia = new Set())).add(dv); (sel.hora || (sel.hora = new Set())).add(hv); } else if (yaD && yaH) { delete sel.dia; delete sel.hora; } else { sel.dia = new Set([dv]); sel.hora = new Set([hv]); } }
        else if (c.dataset.d !== undefined) alternar(s.sel, 'dia', DIAS[+c.dataset.d], m); else alternar(s.sel, 'hora', +c.dataset.h, m);
        render();
      });
      $('#h-h-top').addEventListener('click', ev => { const tr = ev.target.closest('tr[data-id]'); if (tr) { s.evento = tr.dataset.id; ubicarEvento(); } });
      const mp = leaflet('h-mapa', [-12.15, -77.15], 7.75); capaH = L.layerGroup().addTo(mp);
    },
    reset() { Object.assign(ST.historial, { desde: 1963, hasta: 2026, magMin: 0, prof: 'todas', amb: 'todos', esc: false, sel: {}, evento: null }); },
    chips() {
      const s = ST.historial, c = [];
      if (s.desde !== 1963 || s.hasta !== 2026) c.push({ t: `Años: ${s.desde}–${s.hasta}`, quitar: () => { s.desde = 1963; s.hasta = 2026; } });
      if (s.magMin) c.push({ t: `Magnitud ≥ ${s.magMin.toFixed(1)}`, quitar: () => { s.magMin = 0; } });
      if (s.prof !== 'todas') c.push({ t: `Profundidad: ${s.prof}`, quitar: () => { s.prof = 'todas'; } });
      if (s.amb !== 'todos') c.push({ t: `Ámbito: ${s.amb}`, quitar: () => { s.amb = 'todos'; } });
      if (s.esc) c.push({ t: 'Solo horario escolar', quitar: () => { s.esc = false; } });
      Object.keys(s.sel).forEach(d => c.push({ t: `${DIMN[d]}: ${[...s.sel[d]].map(v => d === 'hora' ? String(v).padStart(2, '0') + ':00' : v).join(', ')}`, quitar: () => { delete s.sel[d]; } }));
      return c;
    },
    render() {
      const s = ST.historial, ev = filtH(null), n = ev.length, m5 = ev.filter(e => e.mag >= 5);
      pintarRango('h', s.desde, s.hasta); $('#slv-h-s-anios').textContent = `${s.desde}–${s.hasta}`;
      marcarBotones('h-mag', s.magMin); marcarBotones('h-prof', s.prof); marcarBotones('h-amb', s.amb); $('#h-esc').checked = s.esc;
      const anios = Math.max(1, Math.min(s.hasta + 1, ANIO_FIN) - Math.max(s.desde, 1963));
      const max = ev.reduce((a, e) => (!a || e.mag > a.mag ? e : a), null), sup = ev.filter(e => e.cprof === 'Superficial').length, mar = ev.filter(e => e.ambito === 'Marino').length, escN = ev.filter(e => e.esc).length;
      const P = x => n ? pct(x / n, 1) : '—';
      const K = [kpi('h-k1', 'Sismos', fmtN(n), `${fmt1(n / anios)} por año`, COL.naval), kpi('h-k2', 'Sismos M ≥ 5.0', fmtN(m5.length), `${fmt1(m5.length / anios)} por año`, COL.rojo),
        kpi('h-k3', 'Magnitud máxima', max ? fmt1(max.mag) : '—', max ? fechaCorta(max.fecha) : '', COL.ambar), kpi('h-k4', 'Superficiales', P(sup), 'foco ≤ 60 km', COL.azul),
        kpi('h-k5', 'En el mar', P(mar), 'interplaca', COL.naval3), kpi('h-k6', 'En horario escolar', P(escN), 'esperado: 32.7 %', COL.verde)];
      // Año
      const evA = filtH('anio'), A = []; for (let a = s.desde; a <= s.hasta; a++) A.push(a);
      const tA = A.map(a => evA.filter(e => e.anio === a).length), t5 = A.map(a => evA.filter(e => e.anio === a && e.mag >= 5).length);
      grafico('h-anual', { data: { labels: A, datasets: [{ type: 'bar', label: 'Registrados', data: tA, backgroundColor: A.map(a => tenue(COL.azulC.slice(0, 7), on('anio', a))), borderRadius: 1, yAxisID: 'y', order: 2 },
        { type: 'line', label: 'M ≥ 5.0', data: t5, borderColor: COL.rojo, backgroundColor: COL.rojo, borderWidth: 1.8, pointRadius: 1.5, tension: .25, yAxisID: 'y1', order: 1 }] },
        options: { onClick: onSel('anio'), onHover: cursor, interaction: { mode: 'index', intersect: false }, plugins: { legend: { display: true, position: 'top', align: 'end' } },
          scales: { y: { beginAtZero: true, grid }, y1: { beginAtZero: true, position: 'right', grid: sinGrid, ticks: { color: COL.rojo } }, x: { grid: sinGrid, ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 16 } } } } });
      const iA = tA.indexOf(Math.max(...tA)), i5 = t5.indexOf(Math.max(...t5));
      lectura('h-anual', tA.length && n ? `máximo registrado en ${A[iA]} (${tA[iA]}); más sismos M ≥ 5.0 en ${A[i5]} (${t5[i5]}).` : 'sin datos.');
      // Categoría
      const evC = filtH('cat'), cC = CATS.map(c => evC.filter(e => catMag(e.mag) === c).length), nC = sum(cC);
      grafico('h-cat', { type: 'doughnut', data: { labels: CATS, datasets: [{ data: cC, backgroundColor: CATS.map((c, i) => tenue(COL.mag[i], on('cat', c))), borderColor: '#fff', borderWidth: 2 }] },
        options: { cutout: '55%', onClick: onSel('cat'), onHover: cursor, plugins: { legend: { display: true, position: 'right', labels: { generateLabels: c => c.data.labels.map((l, i) => ({ text: `${l}: ${fmtN(cC[i])} (${nC ? Math.round(cC[i] / nC * 1000) / 10 : 0}%)`, fillStyle: c.data.datasets[0].backgroundColor[i], strokeStyle: '#fff', index: i })) } } } } });
      lectura('h-cat', nC ? `${pct(cC[0] / nC, 1)} leves; ${cC[1] + cC[2] + cC[3]} de M ≥ 5.0.` : '—');
      // Década
      const evD = filtH('dec'), anosDec = d => Math.max(0, Math.min(d + 10, s.hasta + 1, ANIO_FIN) - Math.max(d, s.desde > 1963 ? s.desde : 1960));
      const tasa = DECS.map((l, i) => { const d0 = 1960 + i * 10, y = anosDec(d0); return y > 0 ? +(evD.filter(e => e.mag >= 5 && decLbl(e.anio) === l).length / y).toFixed(2) : null; });
      const mm = DECS.map(l => { const x = evD.filter(e => decLbl(e.anio) === l); return x.length ? +media(x.map(e => e.mag)).toFixed(2) : null; });
      grafico('h-dec', { data: { labels: DECS, datasets: [{ type: 'bar', label: 'M ≥ 5.0 por año', data: tasa, backgroundColor: DECS.map(l => tenue(COL.naval, on('dec', l))), borderRadius: 2, yAxisID: 'y', order: 2 },
        { type: 'line', label: 'Magnitud media', data: mm, borderColor: COL.naranja, backgroundColor: COL.naranja, pointRadius: 3, yAxisID: 'y1', order: 1 }] },
        options: { onClick: onSel('dec'), onHover: cursor, plugins: { legend: { display: true, position: 'top', align: 'end' }, etiquetas: { mostrar: true, solo: 0, formato: v => fmt1(v) } }, layout: { padding: { top: 6 } },
          scales: { y: { beginAtZero: true, grid }, y1: { position: 'right', grid: sinGrid, suggestedMin: 3.5, suggestedMax: 5.4, ticks: { color: COL.naranja } }, x: { grid: sinGrid } } } });
      const tv = tasa.filter(v => v != null);
      lectura('h-dec', tv.length ? `década más activa: ${DECS[tasa.indexOf(Math.max(...tv))]} (${fmt1(Math.max(...tv))}/año). ${tv.every(v => v > 0) ? 'Todas las décadas tuvieron M ≥ 5.0.' : ''}` : '—');
      // Profundidad y ámbito
      const evP = filtH('cprof'), cP = ['Superficial', 'Intermedio'].map(c => evP.filter(e => e.cprof === c).length);
      grafico('h-prof', { type: 'doughnut', data: { labels: ['Superficial', 'Intermedio'], datasets: [{ data: cP, backgroundColor: [tenue(COL.azul, on('cprof', 'Superficial')), tenue(COL.naranja, on('cprof', 'Intermedio'))], borderColor: '#fff', borderWidth: 2 }] },
        options: { cutout: '55%', onClick: onSel('cprof'), onHover: cursor, plugins: { legend: { display: true, position: 'bottom' }, centro: { texto: sum(cP) ? Math.round(cP[0] / sum(cP) * 100) + '%' : '—', sub: 'superf.', tam: 18 } } } });
      lectura('h-prof', `${fmtN(cP[0])} superficiales y ${fmtN(cP[1])} intermedios.`);
      const evM = filtH('ambito'), cM = ['Marino', 'Continental'].map(c => evM.filter(e => e.ambito === c).length);
      grafico('h-amb', { type: 'doughnut', data: { labels: ['Marino', 'Continental'], datasets: [{ data: cM, backgroundColor: [tenue(COL.naval3, on('ambito', 'Marino')), tenue(COL.ambar, on('ambito', 'Continental'))], borderColor: '#fff', borderWidth: 2 }] },
        options: { cutout: '55%', onClick: onSel('ambito'), onHover: cursor, plugins: { legend: { display: true, position: 'bottom' }, centro: { texto: sum(cM) ? Math.round(cM[0] / sum(cM) * 100) + '%' : '—', sub: 'mar', tam: 18 } } } });
      lectura('h-amb', `${fmtN(cM[0])} en el mar y ${fmtN(cM[1])} en tierra.`);
      // Zonas
      const evZ = filtH('zona'), ZN = Object.keys(COL.zonas), cZ = ZN.map(z => evZ.filter(e => e.zona === z).length), cZ5 = ZN.map(z => evZ.filter(e => e.zona === z && e.mag >= 5).length);
      grafico('h-zona', { type: 'bar', data: { labels: ZN, datasets: [{ label: 'Todos', data: cZ, backgroundColor: ZN.map(z => tenue(COL.zonas[z], on('zona', z))), borderRadius: 2 }, { label: 'M ≥ 5.0', data: cZ5, backgroundColor: ZN.map(z => tenue(COL.naval, on('zona', z))), borderRadius: 2 }] },
        options: { indexAxis: 'y', onClick: onSel('zona'), onHover: cursor, scales: { x: { beginAtZero: true, grid, grace: '15%' }, y: { grid: sinGrid, ticks: { callback: (v, i) => ZN[i].replace(' continental norte', ' cont.').replace('Interfaz marina', 'Interfaz') } } }, plugins: { legend: { display: true, position: 'bottom' }, etiquetas: { mostrar: true } } } });
      lectura('h-zona', `más activa: ${ZN[cZ.indexOf(Math.max(...cZ))].toLowerCase()} (${Math.max(...cZ)}).`);
      // Calor día × hora
      const evH = filtH(null), sd = s.sel.dia, sh = s.sel.hora;
      const base = EV.filter(e => e.anio >= s.desde && e.anio <= s.hasta && e.mag >= s.magMin && (s.prof === 'todas' || e.cprof === s.prof) && (s.amb === 'todos' || e.ambito === s.amb) && (!s.esc || e.esc) && Object.keys(s.sel).every(d => d === 'dia' || d === 'hora' || s.sel[d].has(DIMS[d](e))));
      const Mx = Array.from({ length: 7 }, () => Array(24).fill(0)); base.forEach(e => Mx[e.dia][e.hora]++); const vmax = Math.max(1, ...Mx.flat());
      const colC = v => { const t = Math.sqrt(v / vmax), a = [244, 248, 253], b = [13, 54, 107]; return `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * t)).join(',')})`; };
      let h = '<span></span>' + Array.from({ length: 24 }, (_, q) => `<span class="eje ${sh && sh.has(q) ? 'on' : ''}" data-h="${q}">${q % 3 === 0 ? String(q).padStart(2, '0') : ''}</span>`).join('');
      for (let d = 0; d < 7; d++) { h += `<span class="dia ${sd && sd.has(DIAS[d]) ? 'on' : ''}" data-d="${d}">${DIAS[d]}</span>`; for (let q = 0; q < 24; q++) { const act = (!sd || sd.has(DIAS[d])) && (!sh || sh.has(q)); h += `<span class="c${d < 5 && q >= 7 && q <= 17 ? ' esc' : ''}${act ? '' : ' atenuada'}" data-d="${d}" data-h="${q}" style="background:${colC(Mx[d][q])}" title="${DIAS[d]} ${String(q).padStart(2, '0')}:00 · ${Mx[d][q]} sismos"></span>`; } }
      $('#h-h-calor').innerHTML = `<div class="calor">${h}</div>`; calorCanvas.M = Mx;
      lectura('h-calor', n ? `${P(escN)} de los sismos filtrados ocurrió en horario escolar (esperado 32.7 %).` : '—');
      // Hora
      const evHo = filtH('hora'), cHo = Array.from({ length: 24 }, (_, q) => evHo.filter(e => e.hora === q).length);
      grafico('h-hora', { type: 'bar', data: { labels: cHo.map((_, q) => q), datasets: [{ data: cHo, backgroundColor: cHo.map((_, q) => tenue(q >= 7 && q <= 17 ? COL.verde : '#8A8886', on('hora', q))), borderRadius: 1 }] },
        options: { onClick: onSel('hora'), onHover: cursor, scales: { y: { beginAtZero: true, grid }, x: { grid: sinGrid, ticks: { callback: (v, i) => i % 3 ? '' : String(i).padStart(2, '0'), maxRotation: 0 } } }, plugins: { tooltip: { callbacks: { title: c => `${String(c[0].label).padStart(2, '0')}:00–${String(c[0].label).padStart(2, '0')}:59` } } } } });
      lectura('h-hora', `promedio por hora: ${fmt1(sum(cHo.slice(7, 18)) / 11)} en horas de clase y ${fmt1((sum(cHo) - sum(cHo.slice(7, 18))) / 13)} fuera.`);
      // Distancia
      const evDi = filtH('dist'), cDi = DISTB.map(b => evDi.filter(e => distBin(e.dist) === b).length);
      grafico('h-dist', { type: 'bar', data: { labels: DISTB, datasets: [{ data: cDi, backgroundColor: DISTB.map((b, i) => tenue([COL.rojo, COL.naranja, '#F5B062', '#8A8886'][i], on('dist', b))), borderRadius: 2 }] },
        options: { indexAxis: 'y', onClick: onSel('dist'), onHover: cursor, scales: { x: { beginAtZero: true, grid, grace: '25%' }, y: { grid: sinGrid } }, plugins: { etiquetas: { mostrar: true, formato: v => sum(cDi) ? `${v} (${Math.round(v / sum(cDi) * 100)}%)` : '0' } } } });
      lectura('h-dist', sum(cDi) ? `${pct((cDi[0] + cDi[1] + cDi[2]) / sum(cDi), 0)} a menos de 100 km de Lima.` : '—');
      // Mapa
      capaH.clearLayers();
      ev.forEach(e => L.circleMarker([e.lat, e.lon], { radius: Math.max(2, (e.mag - 2.6) ** 1.5 * 1.3), color: '#fff', weight: .5, fillColor: e.cprof === 'Superficial' ? COL.azul : COL.naranja, fillOpacity: .75 })
        .bindPopup(`<b>M ${fmt1(e.mag)}</b> · ${fechaCorta(e.fecha)} ${e.fecha.slice(11)}<br>${e.prof} km · ${esc(ubic(e))}`, { autoPan: false }).addTo(capaH)._idEv = e.id);
      $('#sub-h-mapa').textContent = `${fmtN(n)} epicentros · azul: superficial · naranja: intermedio`;
      lectura('h-mapa', `${fmtN(n)} epicentros visibles.`);
      // Línea de tiempo
      const tl = m5.map(e => ({ x: +e.anioF.toFixed(3), y: e.mag, r: Math.max(3, (e.mag - 4.6) * 5.5), e }));
      grafico('h-tl', { type: 'bubble', data: { datasets: [{ data: tl, backgroundColor: tl.map(p => p.e.id === s.evento ? COL.sel : p.y >= 7 ? 'rgba(13,54,107,.85)' : p.y >= 6 ? 'rgba(194,54,43,.8)' : 'rgba(42,120,214,.45)'), borderColor: '#fff', borderWidth: .8 }] },
        options: { onHover: cursor, onClick: (e, els) => { if (els.length) { s.evento = tl[els[0].index].e.id; ubicarEvento(); grafico('h-tl', CH['h-tl'].config); } },
          scales: { x: { type: 'linear', min: Math.max(s.desde, 1962), max: s.hasta + 1, grid, ticks: { callback: v => Math.round(v) } }, y: { min: 4.8, max: 8, grid } },
          plugins: { tooltip: { callbacks: { label: c => { const e = c.raw.e; return `${fechaCorta(e.fecha)} · M ${fmt1(e.mag)} · ${e.prof} km · ${ubic(e)}`; } } } } } });
      lectura('h-tl', `${m5.length} sismos M ≥ 5.0, ${m5.filter(e => e.mag >= 6).length} de ellos M ≥ 6.0.`);
      // Histograma magnitud
      const evHm = filtH('magbin'), BM = []; for (let m = 3.0; m < 7.8; m += 0.2) BM.push(m.toFixed(1));
      const cHm = BM.map(b => evHm.filter(e => magBin(e.mag) === b).length);
      grafico('h-hmag', { type: 'bar', data: { labels: BM, datasets: [{ data: cHm, backgroundColor: BM.map(b => tenue(+b >= 5 ? COL.naval : COL.azulC, on('magbin', b))), barPercentage: 1, categoryPercentage: .92 }] },
        options: { onClick: onSel('magbin'), onHover: cursor, scales: { y: { beginAtZero: true, grid }, x: { grid: sinGrid, ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 10 } } }, plugins: { lineaRef: { eje: 'x', valor: BM.indexOf('5.0') - .5, texto: 'M 5.0', color: COL.rojo, arriba: true } } } });
      lectura('h-hmag', n ? `magnitud media ${fmt2(media(ev.map(e => e.mag)))}.` : '—');
      // Dispersión
      grafico('h-disp', { type: 'scatter', data: { datasets: ['Marino', 'Continental'].map(a => ({ label: a, data: ev.filter(e => e.ambito === a).map(e => ({ x: e.prof, y: e.mag })), backgroundColor: a === 'Marino' ? 'rgba(35,80,127,.45)' : 'rgba(184,110,0,.55)', pointRadius: 2.2 })) },
        options: { plugins: { legend: { display: true, position: 'top', align: 'end' } }, scales: { x: { grid, title: { display: true, text: 'Profundidad (km)' } }, y: { grid, title: { display: true, text: 'Magnitud' } } } } });
      const rho = spearman(ev.map(e => e.prof), ev.map(e => e.mag));
      lectura('h-disp', n > 5 ? `Spearman ρ = ${rho.toFixed(3)}: ${Math.abs(rho) < .2 ? 'relación muy débil' : 'relación débil o moderada'}.` : '—');
      // Tabla
      const top = [...ev].sort((a, b) => b.mag - a.mag || a.t - b.t).slice(0, 10);
      $('#h-h-top').innerHTML = `<table class="tabla"><thead><tr><th>Fecha</th><th class="num">M</th><th class="num">Prof.</th><th class="num">Dist.</th><th>Epicentro</th></tr></thead><tbody>${top.map(e => `<tr class="click ${e.id === s.evento ? 'sel' : ''}" data-id="${e.id}"><td>${fechaCorta(e.fecha)}</td><td class="num"><b>${fmt1(e.mag)}</b></td><td class="num">${e.prof}</td><td class="num">${fmt1(e.dist)}</td><td>${esc(ubic(e))}</td></tr>`).join('') || '<tr><td colspan="5">Sin datos</td></tr>'}</tbody></table>`;
      // Narrativa
      const txt = n ? `Con los filtros actuales hay <b>${fmtN(n)} sismos</b> (${s.desde}–${s.hasta}), de los cuales <b>${m5.length}</b> son de magnitud ≥ 5.0 (<b>${fmt1(m5.length / anios)} por año</b>). El ${P(sup)} es superficial y el ${P(mar)} tiene epicentro en el mar. El mayor fue <b>M ${fmt1(max.mag)}</b> el ${fechaCorta(max.fecha)} (${esc(ubic(max))}). El <b>${P(escN)}</b> ocurrió en horario escolar, similar al 32.7 % esperado por azar: no hay horas seguras.` : 'Ningún sismo cumple los filtros. Amplíe el periodo o quite selecciones.';
      const recs = n ? [`Planificar al menos ${Math.max(2, Math.ceil(m5.length / anios))} simulacros al año que cubran ingreso, recreos, salida y turno tarde.`, 'Comparar épocas con M ≥ 5.0: la red del IGP detecta hoy sismos más pequeños que en 1960.', 'Priorizar la preparación ante sismos superficiales con epicentro en el mar.'] : [];
      $('#h-h-narr').innerHTML = `<p>${txt}</p>${recs.length ? `<ul>${recs.map(r => `<li>${r}</li>`).join('')}</ul>` : ''}`;
      INF.historial = { titulo: 'Sismicidad histórica', params: [['Periodo', `${s.desde}–${s.hasta}`], ['Magnitud mínima', s.magMin ? '>= ' + s.magMin : 'Todas'], ['Profundidad', s.prof], ['Ámbito', s.amb], ['Horario', s.esc ? 'Solo escolar' : 'Todas las horas'], ...Object.keys(s.sel).map(d => [DIMN[d] + ' (selección)', [...s.sel[d]].join(', ')])],
        kpis: K, conclusion: { titulo: 'Conclusión de la consulta', texto: texto(txt), recs },
        graficos: ['h-anual', 'h-cat', 'h-dec', 'h-prof', 'h-amb', 'h-zona', { id: 'h-calor', canvas: calorCanvas, titulo: 'Sismos por día de la semana y hora local (borde rojo = horario escolar)' }, 'h-hora', 'h-dist', 'h-tl', 'h-hmag', 'h-disp',
          { id: 'h-mapa', titulo: 'Epicentros filtrados', ancho: 'completo', canvas: () => dibujarMapa(canvasTmp(), { w: 900, h: 700, bounds: [S.meta.area.lat[0], S.meta.area.lon[0], S.meta.area.lat[1], S.meta.area.lon[1]], opacidad: .6, puntos: ev.map(e => ({ lat: e.lat, lon: e.lon, r: Math.max(1.6, (e.mag - 2.8) * 1.6), color: e.cprof === 'Superficial' ? COL.azul : COL.naranja })), items: [[COL.azul, 'Superficial'], [COL.naranja, 'Intermedio']] }) }],
        tablas: [{ titulo: 'Sismos más fuertes de la consulta', cab: ['Fecha y hora', 'M', 'Prof.', 'Dist. Lima', 'Epicentro', 'H. escolar'], anchos: [34, 14, 18, 22, 68, 26], filas: top.map(e => [`${fechaCorta(e.fecha)} ${e.fecha.slice(11)}`, fmt1(e.mag), e.prof + ' km', fmt1(e.dist) + ' km', ubic(e), e.esc ? 'Sí' : 'No']) }],
        csv: csvEventos('sismos_filtrados', ev) };
    },
  };
  function ubicarEvento() {
    const s = ST.historial, e = EV.find(x => x.id === s.evento); if (!e) return; const m = LM['h-mapa'];
    m.flyTo([e.lat, e.lon], 9, { duration: .6 }); capaH.eachLayer(l => { if (l._idEv === e.id) setTimeout(() => l.openPopup(), 650); });
    $$('#h-h-top tr[data-id]').forEach(tr => tr.classList.toggle('sel', tr.dataset.id === e.id));
  }
  function spearman(x, y) {
    if (x.length < 3) return 0;
    const rk = a => { const o = a.map((v, i) => [v, i]).sort((p, q) => p[0] - q[0]), r = Array(a.length); let i = 0; while (i < o.length) { let j = i; while (j + 1 < o.length && o[j + 1][0] === o[i][0]) j++; for (let t = i; t <= j; t++) r[o[t][1]] = (i + j) / 2 + 1; i = j + 1; } return r; };
    const rx = rk(x), ry = rk(y), mx = media(rx), my = media(ry); let a = 0, b = 0, c = 0; rx.forEach((v, i) => { a += (v - mx) * (ry[i] - my); b += (v - mx) ** 2; c += (ry[i] - my) ** 2; }); return b && c ? a / Math.sqrt(b * c) : 0;
  }
  function calorCanvas() {
    const Mx = calorCanvas.M || Array.from({ length: 7 }, () => Array(24).fill(0)), W = 900, H = 260, c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); const vmax = Math.max(1, ...Mx.flat()), x0 = 50, cw = (W - x0 - 10) / 24, chh = 30;
    ctx.font = '600 13px Archivo, sans-serif'; ctx.fillStyle = COL.tinta2; ctx.textAlign = 'center'; for (let q = 0; q < 24; q += 3) ctx.fillText(String(q).padStart(2, '0'), x0 + q * cw + cw / 2, 16);
    for (let d = 0; d < 7; d++) { ctx.textAlign = 'right'; ctx.fillStyle = COL.tinta2; ctx.fillText(DIAS[d], x0 - 8, 26 + d * chh + chh / 2 + 4);
      for (let q = 0; q < 24; q++) { const t = Math.sqrt(Mx[d][q] / vmax), a = [244, 248, 253], b = [13, 54, 107]; ctx.fillStyle = `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * t)).join(',')})`; ctx.fillRect(x0 + q * cw + 1, 26 + d * chh + 1, cw - 2, chh - 2);
        if (d < 5 && q >= 7 && q <= 17) { ctx.strokeStyle = 'rgba(194,54,43,.75)'; ctx.lineWidth = 1.6; ctx.strokeRect(x0 + q * cw + 1.8, 26 + d * chh + 1.8, cw - 3.6, chh - 3.6); } } }
    return c;
  }
  function csvEventos(nombre, ev) {
    return { nombre, cab: ['id_evento', 'fecha_hora_local', 'latitud', 'longitud', 'profundidad_km', 'magnitud', 'categoria_magnitud', 'categoria_profundidad', 'distancia_lima_km', 'ambito', 'provincia', 'distrito', 'horario_escolar', 'zona_sismogenica'],
      filas: ev.map(e => [e.id, e.fecha, e.lat, e.lon, e.prof, e.mag, catMag(e.mag), e.cprof, e.dist, e.ambito, e.prov, e.distrito, e.esc ? 'Sí' : 'No', e.zona]) };
  }

  // ============================================================
  //  PÁGINA 3 · MAPA
  // ============================================================
  let capaEpic, capaDist, capaDens, capaRad, capaCPub, capaCPriv, reproduciendo = null;
  const colorEpic = e => { const c = ST.mapa.color; if (c === 'zona') return COL.zonas[e.zona] || COL.gris; if (c === 'mag') return COL.mag[CATS.indexOf(catMag(e.mag))]; return e.cprof === 'Superficial' ? COL.azul : COL.naranja; };
  const filtMapa = () => { const s = ST.mapa; return EV.filter(e => e.anio >= s.desde && e.anio <= s.hasta && e.mag >= s.magMin && (!s.zona || e.zona === s.zona)); };
  const P_MAPA = {
    titulo: 'Mapa de epicentros', grupo: 'Análisis', icono: 'mapa', oe: 'OE3·OE4', pista: 'Clic en un distrito para ver sus sismos a ≤ 50 km; ▶ reproduce la secuencia por años.',
    html: () => tile({ id: 'mp-s-anios', tipo: 'slicer', w: 3, h: 2, t: 'Años', cuerpo: `<div style="display:flex;gap:8px;align-items:center"><button type="button" class="play" id="mp-play" title="Reproducir año por año">▶</button><div style="flex:1">${rangoAnios('mp', 1963, 2026)}</div></div>` }) +
      tile({ id: 'mp-s-mag', tipo: 'slicer', w: 3, h: 2, t: 'Magnitud mínima', cuerpo: botones('mp-mag', [[0, 'Todas'], [4.5, '≥ 4.5'], [5, '≥ 5.0'], [6, '≥ 6.0']], 0) }) +
      tile({ id: 'mp-s-col', tipo: 'slicer', w: 2, h: 2, t: 'Colorear sismos por', cuerpo: botones('mp-col', [['prof', 'Prof.'], ['mag', 'Magnitud'], ['zona', 'Zona']], 'prof') }) +
      tile({ id: 'mp-s-cap', tipo: 'slicer', w: 4, h: 2, t: 'Capas', cuerpo: '<div style="display:grid;grid-template-columns:1fr 1fr;gap:3px 10px"><label class="toggle"><input type="checkbox" id="mp-dist" checked> Prob. por distrito</label><label class="toggle"><input type="checkbox" id="mp-cpub" checked> <span style="color:#007A3D;font-weight:750">● Colegios públicos</span></label><label class="toggle"><input type="checkbox" id="mp-kde"> Densidad KDE</label><label class="toggle"><input type="checkbox" id="mp-cpriv"> <span style="color:#8A8886">● Colegios privados</span></label></div>' }) +
      tile({ id: 'mp-mapa', tipo: 'leaflet', w: 9, h: 16, t: 'Epicentros, densidad pronosticada y probabilidad por distrito', s: 'Clic en un distrito para seleccionarlo', info: 'Círculos: epicentros (tamaño según magnitud). Polígonos: probabilidad anual por distrito. Densidad KDE: dónde el modelo espera los próximos epicentros.' }) +
      tile({ id: 'mp-ficha', tipo: 'html', w: 3, h: 6, t: 'Selección', info: 'Resumen del distrito elegido o de la vista general.' }) +
      tile({ id: 'mp-zona', tipo: 'chart', w: 3, h: 5, t: 'Epicentros por zona', s: 'Clic para filtrar el mapa', info: 'Zonas sismogénicas K-means.' }) +
      tile({ id: 'mp-dec', tipo: 'chart', w: 3, h: 5, t: 'Epicentros por década', s: 'En la selección actual', info: 'Si hay un distrito elegido, cuenta solo los sismos a ≤ 50 km.' }),
    init() {
      const s = ST.mapa, m = leaflet('mp-mapa', [-12.15, -77.15], 8);
      m.fitBounds([[S.meta.area.lat[0], S.meta.area.lon[0]], [S.meta.area.lat[1], S.meta.area.lon[1]]]);
      L.rectangle([[S.meta.area.lat[0], S.meta.area.lon[0]], [S.meta.area.lat[1], S.meta.area.lon[1]]], { color: COL.tinta2, weight: 1, dashArray: '5 5', fill: false, interactive: false }).addTo(m);
      capaDist = L.geoJSON(GEO, { style: f => { const d = porClave[f.properties.NOMBDIST]; return { color: '#fff', weight: 1, fillColor: d ? rampa(d.P_m5_1a, pMin, pMax) : '#ccc', fillOpacity: .6 }; },
        onEachFeature: (f, l) => { const d = porClave[f.properties.NOMBDIST]; if (d) { l.bindTooltip(ttDist(d).replace(/<br><i>.*<\/i>/, ''), { sticky: true }); l.on('click', () => { if (s.clave === d.clave) s.clave = ''; else fijarDistrito(d.clave); render(); }); } } });
      capaDens = crearDensidad(); capaEpic = L.layerGroup().addTo(m); capaRad = L.layerGroup().addTo(m);
      const popCol = c => `<b>${esc(c.nombre)}</b><br>${c.pub ? 'Pública' : 'Privada'} – ${esc(c.dep)} · ${esc(c.niveles)}<br>${esc(c.dir)}<br>Probabilidad anual en el local: <b>${pct(pCol(c), 1)}</b><br><a href="#colegio" data-ir-cole="${esc(c.id)}">Ver el reporte de este colegio →</a>`;
      capaCPriv = L.layerGroup(COLS.filter(c => !c.pub).map(c => L.circleMarker([c.lat, c.lon], { radius: 2.2, color: '#fff', weight: .3, fillColor: COL_PRIV, fillOpacity: .6 }).bindPopup(() => popCol(c))));
      capaCPub = L.layerGroup(COLS.filter(c => c.pub).map(c => L.circleMarker([c.lat, c.lon], { radius: 4.2, color: '#004D26', weight: 1, fillColor: COL_PUB, fillOpacity: .95 }).bindPopup(() => popCol(c))));
      $('#mp-cpub').addEventListener('change', e => { s.cPub = e.target.checked; render(); });
      $('#mp-cpriv').addEventListener('change', e => { s.cPriv = e.target.checked; render(); });
      const leg = L.control({ position: 'bottomleft' }); leg.onAdd = () => { const d = L.DomUtil.create('div', 'leyenda-m'); d.id = 'mp-leyenda'; return d; }; leg.addTo(m);
      $('#rg-mp').addEventListener('input', () => { const [a, b] = $$('#rg-mp input').map(i => +i.value); s.desde = Math.min(a, b); s.hasta = Math.max(a, b); render(); });
      $('#t-mp-s-mag').addEventListener('click', ev => { const b = ev.target.closest('button[data-v]'); if (b) { s.magMin = +b.dataset.v; render(); } });
      $('#t-mp-s-col').addEventListener('click', ev => { const b = ev.target.closest('button[data-v]'); if (b) { s.color = b.dataset.v; render(); } });
      $('#mp-kde').addEventListener('change', e => { s.kde = e.target.checked; render(); });
      $('#mp-dist').addEventListener('change', e => { s.dist = e.target.checked; render(); });
      $('#mp-play').addEventListener('click', () => {
        if (reproduciendo) { clearInterval(reproduciendo); reproduciendo = null; $('#mp-play').textContent = '▶'; return; }
        const ini = s.desde; s.hasta = ini; $('#mp-play').textContent = '❚❚';
        reproduciendo = setInterval(() => { if (s.hasta >= 2026) { clearInterval(reproduciendo); reproduciendo = null; $('#mp-play').textContent = '▶'; return; } s.hasta++; render(); }, 220);
      });
    },
    reset() { Object.assign(ST.mapa, { desde: 1963, hasta: 2026, magMin: 0, color: 'prof', kde: false, dist: true, clave: '', zona: '' }); },
    chips() {
      const s = ST.mapa, c = [];
      if (s.desde !== 1963 || s.hasta !== 2026) c.push({ t: `Años: ${s.desde}–${s.hasta}`, quitar: () => { s.desde = 1963; s.hasta = 2026; } });
      if (s.magMin) c.push({ t: `Magnitud ≥ ${s.magMin.toFixed(1)}`, quitar: () => { s.magMin = 0; } });
      if (s.zona) c.push({ t: `Zona: ${s.zona}`, quitar: () => { s.zona = ''; } });
      if (s.clave) c.push({ t: `Distrito: ${porClave[s.clave].distrito} (≤ 50 km)`, quitar: () => { s.clave = ''; } });
      return c;
    },
    render() {
      const s = ST.mapa, m = LM['mp-mapa'], ev = filtMapa(), n = ev.length, d = porClave[s.clave];
      pintarRango('mp', s.desde, s.hasta); $('#slv-mp-s-anios').textContent = `${s.desde}–${s.hasta}`; marcarBotones('mp-mag', s.magMin); marcarBotones('mp-col', s.color);
      if (s.dist) capaDist.addTo(m); else m.removeLayer(capaDist); if (s.kde) capaDens.addTo(m); else m.removeLayer(capaDens);
      if (s.cPriv) capaCPriv.addTo(m); else m.removeLayer(capaCPriv); if (s.cPub) capaCPub.addTo(m); else m.removeLayer(capaCPub); $('#mp-cpub').checked = s.cPub; $('#mp-cpriv').checked = s.cPriv;
      capaDist.setStyle(f => { const x = porClave[f.properties.NOMBDIST]; return { color: x && x.clave === s.clave ? COL.sel : '#fff', weight: x && x.clave === s.clave ? 3 : 1, fillColor: x ? rampa(x.P_m5_1a, pMin, pMax) : '#ccc', fillOpacity: .6 }; });
      capaEpic.clearLayers(); capaRad.clearLayers();
      const enR = d ? ev.filter(e => hav(d.lat, d.lon, e.lat, e.lon) <= 50) : null, setR = enR ? new Set(enR.map(e => e.id)) : null;
      ev.forEach(e => L.circleMarker([e.lat, e.lon], { radius: Math.max(2, (e.mag - 2.6) ** 1.6 * 1.5), color: '#fff', weight: .5, fillColor: colorEpic(e), fillOpacity: setR && !setR.has(e.id) ? .15 : .78 })
        .bindPopup(`<b>M ${fmt1(e.mag)}</b> · ${fechaCorta(e.fecha)} ${e.fecha.slice(11)}<br>${e.prof} km (${e.cprof.toLowerCase()}) · ${fmt1(e.dist)} km de Lima<br>${esc(ubic(e))}<br>Zona: ${esc(e.zona)}`).addTo(capaEpic));
      if (d) { L.circle([d.lat, d.lon], { radius: 50000, color: COL.rojo, weight: 1.6, dashArray: '6 5', fill: false, interactive: false }).addTo(capaRad); L.circleMarker([d.lat, d.lon], { radius: 6, color: '#fff', weight: 2, fillColor: COL.verde, fillOpacity: 1 }).addTo(capaRad); }
      const items = s.color === 'zona' ? Object.entries(COL.zonas).map(([z, c]) => [c, z]) : s.color === 'mag' ? CATS.map((c, i) => [COL.mag[i], c]) : [[COL.azul, 'Superficial (≤ 60 km)'], [COL.naranja, 'Intermedio']];
      $('#mp-leyenda').innerHTML = items.map(([c, t]) => `<div><i style="background:${c}"></i>${t}</div>`).join('') + (s.cPub ? `<div><i style="background:${COL_PUB};box-shadow:0 0 0 1.5px #004D26"></i>Colegio público (${fmtN(N_PUB)})</div>` : '') + (s.cPriv ? `<div><i style="background:${COL_PRIV}"></i>Colegio privado (${fmtN(COLS.length - N_PUB)})</div>` : '') + (s.dist ? `<div style="margin-top:3px">Probabilidad anual ${pct(pMin)}–${pct(pMax)}</div><div class="rampa"></div>` : '');
      $('#sub-mp-mapa').textContent = `${fmtN(n)} epicentros (${s.desde}–${s.hasta})${d ? ` · ${enR.length} a ≤ 50 km de ${d.distrito}` : ''}`;
      const sel = enR || ev, mar = sel.filter(e => e.ambito === 'Marino').length;
      $('#h-mp-ficha').innerHTML = d ? `<div class="ficha"><div class="nombre">${esc(d.distrito)}</div><div class="aviso-mini">${esc(d.ugel)} · nivel ${d.nivel.toLowerCase()}</div>
        <div class="linea"><span>Prob. 1 año</span><div class="pista"><i style="width:${d.P_m5_1a * 100}%"></i></div><b>${pct(d.P_m5_1a)}</b></div>
        <div class="linea"><span>Prob. 5 años</span><div class="pista"><i style="width:${d.P_m5_5a * 100}%"></i></div><b>${pct(d.P_m5_5a)}</b></div>
        <div class="detalle-evento">A ≤ 50 km: <b>${enR.length}</b> sismos · <b>${enR.filter(e => e.mag >= 5).length}</b> de M ≥ 5.0 · máx. <b>${enR.length ? fmt1(Math.max(...enR.map(e => e.mag))) : '—'}</b><br>Colegios en el distrito: <b>${nPub(d.clave)}</b> públicos · ${(colsDe[d.clave] || []).length - nPub(d.clave)} privados</div></div>`
        : `<div class="ficha"><div class="nombre">Vista general</div><div class="detalle-evento"><b>${fmtN(n)}</b> epicentros · <b>${n ? pct(mar / n, 1) : '—'}</b> en el mar · <b>${ev.filter(e => e.mag >= 5).length}</b> de M ≥ 5.0 · <b>${ev.filter(e => e.distrito && (e.prov === 'Lima' || e.prov === 'Callao')).length}</b> dentro de distritos de Lima y Callao.</div><div class="aviso-mini">Haga clic en un distrito del mapa para ver los sismos a ≤ 50 km.</div></div>`;
      const ZN = Object.keys(COL.zonas), evZ = EV.filter(e => e.anio >= s.desde && e.anio <= s.hasta && e.mag >= s.magMin && (!d || hav(d.lat, d.lon, e.lat, e.lon) <= 50)), cZ = ZN.map(z => evZ.filter(e => e.zona === z).length);
      grafico('mp-zona', { type: 'bar', data: { labels: ZN, datasets: [{ data: cZ, backgroundColor: ZN.map(z => tenue(COL.zonas[z], !s.zona || s.zona === z)), borderRadius: 2 }] },
        options: { indexAxis: 'y', onHover: cursor, onClick: (e, els) => { if (els.length) { const z = ZN[els[0].index]; s.zona = s.zona === z ? '' : z; render(); } }, scales: { x: { beginAtZero: true, grid, grace: '20%' }, y: { grid: sinGrid, ticks: { callback: (v, i) => ZN[i].replace(' continental norte', ' cont.').replace('Interfaz marina', 'Interfaz') } } }, plugins: { etiquetas: { mostrar: true } } } });
      lectura('mp-zona', `más epicentros en la ${ZN[cZ.indexOf(Math.max(...cZ))].toLowerCase()}.`);
      const cD = DECS.map(l => sel.filter(e => decLbl(e.anio) === l).length), cD5 = DECS.map(l => sel.filter(e => decLbl(e.anio) === l && e.mag >= 5).length);
      grafico('mp-dec', { type: 'bar', data: { labels: DECS.map(x => x.replace('–26', '')), datasets: [{ label: 'Todos', data: cD, backgroundColor: COL.azulC, borderRadius: 2 }, { label: 'M ≥ 5.0', data: cD5, backgroundColor: COL.naval, borderRadius: 2 }] }, options: { plugins: { legend: { display: true, position: 'bottom' } }, scales: { y: { beginAtZero: true, grid }, x: { grid: sinGrid } } } });
      lectura('mp-dec', `${sel.length} epicentros en la selección.`);
      const txt = n ? `Se muestran <b>${fmtN(n)} epicentros</b> entre ${s.desde} y ${s.hasta}; el <b>${pct(ev.filter(e => e.ambito === 'Marino').length / n, 1)}</b> está en el mar, en la franja de interplaca frente a la costa. Solo ${ev.filter(e => e.distrito && (e.prov === 'Lima' || e.prov === 'Callao')).length} caen dentro de un distrito de Lima o el Callao, por lo que el peligro de un colegio se mide con un radio de influencia de 50 km. ${d ? `En el radio de <b>${esc(d.distrito)}</b> hay ${enR.length} epicentros (${enR.filter(e => e.mag >= 5).length} de M ≥ 5.0) y su probabilidad anual es ${pct(d.P_m5_1a)}.` : 'La densidad del modelo KDE es máxima frente a la costa sur de Lima.'}` : 'Ningún epicentro cumple los filtros.';
      INF.mapa = { titulo: 'Mapa de epicentros', params: [['Periodo', `${s.desde}–${s.hasta}`], ['Magnitud mínima', s.magMin ? '>= ' + s.magMin : 'Todas'], ['Zona', s.zona || 'Todas'], ['Distrito', d ? d.distrito + ' (radio 50 km)' : 'Vista general']],
        kpis: [['Epicentros', fmtN(n), ''], ['En el mar', n ? pct(ev.filter(e => e.ambito === 'Marino').length / n, 1) : '—', ''], ['M >= 5.0', fmtN(ev.filter(e => e.mag >= 5).length), ''], ...(d ? [['A <= 50 km de ' + d.distrito, fmtN(enR.length), '']] : [])].map(r => r.map(texto)),
        conclusion: { titulo: 'Conclusión de la consulta', texto: texto(txt), recs: ['Usar el radio de influencia (no los límites del distrito) para estimar el peligro de cada local escolar.', 'Dar prioridad a los colegios de la costa sur, frente a la interfaz marina más activa.'] },
        graficos: [{ id: 'mp-mapa', titulo: 'Epicentros y probabilidad anual por distrito', ancho: 'completo', canvas: () => dibujarMapa(canvasTmp(), { w: 900, h: 760, bounds: [S.meta.area.lat[0], S.meta.area.lon[0], S.meta.area.lat[1], S.meta.area.lon[1]], opacidad: .85, puntos: [...ev.map(e => ({ lat: e.lat, lon: e.lon, r: Math.max(1.6, (e.mag - 2.8) * 1.6), color: colorEpic(e) })), ...(s.cPriv ? COLS.filter(c => !c.pub).map(c => ({ lat: c.lat, lon: c.lon, r: 1, color: COL_PRIV })) : []), ...(s.cPub ? COLS.filter(c => c.pub).map(c => ({ lat: c.lat, lon: c.lon, r: 1.6, color: COL_PUB })) : [])], circulo: d ? { lat: d.lat, lon: d.lon, km: 50 } : null, marcador: d, items }) }, 'mp-zona', 'mp-dec'],
        csv: csvEventos('epicentros_mapa', enR || ev) };
      $('#lec-mp-mapa').textContent = texto(txt);
    },
  };

  // ============================================================
  //  PÁGINA 4 · PROBABILIDAD POR DISTRITO
  // ============================================================
  const campoP = (d, s = ST.distritos) => d[`P_m${s.mag}_${s.horiz}a`];
  const etqMet = (s = ST.distritos) => `M ≥ ${s.mag}.0 en ${s.horiz} ${s.horiz === '1' ? 'año' : 'años'}`;
  function elegirDist(clave, multi) {
    const s = ST.distritos;
    if (multi) { if (clave === s.clave) return; const i = s.comp.indexOf(clave); if (i >= 0) s.comp.splice(i, 1); else { s.comp.push(clave); if (s.comp.length > 2) s.comp.shift(); } }
    else fijarDistrito(clave);
    render();
  }
  const P_DIST = {
    titulo: 'Probabilidad por distrito', grupo: 'Predicción', icono: 'distrito', oe: 'OE4', pista: 'Clic en un distrito (mapa, barras o tabla) para elegirlo; Ctrl+clic para compararlo (hasta 3).',
    html: () => tile({ id: 'd-s-h', tipo: 'slicer', w: 3, h: 2, t: 'Horizonte', cuerpo: botones('d-h', [['1', '1 año'], ['5', '5 años'], ['10', '10 años']], '1') }) +
      tile({ id: 'd-s-m', tipo: 'slicer', w: 2, h: 2, t: 'Magnitud', cuerpo: botones('d-m', [['5', 'M ≥ 5.0'], ['6', 'M ≥ 6.0']], '5') }) +
      tile({ id: 'd-s-u', tipo: 'slicer', w: 3, h: 2, t: 'UGEL / DRE', cuerpo: `<select id="d-ugel"><option value="">Todas</option>${ugeles.map(u => `<option>${esc(u)}</option>`).join('')}</select>` }) +
      tile({ id: 'd-s-n', tipo: 'slicer', w: 4, h: 2, t: 'Nivel', cuerpo: botones('d-n', [['', 'Todos'], ['Muy alto', 'Muy alto'], ['Alto', 'Alto'], ['Medio', 'Medio']], '') }) +
      ['k1', 'k2', 'k3', 'k4', 'k5', 'k6'].map(k => tile({ id: 'd-' + k, tipo: 'kpi', w: 2, h: 2 })).join('') +
      tile({ id: 'd-mapa', tipo: 'mapc', w: 4, h: 14, t: 'Mapa de probabilidad', s: 'Amarillo: elegido · azul: comparados', info: 'Colores según el horizonte y la magnitud elegidos. Gris: fuera del filtro de UGEL o nivel.' }) +
      tile({ id: 'd-rank', tipo: 'chart', w: 4, h: 14, t: 'Ranking de distritos', info: 'Ordenado de mayor a menor. Línea punteada: promedio de Lima y el Callao.' }) +
      tile({ id: 'd-horiz', tipo: 'chart', w: 4, h: 7, t: 'Probabilidad acumulada de 1 a 10 años', s: 'Banda gris: rango de los 50 distritos', info: 'P(T) = 1 − (1 + λ/k)^(−k·T), binomial negativa del modelo.' }) +
      tile({ id: 'd-comp', tipo: 'chart', w: 4, h: 7, t: 'Comparación de distritos', s: 'Ctrl+clic en el mapa o el ranking para agregar', info: 'Probabilidad M ≥ 5.0 a 1, 5 y 10 años y M ≥ 6.0 a 10 años, frente al promedio.' }) +
      tile({ id: 'd-ugel', tipo: 'chart', w: 4, h: 6, t: 'Promedio por UGEL / DRE', s: 'Clic para filtrar', info: 'Promedio de la probabilidad elegida en los distritos de cada jurisdicción.' }) +
      tile({ id: 'd-nivel', tipo: 'chart', w: 3, h: 6, t: 'Distritos por nivel', s: 'Clic para filtrar', info: 'Nivel relativo de peligro entre los 50 distritos.' }) +
      tile({ id: 'd-sc', tipo: 'chart', w: 5, h: 6, t: 'Historia frente a pronóstico', s: 'M ≥ 5.0 registrados a ≤ 50 km vs probabilidad anual', info: 'Cada punto es un distrito: el modelo asigna más probabilidad donde hubo más sismos cercanos.' }) +
      tile({ id: 'd-tabla', tipo: 'html', w: 8, h: 9, t: 'Tabla de probabilidades', s: 'Clic en encabezado para ordenar · clic en fila para elegir', info: 'Los 50 distritos con todas las probabilidades.' }) +
      tile({ id: 'd-narr', tipo: 'narr', w: 4, h: 9, t: 'Narrativa inteligente' }),
    init() {
      const s = ST.distritos;
      $('#t-d-s-h').addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (b) { s.horiz = b.dataset.v; render(); } });
      $('#t-d-s-m').addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (b) { s.mag = b.dataset.v; render(); } });
      $('#t-d-s-n').addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (b) { s.nivel = b.dataset.v; render(); } });
      $('#d-ugel').addEventListener('change', e => { s.ugel = e.target.value; render(); });
      $('#h-d-tabla').addEventListener('click', e => { const b = e.target.closest('button[data-col]'); if (b) { const c = b.dataset.col; P_DIST.orden = { col: c, dir: P_DIST.orden.col === c ? -P_DIST.orden.dir : (['distrito', 'ugel', 'nivel'].includes(c) ? 1 : -1) }; render(); return; } const tr = e.target.closest('tr[data-clave]'); if (tr) elegirDist(tr.dataset.clave, multiEv(e)); });
    },
    orden: { col: 'P', dir: -1 },
    reset() { Object.assign(ST.distritos, { horiz: '1', mag: '5', ugel: '', nivel: '', clave: 'CHORRILLOS', comp: [] }); },
    chips() {
      const s = ST.distritos, c = [];
      if (s.ugel) c.push({ t: 'UGEL: ' + s.ugel, quitar: () => { s.ugel = ''; } }); if (s.nivel) c.push({ t: 'Nivel: ' + s.nivel, quitar: () => { s.nivel = ''; } });
      if (s.horiz !== '1' || s.mag !== '5') c.push({ t: 'Métrica: ' + etqMet(), quitar: () => { s.horiz = '1'; s.mag = '5'; } });
      if (s.comp.length) c.push({ t: 'Comparando: ' + s.comp.map(k => porClave[k].distrito).join(', '), quitar: () => { s.comp = []; } });
      return c;
    },
    render() {
      const s = ST.distritos, d = porClave[s.clave], comps = s.comp.map(k => porClave[k]), visibles = DIST.filter(x => (!s.ugel || x.ugel === s.ugel) && (!s.nivel || x.nivel === s.nivel));
      marcarBotones('d-h', s.horiz); marcarBotones('d-m', s.mag); marcarBotones('d-n', s.nivel); $('#d-ugel').value = s.ugel;
      const vals = DIST.map(x => campoP(x)), lo = Math.min(...vals), hi = Math.max(...vals), prom = media(vals), r = [...DIST].sort((a, b) => campoP(b) - campoP(a)).indexOf(d) + 1;
      const K = [kpi('d-k1', `${esc(d.distrito)} · ${etqMet()}`, pct(campoP(d)), `Promedio Lima–Callao: ${pct(prom)}`, COL.rojo, campoP(d) > prom ? 'up' : 'down'),
        kpi('d-k2', 'M ≥ 5.0 en 1 año', pct(d.P_m5_1a), `5 años: ${pct(d.P_m5_5a)}`, COL.naranja), kpi('d-k3', 'M ≥ 5.0 en 10 años', pct(d.P_m5_10a), 'casi certeza', COL.ambar),
        kpi('d-k4', 'M ≥ 6.0 en 10 años', pct(d.P_m6_10a), `Promedio: ${pct(PROM.m6)}`, COL.naval), kpi('d-k5', 'Puesto', `${r} de 50`, `Nivel ${d.nivel.toLowerCase()}`, COL.naval3),
        kpi('d-k6', 'Sismos M ≥ 5.0 a ≤ 50 km', fmtN(d.m5_50km), `${fmtN(d.sismos_50km)} en total desde 1963`, COL.verde)];
      const vis = new Set(visibles.map(x => x.clave));
      dibujarMapa($('#m-d-mapa'), { color: x => x && vis.has(x.clave) ? rampa(campoP(x), lo, hi) : '#D2D0CE', min: lo, max: hi, titulo: etqMet(), resaltar: new Set([d.clave]), colorRes: COL.sel, comp: new Set(s.comp), tooltip: ttDist, onClick: (x, ev) => elegirDist(x.clave, multiEv(ev)),
        etiquetas: [d, ...comps].map(x => ({ lat: x.lat, lon: x.lon, texto: `${x.distrito} ${Math.round(campoP(x) * 100)}%` })) });
      lectura('d-mapa', `${etqMet()}: de ${pct(lo)} a ${pct(hi)}.`);
      const rk = [...visibles].sort((a, b) => campoP(b) - campoP(a));
      $('#t-d-rank').style.gridRow = 'span 14';
      grafico('d-rank', { type: 'bar', data: { labels: rk.map(x => x.distrito), datasets: [{ data: rk.map(x => +(campoP(x) * 100).toFixed(1)), backgroundColor: rk.map(x => x.clave === d.clave ? COL.sel : s.comp.includes(x.clave) ? COL.naval : COL.nivel[x.nivel]), borderRadius: 2, barThickness: rk.length > 30 ? 7 : 12 }] },
        options: { indexAxis: 'y', onHover: cursor, onClick: (e, els) => { if (els.length) elegirDist(rk[els[0].index].clave, multiEv(e)); },
          scales: { x: { beginAtZero: true, max: Math.min(100, Math.ceil(hi * 100 / 10) * 10 + 10), grid, ticks: { callback: v => v + '%' } }, y: { grid: sinGrid, ticks: { autoSkip: false, font: { size: rk.length > 30 ? 9 : 11 } } } },
          plugins: { etiquetas: { mostrar: true, formato: v => Math.round(v) + '%' }, lineaRef: { eje: 'x', valor: prom * 100, texto: 'Prom.', color: COL.tinta } } } });
      $('#sub-d-rank') && ($('#sub-d-rank').textContent = `${etqMet()} · ${rk.length} distritos`);
      lectura('d-rank', `${esc(d.distrito)} ocupa el puesto ${r} de 50.`);
      const T = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], lam = x => s.mag === '5' ? x.lambda_m5 : x.lambda_m6, lMin = Math.min(...DIST.map(lam)), lMax = Math.max(...DIST.map(lam)), pal = [COL.sel, COL.naval, COL.naval3];
      grafico('d-horiz', { type: 'line', data: { labels: T, datasets: [{ label: 'min', data: T.map(t => probT(lMin, t) * 100), borderWidth: 0, pointRadius: 0, fill: false }, { label: 'Rango 50 distritos', data: T.map(t => probT(lMax, t) * 100), borderWidth: 0, pointRadius: 0, fill: '-1', backgroundColor: 'rgba(138,136,134,.18)' },
        ...[d, ...comps].map((x, i) => ({ label: x.distrito, data: T.map(t => +(probT(lam(x), t) * 100).toFixed(1)), borderColor: i ? pal[i] : '#C9A600', backgroundColor: pal[i], borderWidth: i ? 2 : 3, pointRadius: 2.5, tension: .3 }))] },
        options: { interaction: { mode: 'index', intersect: false }, scales: { y: { min: 0, max: 100, grid, ticks: { callback: v => v + '%' } }, x: { grid: sinGrid, title: { display: true, text: 'Años' } } }, plugins: { legend: { display: true, position: 'bottom', labels: { filter: i => i.text !== 'min' } } } } });
      const t90 = T.find(t => probT(lam(d), t) >= .9);
      lectura('d-horiz', t90 ? `${esc(d.distrito)} supera el 90 % a los ${t90} años (M ≥ ${s.mag}.0).` : `${esc(d.distrito)} llega a ${pct(probT(lam(d), 10))} en 10 años (M ≥ ${s.mag}.0).`);
      const LB = ['1 año', '5 años', '10 años', 'M≥6 · 10 a.'], vv = x => [x.P_m5_1a, x.P_m5_5a, x.P_m5_10a, x.P_m6_10a].map(v => +(v * 100).toFixed(1));
      grafico('d-comp', { type: 'bar', data: { labels: LB, datasets: [...[d, ...comps].map((x, i) => ({ label: x.distrito, data: vv(x), backgroundColor: i ? pal[i] : COL.sel, borderRadius: 2 })), { label: 'Promedio', data: [PROM.p1, PROM.p5, PROM.p10, PROM.m6].map(v => +(v * 100).toFixed(1)), backgroundColor: COL.gris, borderRadius: 2 }] },
        options: { scales: { y: { beginAtZero: true, max: 112, grid, ticks: { callback: v => v <= 100 ? v + '%' : '' } }, x: { grid: sinGrid } }, plugins: { legend: { display: true, position: 'bottom' }, etiquetas: { mostrar: true, formato: v => Math.round(v) } } } });
      lectura('d-comp', comps.length ? [d, ...comps].map(x => `${esc(x.distrito)} ${pct(x.P_m5_1a)}`).join(' · ') + ' en 1 año.' : 'use Ctrl+clic para agregar distritos.');
      const up = ugeles.map(u => ({ u, p: media(DIST.filter(x => x.ugel === u).map(x => campoP(x))) })).sort((a, b) => b.p - a.p);
      grafico('d-ugel', { type: 'bar', data: { labels: up.map(x => x.u), datasets: [{ data: up.map(x => +(x.p * 100).toFixed(1)), backgroundColor: up.map(x => tenue(x.u === d.ugel ? COL.verde : COL.naval3, !s.ugel || s.ugel === x.u)), borderRadius: 2 }] },
        options: { indexAxis: 'y', onHover: cursor, onClick: (e, els) => { if (els.length) { const u = up[els[0].index].u; s.ugel = s.ugel === u ? '' : u; render(); } }, scales: { x: { beginAtZero: true, grid, grace: '18%', ticks: { callback: v => v + '%' } }, y: { grid: sinGrid, ticks: { font: { size: 10 } } } }, plugins: { etiquetas: { mostrar: true, formato: v => v.toFixed(1) + '%' } } } });
      lectura('d-ugel', `más alto: ${up[0].u} (${pct(up[0].p, 1)}).`);
      const NV = ['Muy alto', 'Alto', 'Medio'], cn = NV.map(v => DIST.filter(x => x.nivel === v && (!s.ugel || x.ugel === s.ugel)).length);
      grafico('d-nivel', { type: 'doughnut', data: { labels: NV, datasets: [{ data: cn, backgroundColor: NV.map(v => tenue(COL.nivel[v], !s.nivel || s.nivel === v)), borderColor: '#fff', borderWidth: 2 }] },
        options: { cutout: '55%', onHover: cursor, onClick: (e, els) => { if (els.length) { const v = NV[els[0].index]; s.nivel = s.nivel === v ? '' : v; render(); } }, plugins: { legend: { display: true, position: 'bottom' }, centro: { texto: String(sum(cn)), sub: 'distritos', tam: 20 } } } });
      lectura('d-nivel', `${cn[0]} muy alto, ${cn[1]} alto y ${cn[2]} medio.`);
      grafico('d-sc', { type: 'scatter', data: { datasets: [{ data: DIST.map(x => ({ x: x.m5_50km, y: +(x.P_m5_1a * 100).toFixed(1), k: x.clave, n: x.distrito })), backgroundColor: DIST.map(x => x.clave === d.clave ? COL.sel : s.comp.includes(x.clave) ? COL.naval : tenue('#23507F', vis.has(x.clave))), pointRadius: DIST.map(x => x.clave === d.clave ? 7 : 4), borderColor: DIST.map(x => x.clave === d.clave ? COL.tinta : 'transparent') }] },
        options: { onHover: cursor, onClick: (e, els) => { if (els.length) elegirDist(DIST[els[0].index].clave, multiEv(e)); }, scales: { x: { grid, title: { display: true, text: 'M ≥ 5.0 registrados a ≤ 50 km' } }, y: { grid, title: { display: true, text: 'Prob. anual (%)' } } }, plugins: { tooltip: { callbacks: { label: c => `${c.raw.n}: ${c.raw.x} sismos · ${c.raw.y}%` } } } } });
      lectura('d-sc', 'a más sismos cercanos en el pasado, mayor probabilidad estimada.');
      // Tabla
      const o = P_DIST.orden, val = (x, c) => c === 'P' ? campoP(x) : c === 'npub' ? nPub(x.clave) : x[c];
      const filas = [...visibles].sort((a, b) => (val(a, o.col) > val(b, o.col) ? 1 : -1) * o.dir);
      const th = (c, t, num) => `<th class="${num ? 'num' : ''}"><button type="button" data-col="${c}">${t}${o.col === c ? (o.dir < 0 ? ' ▼' : ' ▲') : ''}</button></th>`;
      $('#h-d-tabla').innerHTML = `<table class="tabla"><thead><tr><th class="num">N.°</th>${th('distrito', 'Distrito')}${th('ugel', 'UGEL / DRE')}${th('P', etqMet(), 1)}${th('P_m5_1a', '1 año', 1)}${th('P_m5_5a', '5 años', 1)}${th('P_m5_10a', '10 años', 1)}${th('P_m6_10a', 'M≥6 · 10 a.', 1)}${th('m5_50km', 'M≥5 a ≤50 km', 1)}${th('npub', 'Colegios públicos', 1)}${th('nivel', 'Nivel')}</tr></thead><tbody>` +
        filas.map(x => `<tr class="click ${x.clave === d.clave ? 'sel' : ''}" data-clave="${x.clave}"><td class="num">${puesto(x)}</td><td><b>${esc(x.distrito)}</b></td><td>${esc(x.ugel)}</td><td class="num"><span class="barrita" style="width:${campoP(x) * 60}px"></span>${pct(campoP(x))}</td><td class="num">${pct(x.P_m5_1a)}</td><td class="num">${pct(x.P_m5_5a)}</td><td class="num">${pct(x.P_m5_10a)}</td><td class="num">${pct(x.P_m6_10a)}</td><td class="num">${x.m5_50km}</td><td class="num">${colsDe[x.clave] ? nPub(x.clave) : '—'}</td><td><span class="nivel nivel-${x.nivel.toLowerCase().replace(' ', '-')}">${x.nivel}</span></td></tr>`).join('') + '</tbody></table>';
      const txt = `<b>${esc(d.distrito)}</b> (${esc(d.ugel)}) tiene <b>${pct(d.P_m5_1a)}</b> de probabilidad de un sismo M ≥ 5.0 a ≤ 50 km en el próximo año, <b>${pct(d.P_m5_5a)}</b> en 5 años y ${pct(d.P_m5_10a)} en 10; la de un sismo fuerte (M ≥ 6.0) en 10 años es ${pct(d.P_m6_10a)}. Ocupa el puesto <b>${puesto(d)} de 50</b> (nivel ${d.nivel.toLowerCase()})${colsDe[d.clave] ? ` y tiene <b>${nPub(d.clave)} colegios públicos</b> de educación básica según el padrón del Minedu` : ''}${comps.length ? `; frente a ${comps.map(c => `${esc(c.distrito)} (${pct(c.P_m5_1a)})`).join(' y ')}, la diferencia es de pocos puntos porque los radios de 50 km se superponen` : ''}. En Lima y el Callao la probabilidad anual va de ${pct(pMin)} a ${pct(pMax)}: ningún distrito está libre de peligro.`;
      const recs = [d.nivel === 'Muy alto' ? `Incluir a ${esc(d.distrito)} en el primer grupo del piloto de 60 días.` : `Programar simulacros trimestrales por turno en las IIEE de ${esc(d.distrito)}.`, 'Usar la probabilidad a 5 años para sustentar el presupuesto de preparación (PP 0068).', 'Combinar esta probabilidad con la vulnerabilidad del local (Minedu) para decidir reforzamientos.'];
      $('#h-d-narr').innerHTML = `<p>${txt}</p><ul>${recs.map(x => `<li>${x}</li>`).join('')}</ul>`;
      INF.distritos = { titulo: 'Probabilidad por distrito', subtitulo: d.distrito, params: [['Distrito', `${d.distrito} (${d.ugel})`], ['Comparado con', comps.map(c => c.distrito).join(', ') || 'Ninguno'], ['Métrica del mapa', etqMet()], ['Filtro UGEL / nivel', `${s.ugel || 'Todas'} / ${s.nivel || 'Todos'}`]], kpis: K,
        conclusion: { titulo: 'Conclusión de la consulta', texto: texto(txt), recs: recs.map(texto) },
        graficos: [{ id: 'd-mapa', canvas: () => dibujarMapa(canvasTmp(), { w: 560, h: 620, color: x => x && vis.has(x.clave) ? rampa(campoP(x), lo, hi) : '#D2D0CE', min: lo, max: hi, titulo: etqMet(), resaltar: new Set([d.clave]), colorRes: COL.tinta, comp: new Set(s.comp), etiquetas: [d, ...comps].map(x => ({ lat: x.lat, lon: x.lon, texto: x.distrito })) }) }, 'd-horiz', 'd-comp', 'd-ugel', 'd-nivel', 'd-sc', { id: 'd-rank', ancho: 'completo' }],
        tablas: [{ titulo: 'Probabilidad de sismo por distrito', cab: ['N.°', 'Distrito', 'UGEL / DRE', '1 año', '5 años', '10 años', 'M>=6 10 a.', 'Nivel'], anchos: [10, 40, 50, 16, 16, 16, 18, 16], filas: [...visibles].sort((a, b) => b.P_m5_1a - a.P_m5_1a).map(x => [puesto(x), x.distrito, x.ugel, pct(x.P_m5_1a), pct(x.P_m5_5a), pct(x.P_m5_10a), pct(x.P_m6_10a), x.nivel]) }],
        csv: { nombre: 'probabilidad_distritos', cab: ['puesto', 'distrito', 'ugel', 'lambda_m5', 'P_1_anio', 'P_5_anios', 'P_10_anios', 'P_M6_10_anios', 'sismos_50km', 'm5_50km', 'nivel'], filas: [...visibles].sort((a, b) => b.P_m5_1a - a.P_m5_1a).map(x => [puesto(x), x.distrito, x.ugel, x.lambda_m5, x.P_m5_1a, x.P_m5_5a, x.P_m5_10a, x.P_m6_10a, x.sismos_50km, x.m5_50km, x.nivel]) } };
    },
  };

  // ============================================================
  //  PÁGINA 5 · PRONÓSTICO Y MODELOS
  // ============================================================
  const P_MOD = {
    titulo: 'Pronóstico y modelos', grupo: 'Predicción', icono: 'modelo', oe: 'OE4', pista: 'Mueva los deslizadores de la calculadora; clic en un modelo para resaltarlo en la ficha técnica.',
    html: () => ['k1', 'k2', 'k3', 'k4', 'k5', 'k6'].map(k => tile({ id: 'p-' + k, tipo: 'kpi', w: 2, h: 2 })).join('') +
      tile({ id: 'p-pron', tipo: 'chart', w: 8, h: 8, t: 'Sismos M ≥ 5.0 por año y pronóstico 2027–2036', s: 'Zona de modelamiento · bandas: intervalos 80 % y 95 % (binomial negativa)', info: 'El modelo seleccionado (Poisson homogéneo) espera 5.3 sismos M ≥ 5.0 por año.' }) +
      tile({ id: 'p-calc', tipo: 'html', w: 4, h: 8, t: 'Calculadora: ¿cada cuánto un sismo de magnitud ≥ M?', info: 'Usa la tasa de la zona (5.35 sismos M ≥ 5.0 por año) y la ley de Gutenberg-Richter (b = 1.16) para estimar la tasa de magnitudes mayores, y Poisson para la probabilidad en T años.',
        cuerpo: `<div class="slicer" style="padding:0;gap:8px;display:grid"><div><div class="sl-t">Magnitud M<span id="pc-mv">6.0</span></div><input class="simple" type="range" id="pc-m" min="5" max="8" step="0.1" value="6"></div>
        <div><div class="sl-t">Horizonte T (años)<span id="pc-tv">10</span></div><input class="simple" type="range" id="pc-t" min="1" max="50" step="1" value="10"></div><div id="pc-out"></div></div>` }) +
      tile({ id: 'p-mod', tipo: 'chart', w: 4, h: 7, t: 'Comparación de modelos temporales', s: 'Validación 2001–2025 · menor = mejor · clic para resaltar', info: 'MAE: error absoluto medio. Desviación de Poisson: error para conteos. Se eligió la menor desviación.' }) +
      tile({ id: 'p-brier', tipo: 'chart', w: 4, h: 7, t: 'Validación del modelo distrital (2011–2025)', s: 'Brier (barras) y calibración (puntos)', info: 'Brier: error de una probabilidad (0 = perfecto). El modelo elegido pronosticó 35.1 % y ocurrió 35.1 %.' }) +
      tile({ id: 'p-gr', tipo: 'chart', w: 4, h: 7, t: 'Gutenberg-Richter (escala log)', s: 'Punto amarillo: magnitud de la calculadora', info: 'N.° de sismos con magnitud ≥ M. La recta ajustada tiene b ≈ 1.16.' }) +
      tile({ id: 'p-sil', tipo: 'chart', w: 3, h: 6, t: 'Selección de k (K-means)', s: 'Coeficiente de silueta', info: 'El máximo (k = 3) define las zonas sismogénicas.' }) +
      tile({ id: 'p-zon', tipo: 'chart', w: 3, h: 6, t: 'Zonas sismogénicas', s: 'Profundidad media', info: 'Interfaces marinas someras; intraplaca continental profunda.' }) +
      tile({ id: 'p-ficha', tipo: 'html', w: 6, h: 6, t: 'Ficha técnica de los modelos', info: 'Datos de entrenamiento, validación, resultado y decisión de despliegue.' }) +
      tile({ id: 'p-narr', tipo: 'narr', w: 12, h: 3, t: 'Narrativa inteligente' }),
    init() {
      const s = ST.modelos;
      $('#pc-m').addEventListener('input', e => { s.mCalc = +e.target.value; render(); });
      $('#pc-t').addEventListener('input', e => { s.tCalc = +e.target.value; render(); });
    },
    reset() { Object.assign(ST.modelos, { mCalc: 6.0, tCalc: 10, modelo: '' }); },
    chips() { const s = ST.modelos, c = []; if (s.modelo) c.push({ t: 'Modelo: ' + s.modelo, quitar: () => { s.modelo = ''; } }); if (s.mCalc !== 6 || s.tCalc !== 10) c.push({ t: `Calculadora: M ≥ ${s.mCalc.toFixed(1)} en ${s.tCalc} años`, quitar: () => { s.mCalc = 6; s.tCalc = 10; } }); return c; },
    render() {
      const s = ST.modelos, cm = M.comparacion_modelos;
      const K = [kpi('p-k1', 'Ganancia del modelo espacial', `${fmt2(M.ganancia_nats)} nats`, 'por sismo, datos no vistos', COL.verde), kpi('p-k2', 'Brier modelo distrital', M.brier_modelo.toFixed(3), `línea base ${M.brier_base.toFixed(3)}`, COL.verde, 'down'),
        kpi('p-k3', 'Calibración 2011–2025', '35.1 %', '= 35.1 % observado', COL.naval), kpi('p-k4', 'M ≥ 5.0 esperados', `${fmt1(M.lambda_m5_zona)}/año`, '2027–2036, zona', COL.naval3),
        kpi('p-k5', 'P(≥ 1 sismo M ≥ 5.0)', pct(PR[0].P_al_menos_1), 'cada año, zona', COL.rojo), kpi('p-k6', 'Valor b', `${fmt2(M.b)} ± ${fmt2(M.b_err)}`, '1 M≥6 por cada 14 M≥5', COL.ambar)];
      $('#pc-m').value = s.mCalc; $('#pc-t').value = s.tCalc; $('#pc-mv').textContent = s.mCalc.toFixed(1); $('#pc-tv').textContent = s.tCalc;
      const tasa = M.lambda_m5_zona * Math.pow(10, -M.b * (s.mCalc - 5)), ret = 1 / tasa, pT = 1 - Math.exp(-tasa * s.tCalc);
      $('#pc-out').innerHTML = `<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
        <div class="tile kpi" style="--ac:${COL.naval};box-shadow:none;background:#FAF9F8"><div class="n">Tasa anual</div><div class="v">${tasa >= 1 ? fmt1(tasa) : fmt2(tasa)}</div><div class="d">sismos M ≥ ${s.mCalc.toFixed(1)} por año</div></div>
        <div class="tile kpi" style="--ac:${COL.ambar};box-shadow:none;background:#FAF9F8"><div class="n">Periodo de retorno</div><div class="v">${ret < 1 ? '< 1' : ret < 10 ? fmt1(ret) : fmtN(ret)} años</div><div class="d">intervalo medio entre eventos</div></div>
        <div class="tile kpi" style="--ac:${COL.rojo};box-shadow:none;background:#FAF9F8;grid-column:span 2"><div class="n">Probabilidad de al menos uno en ${s.tCalc} años (zona de Lima)</div><div class="v">${pct(pT, 1)}</div><div class="d">Poisson con la tasa de Gutenberg-Richter; no predice fechas</div></div></div>`;
      lectura('p-calc', `M ≥ ${s.mCalc.toFixed(1)}: ${fmt2(tasa)} por año, retorno de ${fmt1(ret)} años, ${pct(pT, 1)} en ${s.tCalc} años.`);
      const anios = [...SA.map(r => r.anio), 2026, ...PR.map(r => r.anio)], obs = [...SA.map(r => r.m5), null, ...PR.map(() => null)], pad = a => [...SA.map(() => null), null, ...a], mH = media(SA.map(r => r.m5));
      grafico('p-pron', { data: { labels: anios, datasets: [{ type: 'bar', label: 'Observado', data: obs, backgroundColor: COL.azulC, borderRadius: 1 },
        { type: 'line', label: '95 % inf', data: pad(PR.map(r => r.p025)), borderWidth: 0, pointRadius: 0, fill: false }, { type: 'line', label: 'Intervalo 95 %', data: pad(PR.map(r => r.p975)), borderWidth: 0, pointRadius: 0, fill: '-1', backgroundColor: 'rgba(232,116,59,.15)' },
        { type: 'line', label: '80 % inf', data: pad(PR.map(r => r.p10)), borderWidth: 0, pointRadius: 0, fill: false }, { type: 'line', label: 'Intervalo 80 %', data: pad(PR.map(r => r.p90)), borderWidth: 0, pointRadius: 0, fill: '-1', backgroundColor: 'rgba(232,116,59,.34)' },
        { type: 'line', label: 'Pronóstico', data: pad(PR.map(r => r.esperado)), borderColor: COL.naranja, borderWidth: 3, pointRadius: 0 }, { type: 'line', label: 'Media histórica', data: anios.map(() => +mH.toFixed(2)), borderColor: COL.tinta, borderDash: [4, 3], borderWidth: 1, pointRadius: 0 }] },
        options: { interaction: { mode: 'index', intersect: false }, scales: { y: { beginAtZero: true, grid }, x: { grid: sinGrid, ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 16 } } }, plugins: { legend: { display: true, position: 'top', align: 'end', labels: { filter: i => !i.text.includes('inf') } } } } });
      lectura('p-pron', `promedio histórico ${fmt1(mH)}/año; para 2027–2036 se esperan ${fmt1(PR[0].esperado)} por año, entre ${PR[0].p10} y ${PR[0].p90} en 8 de cada 10 años.`);
      grafico('p-mod', { type: 'bar', data: { labels: cm.map(r => r.modelo.replace(' (media histórica)', '').replace(' (tendencia)', '').replace(' (rezagos)', '')), datasets: [
        { label: 'Desviación de Poisson', data: cm.map(r => r['Desviación de Poisson']), backgroundColor: cm.map(r => r.modelo === s.modelo ? COL.sel : r.modelo === M.modelo_temporal ? COL.verde : COL.naval3), borderRadius: 2 },
        { label: 'MAE', data: cm.map(r => r.MAE), backgroundColor: cm.map(r => r.modelo === s.modelo ? '#F7DD6B' : COL.gris), borderRadius: 2 }] },
        options: { indexAxis: 'y', onHover: cursor, onClick: (e, els) => { if (els.length) { const mo = cm[els[0].index].modelo; s.modelo = s.modelo === mo ? '' : mo; render(); } }, scales: { x: { beginAtZero: true, grid, grace: '14%' }, y: { grid: sinGrid } }, plugins: { legend: { display: true, position: 'bottom' }, etiquetas: { mostrar: true, formato: v => v.toFixed(2) } } } });
      lectura('p-mod', `gana el Poisson homogéneo (${cm[0]['Desviación de Poisson'].toFixed(2)}); el Random Forest no superó a los simples.`);
      const vb = X.validacion || [];
      grafico('p-brier', { data: { labels: vb.map(v => v.modelo.replace(' (seleccionado)', '').replace(' (frecuencia histórica)', '')), datasets: [
        { type: 'bar', label: 'Brier', data: vb.map(v => v.brier), backgroundColor: vb.map((v, i) => i === 0 ? COL.verde : COL.naval3), borderRadius: 2, yAxisID: 'y', order: 2, maxBarThickness: 46 },
        { type: 'line', label: 'Prob. media (%)', data: vb.map(v => +(v.p_media * 100).toFixed(1)), borderColor: COL.naranja, backgroundColor: COL.naranja, pointRadius: 5, showLine: false, yAxisID: 'y1', order: 1 },
        { type: 'line', label: 'Observado (35.1 %)', data: vb.map(v => +(v.obs * 100).toFixed(1)), borderColor: COL.rojo, borderDash: [4, 3], pointRadius: 0, yAxisID: 'y1', order: 1 }] },
        options: { scales: { y: { min: .2, max: .27, grid }, y1: { position: 'right', min: 0, max: 80, grid: sinGrid, ticks: { callback: v => v + '%' } }, x: { grid: sinGrid, ticks: { font: { size: 10 } } } }, plugins: { legend: { display: true, position: 'bottom' }, etiquetas: { mostrar: true, solo: 0, formato: v => v.toFixed(3) } } } });
      lectura('p-brier', `Brier ${M.brier_modelo.toFixed(3)} frente a ${M.brier_base.toFixed(3)} de la línea base.`);
      const gr = X.gr || [], n5 = (gr.find(g => Math.abs(g.m - 5) < 1e-6) || {}).n || 340, aGR = Math.log10(n5) + M.b * 5;
      grafico('p-gr', { type: 'scatter', data: { datasets: [{ label: 'Observado (N ≥ M)', data: gr.map(g => ({ x: g.m, y: g.n })), backgroundColor: gr.map(g => g.m >= 5 ? COL.naval : COL.gris), pointRadius: 3.5 },
        { label: `Ajuste b = ${fmt2(M.b)}`, type: 'line', data: [5, 5.5, 6, 6.5, 7, 7.5, 8].map(m => ({ x: m, y: Math.pow(10, aGR - M.b * m) })), borderColor: COL.rojo, borderWidth: 2, pointRadius: 0 },
        { label: `M = ${s.mCalc.toFixed(1)}`, data: [{ x: s.mCalc, y: Math.pow(10, aGR - M.b * s.mCalc) }], backgroundColor: COL.sel, borderColor: COL.tinta, borderWidth: 1.5, pointRadius: 7 }] },
        options: { scales: { x: { type: 'linear', min: 4.4, max: 8.1, grid }, y: { type: 'logarithmic', min: .1, grid, ticks: { callback: v => [1, 10, 100, 1000].includes(v) ? fmtN(v) : '' } } }, plugins: { legend: { display: true, position: 'bottom' }, lineaRef: { eje: 'x', valor: 5, texto: 'Mc', color: COL.tinta, arriba: true } } } });
      lectura('p-gr', `cada unidad de magnitud hay unas ${Math.round(Math.pow(10, M.b))} veces menos sismos.`);
      const sl = X.silueta || [];
      grafico('p-sil', { type: 'bar', data: { labels: sl.map(x => 'k=' + x.k), datasets: [{ data: sl.map(x => x.s), backgroundColor: sl.map(x => x.k === M.kmeans_k ? COL.verde : COL.naval3), borderRadius: 2 }] }, options: { scales: { y: { beginAtZero: true, max: .55, grid }, x: { grid: sinGrid } }, plugins: { etiquetas: { mostrar: true, formato: v => v.toFixed(2) } } } });
      lectura('p-sil', `máxima con k = ${M.kmeans_k}.`);
      const zs = X.zonas || [];
      grafico('p-zon', { type: 'bar', data: { labels: zs.map(z => z.nombre.replace(' continental norte', ' cont.').replace('Interfaz marina', 'Interfaz')), datasets: [{ data: zs.map(z => z.prof_media), backgroundColor: zs.map(z => COL.zonas[z.nombre] || COL.gris), borderRadius: 2 }] },
        options: { scales: { y: { beginAtZero: true, grid }, x: { grid: sinGrid, ticks: { font: { size: 10 } } } }, plugins: { etiquetas: { mostrar: true, formato: v => Math.round(v) + ' km' }, tooltip: { callbacks: { afterLabel: c => `${zs[c.dataIndex].sismos} sismos · ${zs[c.dataIndex].m5} M ≥ 5.0` } } } } });
      lectura('p-zon', 'interfaces ~45 km; intraplaca ~92 km.');
      const ficha = [['M1 · Densidad espacial (KDE)', 'No supervisado', `Epicentros M ≥ 4.5, 1963–2010 (n = ${fmtN(X.n_train || 1257)})`, `2011–2026 (n = ${X.n_test || 470})`, `Ganancia ${fmt2(M.ganancia_nats)} nats; ancho ${M.kde_bandwidth_km} km`, 'Desplegado', ''],
        ...cm.map(r => [`M2 · ${r.modelo}`, r.modelo.includes('Random') ? 'Supervisado (ensamble)' : r.modelo.includes('Regresión') ? 'Supervisado (GLM)' : r.modelo.includes('móvil') ? 'Línea base' : 'Estadístico', 'Conteos anuales M ≥ 5.0', 'Origen móvil 2001–2025', `Desv. ${r['Desviación de Poisson'].toFixed(2)} · MAE ${r.MAE.toFixed(2)}`, r.modelo === M.modelo_temporal ? 'Seleccionado' : 'Descartado', r.modelo]),
        ['M3 · K-means', 'No supervisado', 'Lat., lon. y profundidad estandarizadas', 'Silueta', `k = ${M.kmeans_k}; silueta 0.441`, 'Interpretación', ''],
        ['Combinado distrital', 'Híbrido', `Tasa zona × KDE ≤ 50 km; BN k = ${fmt2(M.k_distrito)}`, 'Año a año 2011–2025', `Brier ${M.brier_modelo.toFixed(3)} vs ${M.brier_base.toFixed(3)}`, 'Desplegado', '']];
      $('#h-p-ficha').innerHTML = `<table class="tabla"><thead><tr><th>Modelo</th><th>Tipo</th><th>Entrenamiento</th><th>Validación</th><th>Resultado</th><th>Decisión</th></tr></thead><tbody>${ficha.map(f => `<tr class="${f[6] && f[6] === s.modelo ? 'sel' : ''}">${f.slice(0, 6).map((c, i) => `<td>${i === 0 ? '<b>' + esc(c) + '</b>' : esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
      const txt = `Los modelos de <i>machine learning</i> superaron a sus líneas base con datos no vistos: el KDE ganó <b>${fmt2(M.ganancia_nats)} nats por sismo</b> y el modelo distrital obtuvo un Brier de <b>${M.brier_modelo.toFixed(3)}</b> frente a ${M.brier_base.toFixed(3)}, con calibración exacta (35.1 % pronosticado y observado). Para el conteo anual ganó el Poisson homogéneo: con 63 años de datos, el Random Forest no mejora. Para 2027–2036 se esperan <b>${fmt1(PR[0].esperado)} sismos M ≥ 5.0 por año</b> en la zona, con ${pct(PR[0].P_al_menos_1)} de probabilidad de al menos uno cada año. Según la calculadora, un sismo M ≥ ${s.mCalc.toFixed(1)} tiene un periodo de retorno de ${fmt1(ret)} años y ${pct(pT, 1)} de probabilidad en ${s.tCalc} años.`;
      $('#h-p-narr').innerHTML = `<p>${txt}</p>`;
      INF.modelos = { titulo: 'Pronóstico y modelos', params: [['Zona de modelamiento', '10.8°–13.6° S y 75.8°–78.6° O'], ['Entrenamiento / prueba espacial', '1963–2010 / 2011–2026'], ['Validación temporal', 'Origen móvil 2001–2025'], ['Calculadora', `M >= ${s.mCalc.toFixed(1)} en ${s.tCalc} años`]], kpis: K,
        conclusion: { titulo: 'Conclusión de la consulta', texto: texto(txt), recs: ['Comunicar los resultados como probabilidades de largo plazo, nunca como predicción de fecha.', 'Reentrenar cada mes y tras cada sismo M >= 5.0 con el catálogo del IGP.', 'En futuras versiones, aplicar desagrupamiento y modelos ETAS para réplicas.'] },
        graficos: [{ id: 'p-pron', ancho: 'completo' }, 'p-mod', 'p-brier', 'p-gr', 'p-sil', 'p-zon'],
        tablas: [{ titulo: 'Ficha técnica de los modelos', cab: ['Modelo', 'Tipo', 'Validación', 'Resultado', 'Decisión'], anchos: [46, 28, 30, 50, 24], filas: ficha.map(f => [f[0], f[1], f[3], f[4], f[5]]) },
          { titulo: 'Pronóstico anual 2027–2036', cab: ['Año', 'Esperado', 'Intervalo 80 %', 'Intervalo 95 %', 'P(>= 1)'], anchos: [24, 30, 40, 40, 40], filas: PR.map(r => [r.anio, fmt2(r.esperado), `${r.p10}–${r.p90}`, `${r.p025}–${r.p975}`, pct(r.P_al_menos_1, 1)]) }],
        csv: { nombre: 'serie_y_pronostico', cab: ['anio', 'tipo', 'sismos_m5', 'esperado', 'p10', 'p90', 'p2_5', 'p97_5', 'prob_al_menos_1'], filas: [...SA.map(r => [r.anio, 'Observado', r.m5, '', '', '', '', '', '']), ...PR.map(r => [r.anio, 'Pronóstico', '', r.esperado, r.p10, r.p90, r.p025, r.p975, r.P_al_menos_1])] } };
    },
  };

  // ============================================================
  //  PÁGINA 6 · MI COLEGIO (reporte por colegio específico, padrón Minedu – ESCALE)
  // ============================================================
  const claveCheq = () => 'sismoescuela:chequeo:' + (ST.colegio.cole || ST.colegio.clave);
  const respuestas = () => { const r = {}; PREG.forEach(([k]) => { const x = document.querySelector(`input[name="q-${k}"]:checked`); if (x) r[k] = +x.value; }); return r; };
  const etqCol = c => `${c.nombre} — ${c.cods.split('|')[0]} (${porClave[c.clave] ? porClave[c.clave].distrito : c.clave})`;
  let capaCol = null, mapaEtq = new Map();
  function elegirColegio(id) {
    const c = colPorId[id]; if (!c) return;
    fijarDistrito(c.clave); ST.colegio.cole = id; ST.colegio.clave = c.clave;
    if (ST.colegio.ugel && ST.colegio.ugel !== porClave[c.clave].ugel) ST.colegio.ugel = '';
  }
  const P_COL = {
    titulo: 'Mi colegio', grupo: 'Decisión', icono: 'colegio', oe: 'OE5·OE6', pista: 'Busque su colegio por nombre o código modular, o haga clic en un punto del mapa; luego responda la autoevaluación.',
    html: () => tile({ id: 'c-s-u', tipo: 'slicer', w: 2, h: 2, t: 'UGEL / DRE', cuerpo: `<select id="c-ugel"><option value="">Todas</option>${ugeles.map(u => `<option>${esc(u)}</option>`).join('')}</select>` }) +
      tile({ id: 'c-s-d', tipo: 'slicer', w: 2, h: 2, t: 'Distrito', cuerpo: '<select id="c-dist"></select>' }) +
      tile({ id: 'c-s-c', tipo: 'slicer', w: 4, h: 2, t: 'Colegio (padrón Minedu – ESCALE)', cuerpo: '<input type="search" id="c-buscar" list="dl-col" autocomplete="off" placeholder="Escriba el nombre o el código modular…"><datalist id="dl-col"></datalist>' }) +
      tile({ id: 'c-s-g', tipo: 'slicer', w: 2, h: 2, t: 'Gestión', cuerpo: botones('c-gest', [['todos', 'Todos'], ['pub', 'Públicos'], ['priv', 'Privados']], 'todos') }) +
      tile({ id: 'c-s-r', tipo: 'slicer', w: 2, h: 2, t: 'Radio de análisis', cuerpo: '<input class="simple" type="range" id="c-radio" min="10" max="100" step="5" value="50">' }) +
      tile({ id: 'c-ficha', tipo: 'html', w: 3, h: 6, t: 'Ficha del colegio', info: 'Datos del padrón de instituciones educativas del Minedu (ESCALE): códigos modulares, niveles, gestión, dirección y ubicación del local.' }) +
      tile({ id: 'c-gauge', tipo: 'chart', w: 3, h: 6, t: 'Probabilidad anual (M ≥ 5.0)', s: 'Sismo a ≤ 50 km del local', info: 'El mismo modelo combinado de los distritos (KDE + binomial negativa) evaluado en la ubicación exacta del local. La marca gris es el promedio de Lima y el Callao.' }) +
      tile({ id: 'c-mapa', tipo: 'leaflet', w: 6, h: 12, t: 'Mapa del entorno', s: 'Verde: colegios públicos · gris: privados · amarillo: colegio elegido · clic en un punto para elegirlo', info: 'Colegios del padrón dentro del radio de análisis y sismos M ≥ 4.5 (azul: superficial, naranja: intermedio).' }) +
      tile({ id: 'c-cifras', tipo: 'html', w: 3, h: 6, t: 'Sismicidad del entorno', info: 'Sismos con epicentro dentro del radio elegido, medido desde el local (o el centro del distrito si no eligió colegio).' }) +
      tile({ id: 'c-horiz', tipo: 'chart', w: 3, h: 6, t: 'Probabilidad acumulada en el tiempo', s: 'Local frente al promedio', info: 'Binomial negativa del modelo de 1 a 10 años.' }) +
      tile({ id: 'c-cheq', tipo: 'html', w: 5, h: 11, t: 'Autoevaluación de preparación', s: 'Sí · En proceso · No (se guarda en este navegador, por colegio)', info: 'Diez preguntas para el CGCO y la brigada. El puntaje se combina con el peligro para fijar la prioridad.' }) +
      tile({ id: 'c-radar', tipo: 'chart', w: 4, h: 11, t: 'Perfil de preparación', info: '0 = No, 1 = En proceso, 2 = Sí. La línea gris es la meta.' }) +
      tile({ id: 'c-matriz', tipo: 'html', w: 3, h: 5, t: 'Prioridad de acción', s: 'Peligro × preparación', info: 'La celda con borde negro es la situación del colegio.' }) +
      tile({ id: 'c-pje', tipo: 'kpi', w: 3, h: 2 }) +
      tile({ id: 'c-dec', tipo: 'chart', w: 3, h: 4, t: 'Sismos en el radio por década', info: 'Total M ≥ 4.5 y M ≥ 5.0.' }) +
      tile({ id: 'c-acc', tipo: 'html', w: 6, h: 7, t: 'Acciones recomendadas en orden de prioridad', info: 'Primero las respuestas «No» (urgentes), luego «En proceso».' }) +
      tile({ id: 'c-ult', tipo: 'html', w: 3, h: 7, t: 'Últimos sismos M ≥ 4.5 en el radio' }) +
      tile({ id: 'c-narr', tipo: 'narr', w: 3, h: 7, t: 'Narrativa inteligente' }),
    llenar() {
      const s = ST.colegio, ds = DIST.filter(d => !s.ugel || d.ugel === s.ugel).sort((a, b) => a.distrito.localeCompare(b.distrito, 'es'));
      if (!ds.some(d => d.clave === s.clave)) { s.clave = ds[0].clave; s.cole = ''; }
      $('#c-dist').innerHTML = ds.map(d => `<option value="${d.clave}">${esc(d.distrito)}${colsDe[d.clave] ? ` (${nPub(d.clave)} públicos)` : ' (sin padrón)'}</option>`).join(''); $('#c-dist').value = s.clave;
      const lista = COLS.filter(c => (!s.ugel || (porClave[c.clave] && porClave[c.clave].ugel === s.ugel)) && (s.gest === 'todos' || (s.gest === 'pub') === c.pub));
      mapaEtq = new Map(); lista.forEach(c => mapaEtq.set(etqCol(c), c.id));
      $('#dl-col').innerHTML = lista.sort((a, b) => (b.pub - a.pub) || a.nombre.localeCompare(b.nombre, 'es')).map(c => `<option value="${esc(etqCol(c))}">${c.pub ? 'Pública' : 'Privada'} · ${esc(c.niveles)}</option>`).join('');
    },
    init() {
      const s = ST.colegio;
      $('#c-ugel').value = s.ugel; P_COL.llenar(); $('#c-radio').value = s.radio;
      $('#c-ugel').addEventListener('change', e => { s.ugel = e.target.value; P_COL.llenar(); render(); });
      $('#c-dist').addEventListener('change', e => { fijarDistrito(e.target.value); s.cole = ''; render(); });
      $('#c-buscar').addEventListener('change', e => { const v = e.target.value.trim(); if (!v) { s.cole = ''; render(); return; } const id = mapaEtq.get(v) || (COLS.find(c => c.cods.split('|').includes(v) || c.nombre.toLowerCase() === v.toLowerCase()) || {}).id; if (id) { elegirColegio(id); P_COL.llenar(); render(); } else aviso('No se encontró ese colegio en el padrón. Elíjalo de la lista que aparece al escribir.'); });
      $('#t-c-s-g').addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (b) { s.gest = b.dataset.v; P_COL.llenar(); render(); } });
      $('#c-radio').addEventListener('input', e => { s.radio = +e.target.value; render(); });
      $('#h-c-cheq').innerHTML = `<ol class="cheq">${PREG.map(([k, t]) => `<li><span>${t}</span><span class="seg">${[['2', 'Sí'], ['1', 'Proceso'], ['0', 'No']].map(([v, l]) => `<label><input type="radio" name="q-${k}" value="${v}"><span>${l}</span></label>`).join('')}</span></li>`).join('')}</ol>`;
      $('#h-c-cheq').addEventListener('change', () => { guardar(claveCheq(), respuestas()); render(); });
      const m = leaflet('c-mapa'); capaCol = L.layerGroup().addTo(m);
    },
    reset() { Object.assign(ST.colegio, { ugel: '', clave: 'CHORRILLOS', radio: 50, cole: '', gest: 'todos' }); $('#c-ugel').value = ''; P_COL.llenar(); },
    chips() {
      const s = ST.colegio, c = [{ t: 'Distrito: ' + porClave[s.clave].distrito, quitar: () => { s.clave = 'CHORRILLOS'; s.cole = ''; } }];
      if (s.ugel) c.unshift({ t: 'UGEL: ' + s.ugel, quitar: () => { s.ugel = ''; } });
      if (s.cole && colPorId[s.cole]) c.push({ t: 'Colegio: ' + colPorId[s.cole].nombre, quitar: () => { s.cole = ''; } });
      if (s.gest !== 'todos') c.push({ t: s.gest === 'pub' ? 'Solo públicos' : 'Solo privados', quitar: () => { s.gest = 'todos'; } });
      if (s.radio !== 50) c.push({ t: `Radio: ${s.radio} km`, quitar: () => { s.radio = 50; } });
      return c;
    },
    render() {
      const s = ST.colegio;
      if ($('#c-ugel').value !== s.ugel || $('#c-dist').value !== s.clave) { $('#c-ugel').value = s.ugel; P_COL.llenar(); }
      $('#c-dist').value = s.clave; $('#c-radio').value = s.radio; $('#slv-c-s-r').textContent = s.radio + ' km'; marcarBotones('c-gest', s.gest);
      const d = porClave[s.clave], co = s.cole && colPorId[s.cole] && colPorId[s.cole].clave === s.clave ? colPorId[s.cole] : null; if (!co) s.cole = '';
      $('#c-buscar').value = co ? etqCol(co) : '';
      guardar('sismoescuela:seleccion', s);
      const R = s.radio, ctr = co || d, lam = co ? co.lam : d.lambda_m5, lam6 = lam * Math.pow(10, -M.b);
      const P1 = probT(lam, 1), P5 = probT(lam, 5), P10 = probT(lam, 10), P6 = probT(lam6, 10), nivelC = co ? nivelDe(P1) : d.nivel;
      const cerca = EV.filter(e => hav(ctr.lat, ctr.lon, e.lat, e.lon) <= R).map(e => Object.assign({ dd: hav(ctr.lat, ctr.lon, e.lat, e.lon) }, e));
      const m5 = cerca.filter(e => e.mag >= 5), max = cerca.reduce((a, e) => (!a || e.mag > a.mag ? e : a), null), ult5 = [...m5].sort((a, b) => b.t - a.t)[0], escN = cerca.filter(e => e.esc).length;
      const vecinos = (colsDe[s.clave] ? COLS : []).filter(c => hav(ctr.lat, ctr.lon, c.lat, c.lon) <= R && (s.gest === 'todos' || (s.gest === 'pub') === c.pub));
      const rg = leer(claveCheq(), {}); PREG.forEach(([k]) => $$(`input[name="q-${k}"]`).forEach(i => { i.checked = rg[k] !== undefined && +i.value === rg[k]; }));
      const r = respuestas(), nr = Object.keys(r).length, pje = Math.round(sum(Object.values(r)) / (PREG.length * 2) * 100), prep = nr < PREG.length ? null : pje >= 80 ? 'A' : pje >= 50 ? 'M' : 'B', pri = prep ? PRIOR[nivelC][prep] : null;
      // Ficha
      const gestChip = c => `<span class="nivel" style="background:${c.pub ? '#DFF5E9' : '#EDEBE9'};color:${c.pub ? '#007A3D' : '#605E5C'}">${c.pub ? 'Pública' : 'Privada'} · ${esc(c.dep)}</span>`;
      $('#h-c-ficha').innerHTML = co ? `<div class="ficha"><div class="nombre" style="font-size:15px">${esc(co.nombre)}</div><div>${gestChip(co)}</div>
          <div class="detalle-evento"><b>Niveles:</b> ${esc(co.niveles)}<br><b>Código(s) modular(es):</b> ${esc(co.cods.replace(/\|/g, ', '))}<br><b>Código de local:</b> ${esc(co.cl)}<br><b>Dirección:</b> ${esc(co.dir)}<br><b>Distrito:</b> ${esc(d.distrito)} · <b>${esc(d.ugel)}</b><br><b>Ubicación:</b> ${co.lat.toFixed(4)}, ${co.lon.toFixed(4)}</div>
          <div class="aviso-mini">Probabilidad anual en el local: <b>${pct(P1, 1)}</b> · promedio del distrito: ${pct(d.P_m5_1a, 1)}</div></div>`
        : `<div class="ficha"><div class="nombre" style="font-size:15px">Todo el distrito de ${esc(d.distrito)}</div>${colsDe[s.clave] ? `<div class="detalle-evento">El padrón registra <b>${nPub(s.clave)}</b> colegios públicos y <b>${colsDe[s.clave].length - nPub(s.clave)}</b> privados de educación básica en el distrito.</div><div class="aviso-mini">Escriba el nombre o el código modular de su colegio arriba, o haga clic en un punto verde del mapa, para obtener el reporte de su local.</div>` : '<div class="detalle-evento">El padrón cargado (Minedu – ESCALE) solo incluye la provincia de Lima; para los distritos del Callao el reporte se calcula para el distrito.</div>'}</div>`;
      lectura('c-ficha', co ? `${esc(co.nombre)} (${co.pub ? 'pública' : 'privada'}).` : `sin colegio elegido: se muestra el distrito.`);
      grafico('c-gauge', { type: 'doughnut', data: { labels: ['Probabilidad', 'Resto'], datasets: [{ data: [P1, 1 - P1], backgroundColor: [COL.nivel[nivelC], '#EDEBE9'], borderWidth: 0 }] },
        options: { rotation: -90, circumference: 180, cutout: '68%', plugins: { tooltip: { enabled: false }, centro: { texto: pct(P1).replace(NB, ''), sub: `Peligro ${nivelC.toLowerCase()} · prom. ${pct(PROM.p1)}`, semi: true, min: '0%', max: '100%', tam: 28 } }, layout: { padding: { top: 6, bottom: 4 } } } });
      lectura('c-gauge', `${pct(P1)} en 1 año; ${pct(P5)} en 5 años${co ? ' (ubicación exacta del local)' : ''}.`);
      const cifra = (n, v, sub) => `<div><div class="aviso-mini">${n}</div><div style="font-size:20px;font-weight:780">${v}</div><div class="aviso-mini">${sub}</div></div>`;
      $('#h-c-cifras').innerHTML = `<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px 10px">${cifra(`Sismos a ≤ ${R} km`, fmtN(cerca.length), 'desde 1963')}${cifra('Magnitud ≥ 5.0', fmtN(m5.length), fmt1(m5.length / (ANIO_FIN - 1963)) + ' por año')}${cifra('Magnitud máxima', max ? fmt1(max.mag) : '—', max ? `${fechaCorta(max.fecha)} · ${fmt1(max.dd)} km` : '')}${cifra('Último M ≥ 5.0', ult5 ? fechaCorta(ult5.fecha) : '—', ult5 ? `M ${fmt1(ult5.mag)} a ${fmt1(ult5.dd)} km` : '')}${cifra('En horario escolar', cerca.length ? pct(escN / cerca.length, 0) : '—', escN + ' con clases')}${cifra('Colegios en el radio', fmtN(vecinos.filter(c => c.pub).length) + ' / ' + fmtN(vecinos.filter(c => !c.pub).length), 'públicos / privados')}</div>`;
      lectura('c-cifras', `${cerca.length} sismos a ≤ ${R} km del ${co ? 'local' : 'distrito'}.`);
      // Mapa: radio, sismos y colegios (públicos llamativos, privados discretos)
      const mp = LM['c-mapa'], claveCapa = [co ? co.id : d.clave, R, s.gest].join('|'); const f = GEO.features.find(x => x.properties.NOMBDIST === d.clave);
      if (P_COL._capa !== claveCapa) { P_COL._capa = claveCapa; capaCol.clearLayers();
      if (f) L.geoJSON(f, { style: { color: COL.naval3, weight: 1.5, fillOpacity: .06 }, interactive: false }).addTo(capaCol);
      L.circle([ctr.lat, ctr.lon], { radius: R * 1000, color: COL.rojo, weight: 1.5, dashArray: '6 5', fill: false, interactive: false }).addTo(capaCol);
      cerca.filter(e => e.mag >= 4.5).forEach(e => L.circleMarker([e.lat, e.lon], { radius: Math.max(2, (e.mag - 3.5) * 2.6), color: '#fff', weight: .4, fillColor: e.cprof === 'Superficial' ? COL.azul : COL.naranja, fillOpacity: .45 }).bindPopup(`Sismo M ${fmt1(e.mag)} · ${fechaCorta(e.fecha)} · ${fmt1(e.dd)} km`).addTo(capaCol));
      vecinos.filter(c => !c.pub).forEach(c => L.circleMarker([c.lat, c.lon], { radius: 2.6, color: '#fff', weight: .3, fillColor: COL_PRIV, fillOpacity: .55 }).bindTooltip(`${esc(c.nombre)} · privada`).on('click', () => { elegirColegio(c.id); render(); }).addTo(capaCol));
      vecinos.filter(c => c.pub).forEach(c => L.circleMarker([c.lat, c.lon], { radius: 5, color: '#004D26', weight: 1.2, fillColor: COL_PUB, fillOpacity: .95 }).bindTooltip(`<b>${esc(c.nombre)}</b> · pública<br>${esc(c.niveles)}<br>Prob. anual: ${pct(pCol(c), 1)}`).on('click', () => { elegirColegio(c.id); render(); }).addTo(capaCol));
      if (co) L.circleMarker([co.lat, co.lon], { radius: 10, color: COL.tinta, weight: 2.5, fillColor: COL.sel, fillOpacity: 1 }).bindTooltip(`<b>${esc(co.nombre)}</b>`, { permanent: true, direction: 'top', offset: [0, -8] }).addTo(capaCol);
      else L.circleMarker([d.lat, d.lon], { radius: 6, color: '#fff', weight: 2, fillColor: COL.naval, fillOpacity: 1 }).bindTooltip('Centro de ' + esc(d.distrito)).addTo(capaCol); }
      if (P_COL._vista !== (co ? co.id : d.clave) + R) { P_COL._vista = (co ? co.id : d.clave) + R; setTimeout(() => { mp.invalidateSize(); mp.fitBounds(L.latLng(ctr.lat, ctr.lon).toBounds(R * 2000), { padding: [8, 8] }); }, 60); }
      const T = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], lamP = media(DIST.map(x => x.lambda_m5));
      grafico('c-horiz', { type: 'line', data: { labels: T, datasets: [{ label: 'M ≥ 5.0', data: T.map(t => +(probT(lam, t) * 100).toFixed(1)), borderColor: COL.rojo, backgroundColor: 'rgba(194,54,43,.12)', fill: true, tension: .3, pointRadius: 2.5 },
        { label: 'M ≥ 6.0', data: T.map(t => +(probT(lam6, t) * 100).toFixed(1)), borderColor: COL.naval, backgroundColor: 'rgba(14,42,71,.12)', fill: true, tension: .3, pointRadius: 2.5 },
        { label: 'Promedio M ≥ 5.0', data: T.map(t => +(probT(lamP, t) * 100).toFixed(1)), borderColor: COL.gris, borderDash: [4, 3], pointRadius: 0 }] },
        options: { interaction: { mode: 'index', intersect: false }, scales: { y: { min: 0, max: 100, grid, ticks: { callback: v => v + '%' } }, x: { grid: sinGrid, title: { display: true, text: 'Años' } } }, plugins: { legend: { display: true, position: 'bottom' } } } });
      const t50 = T.find(t => probT(lam6, t) >= .5);
      lectura('c-horiz', t50 ? `un sismo M ≥ 6.0 cercano supera el 50 % en ${t50} años.` : `M ≥ 6.0: ${pct(P6)} en 10 años.`);
      grafico('c-radar', { type: 'radar', data: { labels: PREG.map(p => p[3]), datasets: [{ label: 'Situación', data: PREG.map(([k]) => r[k] ?? 0), borderColor: COL.verde, backgroundColor: 'rgba(11,122,71,.22)', pointBackgroundColor: PREG.map(([k]) => r[k] === 2 ? COL.verde : r[k] === 1 ? '#F5B062' : COL.rojo), pointRadius: 4 },
        { label: 'Meta', data: PREG.map(() => 2), borderColor: COL.gris, borderDash: [4, 3], backgroundColor: 'transparent', pointRadius: 0 }] },
        options: { scales: { r: { min: 0, max: 2, ticks: { stepSize: 1, backdropColor: 'transparent', callback: v => ['No', 'Proceso', 'Sí'][v] }, pointLabels: { font: { size: 10 } }, grid: { color: '#E1DFDD' } } }, plugins: { legend: { display: true, position: 'bottom' } } } });
      const faltan = PREG.filter(([k]) => r[k] !== 2).map(p => p[3]);
      lectura('c-radar', nr ? (faltan.length ? 'por reforzar: ' + faltan.slice(0, 4).join(', ').toLowerCase() + (faltan.length > 4 ? '…' : '') : 'todas las áreas cumplen la meta.') : 'responda la autoevaluación.');
      const cls = v => v === 'Alta' ? 'a' : v === 'Media' ? 'm' : 'b';
      $('#h-c-matriz').innerHTML = `<div class="matriz"><div class="cab">Peligro</div><div class="cab">Prep. baja</div><div class="cab">Media</div><div class="cab">Alta</div>${['Muy alto', 'Alto', 'Medio'].map(nv => `<div class="cab">${nv}</div>` + ['B', 'M', 'A'].map(p => `<div class="${cls(PRIOR[nv][p])} ${nv === nivelC && p === prep ? 'actual' : ''}">${PRIOR[nv][p]}</div>`).join('')).join('')}</div>`;
      lectura('c-matriz', pri ? `prioridad ${pri.toLowerCase()} (peligro ${nivelC.toLowerCase()}, preparación ${prep === 'A' ? 'alta' : prep === 'M' ? 'media' : 'baja'}).` : 'complete la autoevaluación para ubicar su celda.');
      const Kp = kpi('c-pje', 'Puntaje de preparación', nr === PREG.length ? `${pje}/100` : `${nr}/10`, nr === PREG.length ? `Prioridad de acción: ${pri.toLowerCase()}` : 'respuestas completadas', pri === 'Alta' ? COL.rojo : pri === 'Media' ? COL.ambar : pri ? COL.verde : COL.gris);
      grafico('c-dec', { type: 'bar', data: { labels: DECS.map(x => x.replace('–26', '')), datasets: [{ label: 'M ≥ 4.5', data: DECS.map(l => cerca.filter(e => e.mag >= 4.5 && decLbl(e.anio) === l).length), backgroundColor: COL.azulC, borderRadius: 2 }, { label: 'M ≥ 5.0', data: DECS.map(l => m5.filter(e => decLbl(e.anio) === l).length), backgroundColor: COL.naval, borderRadius: 2 }] },
        options: { scales: { y: { beginAtZero: true, grid }, x: { grid: sinGrid, ticks: { font: { size: 9 } } } } } });
      lectura('c-dec', `${DECS.filter(l => m5.some(e => decLbl(e.anio) === l)).length} de 7 décadas con M ≥ 5.0 en el radio.`);
      const acc = PREG.filter(([k]) => r[k] !== 2).map(([k, , a]) => ({ a, u: r[k] === 0 ? 0 : r[k] === 1 ? 1 : 2 })).sort((x, y) => x.u - y.u);
      const accT = acc.map(x => `${x.u === 0 ? '<b style="color:var(--rojo)">Urgente.</b> ' : x.u === 1 ? '<b style="color:var(--ambar)">Completar.</b> ' : '<b>Por verificar.</b> '}${x.a}`).concat([`Simulacros en todos los turnos: ${pct(EV.filter(e => e.esc).length / EV.length)} de los sismos del área ocurrió con clases.`]);
      $('#h-c-acc').innerHTML = `<ol class="acciones-l">${accT.map(t => `<li>${t}</li>`).join('')}</ol>`;
      const ult = cerca.filter(e => e.mag >= 4.5).sort((a, b) => b.t - a.t).slice(0, 10);
      $('#h-c-ult').innerHTML = `<table class="tabla"><thead><tr><th>Fecha</th><th class="num">M</th><th class="num">Dist.</th><th>Clases</th></tr></thead><tbody>${ult.map(e => `<tr><td>${fechaCorta(e.fecha)}</td><td class="num"><b>${fmt1(e.mag)}</b></td><td class="num">${fmt1(e.dd)} km</td><td>${e.esc ? 'Sí' : 'No'}</td></tr>`).join('') || '<tr><td colspan="4">Sin sismos</td></tr>'}</tbody></table>`;
      const sujeto = co ? `<b>${esc(co.nombre)}</b> (${co.pub ? 'IE pública' : 'IE privada'}, ${esc(d.distrito)}) está` : `Los colegios de <b>${esc(d.distrito)}</b> están`;
      const txt = `${sujeto} en una zona de peligro <b>${nivelC.toLowerCase()}</b>: ${fmtN(cerca.length)} sismos a ≤ ${R} km desde 1963 (${m5.length} de M ≥ 5.0) y <b>${pct(P1)}</b> de probabilidad de un sismo M ≥ 5.0 a ≤ 50 km el próximo año (<b>${pct(P5)}</b> en 5 años y ${pct(P6)} de un M ≥ 6.0 en 10 años). ${nr === PREG.length ? `Con <b>${pje}/100</b> de preparación, la prioridad de acción es <b>${pri.toLowerCase()}</b>${acc.filter(x => x.u === 0).length ? ` y hay ${acc.filter(x => x.u === 0).length} aspectos urgentes` : ''}.` : `Faltan ${PREG.length - nr} respuestas de la autoevaluación para calcular la prioridad.`}`;
      $('#h-c-narr').innerHTML = `<p>${txt}</p>`;
      const titulo = co ? co.nombre : `Colegios de ${d.distrito}`;
      INF.colegio = { titulo: 'Reporte de mi colegio', subtitulo: co ? `${co.nombre} · ${d.distrito}` : `Colegios de ${d.distrito}`,
        params: [['Institución educativa', co ? co.nombre : '(todo el distrito)'], ...(co ? [['Código(s) modular(es)', co.cods.replace(/\|/g, ', ')], ['Gestión', `${co.pub ? 'Pública' : 'Privada'} – ${co.dep}`], ['Niveles', co.niveles], ['Dirección', co.dir], ['Ubicación', `${co.lat.toFixed(5)}, ${co.lon.toFixed(5)}`]] : []), ['Distrito', d.distrito], ['UGEL / DRE', d.ugel], ['Radio de análisis', R + ' km'], ['Nivel de peligro', `${nivelC}`]],
        kpis: [['Probabilidad en 1 año', pct(P1, 1), co ? 'en la ubicación del local' : 'distrito'], ['En 5 años', pct(P5), ''], ['En 10 años', pct(P10), ''], [`Sismos a <= ${R} km`, fmtN(cerca.length), 'desde 1963'], ['Sismos M >= 5.0', fmtN(m5.length), ''], ['Magnitud máxima', max ? fmt1(max.mag) : '—', max ? fechaCorta(max.fecha) : ''], ['M >= 6.0 en 10 años', pct(P6), ''], ['Colegios en el radio', `${vecinos.filter(c => c.pub).length} públicos`, `${vecinos.filter(c => !c.pub).length} privados`], Kp].map(x => x.map(texto)),
        conclusion: { titulo: `Conclusión del reporte: ${titulo}`, texto: texto(txt) + ' La preparación debe ser continua y cubrir todos los turnos.', recs: accT.slice(0, 4).map(texto) },
        graficos: [{ id: 'c-mapa', titulo: `Entorno de ${titulo} (radio ${R} km)`, canvas: () => { const dl = R / 111.2 * 1.15, dlo = dl / Math.cos(ctr.lat * Math.PI / 180); return dibujarMapa(canvasTmp(), { w: 620, h: 560, bounds: [ctr.lat - dl, ctr.lon - dlo, ctr.lat + dl, ctr.lon + dlo], opacidad: .45, resaltar: new Set([d.clave]), colorRes: COL.naval3, circulo: { lat: ctr.lat, lon: ctr.lon, km: R }, marcador: co ? null : d,
          puntos: [...cerca.filter(e => e.mag >= 4.5).map(e => ({ lat: e.lat, lon: e.lon, r: Math.max(1.8, (e.mag - 3.8) * 2.6), color: e.cprof === 'Superficial' ? '#7FB0EA' : '#F2A67F' })), ...vecinos.filter(c => !c.pub).map(c => ({ lat: c.lat, lon: c.lon, r: 1.6, color: COL_PRIV })), ...vecinos.filter(c => c.pub).map(c => ({ lat: c.lat, lon: c.lon, r: 3.2, color: COL_PUB })), ...(co ? [{ lat: co.lat, lon: co.lon, r: 8, color: COL.sel }] : [])],
          items: [[COL_PUB, 'Colegio público'], [COL_PRIV, 'Colegio privado'], [COL.sel, 'Colegio elegido'], ['#7FB0EA', 'Sismo M>=4.5']] }); } }, 'c-gauge', 'c-horiz', 'c-radar', 'c-dec'],
        tablas: [{ titulo: 'Autoevaluación de preparación', cab: ['N.°', 'Pregunta', 'Respuesta'], anchos: [10, 140, 32], filas: PREG.map(([k, t], i) => [i + 1, t, r[k] === 2 ? 'Sí' : r[k] === 1 ? 'En proceso' : r[k] === 0 ? 'No' : 'Sin responder']) },
          { titulo: 'Acciones recomendadas en orden de prioridad', cab: ['N.°', 'Acción'], anchos: [10, 172], filas: accT.map((t, i) => [i + 1, texto(t)]) },
          { titulo: `Últimos sismos M >= 4.5 a <= ${R} km`, cab: ['Fecha', 'M', 'Distancia', 'Horario escolar'], anchos: [40, 30, 40, 40], filas: ult.map(e => [fechaCorta(e.fecha), fmt1(e.mag), fmt1(e.dd) + ' km', e.esc ? 'Sí' : 'No']) },
          ...(vecinos.length ? [{ titulo: `Colegios públicos a <= ${R} km (los 15 más cercanos)`, cab: ['Colegio', 'Niveles', 'Distancia', 'Prob. anual'], anchos: [62, 70, 22, 24], filas: vecinos.filter(c => c.pub && c !== co).map(c => [c, hav(ctr.lat, ctr.lon, c.lat, c.lon)]).sort((a, b) => a[1] - b[1]).slice(0, 15).map(([c, k]) => [c.nombre, c.niveles, fmt1(k) + ' km', pct(pCol(c), 1)]) }] : [])],
        csv: csvEventos('sismos_cercanos_' + (co ? co.cl : d.distrito).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_'), cerca) };
    },
  };

  // ============================================================
  //  PÁGINA 7 · PANEL UGEL
  // ============================================================
  const RESP = ['Director', 'CGCO', 'Brigada', 'Docentes', 'UGEL'];
  const P_UGEL = {
    titulo: 'Panel UGEL / municipio', grupo: 'Decisión', icono: 'ugel', oe: 'OE6', pista: 'Elija una UGEL; clic en un distrito (mapa o barras) para ver su ficha; filtre las recomendaciones por responsable.',
    html: () => tile({ id: 'u-s', tipo: 'slicer', w: 12, h: 2, t: 'UGEL / DRE', cuerpo: botones('u-sel', ugeles.map(u => [u, u.replace(' San Juan de Miraflores', ' SJM').replace(' San Juan de Lurigancho', ' SJL')]), ST.ugel.u) }) +
      ['k1', 'k2', 'k3', 'k4', 'k5', 'k6'].map(k => tile({ id: 'u-' + k, tipo: 'kpi', w: 2, h: 2 })).join('') +
      tile({ id: 'u-mapa', tipo: 'mapc', w: 4, h: 12, t: 'Distritos de la jurisdicción', s: 'Borde negro: jurisdicción · amarillo: distrito elegido', info: 'Clic en un distrito para ver su ficha.' }) +
      tile({ id: 'u-dist', tipo: 'chart', w: 5, h: 12, t: 'Probabilidad por distrito', s: 'M ≥ 5.0 en 1 año y M ≥ 6.0 en 10 años · clic para elegir', info: 'La línea punteada es el promedio anual de Lima y el Callao.' }) +
      tile({ id: 'u-comp', tipo: 'chart', w: 3, h: 6, t: 'Comparación entre UGEL / DRE', s: 'Clic para cambiar de jurisdicción', info: 'Probabilidad anual promedio.' }) +
      tile({ id: 'u-ficha', tipo: 'html', w: 3, h: 6, t: 'Ficha del distrito' }) +
      tile({ id: 'u-recs', tipo: 'html', w: 8, h: 9, t: 'Recomendaciones verificables (R1–R10)', s: 'Filtre por responsable', info: 'Acción, responsable, indicador de verificación y frecuencia (Tabla 25 del informe).' }) +
      tile({ id: 'u-matriz', tipo: 'html', w: 4, h: 4, t: 'Matriz de prioridad de acción', s: 'Peligro del distrito × preparación del colegio', info: 'Las celdas rojas se atienden primero.' }) +
      tile({ id: 'u-narr', tipo: 'narr', w: 4, h: 5, t: 'Narrativa inteligente' }) +
      tile({ id: 'u-cols', tipo: 'html', w: 8, h: 9, t: 'Colegios públicos a priorizar', s: 'Mayor probabilidad anual en la ubicación del local · clic para abrir su reporte', info: 'Colegios públicos de educación básica del padrón del Minedu en la jurisdicción, ordenados por la probabilidad del modelo en su ubicación exacta.' }) +
      tile({ id: 'u-ncol', tipo: 'chart', w: 4, h: 9, t: 'Colegios públicos por distrito', s: 'Color según nivel de peligro · clic para elegir', info: 'Número de colegios públicos de educación básica (padrón Minedu – ESCALE).' }),
    init() {
      const s = ST.ugel;
      $('#h-u-cols').addEventListener('click', e => { const tr = e.target.closest('tr[data-cole]'); if (tr) { elegirColegio(tr.dataset.cole); location.hash = '#colegio'; } });
      $('#t-u-s').addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (b) { s.u = b.dataset.v; s.clave = ''; render(); } });
      $('#h-u-recs').addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (b) { s.resp = s.resp === b.dataset.v ? '' : b.dataset.v; render(); } });
    },
    reset() { Object.assign(ST.ugel, { resp: '', clave: '' }); },
    chips() { const s = ST.ugel, c = [{ t: 'UGEL: ' + s.u, quitar: () => { } }]; if (s.clave) c.push({ t: 'Distrito: ' + porClave[s.clave].distrito, quitar: () => { s.clave = ''; } }); if (s.resp) c.push({ t: 'Responsable: ' + s.resp, quitar: () => { s.resp = ''; } }); return c; },
    render() {
      const s = ST.ugel; guardar('sismoescuela:ugel', s.u); marcarBotones('u-sel', s.u);
      const ds = DIST.filter(d => d.ugel === s.u).sort((a, b) => b.P_m5_1a - a.P_m5_1a); if (!s.clave || !ds.some(d => d.clave === s.clave)) s.clave = ds[0].clave;
      const d = porClave[s.clave], pm = media(ds.map(x => x.P_m5_1a)), muy = ds.filter(x => x.nivel === 'Muy alto').length;
      const ev5 = EV.filter(e => e.mag >= 5 && ds.some(x => hav(x.lat, x.lon, e.lat, e.lon) <= 50));
      const cpu = ds.flatMap(x => (colsDe[x.clave] || []).filter(c => c.pub)).sort((a, b) => b.lam - a.lam);
      const up = ugeles.map(u => ({ u, p: media(DIST.filter(x => x.ugel === u).map(x => x.P_m5_1a)) })).sort((a, b) => b.p - a.p), pos = up.findIndex(x => x.u === s.u) + 1;
      const K = [kpi('u-k1', 'Distritos', ds.length, `${muy} en nivel muy alto`, COL.naval), kpi('u-k2', 'Probabilidad anual promedio', pct(pm, 1), `Lima–Callao: ${pct(PROM.p1, 1)}`, COL.rojo, pm > PROM.p1 ? 'up' : 'down'),
        kpi('u-k3', 'Distrito más expuesto', esc(ds[0].distrito), pct(ds[0].P_m5_1a) + ' en 1 año', COL.rojo), kpi('u-k4', 'Colegios públicos', cpu.length ? fmtN(cpu.length) : '—', cpu.length ? `${cpu.filter(c => nivelDe(pCol(c)) === 'Muy alto').length} en peligro muy alto` : 'padrón sin datos del Callao', COL_PUB),
        kpi('u-k5', 'Sismos M ≥ 5.0 a ≤ 50 km', fmtN(ev5.length), 'desde 1963', COL.verde), kpi('u-k6', 'Puesto', `${pos} de ${up.length}`, 'por probabilidad promedio', COL.naval3)];
      const jur = new Set(ds.map(x => x.clave));
      dibujarMapa($('#m-u-mapa'), { color: x => x && jur.has(x.clave) ? rampa(x.P_m5_1a, pMin, pMax) : '#E1DFDD', resaltar: new Set([d.clave]), colorRes: COL.sel, comp: jur, tooltip: ttDist, onClick: x => { fijarDistrito(x.clave); render(); }, etiquetas: [{ lat: d.lat, lon: d.lon, texto: d.distrito }] });
      lectura('u-mapa', `${ds.length} distritos; elegido: ${esc(d.distrito)}.`);
      grafico('u-dist', { type: 'bar', data: { labels: ds.map(x => x.distrito), datasets: [{ label: 'M ≥ 5.0 en 1 año', data: ds.map(x => +(x.P_m5_1a * 100).toFixed(1)), backgroundColor: ds.map(x => x.clave === d.clave ? COL.sel : COL.nivel[x.nivel]), borderRadius: 2 }, { label: 'M ≥ 6.0 en 10 años', data: ds.map(x => +(x.P_m6_10a * 100).toFixed(1)), backgroundColor: ds.map(x => x.clave === d.clave ? '#C9A600' : COL.naval), borderRadius: 2 }] },
        options: { indexAxis: 'y', onHover: cursor, onClick: (e, els) => { if (els.length) { fijarDistrito(ds[els[0].index].clave); render(); } }, scales: { x: { beginAtZero: true, max: 62, grid, ticks: { callback: v => v + '%' } }, y: { grid: sinGrid } }, plugins: { legend: { display: true, position: 'bottom' }, etiquetas: { mostrar: true, formato: v => Math.round(v) + '%' }, lineaRef: { eje: 'x', valor: PROM.p1 * 100, texto: 'Prom.', color: COL.tinta } } } });
      lectura('u-dist', `encabezan ${ds.slice(0, 3).map(x => `${esc(x.distrito)} (${pct(x.P_m5_1a)})`).join(', ')}.`);
      grafico('u-comp', { type: 'bar', data: { labels: up.map(x => x.u.replace(' San Juan de Miraflores', ' SJM').replace(' San Juan de Lurigancho', ' SJL')), datasets: [{ data: up.map(x => +(x.p * 100).toFixed(1)), backgroundColor: up.map(x => x.u === s.u ? COL.verde : COL.gris), borderRadius: 2 }] },
        options: { indexAxis: 'y', onHover: cursor, onClick: (e, els) => { if (els.length) { s.u = up[els[0].index].u; s.clave = ''; render(); } }, scales: { x: { beginAtZero: true, grid, grace: '22%', ticks: { callback: v => v + '%' } }, y: { grid: sinGrid, ticks: { font: { size: 10 } } } }, plugins: { etiquetas: { mostrar: true, formato: v => v.toFixed(1) + '%' } } } });
      lectura('u-comp', `${esc(s.u)}: puesto ${pos} de ${up.length}.`);
      const lin = (t, p) => `<div class="linea"><span>${t}</span><div class="pista"><i style="width:${p * 100}%"></i></div><b>${pct(p)}</b></div>`;
      $('#h-u-ficha').innerHTML = `<div class="ficha"><div class="nombre" style="font-size:15px">${esc(d.distrito)} <span class="nivel nivel-${d.nivel.toLowerCase().replace(' ', '-')}">${d.nivel}</span></div>${lin('1 año', d.P_m5_1a)}${lin('5 años', d.P_m5_5a)}${lin('M≥6 · 10 a.', d.P_m6_10a)}<div class="aviso-mini">${d.m5_50km} sismos M ≥ 5.0 a ≤ 50 km · puesto ${puesto(d)} de 50</div><div><a href="#colegio" data-ir-colegio="${d.clave}">Reporte de colegios →</a></div></div>`;
      const recs = RECS.filter(x => !s.resp || x[2].includes(s.resp));
      $('#h-u-recs').innerHTML = `${botones('u-resp', [['', 'Todos'], ...RESP.map(x => [x, x])], s.resp)}<table class="tabla" style="margin-top:6px"><thead><tr><th>N.°</th><th>Acción</th><th>Responsable</th><th>Indicador</th><th>Frecuencia</th></tr></thead><tbody>${recs.map(x => `<tr><td><b>${x[0]}</b></td><td>${esc(x[1])}</td><td>${esc(x[2])}</td><td>${esc(x[3])}</td><td>${esc(x[4])}</td></tr>`).join('')}</tbody></table>`;
      const cls = v => v === 'Alta' ? 'a' : v === 'Media' ? 'm' : 'b';
      $('#h-u-matriz').innerHTML = `<div class="matriz"><div class="cab">Peligro</div><div class="cab">Prep. baja</div><div class="cab">Media</div><div class="cab">Alta</div>${['Muy alto', 'Alto', 'Medio'].map(nv => `<div class="cab">${nv}${ds.some(x => x.nivel === nv) ? ` (${ds.filter(x => x.nivel === nv).length})` : ''}</div>` + ['B', 'M', 'A'].map(p => `<div class="${cls(PRIOR[nv][p])}">${PRIOR[nv][p]}</div>`).join('')).join('')}</div>`;
      $('#h-u-cols').innerHTML = cpu.length ? `<table class="tabla"><thead><tr><th class="num">N.°</th><th>Colegio</th><th>Distrito</th><th>Niveles</th><th class="num">Prob. 1 año</th><th class="num">5 años</th><th>Nivel</th></tr></thead><tbody>${cpu.slice(0, 40).map((c, i) => { const nv = nivelDe(pCol(c)); return `<tr class="click" data-cole="${esc(c.id)}"><td class="num">${i + 1}</td><td><b>${esc(c.nombre)}</b></td><td>${esc(porClave[c.clave].distrito)}</td><td>${esc(c.niveles)}</td><td class="num"><span class="barrita" style="width:${pCol(c) * 60}px"></span>${pct(pCol(c), 1)}</td><td class="num">${pct(pCol(c, 5))}</td><td><span class="nivel nivel-${nv.toLowerCase().replace(' ', '-')}">${nv}</span></td></tr>`; }).join('')}</tbody></table><p class="aviso-mini">Se muestran los 40 primeros de ${fmtN(cpu.length)}. Exporte la lista completa con «Exportar datos».</p>` : '<p class="aviso-mini">El padrón cargado (Minedu – ESCALE) solo incluye la provincia de Lima. Para la DRE Callao, agregue su listado de IIEE en data/raw/ y vuelva a ejecutar el notebook.</p>';
      lectura('u-cols', cpu.length ? `${fmtN(cpu.length)} colegios públicos; el más expuesto es ${esc(cpu[0].nombre)} (${pct(pCol(cpu[0]), 1)}).` : 'sin padrón para esta jurisdicción.');
      const dsC = [...ds].sort((a, b) => nPub(b.clave) - nPub(a.clave));
      grafico('u-ncol', { type: 'bar', data: { labels: dsC.map(x => x.distrito), datasets: [{ data: dsC.map(x => nPub(x.clave)), backgroundColor: dsC.map(x => x.clave === d.clave ? COL.sel : COL.nivel[x.nivel]), borderRadius: 2 }] },
        options: { indexAxis: 'y', onHover: cursor, onClick: (e, els) => { if (els.length) { fijarDistrito(dsC[els[0].index].clave); render(); } }, scales: { x: { beginAtZero: true, grid, grace: '15%' }, y: { grid: sinGrid } }, plugins: { etiquetas: { mostrar: true } } } });
      lectura('u-ncol', cpu.length ? `${esc(dsC[0].distrito)} concentra más colegios públicos (${nPub(dsC[0].clave)}).` : '—');
      const prioridad = pos <= 2 ? 'alta' : pos <= 5 ? 'media' : 'de mantenimiento';
      const txt = `La <b>${esc(s.u)}</b> agrupa ${ds.length} distritos con <b>${pct(pm, 1)}</b> de probabilidad anual promedio (puesto ${pos} de ${up.length}; Lima–Callao: ${pct(PROM.p1, 1)}). ${muy ? `${muy} distritos están en nivel muy alto, encabezados por <b>${esc(ds[0].distrito)}</b> (${pct(ds[0].P_m5_1a)}).` : `Su distrito más expuesto es <b>${esc(ds[0].distrito)}</b>.`} Desde 1963 hubo ${fmtN(ev5.length)} sismos M ≥ 5.0 a ≤ 50 km de sus distritos.${cpu.length ? ` Atiende a <b>${fmtN(cpu.length)} colegios públicos</b>, ${cpu.filter(c => nivelDe(pCol(c)) === 'Muy alto').length} de ellos en ubicaciones de peligro muy alto, encabezados por ${esc(cpu[0].nombre)} (${pct(pCol(cpu[0]), 1)}).` : ''} Prioridad recomendada: <b>${prioridad}</b>, empezando por ${ds.slice(0, 3).map(x => esc(x.distrito)).join(', ')}.`;
      const rec = [pos <= 2 ? `Ejecutar el piloto de 60 días (R9) en ${esc(ds[0].distrito)} y ${esc((ds[1] || ds[0]).distrito)}.` : `Simulacros trimestrales por turno (R1) empezando por ${esc(ds[0].distrito)}.`, 'Pedir a cada IE la autoevaluación (R5) y atender primero las celdas rojas de la matriz.', 'Plan UGEL (S/ 39 500/año) por contratación menor: cubre todas las IIEE públicas de la jurisdicción.'];
      $('#h-u-narr').innerHTML = `<p>${txt}</p><ul>${rec.map(x => `<li>${x}</li>`).join('')}</ul>`;
      INF.ugel = { titulo: 'Panel UGEL / municipio', subtitulo: s.u, params: [['Jurisdicción', s.u], ['Distritos', ds.map(x => x.distrito).join(', ')], ['Distrito destacado', d.distrito], ['Responsable (filtro)', s.resp || 'Todos']], kpis: K,
        conclusion: { titulo: 'Conclusión de la consulta', texto: texto(txt), recs: rec.map(texto) },
        graficos: [{ id: 'u-mapa', canvas: () => dibujarMapa(canvasTmp(), { w: 560, h: 600, color: x => x && jur.has(x.clave) ? rampa(x.P_m5_1a, pMin, pMax) : '#E1DFDD', comp: jur, resaltar: new Set([d.clave]), colorRes: COL.tinta, puntos: cpu.map(c => ({ lat: c.lat, lon: c.lon, r: 1.8, color: COL_PUB })), etiquetas: ds.slice(0, 3).map(x => ({ lat: x.lat, lon: x.lon, texto: x.distrito })) }) }, 'u-dist', 'u-comp', 'u-ncol'],
        tablas: [{ titulo: `Distritos de ${s.u}`, cab: ['Distrito', '1 año', '5 años', '10 años', 'M>=6 10 a.', 'M>=5 a <=50 km', 'Nivel'], anchos: [46, 20, 20, 20, 22, 30, 24], filas: ds.map(x => [x.distrito, pct(x.P_m5_1a), pct(x.P_m5_5a), pct(x.P_m5_10a), pct(x.P_m6_10a), x.m5_50km, x.nivel]) },
          { titulo: 'Recomendaciones verificables', cab: ['N.°', 'Acción', 'Responsable', 'Indicador', 'Frecuencia'], anchos: [12, 70, 30, 42, 28], filas: recs },
          ...(cpu.length ? [{ titulo: 'Colegios públicos a priorizar (30 de mayor probabilidad)', cab: ['N.°', 'Colegio', 'Distrito', 'Niveles', '1 año', '5 años'], anchos: [10, 56, 30, 54, 16, 16], filas: cpu.slice(0, 30).map((c, i) => [i + 1, c.nombre, porClave[c.clave].distrito, c.niveles, pct(pCol(c), 1), pct(pCol(c, 5))]) }] : [])],
        csv: cpu.length ? { nombre: 'colegios_publicos_' + s.u.toLowerCase().replace(/[^a-z0-9]+/gi, '_'), cab: ['codigo_local', 'codigos_modulares', 'colegio', 'distrito', 'niveles', 'direccion', 'latitud', 'longitud', 'P_1_anio', 'P_5_anios', 'P_10_anios', 'nivel'], filas: cpu.map(c => [c.cl, c.cods, c.nombre, porClave[c.clave].distrito, c.niveles, c.dir, c.lat, c.lon, pCol(c).toFixed(4), pCol(c, 5).toFixed(4), pCol(c, 10).toFixed(4), nivelDe(pCol(c))]) }
          : { nombre: 'distritos_' + s.u.toLowerCase().replace(/[^a-z0-9]+/gi, '_'), cab: ['distrito', 'ugel', 'P_1_anio', 'P_5_anios', 'P_10_anios', 'P_M6_10_anios', 'm5_50km', 'nivel'], filas: ds.map(x => [x.distrito, x.ugel, x.P_m5_1a, x.P_m5_5a, x.P_m5_10a, x.P_m6_10a, x.m5_50km, x.nivel]) } };
    },
  };

  // ============================================================
  //  PÁGINA 8 · SOSTENIBILIDAD (parámetros what-if)
  // ============================================================
  // Valores tomados directamente del informe del proyecto:
  //  - Precios de los planes (Tabla 22): Colegio S/ 290, Municipal S/ 18 000, UGEL S/ 39 500.
  //  - UIT 2026 = S/ 5 500 → tope de contratación menor 8 UIT = S/ 44 000 (sección 2.2.8).
  //  - ≈ 280 IIEE públicas por UGEL y ≈ S/ 140 por colegio con el Plan UGEL (sección 4.11).
  //  - Proyección de costos e ingresos de los años 1 y 2 (Tabla 23).
  // Lo que el informe no fija (escenarios distintos de los de la Tabla 23) se estima con el supuesto MÁS CONSERVADOR:
  //  costos interpolados entre los años 1 y 2 sin economías de escala, talleres al costo unitario del año 2 y
  //  ninguna IIEE adicional cubierta por los contratos municipales (el informe no da ese número).
  const INFORME = { uit: 5500, tope: 44000, ieUgel: 280, costoIE: 140, contingencia: 0.10,
    anio1: { u: 1, m: 2, c: 20, ingresos: 81300, equipo: 60000, pub: 1350, tall: 10800, cont: 7215, res: 1935 },
    anio2: { u: 3, m: 4, c: 60, ingresos: 207900, equipo: 96000, pub: 2400, tall: 24000, cont: 12240, res: 73260 } };
  const PRECIO = { colegio: PLANES[0].p, municipal: PLANES[1].p, ugel: PLANES[2].p };
  function finanzas(u, m, c) {
    const ingresos = PRECIO.ugel * u + PRECIO.municipal * m + PRECIO.colegio * c, talleres = 4 * u + 2 * m + c, iiee = INFORME.ieUgel * u + c;
    for (const k of ['anio1', 'anio2']) { const a = INFORME[k]; if (a.u === u && a.m === m && a.c === c) return { ingresos: a.ingresos, equipo: a.equipo, pub: a.pub, tall: a.tall, cont: a.cont, costos: a.ingresos - a.res, res: a.res, iiee, talleres, fuente: k === 'anio1' ? 'Tabla 23, año 1' : 'Tabla 23, año 2' }; }
    const equipo = 60000 + 18000 * Math.max(0, u - 1), pub = 1350 + 525 * Math.max(0, u - 1), tall = 3000 + 960 * (4 * u + 2 * m) + 30 * c, sub = equipo + pub + tall, cont = Math.round(sub * INFORME.contingencia), costos = sub + cont;
    return { ingresos, equipo, pub, tall, cont, costos, res: ingresos - costos, iiee, talleres, fuente: 'Estimación conservadora' };
  }
  const P_PLAN = {
    titulo: 'Sostenibilidad', grupo: 'Proyecto', icono: 'planes', oe: 'OE5', pista: 'Elija el escenario del informe (Tabla 23) o mueva los parámetros «what-if»; fuera de esos escenarios se usan supuestos conservadores.',
    html: () => tile({ id: 'f-s-u', tipo: 'slicer', w: 3, h: 2, t: 'Contratos UGEL', cuerpo: '<input class="simple" type="range" id="f-u" min="0" max="7" step="1">' }) +
      tile({ id: 'f-s-m', tipo: 'slicer', w: 3, h: 2, t: 'Contratos municipales', cuerpo: '<input class="simple" type="range" id="f-m" min="0" max="20" step="1">' }) +
      tile({ id: 'f-s-c', tipo: 'slicer', w: 3, h: 2, t: 'Colegios (Plan Colegio)', cuerpo: '<input class="simple" type="range" id="f-c" min="0" max="300" step="5">' }) +
      tile({ id: 'f-s-e', tipo: 'slicer', w: 3, h: 2, t: 'Escenario del informe', cuerpo: botones('f-esc', [['1', 'Año 1 (conservador)'], ['2', 'Año 2 (moderado)']], '1') }) +
      ['k1', 'k2', 'k3', 'k4', 'k5', 'k6'].map(k => tile({ id: 'f-' + k, tipo: 'kpi', w: 2, h: 2 })).join('') +
      tile({ id: 'f-casc', tipo: 'chart', w: 6, h: 8, t: 'Cascada: de ingresos a resultado', s: 'Soles por año', info: 'Años 1 y 2: cifras exactas de la Tabla 23 del informe. Otros escenarios: estimación conservadora (costos interpolados entre ambos años sin economías de escala).' }) +
      tile({ id: 'f-eq', tipo: 'chart', w: 6, h: 8, t: 'Punto de equilibrio según número de colegios', s: 'Con los contratos UGEL y municipales elegidos (estimación conservadora)', info: 'Resultado anual al variar los colegios con Plan Colegio. Donde la línea cruza cero está el equilibrio.' }) +
      PLANES.map((p, i) => tile({ id: 'f-p' + i, tipo: 'html', w: 3, h: 6, t: p.n, cls: 'plan' + (p.dest ? ' dest' : '') })).join('') +
      tile({ id: 'f-tope', tipo: 'chart', w: 3, h: 6, t: 'Precio frente al tope de 8 UIT', info: 'Contratación menor sin procedimiento de selección (Ley N.° 32069): 8 UIT = S/ 44 000 en 2026 (UIT = S/ 5 500).' }) +
      tile({ id: 'f-narr', tipo: 'narr', w: 12, h: 3, t: 'Narrativa inteligente' }),
    init() {
      const s = ST.planes;
      ['u', 'm', 'c'].forEach(k => $('#f-' + k).addEventListener('input', e => { s[k] = +e.target.value; render(); }));
      $('#t-f-s-e').addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (!b) return; const a = INFORME[b.dataset.v === '1' ? 'anio1' : 'anio2']; Object.assign(s, { u: a.u, m: a.m, c: a.c }); render(); });
    },
    reset() { Object.assign(ST.planes, { u: 1, m: 2, c: 20 }); },
    chips() { const s = ST.planes; return [{ t: `Simulación: ${s.u} UGEL · ${s.m} municipios · ${s.c} colegios`, quitar: () => { Object.assign(s, { u: 1, m: 2, c: 20 }); } }]; },
    render() {
      const s = ST.planes, f = finanzas(s.u, s.m, s.c), exacto = f.fuente.startsWith('Tabla');
      ['u', 'm', 'c'].forEach(k => { $('#f-' + k).value = s[k]; }); $('#slv-f-s-u').textContent = s.u; $('#slv-f-s-m').textContent = s.m; $('#slv-f-s-c').textContent = s.c;
      marcarBotones('f-esc', f.fuente === 'Tabla 23, año 1' ? '1' : f.fuente === 'Tabla 23, año 2' ? '2' : '');
      const K = [kpi('f-k1', 'Ingresos anuales', soles(f.ingresos), `${s.u} UGEL · ${s.m} mun. · ${s.c} IE · ${f.fuente}`, COL.verde), kpi('f-k2', 'Costos anuales', soles(f.costos), exacto ? f.fuente : 'supuesto conservador', COL.naval),
        kpi('f-k3', 'Resultado', soles(f.res), f.res >= 0 ? 'Equilibrio o ganancia' : 'Pérdida', f.res >= 0 ? COL.verde : COL.rojo, f.res >= 0 ? 'down' : 'up'), kpi('f-k4', 'Margen', f.ingresos ? pct(f.res / f.ingresos, 1) : '—', 'resultado / ingresos', COL.naval3),
        kpi('f-k5', 'IIEE públicas cubiertas', fmtN(f.iiee), `${INFORME.ieUgel} por UGEL (informe) + colegios`, COL.azul), kpi('f-k6', 'Costo por IE con Plan UGEL', `≈ ${soles(INFORME.costoIE)}`, `al año (informe, sección 4.11) · Plan Colegio: ${soles(PRECIO.colegio)}`, COL.ambar)];
      const pasos = [['Ingresos', 0, f.ingresos], ['Equipo', f.ingresos, f.ingresos - f.equipo], ['Publicación', f.ingresos - f.equipo, f.ingresos - f.equipo - f.pub], ['Talleres y ventas', f.ingresos - f.equipo - f.pub, f.ingresos - f.equipo - f.pub - f.tall], ['Contingencia', f.ingresos - f.equipo - f.pub - f.tall, f.res], ['Resultado', 0, f.res]];
      grafico('f-casc', { type: 'bar', data: { labels: pasos.map(p => p[0]), datasets: [{ data: pasos.map(p => [Math.min(p[1], p[2]), Math.max(p[1], p[2])]), backgroundColor: pasos.map((p, i) => i === 0 ? COL.verde : i === pasos.length - 1 ? (f.res >= 0 ? COL.verde : COL.rojo) : COL.naval3), borderRadius: 2 }] },
        options: { scales: { y: { grid, ticks: { callback: v => 'S/ ' + Math.round(v / 1000) + ' mil' } }, x: { grid: sinGrid } }, plugins: { tooltip: { callbacks: { label: c => soles(Math.abs(c.raw[1] - c.raw[0])) } }, lineaRef: { eje: 'y', valor: 0, color: COL.tinta } } } });
      lectura('f-casc', `ingresos ${soles(f.ingresos)} − costos ${soles(f.costos)} = ${soles(f.res)} (${f.fuente}).`);
      const xs = []; for (let c = 0; c <= 300; c += 10) xs.push(c);
      const ys = xs.map(c => finanzas(s.u, s.m, c === INFORME.anio1.c || c === INFORME.anio2.c ? c + 0.0001 : c).res), be = xs.find((c, i) => ys[i] >= 0);
      grafico('f-eq', { type: 'line', data: { labels: xs, datasets: [{ label: 'Resultado anual (estimación conservadora)', data: ys, borderColor: COL.naval, backgroundColor: 'rgba(35,80,127,.1)', fill: true, pointRadius: 0, tension: .1 }, { label: exacto ? 'Escenario del informe' : 'Escenario actual', type: 'scatter', data: [{ x: s.c, y: f.res }], backgroundColor: COL.sel, borderColor: COL.tinta, borderWidth: 1.5, pointRadius: 7 }] },
        options: { scales: { x: { type: 'linear', min: 0, max: 300, grid, title: { display: true, text: 'Colegios con Plan Colegio' } }, y: { grid, ticks: { callback: v => 'S/ ' + Math.round(v / 1000) + ' mil' } } }, plugins: { legend: { display: true, position: 'bottom' }, lineaRef: { eje: 'y', valor: 0, texto: 'Equilibrio', color: COL.rojo } } } });
      lectura('f-eq', be === undefined ? 'con estos contratos no se llega al equilibrio ni con 300 colegios.' : be === 0 ? 'los contratos UGEL y municipales ya cubren los costos.' : `con supuestos conservadores se necesitan al menos ${be} colegios para el equilibrio.`);
      const fin = ['APAFA o recursos propios de la IE', 'Programa Presupuestal 0068; contratación menor', 'Contratación menor (< 8 UIT); presupuesto de GRD'];
      PLANES.forEach((p, i) => { $('#h-f-p' + i).innerHTML = `<div class="precio">${soles(p.p)}</div><div class="aviso-mini">${esc(p.para)} · al año</div><ul>${p.f.map(x => `<li>${x}</li>`).join('')}</ul><div class="aviso-mini" style="margin-top:4px">Financiamiento: ${fin[i]}</div>`; });
      grafico('f-tope', { type: 'bar', data: { labels: ['Colegio', 'Municipal', 'UGEL', 'Tope 8 UIT'], datasets: [{ data: [PRECIO.colegio, PRECIO.municipal, PRECIO.ugel, INFORME.tope], backgroundColor: [COL.verdeC, COL.naval3, COL.verde, COL.gris], borderRadius: 2 }] },
        options: { indexAxis: 'y', scales: { x: { beginAtZero: true, max: 56000, grid, ticks: { callback: v => v / 1000 + ' mil' } }, y: { grid: sinGrid } }, plugins: { etiquetas: { mostrar: true, formato: v => soles(v) } } } });
      lectura('f-tope', `los tres planes están por debajo de ${soles(INFORME.tope)}.`);
      const txt = `${exacto ? `Según la <b>${f.fuente}</b> del informe` : 'Con supuestos conservadores'}, con <b>${s.u} contrato(s) UGEL, ${s.m} municipal(es) y ${s.c} colegios</b>, SismoEscuela tendría ingresos de <b>${soles(f.ingresos)}</b> y costos de ${soles(f.costos)}: un resultado de <b>${soles(f.res)}</b> (${f.res >= 0 ? 'punto de equilibrio alcanzado' : 'aún en pérdida'}) y unas ${fmtN(f.iiee)} IIEE públicas cubiertas. Los precios (${soles(PRECIO.colegio)}, ${soles(PRECIO.municipal)} y ${soles(PRECIO.ugel)} al año) están por debajo de 8 UIT (${soles(INFORME.tope)}), por lo que se contratan sin procedimiento de selección; con el Plan UGEL el costo es de ≈ ${soles(INFORME.costoIE)} por colegio.`;
      $('#h-f-narr').innerHTML = `<p>${txt}</p>`;
      INF.planes = { titulo: 'Sostenibilidad', params: [['Contratos UGEL', s.u], ['Contratos municipales', s.m], ['Colegios (Plan Colegio)', s.c], ['Fuente de las cifras', exacto ? f.fuente + ' del informe' : 'Estimación conservadora (fuera de los escenarios de la Tabla 23)']], kpis: K,
        conclusion: { titulo: 'Conclusión de la simulación', texto: texto(txt), recs: ['Iniciar con un piloto de 60 días en la UGEL 01 o la UGEL 07.', 'Ofrecer el Plan UGEL como la opción de menor costo por colegio (≈ S/ 140 al año).', 'Usar el puntaje de preparación antes y después del piloto como caso de éxito.'] },
        graficos: ['f-casc', 'f-eq', 'f-tope'],
        tablas: [{ titulo: 'Planes (Tabla 22 del informe)', cab: ['Plan', 'Precio anual', 'Cliente', 'Financiamiento'], anchos: [28, 26, 56, 72], filas: PLANES.map((p, i) => [p.n, soles(p.p), p.para, fin[i]]) },
          { titulo: 'Proyección de costos e ingresos (Tabla 23 del informe)', cab: ['Concepto', 'Año 1 (conservador)', 'Año 2 (moderado)'], anchos: [60, 50, 50], filas: [['Clientes', '1 UGEL + 2 municipalidades + 20 colegios', '3 UGEL + 4 municipalidades + 60 colegios'], ['Ingresos', soles(81300), soles(207900)], ['Equipo (2 analistas a medio tiempo)', soles(60000), soles(96000)], ['Publicación, dominio y herramientas', soles(1350), soles(2400)], ['Talleres, materiales y ventas', soles(10800), soles(24000)], ['Contingencia (10 %)', soles(7215), soles(12240)], ['Resultado', soles(1935) + ' (equilibrio)', soles(73260)]] }],
        csv: { nombre: 'simulacion_financiera', cab: ['colegios', 'ingresos', 'costos', 'resultado', 'fuente'], filas: xs.map(c => { const g = finanzas(s.u, s.m, c); return [c, g.ingresos, g.costos, g.res, g.fuente]; }) } };
    },
  };

  // ============================================================
  //  PÁGINA 9 · METODOLOGÍA
  // ============================================================
  const P_MET = {
    titulo: 'Metodología y objetivos', grupo: 'Proyecto', icono: 'metodo', oe: 'CRISP-DM', pista: 'Clic en una fase de CRISP-DM o en un objetivo para ver su detalle.',
    html: () => [['Comprensión del negocio', 'Los colegios necesitan información sísmica comprensible para planificar simulacros y planes de contingencia.'], ['Comprensión de los datos', 'Catálogo del IGP: 25 728 sismos (1960–2026) con fecha, hora, coordenadas, profundidad y magnitud.'], ['Preparación', 'Hora local, área de estudio y 12 variables derivadas (distancia, ámbito, horario escolar…).'],
      ['Modelado', `KDE (ancho ${M.kde_bandwidth_km} km), Poisson vs Random Forest, K-means (k = ${M.kmeans_k}) y modelo combinado.`], ['Evaluación', `Datos no vistos: ${fmt2(M.ganancia_nats)} nats; Brier ${M.brier_modelo.toFixed(3)} vs ${M.brier_base.toFixed(3)}.`], ['Despliegue', 'Tablero web sin servidor, informes PDF, Looker Studio y actualización con el notebook.']]
      .map((f, i) => `<div class="tile crisp" style="grid-column:span 2;grid-row:span 3"><h3>Fase ${i + 1}. ${f[0]}</h3><p>${f[1]}</p></div>`).join('') +
      tile({ id: 'm-obj', tipo: 'html', w: 8, h: 7, t: 'Matriz de cumplimiento de objetivos', info: 'Indicadores y metas de la Tabla 2 del informe.' }) +
      tile({ id: 'm-emb', tipo: 'chart', w: 4, h: 7, t: 'Embudo de datos', s: 'Escala logarítmica', info: 'Del catálogo nacional a la muestra del área de estudio.' }) +
      tile({ id: 'm-looker', tipo: 'html', w: 8, h: 8, t: 'Dashboard complementario en Looker Studio' }) +
      tile({ id: 'm-lim', tipo: 'html', w: 4, h: 8, t: 'Limitaciones y fuentes', cuerpo: `<ul class="lista"><li>Las probabilidades se refieren a epicentros a ≤ 50 km; no estiman intensidad ni daño del local.</li><li>El periodo instrumental no incluye un megasismo como el de 1746.</li><li>La magnitud mezcla escalas según la época; por eso se compara con M ≥ 5.0.</li><li>El modelo discrimina poco entre distritos vecinos (r = 0.18).</li><li><b>Fuentes:</b> IGP (2026), catálogo sísmico 1960–2026; INEI, límites distritales; Minedu (2024); Tavera (2026).</li><li><b>Equipo:</b> Coronado Saavedra, Noria; Robles Lázaro, Jesús Ángel. Docente: López Amézquita, Raúl. Tecsup, 2026-II.</li></ul>` }),
    init() {},
    chips() { return []; },
    render() {
      $('#h-m-obj').innerHTML = `<table class="tabla"><thead><tr><th>Objetivo</th><th>Indicador</th><th>Meta</th><th>Resultado</th><th>Estado</th><th>Dónde verlo</th></tr></thead><tbody>${OBJETIVOS.map((o, i) => `<tr><td><b>${o[0]}</b> ${esc(o[1])}</td><td>${esc(o[2])}</td><td>${esc(o[3])}</td><td>${esc(o[4])}</td><td><span class="ok">${icono('check')}Cumplido</span></td><td><a href="#${['metodologia', 'historial', 'historial', 'modelos', 'planes', 'ugel'][i]}">${['Esta página', 'Sismicidad', 'Sismicidad', 'Modelos', 'Sostenibilidad', 'Panel UGEL'][i]} →</a></td></tr>`).join('')}</tbody></table>`;
      const emb = [['Catálogo nacional', X.catalogo_nacional || 25728], ['Zona de modelamiento', X.zona_modelamiento || 2187], ['Entrenamiento (M ≥ 4.5)', X.zm_m45 || 1727], ['Área de estudio', EV.length], ['Área, M ≥ 5.0', EV.filter(e => e.mag >= 5).length]];
      grafico('m-emb', { type: 'bar', data: { labels: emb.map(e => e[0]), datasets: [{ data: emb.map(e => e[1]), backgroundColor: [COL.naval, COL.naval3, COL.azul, COL.verde, COL.rojo], borderRadius: 2 }] },
        options: { indexAxis: 'y', scales: { x: { type: 'logarithmic', min: 100, max: 80000, grid, ticks: { callback: v => [100, 1000, 10000].includes(v) ? fmtN(v) : '' } }, y: { grid: sinGrid } }, plugins: { etiquetas: { mostrar: true, formato: v => fmtN(v) } } } });
      lectura('m-emb', `el área de estudio es el ${pct(EV.length / (X.catalogo_nacional || 25728), 1)} del catálogo nacional.`);
      $('#h-m-looker').innerHTML = CFG.LOOKER_URL ? `<iframe src="${esc(CFG.LOOKER_URL)}" style="width:100%;height:100%;border:0" title="Looker Studio" allowfullscreen sandbox="allow-storage-access-by-user-activation allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"></iframe>`
        : '<p style="font-size:12.5px;color:var(--tinta-2)">Para mostrar aquí el dashboard de Looker Studio, abra <b>js/config.js</b> y pegue en <code>LOOKER_URL</code> el enlace de inserción del informe (Looker Studio › Archivo › Insertar informe › Habilitar inserción).</p>';
      INF.metodologia = { titulo: 'Metodología y objetivos', params: [['Metodología', 'CRISP-DM adaptado'], ['Notebook', 'SismoEscuela_CRISP-DM.ipynb']], kpis: emb.map(([t, v]) => [t, fmtN(v), '']).map(r => r.map(texto)),
        conclusion: { titulo: 'Conclusión', texto: 'Los seis objetivos específicos alcanzaron su meta: base depurada sin errores, 12 variables derivadas, cinco distribuciones y nueve sismos M >= 6.0 descritos, modelos de machine learning superiores a sus líneas base con datos no vistos, tablero web desplegado con tres planes bajo 8 UIT y diez recomendaciones verificables.', recs: ['Actualizar los datos cada mes y tras cada sismo M >= 5.0.', 'Integrar el padrón de IIEE de ESCALE para estimar estudiantes expuestos.'] },
        graficos: ['m-emb'], tablas: [{ titulo: 'Matriz de cumplimiento', cab: ['Objetivo', 'Indicador', 'Meta', 'Resultado', 'Estado'], anchos: [34, 50, 30, 48, 20], filas: OBJETIVOS.map(o => [o[0] + ' ' + o[1], o[2], o[3], o[4], 'Cumplido']) }],
        csv: { nombre: 'objetivos', cab: ['objetivo', 'descripcion', 'indicador', 'meta', 'resultado', 'estado'], filas: OBJETIVOS.map(o => [...o, 'Cumplido']) } };
    },
  };

  const PAGINAS = { inicio: P_INICIO, historial: P_HIST, mapa: P_MAPA, distritos: P_DIST, modelos: P_MOD, colegio: P_COL, ugel: P_UGEL, planes: P_PLAN, metodologia: P_MET };

  // ===================== Construcción, acciones de mosaico y navegación =====================
  let grupoAnt = '';
  $('#nav').innerHTML = Object.entries(PAGINAS).map(([id, p]) => { const g = p.grupo !== grupoAnt ? `<div class="grupo">${p.grupo}</div>` : ''; grupoAnt = p.grupo; return `${g}<a href="#${id}" data-pag="${id}" title="${p.titulo}">${icono(p.icono)}<span>${p.titulo}</span><em class="oe">${p.oe}</em></a>`; }).join('') +
    `<div class="pie-nav"><button class="plegar" type="button" id="btn-plegar">${icono('plegar')}<span>Contraer panel</span></button><span>Datos del IGP al ${FECHA_CORTE}</span></div>`;
  $('#paginas').innerHTML = Object.entries(PAGINAS).map(([id, p]) => `<section class="pagina grid" id="p-${id}" hidden aria-label="${p.titulo}"></section>`).join('');
  const listo = {};
  function render() { const p = PAGINAS[PAG]; p.render(); barraFiltros(); $$('#p-' + PAG + ' .tabla-vista').forEach(tv => verTabla(tv.closest('.tile').id.slice(2))); }
  function mostrar() { mostrarPagina(PAGINAS[location.hash.slice(1)] ? location.hash.slice(1) : 'inicio'); }
  function mostrarPagina(id) {
    PAG = id;
    if (reproduciendo && id !== 'mapa') { clearInterval(reproduciendo); reproduciendo = null; }
    Object.keys(PAGINAS).forEach(k => { $('#p-' + k).hidden = k !== id; });
    $$('#nav a').forEach(a => { if (a.dataset.pag === id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    $('#titulo-pagina').textContent = PAGINAS[id].titulo; document.title = PAGINAS[id].titulo + ' · SismoEscuela';
    if (!listo[id]) { listo[id] = true; $('#p-' + id).innerHTML = PAGINAS[id].html(); PAGINAS[id].init && PAGINAS[id].init(); }
    render(); $('#lienzo').scrollTop = 0;
    Object.values(LM).forEach(m => setTimeout(() => m.invalidateSize(), 60));
  }
  function verTabla(id) {
    const t = $('#t-' + id), ch = CH[id]; if (!ch || !t) return; const vieja = $('.tabla-vista', t); if (vieja) vieja.remove();
    const ds = ch.data.datasets.filter(d => d.label === undefined || !/inf$|^min$/.test(d.label));
    let html;
    if (ch.config.type === 'scatter' || ch.config.type === 'bubble') html = `<table class="tabla"><thead><tr><th>Serie</th><th class="num">x</th><th class="num">y</th></tr></thead><tbody>${ds.flatMap(d => d.data.map(p => `<tr><td>${esc(d.label || '')}</td><td class="num">${p.x}</td><td class="num">${typeof p.y === 'number' ? fmt2(p.y) : p.y}</td></tr>`)).join('')}</tbody></table>`;
    else html = `<table class="tabla"><thead><tr><th>Categoría</th>${ds.map(d => `<th class="num">${esc(d.label || 'Valor')}</th>`).join('')}</tr></thead><tbody>${ch.data.labels.map((l, i) => `<tr><td>${esc(l)}</td>${ds.map(d => { const v = d.data[i]; return `<td class="num">${v == null ? '' : Array.isArray(v) ? fmtN(Math.abs(v[1] - v[0])) : typeof v === 'number' ? (Number.isInteger(v) ? fmtN(v) : fmt2(v)) : esc(v)}</td>`; }).join('')}</tr>`).join('')}</tbody></table>`;
    $('.tile-b', t).insertAdjacentHTML('beforeend', `<div class="tabla-vista">${html}</div>`);
  }
  // Acciones de cada mosaico: ver tabla, PNG, foco
  document.addEventListener('click', ev => {
    const bT = ev.target.closest('[data-vertabla]');
    if (bT) { const id = bT.dataset.vertabla, ex = $('.tabla-vista', $('#t-' + id)); if (ex) ex.remove(); else verTabla(id); return; }
    const bP = ev.target.closest('[data-png]');
    if (bP) { const id = bP.dataset.png, c = $('#g-' + id) || $('#m-' + id); if (!c) return; const a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = `SismoEscuela_${id}.png`; a.click(); return; }
    const bF = ev.target.closest('[data-foco]');
    if (bF) { const t = bF.closest('.tile'), act = !t.classList.contains('foco'); $$('.tile.foco').forEach(x => x.classList.remove('foco')); t.classList.toggle('foco', act); $('#velo').hidden = !act; setTimeout(() => { Object.values(LM).forEach(m => m.invalidateSize()); if (t.dataset.tipo === 'mapc') render(); }, 80); return; }
    const ir = ev.target.closest('[data-ir-colegio]');
    if (ir) { fijarDistrito(ir.dataset.irColegio); }
    const irc = ev.target.closest('[data-ir-cole]');
    if (irc) { ev.preventDefault(); elegirColegio(irc.dataset.irCole); if (location.hash === '#colegio') render(); else location.hash = '#colegio'; }
  });
  $('#velo').addEventListener('click', () => { $$('.tile.foco').forEach(x => x.classList.remove('foco')); $('#velo').hidden = true; setTimeout(render, 60); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { if ($$('.tile.foco').length) $('#velo').click(); $('#guia').hidden = true; } });
  $('#btn-plegar').addEventListener('click', () => { $('#app').classList.toggle('nav-min'); setTimeout(() => { Object.values(LM).forEach(m => m.invalidateSize()); render(); }, 80); });
  $('#btn-reset').addEventListener('click', () => { PAGINAS[PAG].reset && PAGINAS[PAG].reset(); render(); aviso('Filtros de la página restablecidos.'); });
  $('#btn-pdf').addEventListener('click', () => generarPDF(true));
  $('#btn-pdf1').addEventListener('click', () => generarPDF(false));
  $('#btn-csv').addEventListener('click', () => descargarCSV(PAG));
  $('#btn-guia').addEventListener('click', () => { $('#guia').hidden = false; });
  $('#guia-ok').addEventListener('click', () => { $('#guia').hidden = true; guardar('sismoescuela:guia3', 1); });
  let rz; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (['inicio', 'distritos', 'ugel'].includes(PAG)) render(); }, 150); });
  window.addEventListener('hashchange', mostrar);

  // ===================== Informe PDF (formato formal) =====================
  const PDFTXT = s => String(s ?? '').replace(/[   ]/g, ' ').replace(/≈\s?/g, 'aprox. ').replace(/≥/g, '>=').replace(/≤/g, '<=').replace(/−/g, '-').replace(/→/g, '->').replace(/×/g, 'x').replace(/ρ/g, 'rho').replace(/λ/g, 'lambda').replace(/…/g, '...').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[▲▼]/g, '');
  // Captura una página (debe estar visible): parámetros, indicadores, conclusión, tablas e imágenes de sus gráficos.
  function capturar(pag) {
    const info = INF[pag]; if (!info) return null;
    const imgs = [];
    (info.graficos || []).map(g => typeof g === 'string' ? { id: g } : g).forEach(g => {
      let canvas; if (g.canvas) canvas = g.canvas(); else { const ch = CH[g.id]; if (!ch) return; ch.stop(); ch.update('none'); canvas = ch.canvas; }
      if (!canvas || !canvas.width || !canvas.height) return;
      const t0 = $('#t-' + g.id);
      imgs.push({ titulo: g.titulo || (t0 && $('.tile-t', t0) ? texto($('.tile-t', t0).innerHTML) : ''), lectura: g.lectura || LECT[g.id] || '', full: g.ancho === 'completo', url: canvas.toDataURL('image/png'), ratio: canvas.height / canvas.width });
    });
    return Object.assign({}, info, { pag, imgs });
  }
  const ORDEN = ['inicio', 'historial', 'mapa', 'distritos', 'modelos', 'colegio', 'ugel', 'planes', 'metodologia'];
  // completo = true: recorre las 9 páginas con la consulta actual y arma un solo informe; false: solo la página visible.
  async function generarPDF(completo) {
    if (!window.jspdf) { aviso('No se pudo cargar jsPDF.'); return; }
    const btns = $$('#btn-pdf, #btn-pdf1'); btns.forEach(b => { b.disabled = true; });
    const origen = PAG, caps = [], espera = ms => new Promise(r => setTimeout(r, ms)), animAnt = Chart.defaults.animation;
    try {
      Chart.defaults.animation = false;
      if (completo) {
        $('#velo').hidden = false;
        for (let i = 0; i < ORDEN.length; i++) {
          aviso(`Generando el informe completo… página ${i + 1} de ${ORDEN.length}: ${PAGINAS[ORDEN[i]].titulo}`);
          mostrarPagina(ORDEN[i]); await espera(180); render(); await espera(120);
          const c = capturar(ORDEN[i]); if (c) caps.push(c);
        }
        mostrarPagina(origen); $('#velo').hidden = true;
      } else { aviso('Generando el informe de esta página…'); render(); await espera(80); const c = capturar(PAG); if (c) caps.push(c); }
      escribirPDF(caps, completo);
    } catch (err) { console.error(err); aviso('Error al generar el PDF: ' + err.message); mostrarPagina(origen); $('#velo').hidden = true; }
    finally { Chart.defaults.animation = animAnt; btns.forEach(b => { b.disabled = false; }); }
  }
  function escribirPDF(caps, completo) {
    const { jsPDF } = window.jspdf, doc = new jsPDF({ unit: 'mm', format: 'a4' }), W = 210, H = 297, mg = 14, cw = W - 2 * mg;
    const C = { naval: [14, 42, 71], verde: [11, 122, 71], verdeC: [226, 241, 233], tinta: [37, 36, 35], tinta2: [96, 94, 92], linea: [225, 223, 221], papel: [248, 248, 247] };
    let y = 0; const ahora = new Date(), fechaG = ahora.toLocaleDateString('es-PE', { day: '2-digit', month: 'long', year: 'numeric' }) + ', ' + ahora.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' });
    const T = (t, x, yy, o) => doc.text(PDFTXT(t), x, yy, o), nueva = () => { doc.addPage(); y = 18; }, espacio = h => { if (y + h > H - 18) nueva(); };
    const seccion = t => { espacio(14); y += 3; doc.setFillColor(...C.verde); doc.rect(mg, y - 4, 1.6, 6, 'F'); doc.setFont('helvetica', 'bold'); doc.setFontSize(11.5); doc.setTextColor(...C.naval); T(t, mg + 4, y + .5); doc.setFont('helvetica', 'normal'); y += 7; };
    const parrafo = (t, tam, col) => { doc.setFontSize(tam); doc.setTextColor(...col); doc.splitTextToSize(PDFTXT(t), cw).forEach(l => { espacio(4); doc.text(l, mg, y); y += tam * 0.42; }); };
    const dq = porClave[ST.colegio.clave], cq = ST.colegio.cole && colPorId[ST.colegio.cole];
    const consulta = `${dq.distrito} (${dq.ugel})${cq ? ' · ' + cq.nombre : ''}`;
    const titulo = completo ? 'Informe integral de la consulta' : 'Informe de consulta: ' + caps[0].titulo;
    // Portada
    doc.setFillColor(...C.naval); doc.rect(0, 0, W, 44, 'F'); doc.setFillColor(...C.verde); doc.rect(0, 44, W, 2, 'F'); doc.roundedRect(mg, 10, 12, 12, 2, 2, 'F'); doc.setDrawColor(255, 255, 255); doc.setLineWidth(.7);
    doc.lines([[2, 0], [1, -3], [1.4, 6], [1.4, -8], [1.4, 6.4], [1, -2.6], [1.8, 0]], mg + 1, 16.5);
    doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(10); T('SismoEscuela Lima–Callao', mg + 16, 14.5); doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(190, 210, 228); T('Tablero de gestión del riesgo sísmico en instituciones educativas públicas', mg + 16, 19.5);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(18); doc.setTextColor(255, 255, 255); T(titulo, mg, 32);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(190, 210, 228); T(`Consulta: ${consulta}`.slice(0, 110), mg, 38); doc.setFontSize(8); T(`Generado el ${fechaG} · Datos del IGP al ${FECHA_CORTE}`, mg, 42); y = 54;
    if (completo) {
      seccion('Consulta y contenido');
      const filas = [['Distrito', `${dq.distrito} · ${dq.ugel} · nivel ${dq.nivel.toLowerCase()} (puesto ${puesto(dq)} de 50)`], ['Colegio', cq ? `${cq.nombre} (${cq.pub ? 'pública' : 'privada'}) · código(s) modular(es) ${cq.cods.replace(/\|/g, ', ')}` : 'Todo el distrito (sin colegio específico)'],
        ['Filtros de sismicidad', `${ST.historial.desde}–${ST.historial.hasta}${ST.historial.magMin ? ', M >= ' + ST.historial.magMin : ''}${Object.keys(ST.historial.sel).length ? ', con selecciones' : ''}`], ['Jurisdicción del panel', ST.ugel.u], ['Simulación financiera', `${ST.planes.u} UGEL, ${ST.planes.m} municipios, ${ST.planes.c} colegios`]];
      doc.setFontSize(9); filas.forEach(([k, v], i) => { const ls = doc.splitTextToSize(PDFTXT(v), cw - 52), h = Math.max(6, ls.length * 4.2 + 1.8); if (i % 2 === 0) { doc.setFillColor(...C.papel); doc.rect(mg, y - 4, cw, h, 'F'); } doc.setFont('helvetica', 'bold'); doc.setTextColor(...C.tinta2); T(k, mg + 2, y); doc.setFont('helvetica', 'normal'); doc.setTextColor(...C.tinta); doc.text(ls, mg + 52, y); y += h; });
      y += 4; doc.setFontSize(10); doc.setTextColor(...C.naval); doc.setFont('helvetica', 'bold'); T('Índice', mg, y); doc.setFont('helvetica', 'normal'); y += 6;
      caps.forEach((c, i) => { doc.setFontSize(9.5); doc.setTextColor(...C.tinta); T(`${i + 1}. ${c.titulo}`, mg + 3, y); doc.setTextColor(...C.tinta2); T(c.conclusion ? texto(c.conclusion.titulo) : '', mg + 70, y); y += 5.2; });
      const g = caps.find(c => c.pag === 'inicio'), col = caps.find(c => c.pag === 'colegio');
      [g, col].filter(Boolean).forEach(c => {
        y += 3; doc.setFontSize(9.6); const ls = doc.splitTextToSize(PDFTXT(c.conclusion.texto), cw - 10), h = ls.length * 4.5 + 9; espacio(h);
        doc.setFillColor(...C.verdeC); doc.rect(mg, y - 4, cw, h, 'F'); doc.setFillColor(...C.verde); doc.rect(mg, y - 4, 1.8, h, 'F'); doc.setFont('helvetica', 'bold'); doc.setTextColor(...C.verde); T(c.conclusion.titulo, mg + 5, y + .5); doc.setFont('helvetica', 'normal'); y += 6;
        doc.setTextColor(...C.tinta); ls.forEach(l => { doc.text(l, mg + 5, y); y += 4.5; }); y += 2;
      });
    }
    caps.forEach((info, n) => {
      if (completo) {
        nueva(); doc.setFillColor(...C.naval); doc.rect(0, 8, W, 16, 'F'); doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(14); T(`${n + 1}. ${info.titulo}`, mg, 18.5);
        doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(190, 210, 228); T(`Objetivo: ${PAGINAS[info.pag].oe}${info.subtitulo ? ' · ' + info.subtitulo : ''}`, W - mg, 18.5, { align: 'right' }); y = 32;
      }
      const sub = (k, t) => seccion(completo ? `${n + 1}.${k} ${t}` : `${k}. ${t}`);
      if (info.params && info.params.length) { sub(1, 'Parámetros de la consulta'); doc.setFontSize(9); info.params.forEach(([k, v], i) => { const ls = doc.splitTextToSize(PDFTXT(v), cw - 58), h = Math.max(6, ls.length * 4.2 + 1.8); espacio(h); if (i % 2 === 0) { doc.setFillColor(...C.papel); doc.rect(mg, y - 4, cw, h, 'F'); } doc.setFont('helvetica', 'bold'); doc.setTextColor(...C.tinta2); T(k, mg + 2, y); doc.setFont('helvetica', 'normal'); doc.setTextColor(...C.tinta); doc.text(ls, mg + 58, y); y += h; }); y += 2; }
      if (info.kpis && info.kpis.length) { sub(2, 'Indicadores clave'); const pf = 3, bw = (cw - 8) / pf, bh = 21; info.kpis.forEach((k, i) => { if (i % pf === 0) { espacio(bh + 3); if (i) y += bh + 3; } const x = mg + (i % pf) * (bw + 4); doc.setFillColor(...C.papel); doc.setDrawColor(...C.linea); doc.setLineWidth(.2); doc.roundedRect(x, y - 4, bw, bh, 1.5, 1.5, 'FD'); doc.setFillColor(...C.naval); doc.rect(x, y - 4, 1.2, bh, 'F'); doc.setFontSize(7.6); doc.setTextColor(...C.tinta2); doc.text(doc.splitTextToSize(PDFTXT(k[0]), bw - 5)[0], x + 3.5, y); doc.setFont('helvetica', 'bold'); doc.setFontSize(13.5); doc.setTextColor(...C.tinta); doc.text(doc.splitTextToSize(PDFTXT(k[1]), bw - 5)[0], x + 3.5, y + 7.5); doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor(...C.tinta2); doc.text(doc.splitTextToSize(PDFTXT(k[2]), bw - 5).slice(0, 2), x + 3.5, y + 12); }); y += bh + 4; }
      if (info.conclusion) {
        sub(3, 'Conclusión'); doc.setFontSize(9.8); const ls = doc.splitTextToSize(PDFTXT(info.conclusion.texto), cw - 10), h = ls.length * 4.6 + 8; espacio(Math.min(h, 120));
        doc.setFillColor(...C.verdeC); doc.rect(mg, y - 4, cw, h, 'F'); doc.setFillColor(...C.verde); doc.rect(mg, y - 4, 1.8, h, 'F'); doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.setTextColor(...C.verde); T(info.conclusion.titulo, mg + 5, y + .5); doc.setFont('helvetica', 'normal'); y += 6;
        doc.setFontSize(9.8); doc.setTextColor(...C.tinta); ls.forEach(l => { if (y > H - 18) nueva(); doc.text(l, mg + 5, y); y += 4.6; }); y += 3;
        if (info.conclusion.recs && info.conclusion.recs.length) { sub(4, 'Recomendaciones'); info.conclusion.recs.forEach((r, i) => { doc.setFontSize(9.5); const l2 = doc.splitTextToSize(PDFTXT(r), cw - 10); espacio(l2.length * 4.4 + 2); doc.setFillColor(...C.verde); doc.circle(mg + 2.5, y - 1.2, 2.2, 'F'); doc.setTextColor(255, 255, 255); doc.setFontSize(7.5); doc.setFont('helvetica', 'bold'); T(String(i + 1), mg + 2.5, y, { align: 'center' }); doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(...C.tinta); doc.text(l2, mg + 7, y); y += l2.length * 4.4 + 2; }); }
      }
      if (info.imgs.length) {
        espacio(95); sub(5, 'Gráficos y lectura'); const gw = (cw - 6) / 2;
        const items = info.imgs.map(im => { const w = im.full ? cw : gw, ih = Math.min(im.full ? 150 : 72, w * im.ratio), iw = ih / im.ratio; doc.setFontSize(8.2); const lt = doc.splitTextToSize(PDFTXT(im.lectura ? 'Lectura: ' + im.lectura : ''), w - 2).slice(0, 5); doc.setFontSize(9.3); const tt = doc.splitTextToSize(PDFTXT(im.titulo), w - 2).slice(0, 2); return Object.assign({ w, ih, iw, lt, tt, alto: tt.length * 4.2 + ih + 4.5 + lt.length * 3.6 + 4 }, im); });
        const filas = []; let pend = null; items.forEach(it => { if (it.full) { if (pend) { filas.push([pend]); pend = null; } filas.push([it]); } else if (pend) { filas.push([pend, it]); pend = null; } else pend = it; }); if (pend) filas.push([pend]);
        filas.forEach(f => { const al = Math.max(...f.map(it => it.alto)); espacio(al + 2); const y0 = y; f.forEach((it, c) => { const x = mg + (it.full ? 0 : c * (gw + 6)); doc.setFont('helvetica', 'bold'); doc.setFontSize(9.3); doc.setTextColor(...C.naval); doc.text(it.tt, x, y0); doc.setFont('helvetica', 'normal'); let yy = y0 + it.tt.length * 4.2 - 1.5; doc.setDrawColor(...C.linea); doc.setLineWidth(.2); doc.rect(x, yy, it.w, it.ih + 2); doc.addImage(it.url, 'PNG', x + (it.w - it.iw) / 2, yy + 1, it.iw, it.ih, undefined, 'FAST'); yy += it.ih + 6; doc.setFontSize(8.2); doc.setTextColor(...C.tinta2); doc.text(it.lt, x, yy); }); y = y0 + al + 2; });
      }
      (info.tablas || []).forEach((tb, ti) => {
        if (!tb.filas || !tb.filas.length) return; sub(6 + ti, tb.titulo); const tot = sum(tb.anchos), an = tb.anchos.map(v => v / tot * cw);
        const cab = () => { espacio(8); doc.setFillColor(...C.naval); doc.rect(mg, y - 4, cw, 6.5, 'F'); doc.setFont('helvetica', 'bold'); doc.setFontSize(7.8); doc.setTextColor(255, 255, 255); let x = mg; tb.cab.forEach((c, i) => { doc.text(doc.splitTextToSize(PDFTXT(c), an[i] - 2)[0], x + 1.2, y); x += an[i]; }); doc.setFont('helvetica', 'normal'); y += 5.5; };
        cab(); tb.filas.forEach((f, ri) => { doc.setFontSize(7.8); const cells = f.map((c, i) => doc.splitTextToSize(PDFTXT(c), an[i] - 2.4)), h = Math.max(...cells.map(c => c.length)) * 3.4 + 2.2; if (y + h > H - 18) { nueva(); cab(); } if (ri % 2) { doc.setFillColor(...C.papel); doc.rect(mg, y - 3.4, cw, h, 'F'); } doc.setTextColor(...C.tinta); let x = mg; cells.forEach((c, i) => { doc.text(c, x + 1.2, y); x += an[i]; }); y += h; }); y += 3;
      });
    });
    espacio(26); y += 2; doc.setDrawColor(...C.linea); doc.line(mg, y, W - mg, y); y += 5;
    parrafo('Nota metodológica. Las probabilidades son estimaciones de largo plazo basadas en la sismicidad instrumental registrada por el IGP; no predicen la fecha, el lugar ni la magnitud de un sismo y no reemplazan las alertas oficiales del IGP ni del INDECI. Probabilidad: al menos un sismo M >= 5.0 con epicentro a 50 km o menos del centro del distrito o del local escolar (modelo KDE + binomial negativa, validado 2011–2025). Precios y proyecciones: Tablas 22 y 23 del informe; fuera de esos escenarios, supuestos conservadores.', 8, C.tinta2);
    parrafo('Fuentes: Instituto Geofísico del Perú (2026), catálogo sísmico instrumental 1960–2026; Minedu – ESCALE, padrón de instituciones educativas; INEI, límites distritales. Elaboración: Coronado Saavedra, N. y Robles Lázaro, J. Á. Proyecto integrador, ' + (CFG.INSTITUCION || 'Tecsup 2026-II') + '.', 8, C.tinta2);
    const np = doc.getNumberOfPages(); for (let i = 1; i <= np; i++) { doc.setPage(i); doc.setDrawColor(...C.linea); doc.setLineWidth(.2); doc.line(mg, H - 12, W - mg, H - 12); doc.setFontSize(7.5); doc.setTextColor(...C.tinta2); T(`SismoEscuela Lima–Callao · ${titulo} · ${consulta}`.slice(0, 120), mg, H - 7.5); T(`Página ${i} de ${np}`, W - mg, H - 7.5, { align: 'right' }); if (i > 1 && !completo) { doc.setFillColor(...C.naval); doc.rect(0, 0, W, 6, 'F'); } }
    const base = (completo ? 'Integral_' + (cq ? cq.nombre : dq.distrito) : (caps[0].subtitulo || caps[0].titulo)).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 70);
    doc.save(`SismoEscuela_Informe_${base}_${ahora.toISOString().slice(0, 10)}.pdf`); aviso(completo ? `Informe integral descargado (${np} páginas, ${caps.length} secciones).` : 'Informe de la página descargado.');
  }
  function descargarCSV(pag) {
    const c = INF[pag] && INF[pag].csv; if (!c) { aviso('Esta página no tiene datos para exportar.'); return; }
    const q = v => { const s = v == null ? '' : String(v); return /[",;\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + [c.cab, ...c.filas].map(f => f.map(q).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' })); a.download = `SismoEscuela_${c.nombre}.csv`;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); aviso(`${fmtN(c.filas.length)} filas exportadas a CSV.`);
  }

  if (!leer('sismoescuela:guia3', 0) && !/[?&]sinGuia/.test(location.search)) $('#guia').hidden = false;
  mostrar();
  window.SismoEscuela = { generarPDF, descargarCSV, INF, ST, COLS, render: () => render(), elegirColegio };
})();
