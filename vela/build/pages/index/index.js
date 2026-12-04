export default function(global, globalThis, window, $app_exports$, $app_evaluate$) {
    var org_app_require = $app_require$;
    (function(global, globalThis, window, $app_exports$, $app_evaluate$) {
        var setTimeout = global.setTimeout;
        var setInterval = global.setInterval;
        var clearTimeout = global.clearTimeout;
        var clearInterval = global.clearInterval;
        var $app_require$1 = global.$app_require$ || org_app_require;
        var createPageHandler = function() {
            return (()=>{
                var __webpack_modules__ = {
                    "./src/common/calc.js" (__unused_rspack_module, exports) {
                        "use strict";
                        Object.defineProperty(exports, "__esModule", {
                            value: true
                        });
                        exports["default"] = void 0;
                        var MiCalc = function() {
                            'use strict';
                            var PRECISION = 12;
                            var EXP_BIG = 1e12;
                            var EXP_SMALL = 1e-9;
                            var MAX_DEN = 10000;
                            var FRACTION_EPS = 1e-11;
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
                            function normalize(src) {
                                var str = String(null == src ? '' : src).replace(/\u00a0|\u2009/g, ' ').replace(/[×✕]/g, '*').replace(/[÷∕]/g, '/').replace(/[−–—]/g, '-').replace(/,/g, '.');
                                str = str.replace(/(\d+)\s+(\d+)\s*\/\s*(\d+)/g, '($1+$2/$3)');
                                str = str.replace(/\s*([+\-*/%()])\s*/g, '$1');
                                if (/\s/.test(str)) return '?';
                                return str;
                            }
                            function countOpenParens(src) {
                                var depth = 0;
                                for(var i = 0; i < src.length; i++){
                                    if ('(' === src.charAt(i)) depth++;
                                    else if (')' === src.charAt(i)) depth--;
                                    if (depth < 0) return -1;
                                }
                                return depth;
                            }
                            function tokenize(src) {
                                var tokens = [];
                                var i = 0;
                                while(i < src.length){
                                    var ch = src.charAt(i);
                                    if (ch >= '0' && ch <= '9' || '.' === ch) {
                                        var start = i;
                                        var dots = 0;
                                        while(i < src.length){
                                            var c = src.charAt(i);
                                            if ('.' === c) {
                                                if (++dots > 1) throw new CalcError('syntax');
                                            } else if (!(c >= '0' && c <= '9')) break;
                                            i++;
                                        }
                                        var raw = src.slice(start, i);
                                        if ('.' === raw) throw new CalcError('syntax');
                                        tokens.push({
                                            type: 'num',
                                            value: parseFloat(raw)
                                        });
                                        continue;
                                    }
                                    if (-1 !== '+-*/%()'.indexOf(ch)) {
                                        tokens.push({
                                            type: ch
                                        });
                                        i++;
                                        continue;
                                    }
                                    throw new CalcError('syntax');
                                }
                                return tokens;
                            }
                            function Parser(tokens) {
                                this.tokens = tokens;
                                this.pos = 0;
                            }
                            Parser.prototype.peek = function() {
                                return this.tokens[this.pos] || null;
                            };
                            Parser.prototype.next = function() {
                                return this.tokens[this.pos++];
                            };
                            Parser.prototype.parse = function() {
                                var node = this.parseExpr();
                                if (this.pos < this.tokens.length) throw new CalcError('syntax');
                                return node;
                            };
                            Parser.prototype.parseExpr = function() {
                                var left = this.parseTerm();
                                for(;;){
                                    var t = this.peek();
                                    if (!t || '+' !== t.type && '-' !== t.type) break;
                                    this.next();
                                    var right = this.parseTerm();
                                    var value;
                                    if (right.percent) {
                                        var delta = left.value * right.value;
                                        value = '+' === t.type ? left.value + delta : left.value - delta;
                                    } else value = '+' === t.type ? left.value + right.value : left.value - right.value;
                                    left = {
                                        value: value,
                                        percent: false
                                    };
                                }
                                return left;
                            };
                            Parser.prototype.parseTerm = function() {
                                var left = this.parseUnary();
                                for(;;){
                                    var t = this.peek();
                                    if (!t || '*' !== t.type && '/' !== t.type) break;
                                    this.next();
                                    var right = this.parseUnary();
                                    if ('/' === t.type) {
                                        if (0 === right.value) throw new CalcError('div0');
                                        left = {
                                            value: left.value / right.value,
                                            percent: false
                                        };
                                    } else left = {
                                        value: left.value * right.value,
                                        percent: false
                                    };
                                }
                                return left;
                            };
                            Parser.prototype.parseUnary = function() {
                                var t = this.peek();
                                if (t && ('+' === t.type || '-' === t.type)) {
                                    this.next();
                                    var inner = this.parseUnary();
                                    return {
                                        value: '-' === t.type ? -inner.value : inner.value,
                                        percent: inner.percent
                                    };
                                }
                                return this.parsePercent();
                            };
                            Parser.prototype.parsePercent = function() {
                                var node = this.parsePrimary();
                                var percent = false;
                                while(this.peek() && '%' === this.peek().type){
                                    this.next();
                                    node = {
                                        value: node.value / 100,
                                        percent: true
                                    };
                                    percent = true;
                                }
                                if (!percent) node.percent = false;
                                return node;
                            };
                            Parser.prototype.parsePrimary = function() {
                                var t = this.next();
                                if (!t) throw new CalcError('syntax');
                                if ('num' === t.type) return {
                                    value: t.value,
                                    percent: false
                                };
                                if ('(' === t.type) {
                                    var inner = this.parseExpr();
                                    var close = this.next();
                                    if (!close || ')' !== close.type) throw new CalcError('syntax');
                                    return inner;
                                }
                                throw new CalcError('syntax');
                            };
                            function round(value) {
                                if (!isFinite(value) || 0 === value) return value;
                                return parseFloat(value.toPrecision(PRECISION));
                            }
                            function groupDigits(intPart) {
                                return intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '\u2009');
                            }
                            function format(value, options) {
                                var opts = options || {};
                                if ('number' != typeof value || !isFinite(value)) return '—';
                                if (0 === value) return '0';
                                var negative = value < 0;
                                var abs = Math.abs(value);
                                if (abs >= EXP_BIG || abs < EXP_SMALL) {
                                    var parts = abs.toExponential(6).split('e');
                                    var mantissa = parts[0].replace(/\.?0+$/, '');
                                    var exp = parseInt(parts[1], 10);
                                    return (negative ? '-' : '') + mantissa + 'e' + (exp > 0 ? '+' : '') + exp;
                                }
                                var exponent = Math.floor(Math.log10(abs));
                                var decimals = 11 - exponent;
                                if (decimals < 0) decimals = 0;
                                if (decimals > 20) decimals = 20;
                                var fixed = abs.toFixed(decimals);
                                if (-1 !== fixed.indexOf('.')) fixed = fixed.replace(/0+$/, '').replace(/\.$/, '');
                                var dot = fixed.indexOf('.');
                                var intPart = -1 === dot ? fixed : fixed.slice(0, dot);
                                var fracPart = -1 === dot ? '' : fixed.slice(dot + 1);
                                if (false !== opts.group && intPart.length > 3) intPart = groupDigits(intPart);
                                return (negative ? '-' : '') + intPart + (fracPart ? '.' + fracPart : '');
                            }
                            function toInput(value) {
                                if ('number' != typeof value || !isFinite(value)) return '';
                                var str = String(round(value));
                                return /e/i.test(str) ? '' : str;
                            }
                            function fraction(value) {
                                if ('number' != typeof value || !isFinite(value)) return null;
                                if (0 === value) return {
                                    num: 0,
                                    den: 1
                                };
                                var sign = value < 0 ? -1 : 1;
                                var x = Math.abs(value);
                                var hPrev = 0;
                                var hCur = 1;
                                var kPrev = 1;
                                var kCur = 0;
                                var b = x;
                                var best = null;
                                for(var i = 0; i < 40; i++){
                                    var a = Math.floor(b);
                                    var hNext = a * hCur + hPrev;
                                    var kNext = a * kCur + kPrev;
                                    if (!isFinite(hNext) || kNext > MAX_DEN) break;
                                    hPrev = hCur;
                                    hCur = hNext;
                                    kPrev = kCur;
                                    kCur = kNext;
                                    best = {
                                        num: hCur,
                                        den: kCur
                                    };
                                    if (Math.abs(x - hCur / kCur) <= 1e-12 * Math.max(1, x)) break;
                                    var rest = b - a;
                                    if (rest < 1e-12) break;
                                    b = 1 / rest;
                                }
                                if (!best || 0 === best.den) return null;
                                if (Math.abs(x - best.num / best.den) > FRACTION_EPS * Math.max(1, x)) return null;
                                return {
                                    num: sign * best.num,
                                    den: best.den
                                };
                            }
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
                            function fractionText(value) {
                                var p = fractionParts(value);
                                if (!p) return null;
                                if (1 === p.den) return String(p.sign * p.whole);
                                var sign = p.sign < 0 ? '-' : '';
                                if (p.whole) return sign + p.whole + ' ' + p.num + '/' + p.den;
                                return sign + p.num + '/' + p.den;
                            }
                            function fail(code) {
                                return {
                                    ok: false,
                                    error: code,
                                    message: MESSAGES[code] || MESSAGES.syntax
                                };
                            }
                            function evaluate(expression, options) {
                                var opts = options || {};
                                var src = normalize(expression);
                                if (!src) return fail('empty');
                                var depth = countOpenParens(src);
                                if (depth < 0) return fail('syntax');
                                if (depth > 0) {
                                    if (!opts.autoClose) return fail('syntax');
                                    var tail = '';
                                    while(depth-- > 0)tail += ')';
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
                        }();
                        var _default = exports["default"] = MiCalc;
                    }
                };
                var __webpack_module_cache__ = {};
                function __webpack_require__(moduleId) {
                    var cachedModule = __webpack_module_cache__[moduleId];
                    if (void 0 !== cachedModule) return cachedModule.exports;
                    var module = __webpack_module_cache__[moduleId] = {
                        exports: {}
                    };
                    __webpack_modules__[moduleId](module, module.exports, __webpack_require__);
                    return module.exports;
                }
                (()=>{
                    __webpack_require__.g = (()=>{
                        if ('object' == typeof globalThis) return globalThis;
                        try {
                            return this || new Function('return this')();
                        } catch (e) {
                            if ('object' == typeof window) return window;
                        }
                    })();
                })();
                (()=>{
                    __webpack_require__.rv = ()=>"1.7.12";
                })();
                (()=>{
                    __webpack_require__.ruid = "bundler=rspack@1.7.12";
                })();
                var __webpack_exports__ = {};
                (()=>{
                    var $app_style$ = [
                        [
                            [
                                [
                                    0,
                                    "page"
                                ]
                            ],
                            {
                                width: "192px",
                                height: "490px",
                                flexDirection: "column",
                                backgroundColor: "#000000"
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "topbar"
                                ]
                            ],
                            {
                                width: "192px",
                                height: "22px",
                                flexDirection: "row",
                                alignItems: "center",
                                justifyContent: "center"
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "clock"
                                ]
                            ],
                            {
                                fontSize: "12px",
                                color: "#8b8b97",
                                textAlign: "center"
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "toolbar"
                                ]
                            ],
                            {
                                width: "192px",
                                height: "34px",
                                flexDirection: "row",
                                alignItems: "center",
                                justifyContent: "center"
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "iconbtn"
                                ]
                            ],
                            {
                                width: "42px",
                                height: "32px",
                                marginLeft: "4px",
                                marginRight: "4px",
                                justifyContent: "center",
                                alignItems: "center",
                                borderRadius: "11px",
                                backgroundColor: "#17171b"
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "iconglyph"
                                ]
                            ],
                            {
                                fontSize: "22px",
                                color: "#b9b9c4"
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "iclock"
                                ]
                            ],
                            {
                                position: "relative",
                                width: "20px",
                                height: "20px",
                                borderTopWidth: "2px",
                                borderRightWidth: "2px",
                                borderBottomWidth: "2px",
                                borderLeftWidth: "2px",
                                borderStyle: "solid",
                                borderTopColor: "#b9b9c4",
                                borderRightColor: "#b9b9c4",
                                borderBottomColor: "#b9b9c4",
                                borderLeftColor: "#b9b9c4",
                                borderRadius: "10px"
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "iclh"
                                ]
                            ],
                            {
                                position: "absolute",
                                left: "7px",
                                top: "5px",
                                width: "2px",
                                height: "6px",
                                borderRadius: "1px",
                                backgroundColor: "#b9b9c4"
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "iclm"
                                ]
                            ],
                            {
                                position: "absolute",
                                left: "8px",
                                top: "9px",
                                width: "6px",
                                height: "2px",
                                borderRadius: "1px",
                                backgroundColor: "#b9b9c4"
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "display"
                                ]
                            ],
                            {
                                width: "192px",
                                height: "74px",
                                flexDirection: "column",
                                justifyContent: "flex-end",
                                paddingBottom: "4px"
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "exprrow"
                                ]
                            ],
                            {
                                width: "192px",
                                height: "16px",
                                flexDirection: "row",
                                justifyContent: "flex-end",
                                alignItems: "center",
                                paddingRight: "14px"
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "expr"
                                ]
                            ],
                            {
                                width: "164px",
                                fontSize: "13px",
                                color: "#777782",
                                textAlign: "right",
                                lines: 1,
                                textOverflow: "ellipsis"
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "resarea"
                                ]
                            ],
                            {
                                width: "192px",
                                height: "54px",
                                flexDirection: "row",
                                justifyContent: "flex-end",
                                alignItems: "flex-end",
                                paddingLeft: "14px",
                                paddingRight: "14px"
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "rnum"
                                ]
                            ],
                            {
                                color: "#ffffff",
                                textAlign: "right"
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "rmuted"
                                ]
                            ],
                            {
                                color: "#c9c9d2"
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "rerr"
                                ]
                            ],
                            {
                                color: "#ff6b5e"
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "frac"
                                ]
                            ],
                            {
                                flexDirection: "row",
                                alignItems: "center",
                                justifyContent: "flex-end"
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "fwhole"
                                ]
                            ],
                            {
                                color: "#ffffff",
                                marginRight: "4px"
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "fstack"
                                ]
                            ],
                            {
                                flexDirection: "column",
                                alignItems: "center",
                                justifyContent: "center"
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "fsmall"
                                ]
                            ],
                            {
                                color: "#ffffff",
                                textAlign: "center"
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "fbar"
                                ]
                            ],
                            {
                                height: "2px",
                                marginTop: "2px",
                                marginBottom: "2px",
                                borderRadius: "2px",
                                backgroundColor: "#ffffff"
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "chipbar"
                                ]
                            ],
                            {
                                width: "192px",
                                height: "24px",
                                flexDirection: "row",
                                alignItems: "center"
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "chip"
                                ]
                            ],
                            {
                                height: "22px",
                                flexDirection: "row",
                                justifyContent: "center",
                                alignItems: "center",
                                borderRadius: "8px",
                                borderTopWidth: "1px",
                                borderRightWidth: "1px",
                                borderBottomWidth: "1px",
                                borderLeftWidth: "1px",
                                borderStyle: "solid",
                                borderTopColor: "#2a2a31",
                                borderRightColor: "#2a2a31",
                                borderBottomColor: "#2a2a31",
                                borderLeftColor: "#2a2a31",
                                backgroundColor: "#141418",
                                marginRight: "4px"
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "chipmode"
                                ]
                            ],
                            {
                                width: "68px",
                                marginLeft: "14px"
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "chipkey"
                                ]
                            ],
                            {
                                width: "42px"
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "chipon"
                                ]
                            ],
                            {
                                backgroundColor: "#3a2110",
                                borderTopColor: "#7a4418",
                                borderRightColor: "#7a4418",
                                borderBottomColor: "#7a4418",
                                borderLeftColor: "#7a4418"
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "chipidle"
                                ]
                            ],
                            {
                                opacity: 0.42
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "chiptxt"
                                ]
                            ],
                            {
                                fontSize: "11px",
                                color: "#cbcbd4"
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "chiptxton"
                                ]
                            ],
                            {
                                color: "#ff9a52"
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "keypad"
                                ]
                            ],
                            {
                                width: "192px",
                                height: "336px",
                                flexDirection: "column",
                                paddingTop: "2px"
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "krow"
                                ]
                            ],
                            {
                                width: "192px",
                                height: "63px",
                                flexDirection: "row",
                                justifyContent: "space-between",
                                paddingLeft: "14px",
                                paddingRight: "14px"
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "key"
                                ]
                            ],
                            {
                                width: "39px",
                                height: "60px",
                                marginBottom: "3px",
                                flexDirection: "row",
                                justifyContent: "center",
                                alignItems: "center",
                                borderRadius: "14px",
                                backgroundColor: "#17171b"
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "keyfn"
                                ]
                            ],
                            {
                                backgroundColor: "#26262c"
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "keyop"
                                ]
                            ],
                            {
                                backgroundColor: "#241a13"
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "keyeq"
                                ]
                            ],
                            {
                                backgroundColor: "#ff6a12"
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "klbl"
                                ]
                            ],
                            {
                                fontSize: "25px",
                                color: "#ffffff"
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "klblfn"
                                ]
                            ],
                            {
                                fontSize: "18px",
                                color: "#d3d3dc"
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "klblop"
                                ]
                            ],
                            {
                                fontSize: "27px",
                                color: "#ff7a1a"
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "klbleq"
                                ]
                            ],
                            {
                                fontSize: "27px",
                                color: "#1a0b00",
                                fontWeight: "bold"
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "histpanel"
                                ]
                            ],
                            {
                                position: "absolute",
                                left: 0,
                                top: 0,
                                width: "192px",
                                height: "490px",
                                flexDirection: "column",
                                paddingTop: "24px",
                                backgroundColor: "#09090c"
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "hbar"
                                ]
                            ],
                            {
                                width: "192px",
                                height: "36px",
                                flexDirection: "row",
                                alignItems: "center",
                                paddingLeft: "12px",
                                paddingRight: "10px"
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "htitle"
                                ]
                            ],
                            {
                                width: "88px",
                                fontSize: "12px",
                                fontWeight: "bold",
                                color: "#d7d7e0"
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "hclear"
                                ]
                            ],
                            {
                                width: "64px",
                                fontSize: "11px",
                                color: "#ff8a3d",
                                textAlign: "right"
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "hclose"
                                ]
                            ],
                            {
                                width: "18px",
                                fontSize: "14px",
                                color: "#9a9aa6",
                                textAlign: "right"
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "hscroll"
                                ]
                            ],
                            {
                                width: "192px",
                                height: "430px",
                                flexDirection: "column"
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "hlist"
                                ]
                            ],
                            {
                                width: "192px",
                                flexDirection: "column",
                                paddingBottom: "30px"
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "hrow"
                                ]
                            ],
                            {
                                width: "172px",
                                flexDirection: "column",
                                alignItems: "flex-end",
                                paddingTop: "6px",
                                paddingRight: "6px",
                                paddingBottom: "6px",
                                paddingLeft: "6px",
                                marginLeft: "10px",
                                marginBottom: "5px",
                                borderRadius: "10px",
                                backgroundColor: "#15151a"
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "hexpr"
                                ]
                            ],
                            {
                                width: "160px",
                                fontSize: "12px",
                                color: "#74747f",
                                textAlign: "right",
                                lines: 1,
                                textOverflow: "ellipsis"
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "hres"
                                ]
                            ],
                            {
                                fontSize: "15px",
                                color: "#f2f2f7",
                                textAlign: "right"
                            }
                        ],
                        [
                            [
                                [
                                    0,
                                    "hempty"
                                ]
                            ],
                            {
                                position: "absolute",
                                left: 0,
                                top: "210px",
                                width: "192px",
                                fontSize: "11px",
                                color: "#5f5f6a",
                                textAlign: "center",
                                paddingLeft: "24px",
                                paddingRight: "24px"
                            }
                        ]
                    ];
                    var $app_script$ = function __scriptModule__(module, exports, $app_require$1) {
                        "use strict";
                        Object.defineProperty(exports, "__esModule", {
                            value: true
                        });
                        exports.default = void 0;
                        var _calc = _interopRequireDefault(__webpack_require__("./src/common/calc.js"));
                        var _system = _interopRequireDefault($app_require$1("@app-module/system.storage"));
                        var _system2 = _interopRequireDefault($app_require$1("@app-module/system.vibrator"));
                        var _system3 = _interopRequireDefault($app_require$1("@app-module/system.router"));
                        var _system4 = _interopRequireDefault($app_require$1("@app-module/system.app"));
                        function _interopRequireDefault(e) {
                            return e && e.__esModule ? e : {
                                default: e
                            };
                        }
                        var HISTORY_KEY = 'micalc.history.v1';
                        var MODE_KEY = 'micalc.fraction.v1';
                        var MAX_HISTORY = 30;
                        var MAX_EXPR = 64;
                        var RESULT_WIDTH = 164;
                        var RESULT_BASE = 40;
                        var RESULT_MIN = 14;
                        var _default = exports.default = {
                            private: {
                                clock: '--:--',
                                expr: '',
                                justEvaluated: false,
                                error: null,
                                resultValue: null,
                                fraction: false,
                                exprText: '',
                                displayText: '0',
                                resultClass: 'rmuted',
                                resultSize: RESULT_BASE,
                                frac: false,
                                fracWhole: '',
                                fracNum: '',
                                fracDen: '',
                                fracWholeSize: 34,
                                fracSmall: 20,
                                fracBarW: 20,
                                clearLabel: 'AC',
                                mixedIdle: true,
                                chipModeClass: '',
                                chipTxtClass: '',
                                chipMixedClass: 'chipidle',
                                historyOpen: false,
                                histRows: [],
                                histEmpty: true,
                                hist: null,
                                hint: null,
                                hintExpr: null,
                                hintTimer: null,
                                clockTimer: null
                            },
                            onInit () {
                                this.hist = [];
                                this.loadSettings();
                                this.updateClock();
                                var self = this;
                                this.clockTimer = setInterval(function() {
                                    self.updateClock();
                                }, 20000);
                                this.refresh();
                            },
                            onShow () {
                                this.updateClock();
                            },
                            onDestroy () {
                                if (this.clockTimer) {
                                    clearInterval(this.clockTimer);
                                    this.clockTimer = null;
                                }
                                if (this.hintTimer) {
                                    clearTimeout(this.hintTimer);
                                    this.hintTimer = null;
                                }
                            },
                            loadSettings () {
                                var self = this;
                                try {
                                    _system.default.get({
                                        key: MODE_KEY,
                                        default: '0',
                                        success: function(data) {
                                            self.fraction = '1' === String(data);
                                            self.buildHistRows();
                                            self.refresh();
                                        },
                                        fail: function() {}
                                    });
                                    _system.default.get({
                                        key: HISTORY_KEY,
                                        default: '',
                                        success: function(data) {
                                            if (!data) return;
                                            try {
                                                var list = JSON.parse(data);
                                                if ('[object Array]' === Object.prototype.toString.call(list)) self.hist = list.slice(0, MAX_HISTORY);
                                            } catch (e) {
                                                self.hist = [];
                                            }
                                            self.buildHistRows();
                                            self.refresh();
                                        },
                                        fail: function() {}
                                    });
                                } catch (e) {}
                            },
                            persistMode () {
                                try {
                                    _system.default.set({
                                        key: MODE_KEY,
                                        value: this.fraction ? '1' : '0'
                                    });
                                } catch (e) {}
                            },
                            persistHistory () {
                                try {
                                    _system.default.set({
                                        key: HISTORY_KEY,
                                        value: JSON.stringify(this.hist)
                                    });
                                } catch (e) {}
                            },
                            addHistory (expr, value) {
                                var last = this.hist[0];
                                if (last && last.expr === expr && last.value === value) return;
                                this.hist.unshift({
                                    expr: expr,
                                    value: value,
                                    at: Date.now()
                                });
                                if (this.hist.length > MAX_HISTORY) this.hist.length = MAX_HISTORY;
                                this.persistHistory();
                                this.buildHistRows();
                            },
                            updateClock () {
                                var now = new Date();
                                var hh = now.getHours();
                                var mm = now.getMinutes();
                                this.clock = (hh < 10 ? '0' + hh : '' + hh) + ':' + (mm < 10 ? '0' + mm : '' + mm);
                            },
                            haptic (mode) {
                                try {
                                    _system2.default.vibrate({
                                        mode: mode || 'short'
                                    });
                                } catch (e) {}
                            },
                            toast (message) {
                                var self = this;
                                this.hint = message;
                                this.hintExpr = this.expr;
                                this.exprText = message;
                                if (this.hintTimer) clearTimeout(this.hintTimer);
                                this.hintTimer = setTimeout(function() {
                                    self.hintTimer = null;
                                    self.hint = null;
                                    self.refresh();
                                }, 1400);
                            },
                            isOperator (ch) {
                                return '+' === ch || '-' === ch || '×' === ch || '÷' === ch;
                            },
                            countOpen (expr) {
                                var n = 0;
                                for(var i = 0; i < expr.length; i++)if ('(' === expr.charAt(i)) n++;
                                else if (')' === expr.charAt(i)) n--;
                                return n;
                            },
                            reset () {
                                this.expr = '';
                                this.justEvaluated = false;
                                this.error = null;
                                this.resultValue = null;
                            },
                            prettyExpr (expr) {
                                var out = this.fraction ? expr.replace(/÷/g, '/') : expr;
                                var spaced = '';
                                for(var i = 0; i < out.length; i++){
                                    var ch = out.charAt(i);
                                    var prev = i > 0 ? out.charAt(i - 1) : '';
                                    if ('+' === ch || '×' === ch || '÷' === ch) spaced += ' ' + ch + ' ';
                                    else if ('-' === ch) {
                                        var unary = 0 === i || '(' === prev || this.isOperator(prev);
                                        spaced += unary ? ch : ' ' + ch + ' ';
                                    } else spaced += ch;
                                }
                                return spaced;
                            },
                            fractionInfo (value) {
                                if (!this.fraction || 'number' != typeof value || !isFinite(value)) return null;
                                var parts = _calc.default.fractionParts(value);
                                if (!parts || 1 === parts.den) return null;
                                var text = _calc.default.fractionText(value);
                                if (!text || text.length > 14) return null;
                                return parts;
                            },
                            valueText (value) {
                                return this.fractionInfo(value) ? _calc.default.fractionText(value) : _calc.default.format(value);
                            },
                            numberToInput (value) {
                                if (this.fraction) {
                                    var text = _calc.default.fractionText(value);
                                    if (text && text.length <= 14) return text;
                                }
                                return _calc.default.toInput(value);
                            },
                            textWidth (text, size) {
                                var width = 0;
                                for(var i = 0; i < text.length; i++){
                                    var ch = text.charAt(i);
                                    if (' ' === ch) width += 0.28;
                                    else if ('.' === ch || ',' === ch || '-' === ch || '+' === ch) width += 0.32;
                                    else if ('/' === ch) width += 0.36;
                                    else width += 0.6;
                                }
                                return width * size;
                            },
                            fitText (text) {
                                var size = RESULT_BASE;
                                while(size > RESULT_MIN && this.textWidth(text, size) > RESULT_WIDTH)size--;
                                return size;
                            },
                            paintFraction (parts) {
                                var whole = '';
                                if (parts.whole > 0) whole = (parts.sign < 0 ? '-' : '') + parts.whole;
                                else if (parts.sign < 0) whole = '-';
                                var num = String(parts.num);
                                var den = String(parts.den);
                                var size = RESULT_BASE;
                                while(size > RESULT_MIN){
                                    var wWhole = whole ? this.textWidth(whole, 0.92 * size) + 4 : 0;
                                    var wStack = Math.max(this.textWidth(num, 0.58 * size), this.textWidth(den, 0.58 * size)) + 8;
                                    if (wWhole + wStack <= RESULT_WIDTH) break;
                                    size--;
                                }
                                this.frac = true;
                                this.fracWhole = whole;
                                this.fracNum = num;
                                this.fracDen = den;
                                this.fracWholeSize = Math.round(0.92 * size);
                                this.fracSmall = Math.round(0.58 * size);
                                this.fracBarW = Math.max(14, Math.round(Math.max(this.textWidth(num, 0.58 * size), this.textWidth(den, 0.58 * size))));
                            },
                            toggleFractionMode () {
                                this.fraction = !this.fraction;
                                this.persistMode();
                                this.buildHistRows();
                                this.refresh();
                                this.toast(this.fraction ? 'Дроби включены' : 'Десятичные дроби');
                                this.haptic('short');
                            },
                            inputDigit (digit) {
                                if (this.error) this.reset();
                                if (this.justEvaluated) this.reset();
                                if (this.expr.length >= MAX_EXPR) return;
                                var expr = this.expr;
                                if (')' === expr.charAt(expr.length - 1)) expr += '×';
                                if (/(^|[+\-×÷(])0$/.test(expr)) expr = expr.slice(0, -1);
                                this.expr = expr + digit;
                            },
                            inputDot () {
                                if (this.error) this.reset();
                                if (this.justEvaluated) this.reset();
                                if (this.expr.length >= MAX_EXPR) return;
                                var expr = this.expr;
                                var last = expr.charAt(expr.length - 1);
                                if ('.' === last) return;
                                if (!expr || this.isOperator(last) || '(' === last) {
                                    this.expr = expr + '0.';
                                    return;
                                }
                                if (')' === last) {
                                    this.expr = expr + '×0.';
                                    return;
                                }
                                var tail = expr.match(/[0-9.]+$/);
                                if (tail && -1 !== tail[0].indexOf('.')) return;
                                this.expr = expr + '.';
                            },
                            inputOperator (op) {
                                if (this.error) this.reset();
                                if (this.justEvaluated) {
                                    this.expr = this.numberToInput(this.resultValue);
                                    this.justEvaluated = false;
                                    this.resultValue = null;
                                    if (!this.expr) {
                                        this.reset();
                                        if ('-' === op) this.expr = '-';
                                        return;
                                    }
                                }
                                var expr = this.expr;
                                if (!expr) {
                                    if ('-' === op) this.expr = '-';
                                    return;
                                }
                                if ('÷' === op && /\d+ \d+$/.test(expr)) {
                                    this.expr = expr + '/';
                                    return;
                                }
                                var last = expr.charAt(expr.length - 1);
                                if ('(' === last) {
                                    if ('-' === op) this.expr = expr + '-';
                                    return;
                                }
                                if ('.' === last) {
                                    expr = expr.slice(0, -1);
                                    last = expr.charAt(expr.length - 1);
                                }
                                if (this.isOperator(last)) {
                                    var before = expr.charAt(expr.length - 2);
                                    if ('-' === op && (this.isOperator(before) || '(' === before || '' === before)) this.expr = expr + '-';
                                    else if (this.isOperator(before) || '(' === before) this.expr = expr.slice(0, -2) + op;
                                    else this.expr = expr.slice(0, -1) + op;
                                    return;
                                }
                                this.expr = expr + op;
                            },
                            inputPercent () {
                                if (this.error) this.reset();
                                if (this.justEvaluated) {
                                    this.expr = this.numberToInput(this.resultValue);
                                    this.justEvaluated = false;
                                    this.resultValue = null;
                                }
                                var expr = this.expr;
                                if (!expr) return;
                                var last = expr.charAt(expr.length - 1);
                                if (this.isOperator(last) || '(' === last || '%' === last || '.' === last) return;
                                this.expr = expr + '%';
                            },
                            inputParen () {
                                if (this.error) this.reset();
                                if (this.justEvaluated) this.reset();
                                if (this.expr.length >= MAX_EXPR) return;
                                var expr = this.expr;
                                var last = expr.charAt(expr.length - 1);
                                var isValue = /[0-9)%]/.test(last);
                                if (isValue) this.expr = this.countOpen(expr) > 0 ? expr + ')' : expr + '×(';
                                else this.expr = expr + '(';
                            },
                            canInsertMixed () {
                                if (this.justEvaluated || this.error) return false;
                                var expr = this.expr;
                                if (!expr || /\s$/.test(expr)) return false;
                                return /(^|[+\-×÷(])\d+$/.test(expr);
                            },
                            inputMixed () {
                                if (!this.canInsertMixed()) return;
                                if (this.expr.length >= MAX_EXPR) return;
                                this.expr += ' ';
                            },
                            inputFraction () {
                                if (this.error) this.reset();
                                if (this.justEvaluated) {
                                    this.expr = this.numberToInput(this.resultValue);
                                    this.justEvaluated = false;
                                    this.resultValue = null;
                                }
                                if (this.expr.length >= MAX_EXPR) return;
                                var expr = this.expr;
                                var last = expr.charAt(expr.length - 1);
                                if (!expr || this.isOperator(last) || '(' === last) return void this.toast('Сначала числитель');
                                if (' ' === last) return void this.toast('Введите числитель дроби');
                                if ('/' === last) return void this.toast('Введите знаменатель');
                                if ('%' === last || ')' === last) return void this.toast('Дробь ставится после числа');
                                if (!/[0-9]$/.test(last)) return;
                                if (/\/\d*$/.test(expr)) return void this.toast('Дробь уже введена');
                                this.expr = expr + '/';
                            },
                            toggleSign () {
                                if (this.error) this.reset();
                                if (this.justEvaluated) {
                                    this.expr = this.numberToInput(this.resultValue);
                                    this.justEvaluated = false;
                                    this.resultValue = null;
                                }
                                var expr = this.expr;
                                if (!expr) {
                                    this.expr = '-';
                                    return;
                                }
                                var last = expr.charAt(expr.length - 1);
                                if ('%' === last) return;
                                if (this.isOperator(last) || '(' === last) {
                                    this.expr = expr + '-';
                                    return;
                                }
                                var mixed = expr.match(/(\d+ \d+\/\d+)$/);
                                if (mixed) {
                                    var mixedStart = expr.length - mixed[0].length;
                                    var mixedBefore = mixedStart > 0 ? expr.charAt(mixedStart - 1) : '';
                                    if ('-' === mixedBefore) {
                                        var beforeMixedMinus = mixedStart > 1 ? expr.charAt(mixedStart - 2) : '';
                                        if (1 === mixedStart || this.isOperator(beforeMixedMinus) || '(' === beforeMixedMinus) {
                                            this.expr = expr.slice(0, mixedStart - 1) + expr.slice(mixedStart);
                                            return;
                                        }
                                    }
                                    if ('' === mixedBefore || this.isOperator(mixedBefore) || '(' === mixedBefore) this.expr = expr.slice(0, mixedStart) + '-' + expr.slice(mixedStart);
                                    else this.expr = expr.slice(0, mixedStart) + '(-' + mixed[0] + ')';
                                    return;
                                }
                                var frac = expr.match(/(\d+\/\d+)$/);
                                if (frac) {
                                    var fracStart = expr.length - frac[0].length;
                                    var fracBefore = fracStart > 0 ? expr.charAt(fracStart - 1) : '';
                                    if ('-' === fracBefore) {
                                        var beforeFracMinus = fracStart > 1 ? expr.charAt(fracStart - 2) : '';
                                        if (1 === fracStart || this.isOperator(beforeFracMinus) || '(' === beforeFracMinus) {
                                            this.expr = expr.slice(0, fracStart - 1) + expr.slice(fracStart);
                                            return;
                                        }
                                    }
                                    if ('' === fracBefore || this.isOperator(fracBefore) || '(' === fracBefore) this.expr = expr.slice(0, fracStart) + '-' + expr.slice(fracStart);
                                    else this.expr = expr.slice(0, fracStart) + '(-' + frac[0] + ')';
                                    return;
                                }
                                var wrapped = expr.match(/\((-?)(\d*\.?\d+)\)$/);
                                if (wrapped) {
                                    var base = expr.slice(0, expr.length - wrapped[0].length);
                                    this.expr = base + ('-' === wrapped[1] ? wrapped[2] : '(-' + wrapped[2] + ')');
                                    return;
                                }
                                var num = expr.match(/(\d*\.?\d+)$/);
                                if (!num) return;
                                var start = expr.length - num[0].length;
                                var before = start > 0 ? expr.charAt(start - 1) : '';
                                if ('-' === before) {
                                    var beforeMinus = start > 1 ? expr.charAt(start - 2) : '';
                                    if (1 === start || this.isOperator(beforeMinus) || '(' === beforeMinus) {
                                        this.expr = expr.slice(0, start - 1) + expr.slice(start);
                                        return;
                                    }
                                }
                                if ('' === before || this.isOperator(before) || '(' === before) {
                                    this.expr = expr.slice(0, start) + '-' + expr.slice(start);
                                    return;
                                }
                                this.expr = expr.slice(0, start) + '(-' + num[0] + ')';
                            },
                            backspace () {
                                this.error = null;
                                if (this.justEvaluated) {
                                    this.expr = this.numberToInput(this.resultValue);
                                    this.justEvaluated = false;
                                    this.resultValue = null;
                                    if (!this.expr) return;
                                }
                                if (!this.expr) return;
                                this.expr = this.expr.slice(0, -1);
                            },
                            clearAll () {
                                this.reset();
                            },
                            evaluateNow () {
                                if (!this.expr) return;
                                var closed = this.expr;
                                var open = this.countOpen(closed);
                                for(var i = 0; i < open; i++)closed += ')';
                                var ev = _calc.default.evaluate(closed);
                                if (!ev.ok) {
                                    this.error = ev.message;
                                    this.justEvaluated = false;
                                    this.refresh();
                                    this.haptic('long');
                                    return;
                                }
                                var pretty = closed.replace(/^\s+|\s+$/g, '');
                                this.expr = pretty;
                                this.resultValue = ev.value;
                                this.justEvaluated = true;
                                this.error = null;
                                this.addHistory(pretty, ev.value);
                                this.refresh();
                                this.haptic('short');
                            },
                            useHistoryItem (index) {
                                var item = this.hist[index];
                                if (!item) return;
                                this.expr = this.numberToInput(item.value);
                                this.justEvaluated = false;
                                this.error = null;
                                this.resultValue = null;
                                this.refresh();
                            },
                            previewOf (expr) {
                                var cleaned = expr.replace(/[+\-×÷]+$/, '');
                                if (!cleaned) return null;
                                var ev = _calc.default.evaluate(cleaned, {
                                    autoClose: true
                                });
                                return ev.ok ? ev : null;
                            },
                            lastNumber (expr) {
                                var all = expr.match(/\d*\.?\d+/g);
                                return all ? all[all.length - 1] : '0';
                            },
                            screenText (text) {
                                return String(text).replace(/\u2009/g, '\u00a0');
                            },
                            refresh () {
                                if (this.hint && this.hintExpr !== this.expr) {
                                    this.hint = null;
                                    this.hintExpr = null;
                                    if (this.hintTimer) {
                                        clearTimeout(this.hintTimer);
                                        this.hintTimer = null;
                                    }
                                }
                                this.exprText = this.hint || this.prettyExpr(this.expr);
                                this.clearLabel = this.expr || this.justEvaluated ? 'C' : 'AC';
                                this.mixedIdle = !this.canInsertMixed();
                                this.chipModeClass = this.fraction ? 'chipon' : '';
                                this.chipTxtClass = this.fraction ? 'chiptxton' : '';
                                this.chipMixedClass = this.mixedIdle ? 'chipidle' : '';
                                var text;
                                var muted = false;
                                var value = null;
                                if (this.error) {
                                    text = this.error;
                                    muted = true;
                                } else if (this.justEvaluated) {
                                    value = this.resultValue;
                                    text = this.valueText(value);
                                } else if (this.expr) {
                                    var preview = this.previewOf(this.expr);
                                    if (preview) {
                                        value = preview.value;
                                        text = this.valueText(value);
                                    } else text = this.lastNumber(this.expr);
                                    muted = true;
                                } else {
                                    text = '0';
                                    muted = true;
                                }
                                this.displayText = this.screenText(text);
                                this.resultClass = this.error ? 'rerr' : muted ? 'rmuted' : '';
                                var parts = this.error ? null : this.fractionInfo(value);
                                if (parts) this.paintFraction(parts);
                                else {
                                    this.frac = false;
                                    this.resultSize = this.fitText(text);
                                }
                            },
                            buildHistRows () {
                                var rows = [];
                                for(var i = 0; i < this.hist.length; i++){
                                    var item = this.hist[i];
                                    var res = 'number' == typeof item.value ? this.valueText(item.value) : item.result;
                                    rows.push({
                                        id: String(item.at || i) + '-' + i,
                                        expr: this.prettyExpr(item.expr),
                                        res: '= ' + this.screenText(res)
                                    });
                                }
                                this.histRows = rows;
                                this.histEmpty = 0 === rows.length;
                            },
                            onDigit (value) {
                                this.haptic('short');
                                this.inputDigit(value);
                                this.refresh();
                            },
                            onDot () {
                                this.haptic('short');
                                this.inputDot();
                                this.refresh();
                            },
                            onOp (value) {
                                this.haptic('short');
                                this.inputOperator(value);
                                this.refresh();
                            },
                            onPercent () {
                                this.haptic('short');
                                this.inputPercent();
                                this.refresh();
                            },
                            onParen () {
                                this.haptic('short');
                                this.inputParen();
                                this.refresh();
                            },
                            onSign () {
                                this.haptic('short');
                                this.toggleSign();
                                this.refresh();
                            },
                            onBackspace () {
                                this.haptic('short');
                                this.backspace();
                                this.refresh();
                            },
                            onEquals () {
                                this.evaluateNow();
                            },
                            onFractionKey () {
                                this.haptic('short');
                                this.inputFraction();
                                this.refresh();
                            },
                            onMixedKey () {
                                if (!this.canInsertMixed()) {
                                    this.haptic('short');
                                    this.toast('Сначала целое число');
                                    return;
                                }
                                this.haptic('short');
                                this.inputMixed();
                                this.refresh();
                            },
                            onToggleFraction () {
                                this.toggleFractionMode();
                            },
                            onClearTap () {
                                this.haptic('short');
                                this.clearAll();
                                this.refresh();
                            },
                            onHistoryOpen () {
                                this.haptic('short');
                                this.buildHistRows();
                                this.historyOpen = true;
                            },
                            onHistoryClose () {
                                this.historyOpen = false;
                            },
                            onHistoryClear () {
                                this.hist = [];
                                this.persistHistory();
                                this.buildHistRows();
                                this.haptic('short');
                                this.toast('История очищена');
                            },
                            onHistoryPick (index) {
                                this.haptic('short');
                                this.useHistoryItem(Number(index));
                                this.historyOpen = false;
                            },
                            onSwipe (evt) {
                                if (!evt || !evt.direction) return;
                                if ('left' === evt.direction) return void this.onHistoryOpen();
                                if ('right' === evt.direction) {
                                    if (this.historyOpen) {
                                        this.historyOpen = false;
                                        return;
                                    }
                                    try {
                                        _system4.default.terminate();
                                    } catch (e) {
                                        try {
                                            _system3.default.back();
                                        } catch (e2) {}
                                    }
                                }
                            }
                        };
                        const moduleOwn = exports.default || module.exports;
                        const accessors = [
                            'public',
                            'protected',
                            'private'
                        ];
                        if (moduleOwn.data && accessors.some(function(acc) {
                            return moduleOwn[acc];
                        })) throw new Error('页面VM对象中的属性data不可与"' + accessors.join(',') + '"同时存在，请使用private替换data名称');
                        if (!moduleOwn.data) {
                            moduleOwn.data = {};
                            moduleOwn._descriptor = {};
                            accessors.forEach(function(acc) {
                                const accType = typeof moduleOwn[acc];
                                if ('object' === accType) {
                                    moduleOwn.data = Object.assign(moduleOwn.data, moduleOwn[acc]);
                                    for(const name in moduleOwn[acc])moduleOwn._descriptor[name] = {
                                        access: acc
                                    };
                                } else if ('function' === accType) console.warn('页面VM对象中的属性' + acc + '的值不能是函数，请使用对象');
                            });
                        }
                    };
                    var $app_template$ = function(vm) {
                        const _vm_ = vm || this;
                        return aiot.__ce__("div", {
                            __vm__: _vm_,
                            __opts__: {
                                classList: [
                                    "page"
                                ],
                                events: {
                                    swipe: function(evt) {
                                        return _vm_.onSwipe(evt);
                                    }
                                }
                            }
                        }, [
                            aiot.__ce__("div", {
                                __vm__: _vm_,
                                __opts__: {
                                    classList: [
                                        "topbar"
                                    ]
                                }
                            }, [
                                aiot.__ce__("text", {
                                    __vm__: _vm_,
                                    __opts__: {
                                        classList: [
                                            "clock"
                                        ],
                                        value: function() {
                                            return _vm_.clock;
                                        }
                                    }
                                }, [])
                            ]),
                            aiot.__ce__("div", {
                                __vm__: _vm_,
                                __opts__: {
                                    classList: [
                                        "toolbar"
                                    ]
                                }
                            }, [
                                aiot.__ce__("div", {
                                    __vm__: _vm_,
                                    __opts__: {
                                        classList: [
                                            "iconbtn"
                                        ],
                                        events: {
                                            click: function(evt) {
                                                return _vm_.onHistoryOpen(evt);
                                            }
                                        }
                                    }
                                }, [
                                    aiot.__ce__("div", {
                                        __vm__: _vm_,
                                        __opts__: {
                                            classList: [
                                                "iclock"
                                            ]
                                        }
                                    }, [
                                        aiot.__ce__("div", {
                                            __vm__: _vm_,
                                            __opts__: {
                                                classList: [
                                                    "iclh"
                                                ]
                                            }
                                        }, []),
                                        aiot.__ce__("div", {
                                            __vm__: _vm_,
                                            __opts__: {
                                                classList: [
                                                    "iclm"
                                                ]
                                            }
                                        }, [])
                                    ])
                                ]),
                                aiot.__ce__("div", {
                                    __vm__: _vm_,
                                    __opts__: {
                                        classList: [
                                            "iconbtn"
                                        ],
                                        events: {
                                            click: function(evt) {
                                                return _vm_.onBackspace(evt);
                                            }
                                        }
                                    }
                                }, [
                                    aiot.__ce__("text", {
                                        __vm__: _vm_,
                                        __opts__: {
                                            classList: [
                                                "iconglyph"
                                            ],
                                            value: "←"
                                        }
                                    }, [])
                                ])
                            ]),
                            aiot.__ce__("div", {
                                __vm__: _vm_,
                                __opts__: {
                                    classList: [
                                        "display"
                                    ]
                                }
                            }, [
                                aiot.__ce__("div", {
                                    __vm__: _vm_,
                                    __opts__: {
                                        classList: [
                                            "exprrow"
                                        ]
                                    }
                                }, [
                                    aiot.__ce__("text", {
                                        __vm__: _vm_,
                                        __opts__: {
                                            classList: [
                                                "expr"
                                            ],
                                            value: function() {
                                                return _vm_.exprText;
                                            }
                                        }
                                    }, [])
                                ]),
                                aiot.__ce__("div", {
                                    __vm__: _vm_,
                                    __opts__: {
                                        classList: [
                                            "resarea"
                                        ]
                                    }
                                }, [
                                    aiot.__ci__({
                                        __vm__: _vm_,
                                        __opts__: {
                                            shown: function() {
                                                return _vm_.frac;
                                            }
                                        }
                                    }, function() {
                                        return [
                                            aiot.__ce__("div", {
                                                __vm__: _vm_,
                                                __opts__: {
                                                    classList: [
                                                        "frac"
                                                    ]
                                                }
                                            }, [
                                                aiot.__ci__({
                                                    __vm__: _vm_,
                                                    __opts__: {
                                                        shown: function() {
                                                            return _vm_.fracWhole;
                                                        }
                                                    }
                                                }, function() {
                                                    return [
                                                        aiot.__ce__("text", {
                                                            __vm__: _vm_,
                                                            __opts__: {
                                                                classList: [
                                                                    "fwhole"
                                                                ],
                                                                style: function() {
                                                                    return __webpack_require__.g.$translateStyle$("font-size: " + _vm_.fracWholeSize + "px;");
                                                                },
                                                                value: function() {
                                                                    return _vm_.fracWhole;
                                                                }
                                                            }
                                                        }, [])
                                                    ];
                                                }),
                                                aiot.__ce__("div", {
                                                    __vm__: _vm_,
                                                    __opts__: {
                                                        classList: [
                                                            "fstack"
                                                        ]
                                                    }
                                                }, [
                                                    aiot.__ce__("text", {
                                                        __vm__: _vm_,
                                                        __opts__: {
                                                            classList: [
                                                                "fsmall"
                                                            ],
                                                            style: function() {
                                                                return __webpack_require__.g.$translateStyle$("font-size: " + _vm_.fracSmall + "px;");
                                                            },
                                                            value: function() {
                                                                return _vm_.fracNum;
                                                            }
                                                        }
                                                    }, []),
                                                    aiot.__ce__("div", {
                                                        __vm__: _vm_,
                                                        __opts__: {
                                                            classList: [
                                                                "fbar"
                                                            ],
                                                            style: function() {
                                                                return __webpack_require__.g.$translateStyle$("width: " + _vm_.fracBarW + "px;");
                                                            }
                                                        }
                                                    }, []),
                                                    aiot.__ce__("text", {
                                                        __vm__: _vm_,
                                                        __opts__: {
                                                            classList: [
                                                                "fsmall"
                                                            ],
                                                            style: function() {
                                                                return __webpack_require__.g.$translateStyle$("font-size: " + _vm_.fracSmall + "px;");
                                                            },
                                                            value: function() {
                                                                return _vm_.fracDen;
                                                            }
                                                        }
                                                    }, [])
                                                ])
                                            ])
                                        ];
                                    }),
                                    aiot.__ci__({
                                        __vm__: _vm_,
                                        __opts__: {
                                            shown: function() {
                                                return !_vm_.frac;
                                            }
                                        }
                                    }, function() {
                                        return [
                                            aiot.__ce__("text", {
                                                __vm__: _vm_,
                                                __opts__: {
                                                    classList: function() {
                                                        const $classValue$ = "rnum " + _vm_.resultClass;
                                                        if ('string' == typeof $classValue$) return $classValue$.split(' ').map((item)=>item.trim()).filter(Boolean);
                                                        return $classValue$;
                                                    },
                                                    style: function() {
                                                        return __webpack_require__.g.$translateStyle$("font-size: " + _vm_.resultSize + "px;");
                                                    },
                                                    value: function() {
                                                        return _vm_.displayText;
                                                    }
                                                }
                                            }, [])
                                        ];
                                    })
                                ])
                            ]),
                            aiot.__ce__("div", {
                                __vm__: _vm_,
                                __opts__: {
                                    classList: [
                                        "chipbar"
                                    ]
                                }
                            }, [
                                aiot.__ce__("div", {
                                    __vm__: _vm_,
                                    __opts__: {
                                        classList: function() {
                                            const $classValue$ = "chip chipmode " + _vm_.chipModeClass;
                                            if ('string' == typeof $classValue$) return $classValue$.split(' ').map((item)=>item.trim()).filter(Boolean);
                                            return $classValue$;
                                        },
                                        events: {
                                            click: function(evt) {
                                                return _vm_.onToggleFraction(evt);
                                            }
                                        }
                                    }
                                }, [
                                    aiot.__ce__("text", {
                                        __vm__: _vm_,
                                        __opts__: {
                                            classList: function() {
                                                const $classValue$ = "chiptxt " + _vm_.chipTxtClass;
                                                if ('string' == typeof $classValue$) return $classValue$.split(' ').map((item)=>item.trim()).filter(Boolean);
                                                return $classValue$;
                                            },
                                            value: "½ Дробь"
                                        }
                                    }, [])
                                ]),
                                aiot.__ce__("div", {
                                    __vm__: _vm_,
                                    __opts__: {
                                        classList: [
                                            "chip",
                                            "chipkey"
                                        ],
                                        events: {
                                            click: function(evt) {
                                                return _vm_.onFractionKey(evt);
                                            }
                                        }
                                    }
                                }, [
                                    aiot.__ce__("text", {
                                        __vm__: _vm_,
                                        __opts__: {
                                            classList: [
                                                "chiptxt"
                                            ],
                                            value: "a/b"
                                        }
                                    }, [])
                                ]),
                                aiot.__ce__("div", {
                                    __vm__: _vm_,
                                    __opts__: {
                                        classList: function() {
                                            const $classValue$ = "chip chipkey " + _vm_.chipMixedClass;
                                            if ('string' == typeof $classValue$) return $classValue$.split(' ').map((item)=>item.trim()).filter(Boolean);
                                            return $classValue$;
                                        },
                                        events: {
                                            click: function(evt) {
                                                return _vm_.onMixedKey(evt);
                                            }
                                        }
                                    }
                                }, [
                                    aiot.__ce__("text", {
                                        __vm__: _vm_,
                                        __opts__: {
                                            classList: [
                                                "chiptxt"
                                            ],
                                            value: "1 1/2"
                                        }
                                    }, [])
                                ])
                            ]),
                            aiot.__ce__("div", {
                                __vm__: _vm_,
                                __opts__: {
                                    classList: [
                                        "keypad"
                                    ]
                                }
                            }, [
                                aiot.__ce__("div", {
                                    __vm__: _vm_,
                                    __opts__: {
                                        classList: [
                                            "krow"
                                        ]
                                    }
                                }, [
                                    aiot.__ce__("div", {
                                        __vm__: _vm_,
                                        __opts__: {
                                            classList: [
                                                "key",
                                                "keyfn"
                                            ],
                                            events: {
                                                click: function(evt) {
                                                    return _vm_.onClearTap(evt);
                                                }
                                            }
                                        }
                                    }, [
                                        aiot.__ce__("text", {
                                            __vm__: _vm_,
                                            __opts__: {
                                                classList: [
                                                    "klbl",
                                                    "klblfn"
                                                ],
                                                value: function() {
                                                    return _vm_.clearLabel;
                                                }
                                            }
                                        }, [])
                                    ]),
                                    aiot.__ce__("div", {
                                        __vm__: _vm_,
                                        __opts__: {
                                            classList: [
                                                "key",
                                                "keyfn"
                                            ],
                                            events: {
                                                click: function(evt) {
                                                    return _vm_.onParen(evt);
                                                }
                                            }
                                        }
                                    }, [
                                        aiot.__ce__("text", {
                                            __vm__: _vm_,
                                            __opts__: {
                                                classList: [
                                                    "klbl",
                                                    "klblfn"
                                                ],
                                                value: "( )"
                                            }
                                        }, [])
                                    ]),
                                    aiot.__ce__("div", {
                                        __vm__: _vm_,
                                        __opts__: {
                                            classList: [
                                                "key",
                                                "keyfn"
                                            ],
                                            events: {
                                                click: function(evt) {
                                                    return _vm_.onPercent(evt);
                                                }
                                            }
                                        }
                                    }, [
                                        aiot.__ce__("text", {
                                            __vm__: _vm_,
                                            __opts__: {
                                                classList: [
                                                    "klbl",
                                                    "klblfn"
                                                ],
                                                value: "%"
                                            }
                                        }, [])
                                    ]),
                                    aiot.__ce__("div", {
                                        __vm__: _vm_,
                                        __opts__: {
                                            classList: [
                                                "key",
                                                "keyop"
                                            ],
                                            events: {
                                                click: function(evt) {
                                                    return _vm_.onOp("\xF7", evt);
                                                }
                                            }
                                        }
                                    }, [
                                        aiot.__ce__("text", {
                                            __vm__: _vm_,
                                            __opts__: {
                                                classList: [
                                                    "klbl",
                                                    "klblop"
                                                ],
                                                value: "÷"
                                            }
                                        }, [])
                                    ])
                                ]),
                                aiot.__ce__("div", {
                                    __vm__: _vm_,
                                    __opts__: {
                                        classList: [
                                            "krow"
                                        ]
                                    }
                                }, [
                                    aiot.__ce__("div", {
                                        __vm__: _vm_,
                                        __opts__: {
                                            classList: [
                                                "key"
                                            ],
                                            events: {
                                                click: function(evt) {
                                                    return _vm_.onDigit("7", evt);
                                                }
                                            }
                                        }
                                    }, [
                                        aiot.__ce__("text", {
                                            __vm__: _vm_,
                                            __opts__: {
                                                classList: [
                                                    "klbl"
                                                ],
                                                value: "7"
                                            }
                                        }, [])
                                    ]),
                                    aiot.__ce__("div", {
                                        __vm__: _vm_,
                                        __opts__: {
                                            classList: [
                                                "key"
                                            ],
                                            events: {
                                                click: function(evt) {
                                                    return _vm_.onDigit("8", evt);
                                                }
                                            }
                                        }
                                    }, [
                                        aiot.__ce__("text", {
                                            __vm__: _vm_,
                                            __opts__: {
                                                classList: [
                                                    "klbl"
                                                ],
                                                value: "8"
                                            }
                                        }, [])
                                    ]),
                                    aiot.__ce__("div", {
                                        __vm__: _vm_,
                                        __opts__: {
                                            classList: [
                                                "key"
                                            ],
                                            events: {
                                                click: function(evt) {
                                                    return _vm_.onDigit("9", evt);
                                                }
                                            }
                                        }
                                    }, [
                                        aiot.__ce__("text", {
                                            __vm__: _vm_,
                                            __opts__: {
                                                classList: [
                                                    "klbl"
                                                ],
                                                value: "9"
                                            }
                                        }, [])
                                    ]),
                                    aiot.__ce__("div", {
                                        __vm__: _vm_,
                                        __opts__: {
                                            classList: [
                                                "key",
                                                "keyop"
                                            ],
                                            events: {
                                                click: function(evt) {
                                                    return _vm_.onOp("\xD7", evt);
                                                }
                                            }
                                        }
                                    }, [
                                        aiot.__ce__("text", {
                                            __vm__: _vm_,
                                            __opts__: {
                                                classList: [
                                                    "klbl",
                                                    "klblop"
                                                ],
                                                value: "×"
                                            }
                                        }, [])
                                    ])
                                ]),
                                aiot.__ce__("div", {
                                    __vm__: _vm_,
                                    __opts__: {
                                        classList: [
                                            "krow"
                                        ]
                                    }
                                }, [
                                    aiot.__ce__("div", {
                                        __vm__: _vm_,
                                        __opts__: {
                                            classList: [
                                                "key"
                                            ],
                                            events: {
                                                click: function(evt) {
                                                    return _vm_.onDigit("4", evt);
                                                }
                                            }
                                        }
                                    }, [
                                        aiot.__ce__("text", {
                                            __vm__: _vm_,
                                            __opts__: {
                                                classList: [
                                                    "klbl"
                                                ],
                                                value: "4"
                                            }
                                        }, [])
                                    ]),
                                    aiot.__ce__("div", {
                                        __vm__: _vm_,
                                        __opts__: {
                                            classList: [
                                                "key"
                                            ],
                                            events: {
                                                click: function(evt) {
                                                    return _vm_.onDigit("5", evt);
                                                }
                                            }
                                        }
                                    }, [
                                        aiot.__ce__("text", {
                                            __vm__: _vm_,
                                            __opts__: {
                                                classList: [
                                                    "klbl"
                                                ],
                                                value: "5"
                                            }
                                        }, [])
                                    ]),
                                    aiot.__ce__("div", {
                                        __vm__: _vm_,
                                        __opts__: {
                                            classList: [
                                                "key"
                                            ],
                                            events: {
                                                click: function(evt) {
                                                    return _vm_.onDigit("6", evt);
                                                }
                                            }
                                        }
                                    }, [
                                        aiot.__ce__("text", {
                                            __vm__: _vm_,
                                            __opts__: {
                                                classList: [
                                                    "klbl"
                                                ],
                                                value: "6"
                                            }
                                        }, [])
                                    ]),
                                    aiot.__ce__("div", {
                                        __vm__: _vm_,
                                        __opts__: {
                                            classList: [
                                                "key",
                                                "keyop"
                                            ],
                                            events: {
                                                click: function(evt) {
                                                    return _vm_.onOp("-", evt);
                                                }
                                            }
                                        }
                                    }, [
                                        aiot.__ce__("text", {
                                            __vm__: _vm_,
                                            __opts__: {
                                                classList: [
                                                    "klbl",
                                                    "klblop"
                                                ],
                                                value: "−"
                                            }
                                        }, [])
                                    ])
                                ]),
                                aiot.__ce__("div", {
                                    __vm__: _vm_,
                                    __opts__: {
                                        classList: [
                                            "krow"
                                        ]
                                    }
                                }, [
                                    aiot.__ce__("div", {
                                        __vm__: _vm_,
                                        __opts__: {
                                            classList: [
                                                "key"
                                            ],
                                            events: {
                                                click: function(evt) {
                                                    return _vm_.onDigit("1", evt);
                                                }
                                            }
                                        }
                                    }, [
                                        aiot.__ce__("text", {
                                            __vm__: _vm_,
                                            __opts__: {
                                                classList: [
                                                    "klbl"
                                                ],
                                                value: "1"
                                            }
                                        }, [])
                                    ]),
                                    aiot.__ce__("div", {
                                        __vm__: _vm_,
                                        __opts__: {
                                            classList: [
                                                "key"
                                            ],
                                            events: {
                                                click: function(evt) {
                                                    return _vm_.onDigit("2", evt);
                                                }
                                            }
                                        }
                                    }, [
                                        aiot.__ce__("text", {
                                            __vm__: _vm_,
                                            __opts__: {
                                                classList: [
                                                    "klbl"
                                                ],
                                                value: "2"
                                            }
                                        }, [])
                                    ]),
                                    aiot.__ce__("div", {
                                        __vm__: _vm_,
                                        __opts__: {
                                            classList: [
                                                "key"
                                            ],
                                            events: {
                                                click: function(evt) {
                                                    return _vm_.onDigit("3", evt);
                                                }
                                            }
                                        }
                                    }, [
                                        aiot.__ce__("text", {
                                            __vm__: _vm_,
                                            __opts__: {
                                                classList: [
                                                    "klbl"
                                                ],
                                                value: "3"
                                            }
                                        }, [])
                                    ]),
                                    aiot.__ce__("div", {
                                        __vm__: _vm_,
                                        __opts__: {
                                            classList: [
                                                "key",
                                                "keyop"
                                            ],
                                            events: {
                                                click: function(evt) {
                                                    return _vm_.onOp("+", evt);
                                                }
                                            }
                                        }
                                    }, [
                                        aiot.__ce__("text", {
                                            __vm__: _vm_,
                                            __opts__: {
                                                classList: [
                                                    "klbl",
                                                    "klblop"
                                                ],
                                                value: "+"
                                            }
                                        }, [])
                                    ])
                                ]),
                                aiot.__ce__("div", {
                                    __vm__: _vm_,
                                    __opts__: {
                                        classList: [
                                            "krow"
                                        ]
                                    }
                                }, [
                                    aiot.__ce__("div", {
                                        __vm__: _vm_,
                                        __opts__: {
                                            classList: [
                                                "key",
                                                "keyfn"
                                            ],
                                            events: {
                                                click: function(evt) {
                                                    return _vm_.onSign(evt);
                                                }
                                            }
                                        }
                                    }, [
                                        aiot.__ce__("text", {
                                            __vm__: _vm_,
                                            __opts__: {
                                                classList: [
                                                    "klbl",
                                                    "klblfn"
                                                ],
                                                value: "±"
                                            }
                                        }, [])
                                    ]),
                                    aiot.__ce__("div", {
                                        __vm__: _vm_,
                                        __opts__: {
                                            classList: [
                                                "key"
                                            ],
                                            events: {
                                                click: function(evt) {
                                                    return _vm_.onDigit("0", evt);
                                                }
                                            }
                                        }
                                    }, [
                                        aiot.__ce__("text", {
                                            __vm__: _vm_,
                                            __opts__: {
                                                classList: [
                                                    "klbl"
                                                ],
                                                value: "0"
                                            }
                                        }, [])
                                    ]),
                                    aiot.__ce__("div", {
                                        __vm__: _vm_,
                                        __opts__: {
                                            classList: [
                                                "key"
                                            ],
                                            events: {
                                                click: function(evt) {
                                                    return _vm_.onDot(evt);
                                                }
                                            }
                                        }
                                    }, [
                                        aiot.__ce__("text", {
                                            __vm__: _vm_,
                                            __opts__: {
                                                classList: [
                                                    "klbl"
                                                ],
                                                value: "."
                                            }
                                        }, [])
                                    ]),
                                    aiot.__ce__("div", {
                                        __vm__: _vm_,
                                        __opts__: {
                                            classList: [
                                                "key",
                                                "keyeq"
                                            ],
                                            events: {
                                                click: function(evt) {
                                                    return _vm_.onEquals(evt);
                                                }
                                            }
                                        }
                                    }, [
                                        aiot.__ce__("text", {
                                            __vm__: _vm_,
                                            __opts__: {
                                                classList: [
                                                    "klbl",
                                                    "klbleq"
                                                ],
                                                value: "="
                                            }
                                        }, [])
                                    ])
                                ])
                            ]),
                            aiot.__ci__({
                                __vm__: _vm_,
                                __opts__: {
                                    shown: function() {
                                        return _vm_.historyOpen;
                                    }
                                }
                            }, function() {
                                return [
                                    aiot.__ce__("div", {
                                        __vm__: _vm_,
                                        __opts__: {
                                            classList: [
                                                "histpanel"
                                            ]
                                        }
                                    }, [
                                        aiot.__ce__("div", {
                                            __vm__: _vm_,
                                            __opts__: {
                                                classList: [
                                                    "hbar"
                                                ]
                                            }
                                        }, [
                                            aiot.__ce__("text", {
                                                __vm__: _vm_,
                                                __opts__: {
                                                    classList: [
                                                        "htitle"
                                                    ],
                                                    value: "История"
                                                }
                                            }, []),
                                            aiot.__ce__("text", {
                                                __vm__: _vm_,
                                                __opts__: {
                                                    classList: [
                                                        "hclear"
                                                    ],
                                                    events: {
                                                        click: function(evt) {
                                                            return _vm_.onHistoryClear(evt);
                                                        }
                                                    },
                                                    value: "Очистить"
                                                }
                                            }, []),
                                            aiot.__ce__("text", {
                                                __vm__: _vm_,
                                                __opts__: {
                                                    classList: [
                                                        "hclose"
                                                    ],
                                                    events: {
                                                        click: function(evt) {
                                                            return _vm_.onHistoryClose(evt);
                                                        }
                                                    },
                                                    value: "✕"
                                                }
                                            }, [])
                                        ]),
                                        aiot.__ce__("scroll", {
                                            __vm__: _vm_,
                                            __opts__: {
                                                classList: [
                                                    "hscroll"
                                                ],
                                                scrollY: "true"
                                            }
                                        }, [
                                            aiot.__ce__("div", {
                                                __vm__: _vm_,
                                                __opts__: {
                                                    classList: [
                                                        "hlist"
                                                    ]
                                                }
                                            }, [
                                                aiot.__cf__({
                                                    __vm__: _vm_,
                                                    __opts__: {
                                                        exp: function() {
                                                            return {
                                                                __list__: _vm_.histRows,
                                                                __tid__: "id"
                                                            };
                                                        },
                                                        key: "$idx",
                                                        value: "$item"
                                                    }
                                                }, function($idx, $item) {
                                                    return [
                                                        aiot.__ce__("div", {
                                                            __vm__: _vm_,
                                                            __opts__: {
                                                                classList: [
                                                                    "hrow"
                                                                ],
                                                                events: {
                                                                    click: function(evt) {
                                                                        return _vm_.onHistoryPick($idx, evt);
                                                                    }
                                                                }
                                                            }
                                                        }, [
                                                            aiot.__ce__("text", {
                                                                __vm__: _vm_,
                                                                __opts__: {
                                                                    classList: [
                                                                        "hexpr"
                                                                    ],
                                                                    value: function() {
                                                                        return $item.expr;
                                                                    }
                                                                }
                                                            }, []),
                                                            aiot.__ce__("text", {
                                                                __vm__: _vm_,
                                                                __opts__: {
                                                                    classList: [
                                                                        "hres"
                                                                    ],
                                                                    value: function() {
                                                                        return $item.res;
                                                                    }
                                                                }
                                                            }, [])
                                                        ])
                                                    ];
                                                })
                                            ])
                                        ]),
                                        aiot.__ci__({
                                            __vm__: _vm_,
                                            __opts__: {
                                                shown: function() {
                                                    return _vm_.histEmpty;
                                                }
                                            }
                                        }, function() {
                                            return [
                                                aiot.__ce__("text", {
                                                    __vm__: _vm_,
                                                    __opts__: {
                                                        classList: [
                                                            "hempty"
                                                        ],
                                                        value: "Здесь появятся последние вычисления"
                                                    }
                                                }, [])
                                            ];
                                        })
                                    ])
                                ];
                            })
                        ]);
                    };
                    $app_exports$['entry'] = function($app_exports$) {
                        $app_script$({}, $app_exports$, $app_require$1);
                        $app_exports$.default.template = $app_template$;
                        $app_exports$.default.style = $app_style$;
                    };
                })();
            })();
        };
        return createPageHandler();
    })(global, globalThis, window, $app_exports$, $app_evaluate$);
}
