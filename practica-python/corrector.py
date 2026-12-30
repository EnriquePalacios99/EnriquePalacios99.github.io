import sys, io, json, traceback, contextlib, os
def _same(a, b):
    if isinstance(b, bool) or isinstance(a, bool): return type(a) == type(b) and a == b
    if isinstance(b, float) or isinstance(a, float):
        return isinstance(a, (int, float)) and isinstance(b, (int, float)) and abs(a - b) <= 1e-9 * max(1, abs(b))
    if isinstance(b, (list, tuple)):
        return type(a) == type(b) and len(a) == len(b) and all(map(_same, a, b))
    return type(a) == type(b) and a == b
def _short(s, n=1500): return s if len(s) <= n else s[:n] + '… (recortado)'
def _err(e):
    line = None
    for f in traceback.extract_tb(e.__traceback__):
        if f.filename == 'solucion.py': line = f.lineno
    if isinstance(e, SyntaxError) and e.filename == 'solucion.py': line = e.lineno
    msg = e.msg if isinstance(e, SyntaxError) else str(e)
    return f"{type(e).__name__}: {msg}" + (f"  (línea {line})" if line else '')
def _run(code, pre, tests):
    tests = json.loads(tests) if isinstance(tests, str) else tests
    res = []
    for t in tests:
        call, want, kind = t[0], t[1], (t[2] if len(t) > 2 else '')
        buf = io.StringIO(); ns = {'__name__': 'solucion'}
        r = dict(call=call, ok=False)
        with contextlib.redirect_stdout(buf):
            try:
                exec(pre, ns)
                exec(compile(code, 'solucion.py', 'exec'), ns)
                mark = buf.tell()
                got = eval(call, ns)
                if kind == 'out': got = buf.getvalue()[mark:]
                if want is not None:
                    exp = eval(want, {})
                    r['ok'] = _same(got, exp); r['want'] = _short(repr(exp))
                r['got'] = _short(repr(got))
            except BaseException as e:
                r['err'] = _err(e)
                if want is not None: r['want'] = _short(repr(eval(want, {})))
        r['out'] = '' if kind == 'out' else _short(buf.getvalue(), 4000)
        res.append(r)
        if 'err' in r and r['err'].startswith(('SyntaxError', 'IndentationError', 'TabError')): break
    return json.dumps(res)
