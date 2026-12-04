/*!
 * Mi Calc — интерфейс калькулятора Xiaomi Smart Band 9.
 */
(function () {
  'use strict';

  var STORAGE_KEY = 'micalc.history.v1';
  var MODE_KEY = 'micalc.fraction.v1';
  var MAX_HISTORY = 40;
  var MAX_EXPR = 64;

  function $(id) {
    return document.getElementById(id);
  }

  var els = {
    expr: $('expr'),
    result: $('result'),
    resultA11y: $('resultA11y'),
    resultVisual: $('resultVisual'),
    keypad: $('keypad'),
    clear: $('clearBtn'),
    fracToggle: $('fracToggle'),
    fracBtn: $('fracBtn'),
    mixedBtn: $('mixedBtn'),
    display: $('display'),
    clock: $('clock'),
    batteryFill: $('batteryFill'),
    batteryLabel: $('batteryLabel'),
    history: $('history'),
    historyList: $('historyList'),
    historyEmpty: $('historyEmpty'),
    historyBtn: $('historyBtn'),
    historyClose: $('historyClose'),
    historyClear: $('historyClear'),
    toast: $('toast'),
    fsBtn: $('fsBtn'),
    installBtn: $('installBtn')
  };

  var state = {
    expr: '',
    justEvaluated: false,
    error: null,
    resultValue: null,
    displayText: '',
    fraction: loadFractionMode(),
    history: loadHistory()
  };

  /* ------------------------------------------------------------------ *
   *  Хранилище
   * ------------------------------------------------------------------ */

  function loadFractionMode() {
    try {
      return window.localStorage.getItem(MODE_KEY) === '1';
    } catch (err) {
      return false;
    }
  }

  function saveFractionMode() {
    try {
      window.localStorage.setItem(MODE_KEY, state.fraction ? '1' : '0');
    } catch (err) {
      /* не критично */
    }
  }

  function loadHistory() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      var list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list.slice(0, MAX_HISTORY) : [];
    } catch (err) {
      return [];
    }
  }

  function saveHistory() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.history));
    } catch (err) {
      /* приватный режим / file:// — просто живём без истории */
    }
  }

  function addHistory(expr, value) {
    var last = state.history[0];
    if (last && last.expr === expr && last.value === value) return;

    state.history.unshift({
      expr: expr,
      value: value,
      at: Date.now()
    });

    if (state.history.length > MAX_HISTORY) state.history.length = MAX_HISTORY;
    saveHistory();
  }

  /* ------------------------------------------------------------------ *
   *  Помощники
   * ------------------------------------------------------------------ */

  function isOperator(ch) {
    return ch === '+' || ch === '-' || ch === '×' || ch === '÷';
  }

  function countOpen(expr) {
    var n = 0;
    for (var i = 0; i < expr.length; i++) {
      if (expr.charAt(i) === '(') n++;
      else if (expr.charAt(i) === ')') n--;
    }
    return n;
  }

  function haptic(ms) {
    if (!navigator.vibrate) return;
    try {
      navigator.vibrate(ms);
    } catch (err) {
      /* не критично */
    }
  }

  function reset() {
    state.expr = '';
    state.justEvaluated = false;
    state.error = null;
    state.resultValue = null;
    state.displayText = '';
  }

  /** Как показать выражение: в режиме дробей «÷» — дробная черта. */
  function prettyExpr(expr) {
    var out = state.fraction ? expr.replace(/÷/g, '/') : expr;
    var spaced = '';

    // Пробелы вокруг операторов, чтобы «1 1/2+1 1/3» не слипалось.
    for (var i = 0; i < out.length; i++) {
      var ch = out.charAt(i);
      var prev = i > 0 ? out.charAt(i - 1) : '';

      if (ch === '+' || ch === '×' || ch === '÷') {
        spaced += ' ' + ch + ' ';
      } else if (ch === '-') {
        var unary = i === 0 || prev === '(' || isOperator(prev);
        spaced += unary ? ch : ' ' + ch + ' ';
      } else {
        spaced += ch;
      }
    }

    return spaced;
  }

  /**
   * Дробь для показа: null, если режим дробей выключен,
   * число целое или «красивой» дроби нет.
   */
  function fractionInfo(value) {
    if (!state.fraction || typeof value !== 'number' || !isFinite(value)) return null;

    var parts = MiCalc.fractionParts(value);
    if (!parts || parts.den === 1) return null;

    var text = MiCalc.fractionText(value);
    if (!text || text.length > 14) return null;

    return parts;
  }

  /** Число в текущем формате: десятичная дробь или обыкновенная. */
  function valueText(value) {
    return fractionInfo(value) ? MiCalc.fractionText(value) : MiCalc.format(value);
  }

  function numberToInput(value) {
    if (state.fraction) {
      var text = MiCalc.fractionText(value);
      if (text && text.length <= 14) return text;
    }
    return MiCalc.toInput(value);
  }

  /* ------------------------------------------------------------------ *
   *  Ввод
   * ------------------------------------------------------------------ */

  function inputDigit(digit) {
    if (state.error) reset();
    if (state.justEvaluated) reset();
    if (state.expr.length >= MAX_EXPR) return;

    var expr = state.expr;
    if (expr.charAt(expr.length - 1) === ')') expr += '×';

    // «0», «5+0» → «5», «5+7»
    if (/(^|[+\-×÷(])0$/.test(expr)) expr = expr.slice(0, -1);

    state.expr = expr + digit;
  }

  function inputDot() {
    if (state.error) reset();
    if (state.justEvaluated) reset();
    if (state.expr.length >= MAX_EXPR) return;

    var expr = state.expr;
    var last = expr.charAt(expr.length - 1);

    if (last === '.') return;

    if (!expr || isOperator(last) || last === '(') {
      state.expr = expr + '0.';
      return;
    }

    if (last === ')') {
      state.expr = expr + '×0.';
      return;
    }

    var tail = expr.match(/[0-9.]+$/);
    if (tail && tail[0].indexOf('.') !== -1) return;

    state.expr = expr + '.';
  }

  function inputOperator(op) {
    if (state.error) reset();

    if (state.justEvaluated) {
      state.expr = numberToInput(state.resultValue);
      state.justEvaluated = false;
      state.resultValue = null;

      if (!state.expr) {
        reset();
        if (op === '-') state.expr = '-';
        return;
      }
    }

    var expr = state.expr;
    if (!expr) {
      if (op === '-') state.expr = '-';
      return;
    }

    // «1 1» + деление → дробная черта: получается «1 1/2».
    if (op === '÷' && /\d+ \d+$/.test(expr)) {
      state.expr = expr + '/';
      return;
    }

    var last = expr.charAt(expr.length - 1);

    if (last === '(') {
      if (op === '-') state.expr = expr + '-';
      return;
    }

    if (last === '.') {
      expr = expr.slice(0, -1);
      last = expr.charAt(expr.length - 1);
    }

    if (isOperator(last)) {
      var before = expr.charAt(expr.length - 2);

      if (op === '-' && (isOperator(before) || before === '(' || before === '')) {
        state.expr = expr + '-';
      } else if (isOperator(before) || before === '(') {
        state.expr = expr.slice(0, -2) + op;
      } else {
        state.expr = expr.slice(0, -1) + op;
      }
      return;
    }

    state.expr = expr + op;
  }

  function inputPercent() {
    if (state.error) reset();

    if (state.justEvaluated) {
      state.expr = numberToInput(state.resultValue);
      state.justEvaluated = false;
      state.resultValue = null;
    }

    var expr = state.expr;
    if (!expr) return;

    var last = expr.charAt(expr.length - 1);
    if (isOperator(last) || last === '(' || last === '%' || last === '.') return;

    state.expr = expr + '%';
  }

  function inputParen() {
    if (state.error) reset();
    if (state.justEvaluated) reset();
    if (state.expr.length >= MAX_EXPR) return;

    var expr = state.expr;
    var last = expr.charAt(expr.length - 1);
    var isValue = /[0-9)%]/.test(last);

    if (isValue) {
      state.expr = countOpen(expr) > 0 ? expr + ')' : expr + '×(';
    } else {
      state.expr = expr + '(';
    }
  }

  /** Можно ли начать смешанное число: «1» → «1 », дальше «1/2». */
  function canInsertMixed() {
    if (state.justEvaluated || state.error) return false;

    var expr = state.expr;
    if (!expr || /\s$/.test(expr)) return false;

    return /(^|[+\-×÷(])\d+$/.test(expr);
  }

  function inputMixed() {
    if (!canInsertMixed()) return;
    if (state.expr.length >= MAX_EXPR) return;
    state.expr += ' ';
  }

  /**
   * Клавиша «a/b»: после числителя ставит дробную черту.
   * Смешанное число: «1» → «1 1/2» — сначала чип «1 1/2», потом «a/b».
   */
  function inputFraction() {
    if (state.error) reset();

    if (state.justEvaluated) {
      state.expr = numberToInput(state.resultValue);
      state.justEvaluated = false;
      state.resultValue = null;
    }

    if (state.expr.length >= MAX_EXPR) return;

    var expr = state.expr;
    var last = expr.charAt(expr.length - 1);

    if (!expr || isOperator(last) || last === '(') {
      toast('Сначала числитель');
      return;
    }

    if (last === ' ') {
      toast('Введите числитель дроби');
      return;
    }

    if (last === '/') {
      toast('Введите знаменатель');
      return;
    }

    if (last === '%' || last === ')') {
      toast('Дробь ставится после числа');
      return;
    }

    if (!/[0-9]$/.test(last)) return;

    if (/\/\d*$/.test(expr)) {
      toast('Дробь уже введена');
      return;
    }

    state.expr = expr + '/';
  }

  function toggleSign() {
    if (state.error) reset();

    if (state.justEvaluated) {
      state.expr = numberToInput(state.resultValue);
      state.justEvaluated = false;
      state.resultValue = null;
    }

    var expr = state.expr;
    if (!expr) {
      state.expr = '-';
      return;
    }

    var last = expr.charAt(expr.length - 1);
    if (last === '%') return;

    if (isOperator(last) || last === '(') {
      state.expr = expr + '-';
      return;
    }

    // «1 1/2» — знак меняем у всего смешанного числа.
    var mixed = expr.match(/(\d+ \d+\/\d+)$/);
    if (mixed) {
      var mixedStart = expr.length - mixed[0].length;
      var mixedBefore = mixedStart > 0 ? expr.charAt(mixedStart - 1) : '';

      if (mixedBefore === '-') {
        var beforeMixedMinus = mixedStart > 1 ? expr.charAt(mixedStart - 2) : '';
        if (mixedStart === 1 || isOperator(beforeMixedMinus) || beforeMixedMinus === '(') {
          state.expr = expr.slice(0, mixedStart - 1) + expr.slice(mixedStart);
          return;
        }
      }

      if (mixedBefore === '' || isOperator(mixedBefore) || mixedBefore === '(') {
        state.expr = expr.slice(0, mixedStart) + '-' + expr.slice(mixedStart);
      } else {
        state.expr = expr.slice(0, mixedStart) + '(-' + mixed[0] + ')';
      }
      return;
    }

    // «3/4» — знак меняем у всей дроби, а не у знаменателя.
    var frac = expr.match(/(\d+\/\d+)$/);
    if (frac) {
      var fracStart = expr.length - frac[0].length;
      var fracBefore = fracStart > 0 ? expr.charAt(fracStart - 1) : '';

      if (fracBefore === '-') {
        var beforeFracMinus = fracStart > 1 ? expr.charAt(fracStart - 2) : '';
        if (fracStart === 1 || isOperator(beforeFracMinus) || beforeFracMinus === '(') {
          state.expr = expr.slice(0, fracStart - 1) + expr.slice(fracStart);
          return;
        }
      }

      if (fracBefore === '' || isOperator(fracBefore) || fracBefore === '(') {
        state.expr = expr.slice(0, fracStart) + '-' + expr.slice(fracStart);
      } else {
        state.expr = expr.slice(0, fracStart) + '(-' + frac[0] + ')';
      }
      return;
    }

    // «(-3)» ↔ «3»
    var wrapped = expr.match(/\((-?)(\d*\.?\d+)\)$/);
    if (wrapped) {
      var base = expr.slice(0, expr.length - wrapped[0].length);
      state.expr = base + (wrapped[1] === '-' ? wrapped[2] : '(-' + wrapped[2] + ')');
      return;
    }

    var num = expr.match(/(\d*\.?\d+)$/);
    if (!num) return;

    var start = expr.length - num[0].length;
    var before = start > 0 ? expr.charAt(start - 1) : '';

    if (before === '-') {
      var beforeMinus = start > 1 ? expr.charAt(start - 2) : '';
      if (start === 1 || isOperator(beforeMinus) || beforeMinus === '(') {
        state.expr = expr.slice(0, start - 1) + expr.slice(start);
        return;
      }
    }

    if (before === '' || isOperator(before) || before === '(') {
      state.expr = expr.slice(0, start) + '-' + expr.slice(start);
      return;
    }

    state.expr = expr.slice(0, start) + '(-' + num[0] + ')';
  }

  function backspace() {
    state.error = null;

    if (state.justEvaluated) {
      state.expr = numberToInput(state.resultValue);
      state.justEvaluated = false;
      state.resultValue = null;
      if (!state.expr) return;
    }

    if (!state.expr) return;
    state.expr = state.expr.slice(0, -1);
  }

  function clearAll() {
    reset();
  }

  function evaluateNow() {
    if (!state.expr) return;

    // Дописываем забытые закрывающие скобки, сохраняя исходную запись.
    var closed = state.expr;
    var open = countOpen(closed);
    for (var i = 0; i < open; i++) closed += ')';

    var ev = MiCalc.evaluate(closed);

    if (!ev.ok) {
      state.error = ev.message;
      state.justEvaluated = false;
      render();
      haptic(30);
      return;
    }

    var pretty = closed.trim();

    state.expr = pretty;
    state.resultValue = ev.value;
    state.justEvaluated = true;
    state.error = null;

    addHistory(pretty, ev.value);
    render();
    haptic(14);
  }

  function useHistoryItem(index) {
    var item = state.history[index];
    if (!item) return;

    state.expr = numberToInput(item.value);
    state.justEvaluated = false;
    state.error = null;
    state.resultValue = null;
    state.displayText = '';

    closeHistory();
    render();
  }

  /* ------------------------------------------------------------------ *
   *  Дроби: режим показа
   * ------------------------------------------------------------------ */

  function updateFractionUI() {
    els.fracToggle.classList.toggle('is-active', state.fraction);
    els.fracToggle.setAttribute('aria-pressed', state.fraction ? 'true' : 'false');
  }

  function toggleFractionMode() {
    state.fraction = !state.fraction;
    saveFractionMode();

    updateFractionUI();
    render();
    if (els.history.classList.contains('is-open')) renderHistory();

    toast(state.fraction ? 'Дроби включены' : 'Десятичные дроби');
    haptic(10);
  }

  /* ------------------------------------------------------------------ *
   *  Отрисовка
   * ------------------------------------------------------------------ */

  function previewOf(expr) {
    var cleaned = expr.replace(/[+\-×÷]+$/, '');
    if (!cleaned) return null;

    var ev = MiCalc.evaluate(cleaned, { autoClose: true });
    return ev.ok ? ev : null;
  }

  function lastNumber(expr) {
    var all = expr.match(/\d*\.?\d+/g);
    return all ? all[all.length - 1] : '0';
  }

  function fitResult() {
    var size = 38;
    els.result.style.fontSize = size + 'px';

    var visual = els.resultVisual;

    function tooWide() {
      if (visual.classList.contains('is-fraction')) {
        var wrap = visual.firstElementChild;
        return wrap ? wrap.offsetWidth > visual.clientWidth : false;
      }
      return visual.scrollWidth > visual.clientWidth;
    }

    // Уменьшаем шрифт, пока число (или дробь) не влезет по ширине дисплея.
    while (size > 12 && tooWide()) {
      size -= 1;
      els.result.style.fontSize = size + 'px';
    }
  }

  /** Рисует дробь «столбиком»: целая часть, числитель, черта, знаменатель. */
  function paintFraction(parts) {
    els.resultVisual.textContent = '';
    els.resultVisual.classList.add('is-fraction');

    var wrap = document.createElement('span');
    wrap.className = 'frac';

    if (parts.whole > 0) {
      var whole = document.createElement('span');
      whole.className = 'frac__whole';
      whole.textContent = (parts.sign < 0 ? '-' : '') + parts.whole;
      wrap.appendChild(whole);
    } else if (parts.sign < 0) {
      var sign = document.createElement('span');
      sign.className = 'frac__sign';
      sign.textContent = '-';
      wrap.appendChild(sign);
    }

    var stack = document.createElement('span');
    stack.className = 'frac__stack';

    var num = document.createElement('span');
    num.className = 'frac__num';
    num.textContent = String(parts.num);

    var bar = document.createElement('span');
    bar.className = 'frac__bar';

    var den = document.createElement('span');
    den.className = 'frac__den';
    den.textContent = String(parts.den);

    stack.appendChild(num);
    stack.appendChild(bar);
    stack.appendChild(den);
    wrap.appendChild(stack);

    els.resultVisual.appendChild(wrap);
  }

  function render() {
    els.expr.textContent = prettyExpr(state.expr);
    els.expr.scrollLeft = els.expr.scrollWidth;

    var text;
    var muted = false;
    var value = null;

    if (state.error) {
      text = state.error;
      muted = true;
    } else if (state.justEvaluated) {
      value = state.resultValue;
      text = valueText(value);
    } else if (!state.expr) {
      text = '0';
      muted = true;
    } else {
      var preview = previewOf(state.expr);
      if (preview) {
        value = preview.value;
        text = valueText(value);
      } else {
        text = lastNumber(state.expr);
      }
      muted = true;
    }

    state.displayText = text;

    var parts = state.error ? null : fractionInfo(value);
    if (parts) {
      paintFraction(parts);
    } else {
      els.resultVisual.classList.remove('is-fraction');
      els.resultVisual.textContent = text;
    }

    els.resultA11y.textContent = text;
    els.result.classList.toggle('is-muted', muted);
    els.result.classList.toggle('is-error', Boolean(state.error));
    fitResult();

    els.clear.textContent = state.expr || state.justEvaluated ? 'C' : 'AC';
    els.mixedBtn.classList.toggle('is-idle', !canInsertMixed());
    els.display.setAttribute('aria-label', 'Результат: ' + text);
  }

  function renderHistory() {
    els.historyList.textContent = '';

    state.history.forEach(function (item, index) {
      var row = document.createElement('button');
      row.type = 'button';
      row.className = 'hist';
      row.dataset.index = String(index);

      var expr = document.createElement('span');
      expr.className = 'hist__expr';
      expr.textContent = prettyExpr(item.expr);

      var res = document.createElement('span');
      res.className = 'hist__res';
      res.textContent = '= ' + (typeof item.value === 'number' ? valueText(item.value) : item.result);

      row.appendChild(expr);
      row.appendChild(res);
      els.historyList.appendChild(row);
    });

    var empty = state.history.length === 0;
    els.historyEmpty.hidden = !empty;
    els.historyList.hidden = empty;
    els.historyClear.hidden = empty;
  }

  function openHistory() {
    renderHistory();
    els.history.classList.add('is-open');
    els.history.setAttribute('aria-hidden', 'false');
    els.historyBtn.setAttribute('aria-expanded', 'true');
  }

  function closeHistory() {
    els.history.classList.remove('is-open');
    els.history.setAttribute('aria-hidden', 'true');
    els.historyBtn.setAttribute('aria-expanded', 'false');
  }

  var toastTimer = null;

  function toast(message) {
    els.toast.textContent = message;
    els.toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      els.toast.classList.remove('is-visible');
    }, 1400);
  }

  function copyResult() {
    if (state.error) return;

    var text = state.displayText.replace(/\u2009/g, '');
    if (!text) return;

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        toast('Скопировано: ' + text);
      }, function () {
        toast(text);
      });
    } else {
      toast(text);
    }
    haptic(10);
  }

  /* ------------------------------------------------------------------ *
   *  Действия
   * ------------------------------------------------------------------ */

  function handleAction(action, value) {
    switch (action) {
      case 'digit':
        inputDigit(value);
        break;
      case 'dot':
        inputDot();
        break;
      case 'op':
        inputOperator(value);
        break;
      case 'percent':
        inputPercent();
        break;
      case 'paren':
        inputParen();
        break;
      case 'sign':
        toggleSign();
        break;
      case 'clear':
        clearAll();
        break;
      case 'backspace':
        backspace();
        break;
      case 'equals':
        evaluateNow();
        return;
      default:
        return;
    }
    render();
  }

  /* ------------------------------------------------------------------ *
   *  События клавиатуры экрана
   * ------------------------------------------------------------------ */

  els.keypad.addEventListener('pointerdown', function (event) {
    var button = event.target.closest('button[data-action]');
    if (!button) return;

    event.preventDefault();
    haptic(8);
    handleAction(button.dataset.action, button.dataset.value);
  });

  // Доступность: активация кнопок с клавиатуры (Enter / пробел).
  els.keypad.addEventListener('click', function (event) {
    if (event.detail !== 0) return;
    var button = event.target.closest('button[data-action]');
    if (!button) return;
    handleAction(button.dataset.action, button.dataset.value);
  });

  $('backspaceBtn').addEventListener('pointerdown', function (event) {
    event.preventDefault();
    haptic(8);
    handleAction('backspace');
  });

  $('backspaceBtn').addEventListener('click', function (event) {
    if (event.detail !== 0) return;
    handleAction('backspace');
  });

  /* --- C: сброс выражения. Историю очищает кнопка в панели истории. --- */

  els.clear.addEventListener('click', function (event) {
    if (event.detail !== 0) return;
    clearAll();
    render();
  });

  els.clear.addEventListener('contextmenu', function (event) {
    event.preventDefault();
  });

  /* --- История --- */

  els.historyBtn.addEventListener('click', openHistory);
  els.historyClose.addEventListener('click', closeHistory);

  els.historyClear.addEventListener('click', function () {
    state.history = [];
    saveHistory();
    renderHistory();
    toast('История очищена');
  });

  els.historyList.addEventListener('click', function (event) {
    var row = event.target.closest('.hist');
    if (!row) return;
    useHistoryItem(Number(row.dataset.index));
  });

  els.display.addEventListener('click', copyResult);

  els.fracToggle.addEventListener('click', toggleFractionMode);

  els.fracBtn.addEventListener('click', function () {
    haptic(8);
    inputFraction();
    render();
  });

  function insertMixedWithFeedback() {
    if (!canInsertMixed()) {
      toast('Сначала целое число, затем 1/2');
      return;
    }
    haptic(8);
    inputMixed();
    render();
  }

  els.mixedBtn.addEventListener('click', insertMixedWithFeedback);

  /* ------------------------------------------------------------------ *
   *  Физическая клавиатура
   * ------------------------------------------------------------------ */

  document.addEventListener('keydown', function (event) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;

    if (event.key === 'Escape' && els.history.classList.contains('is-open')) {
      closeHistory();
      event.preventDefault();
      return;
    }

    var key = event.key;
    var handled = true;

    if (/^[0-9]$/.test(key)) inputDigit(key);
    else if (key === '.' || key === ',') inputDot();
    else if (key === '+') inputOperator('+');
    else if (key === '-' || key === '−') inputOperator('-');
    else if (key === '*' || key === 'x' || key === 'X' || key === '×') inputOperator('×');
    else if (key === '/' || key === '÷') inputOperator('÷');
    else if (key === '%') inputPercent();
    else if (key === '(' || key === ')') inputParen();
    else if (key === ' ') insertMixedWithFeedback();
    else if (key === 'f' || key === 'F') toggleFractionMode();
    else if (key === 'Enter' || key === '=') evaluateNow();
    else if (key === 'Backspace') backspace();
    else if (key === 'Escape' || key === 'Delete') clearAll();
    else handled = false;

    if (!handled) return;
    event.preventDefault();
    flashKey(key);
    render();
  });

  function flashKey(key) {
    var selector = null;

    if (/^[0-9]$/.test(key)) selector = '[data-action="digit"][data-value="' + key + '"]';
    else if (key === '.' || key === ',') selector = '[data-action="dot"]';
    else if (key === '+') selector = '[data-action="op"][data-value="+"]';
    else if (key === '-' || key === '−') selector = '[data-action="op"][data-value="-"]';
    else if (key === '*' || key === 'x' || key === 'X' || key === '×') selector = '[data-action="op"][data-value="×"]';
    else if (key === '/' || key === '÷') selector = '[data-action="op"][data-value="÷"]';
    else if (key === '%') selector = '[data-action="percent"]';
    else if (key === '(' || key === ')') selector = '[data-action="paren"]';
    else if (key === ' ') selector = '#mixedBtn';
    else if (key === 'f' || key === 'F') selector = '#fracToggle';
    else if (key === 'Enter' || key === '=') selector = '[data-action="equals"]';
    else if (key === 'Backspace') selector = '#backspaceBtn';
    else if (key === 'Escape' || key === 'Delete') selector = '#clearBtn';

    if (!selector) return;
    var button = document.querySelector(selector);
    if (!button) return;

    button.classList.add('is-pressed');
    setTimeout(function () {
      button.classList.remove('is-pressed');
    }, 110);
  }

  /* ------------------------------------------------------------------ *
   *  Часы и батарея
   * ------------------------------------------------------------------ */

  function tickClock() {
    var now = new Date();
    var hh = String(now.getHours()).padStart(2, '0');
    var mm = String(now.getMinutes()).padStart(2, '0');
    els.clock.textContent = hh + ':' + mm;
  }

  function initBattery() {
    if (!navigator.getBattery) {
      els.batteryLabel.textContent = '';
      return;
    }

    navigator.getBattery().then(function (battery) {
      function update() {
        var level = Math.round(battery.level * 100);
        els.batteryFill.style.width = Math.max(8, level) + '%';
        els.batteryLabel.textContent = level + '%';
      }
      update();
      battery.addEventListener('levelchange', update);
    }).catch(function () {
      els.batteryLabel.textContent = '';
    });
  }

  /* ------------------------------------------------------------------ *
   *  Масштаб браслета под окно
   * ------------------------------------------------------------------ */

  var DEVICE_W = 212;
  var DEVICE_H = 510;

  function fitDevice() {
    var hint = $('hint');
    var hintHeight = hint ? hint.offsetHeight : 80;
    var vw = document.documentElement.clientWidth;
    var vh = window.innerHeight;

    var scale = Math.min(
      (vw - 20) / DEVICE_W,
      (vh - hintHeight - 24) / DEVICE_H
    );

    scale = Math.min(scale, 2.1);
    scale = Math.max(scale, 0.55);

    document.documentElement.style.setProperty('--scale', scale.toFixed(4));
  }

  window.addEventListener('resize', fitDevice);
  window.addEventListener('orientationchange', fitDevice);

  /* ------------------------------------------------------------------ *
   *  PWA
   * ------------------------------------------------------------------ */

  els.fsBtn.addEventListener('click', function () {
    if (document.fullscreenElement) {
      document.exitFullscreen();
      return;
    }
    if (document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(function () {});
    }
  });

  var deferredPrompt = null;

  window.addEventListener('beforeinstallprompt', function (event) {
    event.preventDefault();
    deferredPrompt = event;
    els.installBtn.hidden = false;
  });

  els.installBtn.addEventListener('click', function () {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    deferredPrompt.userChoice.then(function () {
      deferredPrompt = null;
      els.installBtn.hidden = true;
    });
  });

  window.addEventListener('appinstalled', function () {
    els.installBtn.hidden = true;
  });

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }

  /* ------------------------------------------------------------------ *
   *  Старт
   * ------------------------------------------------------------------ */

  tickClock();
  setInterval(tickClock, 15000);
  initBattery();
  updateFractionUI();
  fitDevice();
  render();
})();
