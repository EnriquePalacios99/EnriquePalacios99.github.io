{
const CAPS = [
  'Programar como forma de pensar (Programming as a way of thinking)',
  'Variables y sentencias (Variables and statements)',
  'Funciones (Functions)',
  'Funciones e interfaces (Functions and interfaces)',
  'Condicionales y recursión (Conditionals and recursion)',
  'Valores de retorno (Return values)',
  'Iteración y búsqueda (Iteration and search)',
  'Textos y expresiones regulares (Strings and regular expressions)',
  'Listas (Lists)',
  'Diccionarios (Dictionaries)',
  'Tuplas (Tuples)',
  'Análisis y generación de texto (Text analysis and generation)',
  'Archivos y bases de datos (Files and databases)',
  'Clases y funciones (Classes and functions)',
  'Clases y métodos (Classes and methods)',
  'Clases y objetos (Classes and objects)',
  'Herencia (Inheritance)',
  'Extras de Python (Python extras)'
];
const NIV = ['', 'Fácil (Easy)', 'Media (Medium)', 'Difícil (Hard)'], CLAVE = 'practica-python-v1', LIMITE = 5000, PAUSA = 700;
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt() + ';');
const md = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');
const liga = n => `https://allendowney.github.io/ThinkPython/chap${String(n).padStart(2, '0')}.html`;

// Avance guardado: { id: { code, ok, tries } }
let datos = {}, P = [], TEO = {}, cap = 0, act = null, fin = 0, tic = 0;
const limpio = o => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([, v]) => v && typeof v === 'object')
  .map(([k, v]) => [k, { ...(typeof v.code === 'string' && { code: v.code }), ok: !!v.ok, tries: v.tries | 0 }]));
try { datos = limpio(JSON.parse(localStorage.getItem(CLAVE))); } catch {}
const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(datos)); } catch { $('motor').textContent = 'Este navegador no permite guardar tu avance.'; } };
const de = id => datos[id] ??= { ok: false, tries: 0 };

// --- Motor de Python ---
let w, listo, n = 0, espera = null;
function motor() {
  listo = new Promise((si, no) => {
    w = new Worker('trabajador.js?v=2');
    w.onerror = () => no(Error('No se pudo cargar Python. Revisa tu conexión y recarga la página.'));
    w.onmessage = ({ data }) => {
      if (data.listo) { si(); if (!espera) $('motor').textContent = 'Python listo'; }
      else if (data.fallo) no(Error('No se pudo cargar Python. Revisa tu conexión y recarga la página.'));
      else if (espera && data.n === espera.n) espera.fin(data);
    };
  });
  listo.catch(e => $('motor').textContent = e.message);
}
async function correr(code, pre, tests) {
  $('motor').textContent = 'Cargando Python (la primera vez tarda unos segundos)…';
  await listo;
  $('motor').textContent = 'Ejecutando…';
  return new Promise(si => {
    const yo = ++n;
    const t = setTimeout(() => { w.terminate(); espera = null; motor(); si({ error: `Tiempo agotado (Time Limit Exceeded): tu código pasó de ${LIMITE / 1000} segundos. Revisa si hay un bucle infinito (infinite loop) o si la solución es muy lenta.` }); }, LIMITE);
    espera = { n: yo, fin: d => { clearTimeout(t); espera = null; $('motor').textContent = 'Python listo'; si(d); } };
    w.postMessage({ n: yo, code, pre, tests: JSON.stringify(tests) });
  });
}

// --- Editor ---
let ed = null;
const leer = () => ed ? ed.getValue() : $('codigo').value;
const poner = v => { if (ed) { ed.setValue(v); ed.clearHistory(); } else $('codigo').value = v; };
// En la entrevista se parte de cero y el código se guarda al terminar, para no pisar lo anterior mientras escribes.
const conservar = () => { if (act && leer() !== act.start) { de(act.id).code = leer(); guardar(); } };
const cambio = () => {
  if (!act) return;
  marcarLinea(null); $('res').classList.add('viejo');
  clearTimeout(reposo); if ($('auto').checked) reposo = setTimeout(ejecutar, PAUSA);
  const v = leer();
  if (fin || (v === act.start && !datos[act.id])) return;
  de(act.id).code = v; guardar();
};
// Pinta en rojo la línea del error y escribe la causa debajo.
let marca = null, reposo = 0;
function marcarLinea(x) {
  if (marca) { ed.removeLineClass(marca.l, 'background', 'lin-mal'); ed.removeLineClass(marca.l, 'gutter', 'num-mal'); marca.w.clear(); marca = null; }
  if (!ed || !x?.linea || x.linea > ed.lineCount()) return;
  const l = ed.getLineHandle(x.linea - 1), n = document.createElement('div');
  n.className = 'nota-mal'; n.textContent = `↑ Línea ${x.linea} · ${x.err}`;
  ed.addLineClass(l, 'background', 'lin-mal'); ed.addLineClass(l, 'gutter', 'num-mal');
  marca = { l, w: ed.addLineWidget(l, n, { coverGutter: true }) };
}
function editor() {
  if (window.CodeMirror) {
    ed = CodeMirror.fromTextArea($('codigo'), { mode: 'python', lineNumbers: true, indentUnit: 4, matchBrackets: true, autoCloseBrackets: true, inputStyle: 'contenteditable', screenReaderLabel: 'Editor de Python',
      extraKeys: { Tab: c => c.somethingSelected() ? c.indentSelection('add') : c.execCommand('insertSoftTab'), 'Shift-Tab': 'indentLess', Esc: () => $('correr').focus() } });
    ed.on('change', (_, c) => c.origin !== 'setValue' && cambio());
  } else $('codigo').addEventListener('input', cambio);
}

// --- Inicio ---
function pintar() {
  const hechos = P.filter(q => datos[q.id]?.ok).length;
  $('avance').textContent = `${hechos} de ${P.length} resueltos`;
  $('barra').max = P.length; $('barra').value = hechos;
  $('seguir').disabled = hechos === P.length;
  $('caps').innerHTML = ['Todos los capítulos', ...CAPS].map((t, i) => {
    const qs = P.filter(q => !i || q.ch === i), h = qs.filter(q => datos[q.id]?.ok).length;
    return `<li><button data-c="${i}" aria-pressed="${cap === i}"><b>${i || ''}</b><span>${t}</span><small>${h}/${qs.length}</small><progress max="${qs.length}" value="${h}" aria-hidden="true"></progress></button></li>`;
  }).join('');
  lista();
}
const plano = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function lista() {
  const b = plano($('buscar').value.trim()), nv = +$('nivel').value, es = $('estado').value, ml = $('soloml').checked;
  const qs = P.filter(q => (!cap || q.ch === cap) && (!nv || q.lv === nv) && (!ml || q.ml) && (!es || (es === 'si') === !!datos[q.id]?.ok)
    && (!b || plano(q.title + ' ' + q.text + ' ' + CAPS[q.ch - 1]).includes(b)));
  $('lista').innerHTML = qs.map(q => {
    const d = datos[q.id], e = d?.ok ? ['s', 'Resuelto'] : d?.tries ? ['a', 'Intentado'] : ['', 'Sin resolver'];
    return `<li><a href="#p-${q.id}"><span class="pto ${e[0]}" role="img" aria-label="${e[1]}"></span><strong>${esc(q.title)}</strong><span class="n${q.lv}">${NIV[q.lv]}</span><small>Cap. ${q.ch}: ${CAPS[q.ch - 1]}${q.ml ? ' · ML y AI' : ''}</small></a></li>`;
  }).join('');
  $('lista').hidden = !qs.length; $('vacio').hidden = !!qs.length;
}

// --- Glosario ---
let G = null;
async function glosario() {
  if (!G) {
    try { const r = await fetch('glosario.json?v=2'); if (!r.ok) throw 0; G = await r.json(); }
    catch { $('gcuenta').textContent = 'No se pudo cargar el glosario. Recarga la página.'; return; }
    $('gcap').innerHTML = '<option value="">Todos</option>' + CAPS.map((c, i) => G.some(g => g.ch === i + 1) ? `<option value="${i + 1}">${i + 1}. ${c}</option>` : '').join('');
  }
  const b = plano($('gbuscar').value.trim()), c = +$('gcap').value, o = $('gorden').value;
  const gs = G.filter(g => (!c || g.ch === c) && (!b || plano([g.es, g.en, g.des, g.den].join(' ')).includes(b)))
    // Primero lo que coincide en el nombre; después lo que solo coincide en la definición.
    .sort((x, y) => (b && !plano(x.es + ' ' + x.en).includes(b)) - (b && !plano(y.es + ' ' + y.en).includes(b)) || (o === 'ch' ? x.ch - y.ch : 0) || (o === 'en' ? x.en.localeCompare(y.en, 'en') : x.es.localeCompare(y.es, 'es')));
  $('gcuenta').textContent = gs.length ? `${gs.length} ${gs.length === 1 ? 'término' : 'términos'}` : 'Ningún término coincide con tu búsqueda.';
  $('terminos').hidden = !gs.length;
  $('terminos').innerHTML = gs.map(g => `<div><dt>${esc(g.es)}<span lang="en">${esc(g.en)}</span><a href="${liga(g.ch)}">Capítulo ${g.ch}</a></dt><dd><p>${esc(g.des)}</p><p lang="en">${esc(g.den)}</p></dd><dd><pre>${esc(g.ej)}</pre></dd></div>`).join('');
}
['gbuscar', 'gcap', 'gorden'].forEach(i => $(i).addEventListener('input', glosario));

// --- Taller ---
function enunciado(q) {
  const ent = fin > 0;
  $('enun').innerHTML = `<p class="meta"><span class="n${q.lv}">${NIV[q.lv]}</span> · <a href="${liga(q.ch)}">Capítulo ${q.ch}: ${CAPS[q.ch - 1]}</a></p>
    <h1>${esc(q.title)}</h1><p>${md(q.text)}</p><h2>Ejemplos</h2>
    ${q.tests.slice(0, q.v).map(t => `<pre>&gt;&gt;&gt; ${esc(t[0])}\n${esc(t[2] === 'out' ? salida(t[1]) : t[1])}</pre>`).join('')}
    ${ent ? '<p class="meta">Durante la entrevista, la teoría, las pistas y la solución están ocultas. Explica en voz alta tu enfoque y su complejidad (time complexity) antes de escribir.</p>'
      : `<details id="teoria"><summary>Repaso de teoría (Theory review)</summary>${q.teo.map(k => TEO[k]).filter(Boolean).map(t => `<h3>${esc(t.t)}</h3><p>${md(t.d)}</p><pre>${esc(t.ej)}</pre>`).join('')}<p>¿Quieres más detalle? Lee el <a href="${liga(q.ch)}">capítulo ${q.ch} del libro</a> o busca el término en el <a href="#glosario">glosario</a>.</p></details>
        <details><summary>Cómo plantearlo (Approach)</summary><ol class="pasos">${q.pasos.map(p => `<li>${md(p)}</li>`).join('')}</ol></details><details><summary>Ver una pista (Hint)</summary><p>${md(q.hint)}</p></details><details><summary>Ver la solución (Solution)</summary><pre>${esc(q.sol)}</pre><p>${md(q.why)}</p></details>`}`;
  const i = P.indexOf(q); $('ant').disabled = !i || ent; $('sig').disabled = i === P.length - 1 || ent;
}
function abrir(q) {
  act = q; clearTimeout(reposo); marcarLinea(null);
  enunciado(q);
  poner(fin ? q.start : datos[q.id]?.code ?? q.start);
  $('resp').innerHTML = ''; $('expr').value = q.tests[0][0];
  document.title = q.title + ' · Práctica de Python';
  pendientes();
  if ($('auto').checked && leer() !== q.start) ejecutar();
}
// Texto impreso esperado: '...\n' en Python se muestra como líneas reales.
const salida = r => r.slice(1, -1).replace(/\\n/g, '\n').replace(/\n$/, '') || '(no imprime nada)';
const icono = c => `<span class="ico" aria-hidden="true">${{ ok: '✓', mal: '✗' }[c] ?? '·'}</span>`;
const fila = (c, et, call, cuerpo = '') => `<li class="caso ${c}">${icono(c)}<div><p><strong>${et}</strong> <code>${esc(call)}</code></p>${cuerpo}</div></li>`;
function pendientes() {
  $('res').classList.remove('viejo');
  $('resumen').className = ''; $('resumen').textContent = `${act.tests.length} pruebas (tests) pendientes`;
  $('extra').innerHTML = $('auto').checked ? '<p>Se ejecutan solas cuando dejas de escribir.</p>' : '<p>Pulsa Ejecutar pruebas cuando quieras comprobar tu código.</p>';
  $('casos').innerHTML = act.tests.map(t => fila('', 'Pendiente', t[0])).join('');
}

// Una ejecución a la vez. Si el código cambia mientras corre, se repite al terminar con la última versión.
let ocupado = false, repetir = false;
async function turno(q, code, tests) {
  try { return await correr(code, q.pre, tests); } catch (e) { return { error: e.message }; }
}
async function ejecutar() {
  clearTimeout(reposo);
  if (!act) return;
  if (ocupado) { repetir = true; return; }
  ocupado = true; repetir = false;
  const q = act, code = leer();
  const r = await turno(q, code, q.tests);
  ocupado = false;
  if (act === q && leer() === code) mostrar(q, code, r);
  else if (act && $('auto').checked && leer() !== act.start) repetir = true;
  if (repetir) ejecutar();
}
const detalle = x => `<dl>${x.dif ? `<dt>Qué falla</dt><dd class="mal txt">${esc(x.dif)}</dd>` : ''}${
  x.err ? `<dt>Error</dt><dd class="mal">${x.linea ? `Línea ${x.linea} · ` : ''}${esc(x.err)}</dd>${x.ayuda ? `<dt>Qué revisar</dt><dd class="txt">${esc(x.ayuda)}</dd>` : ''}` : `<dt>Obtenido (Output)</dt><dd>${esc(x.got)}</dd>`}${
  x.want !== undefined ? `<dt>Esperado (Expected)</dt><dd>${esc(x.want)}</dd>` : ''}${x.out ? `<dt>Impreso (stdout)</dt><dd>${esc(x.out)}</dd>` : ''}</dl>`;
function mostrar(q, code, r) {
  $('res').classList.remove('viejo');
  const n = q.tests.length;
  if (r.error) {
    marcarLinea(null);
    $('resumen').className = 'mal'; $('resumen').textContent = 'No se pudo completar';
    $('extra').innerHTML = `<p>${esc(r.error)}</p>`;
    $('casos').innerHTML = q.tests.map(t => fila('mal', 'Sin terminar', t[0])).join('');
    return;
  }
  const ok = r.res.filter(x => x.ok).length, bien = ok === n;
  marcarLinea(r.res.find(x => x.linea));
  if (code !== q.start) { const d = de(q.id); d.tries = 1; if (bien) { d.ok = true; d.code = code; } guardar(); }
  $('resumen').className = bien ? 'ok' : 'mal';
  $('resumen').textContent = bien ? `Resuelto: pasan las ${n} pruebas (All tests passed)` : `Pasan ${ok} de ${n} pruebas (tests)`;
  const visto = new Set();
  $('casos').innerHTML = q.tests.map((t, i) => {
    const x = r.res[i];
    if (x?.ayuda) { if (visto.has(x.ayuda)) x.ayuda = ''; else visto.add(x.ayuda); }
    // Si el código no carga, el error se explica una vez y las demás pruebas fallan por lo mismo.
    if (!x) return fila('mal', 'Falla (Failed)', t[0], '<p class="txt">Falla por el mismo error.</p>');
    return x.ok ? fila('ok', 'Pasa (Passed)', x.call, x.out ? `<dl><dt>Impreso (stdout)</dt><dd>${esc(x.out)}</dd></dl>` : '') : fila('mal', 'Falla (Failed)', x.call, detalle(x));
  }).join('');
  if (bien && fin) terminar(true);
  $('extra').innerHTML = bien ? `<p>${md(q.why)}</p>${P.some(p => !datos[p.id]?.ok) ? '<button id="otro" class="pri">Siguiente sin resolver</button>' : ''}` : '';
}
async function propia() {
  const x = $('expr').value.trim(), q = act;
  if (!x || !q || ocupado) return;
  ocupado = true;
  const r = await turno(q, leer(), [[x, null]]);
  ocupado = false;
  if (act === q) {
    if (r.res) marcarLinea(r.res[0].linea ? r.res[0] : null);
    $('resp').innerHTML = r.error ? `<p class="mal">${esc(r.error)}</p>` : `<div class="caso">${detalle(r.res[0])}</div>`;
  }
  if (repetir) ejecutar();
}
function proximo() {
  const i = act ? P.indexOf(act) + 1 : 0;
  const q = [...P.slice(i), ...P.slice(0, i)].find(q => !datos[q.id]?.ok);
  if (q) location.hash = 'p-' + q.id;
}

// --- Entrevista: ejercicio al azar, de nivel medio o difícil, sin pistas ---
function empezar() {
  const base = P.filter(q => q.ml && q.lv > 1), nuevos = base.filter(q => !datos[q.id]?.ok), de_ = nuevos.length ? nuevos : base;
  const q = de_[Math.random() * de_.length | 0];
  fin = Date.now() + 25 * 60000;
  $('reloj').hidden = $('finent').hidden = false; $('reloj').className = '';
  clearInterval(tic); tic = setInterval(marcar, 500); marcar();
  if (location.hash === '#p-' + q.id) ruta(); else location.hash = 'p-' + q.id;
}
function marcar() {
  const s = Math.max(0, Math.ceil((fin - Date.now()) / 1000));
  $('reloj').textContent = `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`;
  if (!s) { clearInterval(tic); $('reloj').className = 'fin'; $('reloj').textContent = 'Se acabó el tiempo'; }
}
function terminar(quieto) {
  if (!fin) return;
  const usado = Math.round((25 * 60000 - (fin - Date.now())) / 60000);
  conservar(); clearInterval(tic); fin = 0; $('finent').hidden = true;
  if (quieto) { $('reloj').textContent = `Resuelto en ${usado < 1 ? 'menos de 1' : usado} min`; enunciado(act); }
  else { $('reloj').hidden = true; if (act) abrir(act); }
}

// --- Rutas: #inicio, #glosario y #p-<ejercicio> ---
function ruta() {
  const q = P.find(q => '#p-' + q.id === location.hash);
  if (!fin) $('reloj').hidden = true;
  else if (act && act !== q) terminar();
  const enGlos = location.hash === '#glosario';
  $('inicio').hidden = !!q || enGlos; $('glosario').hidden = !enGlos; $('taller').hidden = !q;
  if (q) { abrir(q); if (ed) ed.refresh(); if (!w) motor(); }
  else { if (fin) terminar(); act = null; document.title = enGlos ? 'Glosario · Práctica de Python' : 'Práctica de Python'; enGlos ? glosario() : pintar(); }
  scrollTo(0, 0);
}

$('caps').onclick = e => { const b = e.target.closest('button'); if (b) { cap = +b.dataset.c; const x = $('caps').scrollLeft; pintar(); $('caps').scrollLeft = x; $('caps').querySelector(`[data-c="${cap}"]`).focus({ preventScroll: true }); } };
['buscar', 'nivel', 'estado', 'soloml'].forEach(i => $(i).addEventListener('input', lista));
$('limpiar').onclick = () => { $('buscar').value = $('nivel').value = $('estado').value = ''; $('soloml').checked = false; cap = 0; pintar(); };
$('seguir').onclick = proximo; $('entrevista').onclick = empezar; $('finent').onclick = () => terminar();
$('ant').onclick = () => location.hash = 'p-' + P[P.indexOf(act) - 1].id;
$('sig').onclick = () => location.hash = 'p-' + P[P.indexOf(act) + 1].id;
$('correr').onclick = () => ejecutar();
$('propia').onsubmit = e => { e.preventDefault(); propia(); };
$('extra').onclick = e => { if (e.target.id === 'otro') proximo(); };
try { $('auto').checked = localStorage.getItem(CLAVE + '-auto') !== 'no'; } catch {}
$('auto').onchange = () => {
  try { localStorage.setItem(CLAVE + '-auto', $('auto').checked ? 'si' : 'no'); } catch {}
  if ($('auto').checked && leer() !== act.start) ejecutar(); else clearTimeout(reposo);
};
// Reiniciar guarda el código anterior para poder deshacer.
let previo = null;
$('reiniciar').onclick = () => {
  if (previo && previo.id === act.id) { poner(previo.code); de(act.id).code = previo.code; previo = null; $('reiniciar').textContent = 'Reiniciar código'; guardar(); marcarLinea(null); ejecutar(); return; }
  previo = { id: act.id, code: leer() }; poner(act.start); de(act.id).code = act.start; guardar(); $('reiniciar').textContent = 'Deshacer reinicio'; clearTimeout(reposo); marcarLinea(null); pendientes();
};
addEventListener('hashchange', () => { previo = null; $('reiniciar').textContent = 'Reiniciar código'; ruta(); });
addEventListener('keydown', e => { if (act && e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); e.stopPropagation(); ejecutar(); } }, true);
$('exportar').onclick = () => {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(datos, null, 1)], { type: 'application/json' }));
  a.download = 'avance-practica-python.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
$('importar').onclick = () => $('archivo').click();
$('archivo').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const o = JSON.parse(await f.text()); if (!o || typeof o !== 'object' || Array.isArray(o)) throw 0;
    const nuevo = limpio(o), ids = Object.keys(nuevo).filter(k => P.some(q => q.id === k)); if (!ids.length) throw 0;
    // Al restaurar, lo ya resuelto en este navegador no se pierde.
    for (const k of ids) datos[k] = { ...nuevo[k], ok: nuevo[k].ok || !!datos[k]?.ok };
    guardar(); pintar(); $('aviso').textContent = `Restauraste ${ids.length} ejercicios.`;
  } catch { $('aviso').textContent = 'Ese archivo no es una copia de tu avance.'; }
};

editor();
const traer = u => fetch(u + '?v=2').then(r => { if (!r.ok) throw 0; return r.json(); });
Promise.all([traer('problemas.json'), traer('teoria.json').catch(() => ({}))]).then(([d, t]) => { P = d; TEO = t; ruta(); })
  .catch(() => $('avance').textContent = 'No se pudieron cargar los ejercicios. Recarga la página.');
}
