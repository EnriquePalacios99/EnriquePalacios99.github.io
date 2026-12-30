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
const NIV = ['', 'Fácil (Easy)', 'Media (Medium)', 'Difícil (Hard)'], CLAVE = 'practica-python-v1', LIMITE = 8000;
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt() + ';');
const md = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');
const liga = n => `https://allendowney.github.io/ThinkPython/chap${String(n).padStart(2, '0')}.html`;

// Avance guardado: { id: { code, ok, tries } }
let datos = {}, P = [], cap = 0, act = null, fin = 0, tic = 0;
const limpio = o => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([, v]) => v && typeof v === 'object')
  .map(([k, v]) => [k, { ...(typeof v.code === 'string' && { code: v.code }), ok: !!v.ok, tries: v.tries | 0 }]));
try { datos = limpio(JSON.parse(localStorage.getItem(CLAVE))); } catch {}
const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(datos)); } catch { $('motor').textContent = 'Este navegador no permite guardar tu avance.'; } };
const de = id => datos[id] ??= { ok: false, tries: 0 };

// --- Motor de Python ---
let w, listo, n = 0, espera = null;
function motor() {
  listo = new Promise((si, no) => {
    w = new Worker('trabajador.js');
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
const cambio = () => { if (!act || fin) return; const v = leer(); if (v === act.start && !datos[act.id]) return; de(act.id).code = v; guardar(); };
function editor() {
  if (window.CodeMirror) {
    ed = CodeMirror.fromTextArea($('codigo'), { mode: 'python', lineNumbers: true, indentUnit: 4, matchBrackets: true, autoCloseBrackets: true, inputStyle: 'contenteditable', screenReaderLabel: 'Editor de Python',
      extraKeys: { Tab: c => c.somethingSelected() ? c.indentSelection('add') : c.execCommand('insertSoftTab'), 'Shift-Tab': 'indentLess', Esc: () => $('probar').focus() } });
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

// --- Taller ---
const codPrueba = t => esc(t[0]);
function abrir(q) {
  act = q;
  const ent = fin > 0;
  $('enun').innerHTML = `<p class="meta"><span class="n${q.lv}">${NIV[q.lv]}</span> · <a href="${liga(q.ch)}">Capítulo ${q.ch}: ${CAPS[q.ch - 1]}</a></p>
    <h1>${esc(q.title)}</h1><p>${md(q.text)}</p><h2>Ejemplos</h2>
    ${q.tests.slice(0, q.v).map(t => `<pre>&gt;&gt;&gt; ${codPrueba(t)}\n${t[2] === 'out' ? esc(salida(t[1])) : esc(t[1])}</pre>`).join('')}
    ${ent ? '<p class="meta">Durante la entrevista, la pista y la solución están ocultas. Explica en voz alta tu enfoque y su complejidad (time complexity) antes de escribir.</p>'
      : `<details><summary>Ver una pista (Hint)</summary><p>${md(q.hint)}</p></details><details><summary>Ver la solución (Solution)</summary><pre>${esc(q.sol)}</pre><p>${md(q.why)}</p></details>`}`;
  poner(ent ? q.start : datos[q.id]?.code ?? q.start);
  $('res').innerHTML = ''; $('expr').value = q.tests[0][0];
  const i = P.indexOf(q); $('ant').disabled = !i || ent; $('sig').disabled = i === P.length - 1 || ent;
  document.title = q.title + ' · Práctica de Python';
}
// Texto impreso esperado: '...\n' en Python se muestra como líneas reales.
const salida = r => r.slice(1, -1).replace(/\\n/g, '\n').replace(/\n$/, '') || '(no imprime nada)';
let ocupado = false;
async function ejecutar(tests, modo) {
  if (ocupado || !act) return;
  ocupado = true; ['probar', 'enviar'].forEach(b => $(b).disabled = true);
  const q = act, code = leer();
  let r;
  try { r = await correr(code, q.pre, tests); } catch (e) { r = { error: e.message }; }
  ocupado = false; ['probar', 'enviar'].forEach(b => $(b).disabled = false);
  let bien = false;
  if (modo === 'enviar' && r.res) {
    const d = de(q.id); d.tries++; d.code = d.code ?? code;
    bien = r.res.length === tests.length && r.res.every(x => x.ok);
    if (bien) d.ok = true;
    guardar();
  }
  if (act === q) mostrar(r, tests, modo, bien);
}
function mostrar(r, tests, modo, bien) {
  if (r.error) { $('res').innerHTML = `<h2 class="mal">No se pudo completar</h2><p>${esc(r.error)}</p>`; return; }
  const ok = r.res.filter(x => x.ok).length;
  const caso = x => `<div class="caso"><code>${esc(x.call)}</code>${modo === 'propia' ? '' : ` <strong class="${x.ok ? 'ok' : 'mal'}">${x.ok ? 'Correcto (Passed)' : 'Incorrecto (Failed)'}</strong>`}<dl>${
    x.err ? `<dt>Error</dt><dd class="mal">${esc(x.err)}</dd>` : `<dt>Resultado (Output)</dt><dd>${esc(x.got)}</dd>`}${
    x.want !== undefined && !x.ok ? `<dt>Esperado (Expected)</dt><dd>${esc(x.want)}</dd>` : ''}${x.out ? `<dt>Impreso (stdout)</dt><dd>${esc(x.out)}</dd>` : ''}</dl></div>`;
  if (modo === 'propia') { $('res').innerHTML = '<h2>Tu llamada</h2>' + r.res.map(caso).join(''); return; }
  if (modo === 'enviar') {
    const malo = r.res.find(x => !x.ok), falta = bien && !fin && P.some(p => !datos[p.id]?.ok);
    $('res').innerHTML = bien
      ? `<h2 class="ok">Resuelto: pasaste los ${tests.length} tests</h2><p>${md(act.why)}</p>${falta ? '<button id="otro" class="pri">Siguiente sin resolver</button>' : ''}`
      : `<h2 class="mal">Pasaste ${ok} de ${tests.length} tests</h2><p>Este es el primero que falla:</p>${caso(malo)}`;
    if (falta) $('otro').onclick = proximo;
    if (bien && fin) terminar(true);
    return;
  }
  $('res').innerHTML = `<h2 class="${ok === tests.length ? 'ok' : 'mal'}">${ok} de ${tests.length} ejemplos correctos</h2>${ok === tests.length ? '<p>Pulsa Enviar para comprobar también los casos ocultos (hidden tests).</p>' : ''}${r.res.map(caso).join('')}`;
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
  if (quieto) { $('reloj').textContent = `Resuelto en ${usado < 1 ? 'menos de 1' : usado} min`; const r = $('res').innerHTML; abrir(act); $('res').innerHTML = r; }
  else { $('reloj').hidden = true; if (act) abrir(act); }
}

// --- Rutas: #inicio y #p-<ejercicio> ---
function ruta() {
  const q = P.find(q => '#p-' + q.id === location.hash);
  if (!fin) $('reloj').hidden = true;
  else if (act && act !== q) terminar();
  $('inicio').hidden = !!q; $('taller').hidden = !q;
  if (q) { abrir(q); if (ed) ed.refresh(); if (!w) motor(); }
  else { if (fin) terminar(); act = null; document.title = 'Práctica de Python'; pintar(); }
  scrollTo(0, 0);
}

$('caps').onclick = e => { const b = e.target.closest('button'); if (b) { cap = +b.dataset.c; const x = $('caps').scrollLeft; pintar(); $('caps').scrollLeft = x; $('caps').querySelector(`[data-c="${cap}"]`).focus({ preventScroll: true }); } };
['buscar', 'nivel', 'estado', 'soloml'].forEach(i => $(i).addEventListener('input', lista));
$('limpiar').onclick = () => { $('buscar').value = $('nivel').value = $('estado').value = ''; $('soloml').checked = false; cap = 0; pintar(); };
$('seguir').onclick = proximo; $('entrevista').onclick = empezar; $('finent').onclick = () => terminar();
$('ant').onclick = () => location.hash = 'p-' + P[P.indexOf(act) - 1].id;
$('sig').onclick = () => location.hash = 'p-' + P[P.indexOf(act) + 1].id;
const probar = () => ejecutar(act.tests.slice(0, act.v), 'probar'), enviar = () => ejecutar(act.tests, 'enviar');
$('probar').onclick = probar; $('enviar').onclick = enviar;
$('propia').onsubmit = e => { e.preventDefault(); const x = $('expr').value.trim(); if (x) ejecutar([[x, null]], 'propia'); };
// Reiniciar guarda el código anterior para poder deshacer.
let previo = null;
$('reiniciar').onclick = () => {
  if (previo && previo.id === act.id) { poner(previo.code); de(act.id).code = previo.code; previo = null; $('reiniciar').textContent = 'Reiniciar código'; guardar(); return; }
  previo = { id: act.id, code: leer() }; poner(act.start); de(act.id).code = act.start; guardar(); $('reiniciar').textContent = 'Deshacer reinicio';
};
addEventListener('hashchange', () => { previo = null; $('reiniciar').textContent = 'Reiniciar código'; ruta(); });
addEventListener('keydown', e => { if (act && e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); e.stopPropagation(); e.shiftKey ? enviar() : probar(); } }, true);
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
fetch('problemas.json').then(r => { if (!r.ok) throw 0; return r.json(); }).then(d => { P = d; ruta(); })
  .catch(() => $('avance').textContent = 'No se pudieron cargar los ejercicios. Recarga la página.');
}
