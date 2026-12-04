/*!
 * Mi Calc — вычислительное ядро калькулятора.
 *
 * Работает и в браузере (window.MiCalc), и в Node (module.exports).
 * Специально не использует eval() и новые синтаксисы — парсер написан руками,
 * чтобы код можно было без изменений переиспользовать в VelaJS-приложении.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.MiCalc = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var PRECISION = 12;          // значащих цифр в результате
  var EXP_BIG = 1e12;          // с этого числа переходим на экспоненту
  var EXP_SMALL = 1e-9;        // и с этого — тоже
  var MAX_DEN = 10000;         // максимальный знаменатель дроби
  var FRACTION_EPS = 1e-11;    // допуск при переводе числа в дробь

  var MESSAGES = {
    empty: '0',
    syntax: 'Ошибка',
    div0: 'Деление на 0',
    overflow: 'Слишком большое'
  };

  function CalcError(code) {
    this.code = code;
    this.message = code;
  }
  CalcError.prototype = Object.create(Error.prototype);
  CalcError.prototype.constructor = CalcError;

  /* ------------------------------------------------------------------ *
   *  Подготовка строки
   * ------------------------------------------------------------------ */

  function normalize(src) {
    var str = String(src == null ? '' : src)
      .replace(/\u00a0|\u2009/g, ' ')
      .replace(/[×✕]/g, '*')
      .replace(/[÷∕]/g, '/')
      .replace(/[−–—]/g, '-')
      .replace(/,/g, '.');

    // Смешанное число: «1 1/2» → «(1+1/2)».
    str = str.replace(/(\d+)\s+(\d+)\s*\/\s*(\d+)/g, '($1+$2/$3)');

    // Пробелы вокруг знаков и скобок не несут смысла.
    str = str.replace(/\s*([+\-*/%()])\s*/g, '$1');

    // Оставшийся пробел — недописанное смешанное число.
    if (/\s/.test(str)) return '?';

    return str;
  }

  function countOpenParens(src) {
    var depth = 0;
    for (var i = 0; i < src.length; i++) {
      if (src.charAt(i) === '(') depth++;
      else if (src.charAt(i) === ')') depth--;
      if (depth < 0) return -1;
    }
    return depth;
  }

  /* ------------------------------------------------------------------ *
   *  Токенизатор
   * ------------------------------------------------------------------ */

  function tokenize(src) {
    var tokens = [];
    var i = 0;

    while (i < src.length) {
      var ch = src.charAt(i);

      if ((ch >= '0' && ch <= '9') || ch === '.') {
        var start = i;
        var dots = 0;
        while (i < src.length) {
          var c = src.charAt(i);
          if (c === '.') {
            if (++dots > 1) throw new CalcError('syntax');
          } else if (!(c >= '0' && c <= '9')) {
            break;
          }
          i++;
        }
        var raw = src.slice(start, i);
        if (raw === '.') throw new CalcError('syntax');
        tokens.push({ type: 'num', value: parseFloat(raw) });
        continue;
      }

      if ('+-*/%()'.indexOf(ch) !== -1) {
        tokens.push({ type: ch });
        i++;
        continue;
      }

      throw new CalcError('syntax');
    }

    return tokens;
  }

  /* ------------------------------------------------------------------ *
   *  Рекурсивный спуск
   *
   *  expr    := term (('+' | '-') term)*
   *  term    := unary (('*' | '/') unary)*
   *  unary   := ('+' | '-') unary | percent
   *  percent := primary '%'*
   *  primary := number | '(' expr ')'
   *
   *  Каждый узел возвращает { value, percent } — флаг нужен, чтобы
   *  «200 + 10%» считалось как 200 + 200*10%, а не 200 + 0.1.
   * ------------------------------------------------------------------ */

  function Parser(tokens) {
    this.tokens = tokens;
    this.pos = 0;
  }

  Parser.prototype.peek = function () {
    return this.tokens[this.pos] || null;
  };

  Parser.prototype.next = function () {
    return this.tokens[this.pos++];
  };

  Parser.prototype.parse = function () {
    var node = this.parseExpr();
    if (this.pos < this.tokens.length) throw new CalcError('syntax');
    return node;
  };

  Parser.prototype.parseExpr = function () {
    var left = this.parseTerm();

    for (;;) {
      var t = this.peek();
      if (!t || (t.type !== '+' && t.type !== '-')) break;
      this.next();

      var right = this.parseTerm();
      var value;

      if (right.percent) {
        // «200 + 10%» → 200 + 200 * 0.1
        var delta = left.value * right.value;
        value = t.type === '+' ? left.value + delta : left.value - delta;
      } else {
        value = t.type === '+' ? left.value + right.value : left.value - right.value;
      }

      left = { value: value, percent: false };
    }

    return left;
  };

  Parser.prototype.parseTerm = function () {
    var left = this.parseUnary();

    for (;;) {
      var t = this.peek();
      if (!t || (t.type !== '*' && t.type !== '/')) break;
      this.next();

      var right = this.parseUnary();

      if (t.type === '/') {
        if (right.value === 0) throw new CalcError('div0');
        left = { value: left.value / right.value, percent: false };
      } else {
        left = { value: left.value * right.value, percent: false };
      }
    }

    return left;
  };

  Parser.prototype.parseUnary = function () {
    var t = this.peek();

    if (t && (t.type === '+' || t.type === '-')) {
      this.next();
      var inner = this.parseUnary();
      return {
        value: t.type === '-' ? -inner.value : inner.value,
        percent: inner.percent
      };
    }

    return this.parsePercent();
  };

  Parser.prototype.parsePercent = function () {
    var node = this.parsePrimary();
    var percent = false;

    while (this.peek() && this.peek().type === '%') {
      this.next();
      node = { value: node.value / 100, percent: true };
      percent = true;
    }

    if (!percent) node.percent = false;
    return node;
  };

  Parser.prototype.parsePrimary = function () {
    var t = this.next();

    if (!t) throw new CalcError('syntax');

    if (t.type === 'num') {
      return { value: t.value, percent: false };
    }

    if (t.type === '(') {
      var inner = this.parseExpr();
      var close = this.next();
      if (!close || close.type !== ')') throw new CalcError('syntax');
      return inner;
    }

    throw new CalcError('syntax');
  };

  /* ------------------------------------------------------------------ *
   *  Округление и форматирование
   * ------------------------------------------------------------------ */

  function round(value) {
    if (!isFinite(value) || value === 0) return value;
    return parseFloat(value.toPrecision(PRECISION));
  }

  function groupDigits(intPart) {
    return intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '\u2009');
  }

  /**
   * Число → строка для экрана.
   * options.group === false отключает разряды (нужно для копирования/тестов).
   */
  function format(value, options) {
    var opts = options || {};

    if (typeof value !== 'number' || !isFinite(value)) return '—';
    if (value === 0) return '0';

    var negative = value < 0;
    var abs = Math.abs(value);

    if (abs >= EXP_BIG || abs < EXP_SMALL) {
      var parts = abs.toExponential(6).split('e');
      var mantissa = parts[0].replace(/\.?0+$/, '');
      var exp = parseInt(parts[1], 10);
      return (negative ? '-' : '') + mantissa + 'e' + (exp > 0 ? '+' : '') + exp;
    }

    // Столько знаков после точки, чтобы всего было PRECISION значащих цифр.
    var exponent = Math.floor(Math.log10(abs));
    var decimals = 11 - exponent;
    if (decimals < 0) decimals = 0;
    if (decimals > 20) decimals = 20;

    var fixed = abs.toFixed(decimals);
    if (fixed.indexOf('.') !== -1) {
      fixed = fixed.replace(/0+$/, '').replace(/\.$/, '');
    }

    var dot = fixed.indexOf('.');
    var intPart = dot === -1 ? fixed : fixed.slice(0, dot);
    var fracPart = dot === -1 ? '' : fixed.slice(dot + 1);

    if (opts.group !== false && intPart.length > 3) {
      intPart = groupDigits(intPart);
    }

    return (negative ? '-' : '') + intPart + (fracPart ? '.' + fracPart : '');
  }

  /** Число → строка, которую парсер сможет прочитать обратно. */
  function toInput(value) {
    if (typeof value !== 'number' || !isFinite(value)) return '';
    var str = String(round(value));
    return /e/i.test(str) ? '' : str;
  }

  /**
   * Приближает число обыкновенной дробью (цепные дроби).
   * Возвращает { num, den } или null, если точной «школьной» дроби нет.
   */
  function fraction(value) {
    if (typeof value !== 'number' || !isFinite(value)) return null;
    if (value === 0) return { num: 0, den: 1 };

    var sign = value < 0 ? -1 : 1;
    var x = Math.abs(value);
    var hPrev = 0;
    var hCur = 1;
    var kPrev = 1;
    var kCur = 0;
    var b = x;
    var best = null;

    for (var i = 0; i < 40; i++) {
      var a = Math.floor(b);
      var hNext = a * hCur + hPrev;
      var kNext = a * kCur + kPrev;

      if (!isFinite(hNext) || kNext > MAX_DEN) break;

      hPrev = hCur;
      hCur = hNext;
      kPrev = kCur;
      kCur = kNext;
      best = { num: hCur, den: kCur };

      if (Math.abs(x - hCur / kCur) <= 1e-12 * Math.max(1, x)) break;

      var rest = b - a;
      if (rest < 1e-12) break;
      b = 1 / rest;
    }

    if (!best || best.den === 0) return null;
    if (Math.abs(x - best.num / best.den) > FRACTION_EPS * Math.max(1, x)) return null;

    return { num: sign * best.num, den: best.den };
  }

  /**
   * Раскладывает число на целую часть и правильную дробь.
   * Возвращает { sign, whole, num, den } или null.
   */
  function fractionParts(value) {
    var f = fraction(value);
    if (!f) return null;

    var sign = f.num < 0 ? -1 : 1;
    var abs = Math.abs(f.num);

    return {
      sign: sign,
      whole: Math.floor(abs / f.den),
      num: abs % f.den,
      den: f.den
    };
  }

  /**
   * Дробь в «школьной» записи: 3/4, 1 1/2, -2 3/5, 7.
   * Возвращает null, если число не раскладывается в простую дробь.
   */
  function fractionText(value) {
    var p = fractionParts(value);
    if (!p) return null;

    if (p.den === 1) return String(p.sign * p.whole);

    var sign = p.sign < 0 ? '-' : '';
    if (p.whole) return sign + p.whole + ' ' + p.num + '/' + p.den;
    return sign + p.num + '/' + p.den;
  }

  /* ------------------------------------------------------------------ *
   *  Публичный API
   * ------------------------------------------------------------------ */

  function fail(code) {
    return {
      ok: false,
      error: code,
      message: MESSAGES[code] || MESSAGES.syntax
    };
  }

  /**
   * @param {string} expression
   * @param {{autoClose?: boolean}} [options] autoClose — дописать забытые «)».
   * @returns {{ok:true, value:number, display:string, expression:string}
   *          | {ok:false, error:string, message:string}}
   */
  function evaluate(expression, options) {
    var opts = options || {};
    var src = normalize(expression);

    if (!src) return fail('empty');

    var depth = countOpenParens(src);
    if (depth < 0) return fail('syntax');

    if (depth > 0) {
      if (!opts.autoClose) return fail('syntax');
      var tail = '';
      while (depth-- > 0) tail += ')';
      src += tail;
    }

    try {
      var tokens = tokenize(src);
      if (!tokens.length) return fail('syntax');

      var node = new Parser(tokens).parse();
      var value = round(node.value);

      if (!isFinite(value)) return fail('overflow');

      return {
        ok: true,
        value: value,
        display: format(value),
        expression: src
      };
    } catch (err) {
      return fail(err instanceof CalcError ? err.code : 'syntax');
    }
  }

  return {
    evaluate: evaluate,
    format: format,
    toInput: toInput,
    fraction: fraction,
    fractionParts: fractionParts,
    fractionText: fractionText,
    round: round,
    normalize: normalize,
    countOpenParens: countOpenParens,
    messages: MESSAGES
  };
});
