// Ejecuta Python fuera de la página: si el código se cuelga, la página termina este worker y crea otro.
const V = 'https://cdn.jsdelivr.net/pyodide/v0.27.7/full/';
let run;
const listo = (async () => {
  importScripts(V + 'pyodide.js');
  const [py, src] = await Promise.all([
    loadPyodide({ indexURL: V }),
    fetch('corrector.py?v=2').then(r => { if (!r.ok) throw Error('corrector.py ' + r.status); return r.text(); })
  ]);
  py.runPython(src);
  run = py.globals.get('_run');
})();
listo.then(() => postMessage({ listo: true }), e => postMessage({ fallo: String(e.message || e) }));
onmessage = async ({ data }) => {
  await listo;
  // Las pruebas viajan como JSON y Python las lee como listas.
  try { postMessage({ n: data.n, res: JSON.parse(run(data.code, data.pre, data.tests)) }); }
  catch (e) { postMessage({ n: data.n, error: String(e.message || e) }); }
};
