import sys, io, json, traceback, contextlib, os, re

def _same(a, b):
    if isinstance(b, bool) or isinstance(a, bool): return type(a) == type(b) and a == b
    if isinstance(b, float) or isinstance(a, float):
        return isinstance(a, (int, float)) and isinstance(b, (int, float)) and abs(a - b) <= 1e-9 * max(1, abs(b))
    if isinstance(b, (list, tuple)):
        return type(a) == type(b) and len(a) == len(b) and all(map(_same, a, b))
    return type(a) == type(b) and a == b

def _short(s, n=1500): return s if len(s) <= n else s[:n] + '… (recortado)'
def _r(x): return _short(repr(x), 80)

# Explicación en español de los errores más comunes.
AYUDA = {
    'SyntaxError': 'Python no entiende esta línea. Revisa si falta un paréntesis, una comilla o los dos puntos al final. A veces el fallo está en la línea anterior.',
    'IndentationError': 'La sangría (indentation) no es correcta. El cuerpo de una función, un if o un bucle lleva 4 espacios más.',
    'TabError': 'Mezclaste tabuladores y espacios. Usa solo espacios.',
    'NameError': 'Ese nombre no existe. Revisa si está mal escrito o si lo usas antes de definirlo.',
    'UnboundLocalError': 'Usas una variable local antes de darle un valor.',
    'TypeError': 'Hay una operación o una llamada con un tipo de dato o una cantidad de argumentos que no corresponde.',
    'ValueError': 'El tipo es correcto, pero el valor no sirve para esa operación.',
    'IndexError': 'Pides una posición que no existe. La última es len(lista) - 1.',
    'KeyError': 'Esa clave no está en el diccionario. Comprueba con in o usa get.',
    'AttributeError': 'Ese objeto no tiene ese atributo o método. Si dice NoneType, el valor es None.',
    'ZeroDivisionError': 'Estás dividiendo entre cero. Trata ese caso aparte.',
    'RecursionError': 'La recursión no termina. Revisa el caso base y que cada llamada se acerque a él.',
    'FileNotFoundError': 'No existe un archivo con ese nombre.',
    'ModuleNotFoundError': 'Esa librería no está disponible aquí. Usa solo la librería estándar.',
    'NotImplementedError': 'Falta sobrescribir este método en la clase hija.',
    'AssertionError': 'No se cumplió una condición de assert.',
}

def _error(e):
    tipo = type(e).__name__
    if isinstance(e, SyntaxError) and e.filename == 'solucion.py':
        linea, msg = e.lineno, e.msg
    else:
        linea = next((f.lineno for f in reversed(traceback.extract_tb(e.__traceback__)) if f.filename == 'solucion.py'), None)
        msg = str(e)
    ayuda = next((AYUDA[c.__name__] for c in type(e).__mro__ if c.__name__ in AYUDA), '')
    if linea is None and isinstance(e, NameError):
        ayuda = 'Las pruebas no encuentran ese nombre. Conserva el nombre original de la función o la clase.'
    elif linea is None and isinstance(e, TypeError):
        ayuda = 'Las pruebas no pudieron hacer esta llamada. Revisa los parámetros de tu función.'
    return dict(err=_short(f'{tipo}: {msg}' if msg else tipo, 400), linea=linea, ayuda=ayuda)

def _dif(got, exp, kind):
    """Dice en qué punto se separa el resultado de lo esperado."""
    if kind == 'out':
        if not got: return 'No imprimiste nada. ¿Usaste return en lugar de print?'
        a, b = got.split('\n'), exp.split('\n')
        for i, (x, y) in enumerate(zip(a, b), 1):
            if x != y: return f'La línea {i} impresa es {_r(x)} y debía ser {_r(y)}.'
        return f'Imprimiste {len(a) - 1} líneas y se esperaban {len(b) - 1}.'
    if got is None: return 'Tu función devolvió None. ¿Falta un return?'
    num = (int, float)
    if type(got) != type(exp) and not (isinstance(got, num) and isinstance(exp, num) and not isinstance(got, bool) and not isinstance(exp, bool)):
        return f'El tipo no coincide: devolviste {type(got).__name__} y se esperaba {type(exp).__name__}.'
    if isinstance(exp, (list, tuple, str)):
        for i, (x, y) in enumerate(zip(got, exp)):
            if not _same(x, y): return f'Primera diferencia en el índice {i}: hay {_r(x)} y debía haber {_r(y)}.'
        n = min(len(got), len(exp))
        if len(got) < len(exp): return f'Lo que hay es correcto, pero falta {_r(exp[n:])} al final.' if n else f'Está vacío y se esperaba {_r(exp)}.'
        return f'Sobra {_r(got[n:])} al final.'
    if isinstance(exp, dict):
        for k in exp:
            if k not in got: return f'Falta la clave {_r(k)}.'
            if not _same(got[k], exp[k]): return f'En la clave {_r(k)} hay {_r(got[k])} y debía haber {_r(exp[k])}.'
        for k in got:
            if k not in exp: return f'Sobra la clave {_r(k)}.'
    return ''

def _run(code, pre, tests):
    tests = json.loads(tests) if isinstance(tests, str) else tests
    res = []
    for t in tests:
        call, want, kind = t[0], t[1], (t[2] if len(t) > 2 else '')
        buf = io.StringIO(); ns = {'__name__': 'solucion'}
        r = dict(call=call, ok=False)
        roto = False
        exp = eval(want, {}) if want is not None else None
        if want is not None: r['want'] = _short(repr(exp))
        with contextlib.redirect_stdout(buf):
            try:
                exec(pre, ns)
                try:
                    exec(compile(code, 'solucion.py', 'exec'), ns)
                except BaseException:
                    roto = True
                    raise
                mark = buf.tell()
                got = eval(call, ns)
                if kind == 'out': got = buf.getvalue()[mark:]
                r['got'] = _short(repr(got))
                if want is not None:
                    r['ok'] = bool(_same(got, exp))
                    if not r['ok']: r['dif'] = _dif(got, exp, kind)
            except BaseException as e:
                r.pop('got', None)
                r.update(_error(e))
        r['out'] = '' if kind == 'out' else _short(buf.getvalue(), 4000)
        res.append(r)
        if roto: break  # el código no llega a cargarse: las demás pruebas fallarían igual
    return json.dumps(res)
