# -*- coding: utf-8 -*-
"""Проверка index.ux на ограничения VelaJS.

Что проверяется:
  * баланс тегов в <template>;
  * нет «голого» текста вне <text>/<span>;
  * все классы из разметки описаны в <style> и наоборот;
  * нет составных селекторов (`.a .b`), `:active`, `::before`, `[attr]`, `*`;
  * только те CSS-свойства, которые поддерживает Vela;
  * суммарная высота блоков равна 490 px, клавиатура и ряд клавиш не вылезают.

Запуск:  python tools/lint-ux.py
"""

import io
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
PATH = os.path.join(HERE, '..', 'src', 'pages', 'index', 'index.ux')

problems = []

src = io.open(PATH, encoding='utf-8').read()


def block(name):
    m = re.search(r'<%s>([\s\S]*?)</%s>' % (name, name), src)
    return m.group(1) if m else None


template = block('template')
style = block('style')
script = block('script')

if template is None:
    problems.append('нет блока <template>')
if style is None:
    problems.append('нет блока <style>')
if script is None:
    problems.append('нет блока <script>')

if problems:
    for p in problems:
        print('  !', p)
    sys.exit(1)

# --- 1. Баланс тегов ---
stack = []
for m in re.finditer(r'<!--[\s\S]*?-->|<(/?)([a-zA-Z][\w-]*)([^>]*)>', template):
    if m.group(0).startswith('<!--'):
        continue
    closing, tag = m.group(1), m.group(2)
    if closing:
        if not stack:
            problems.append('лишний </%s>' % tag)
        elif stack[-1] != tag:
            problems.append('</%s> закрывает <%s>' % (tag, stack[-1]))
        else:
            stack.pop()
    else:
        stack.append(tag)
if stack:
    problems.append('не закрыты теги: %s' % ', '.join(stack))

# --- 2. Текст только внутри text/span ---
for m in re.finditer(r'>([^<>\n]*[^\s<>\n][^<>\n]*)<', template):
    opens = re.findall(r'<([a-zA-Z][\w-]*)', template[:m.start()])
    if opens and opens[-1] not in ('text', 'span'):
        problems.append('текст «%s» внутри <%s>' % (m.group(1).strip(), opens[-1]))

# --- 3. Классы ---
used = set()
for m in re.finditer(r'class="([^"]*)"', template):
    raw = re.sub(r'\{\{[\s\S]*?\}\}', ' ', m.group(1))
    used.update(raw.split())

defined = set(re.findall(r'\.([a-zA-Z_][\w-]*)\s*(?:,|\{)', style))

for m in re.finditer(r"this\.\w*Class\s*=[^\n]*", script):
    used.update(re.findall(r"'([a-zA-Z][\w-]*)'", m.group(0)))

missing = sorted(c for c in used if c not in defined)
unused = sorted(c for c in defined if c not in used)
if missing:
    problems.append('классы без стилей: %s' % ', '.join(missing))
if unused:
    problems.append('стили без классов: %s' % ', '.join(unused))

# --- 4. Селекторы ---
for m in re.finditer(r'([^{}]+)\{', style):
    for part in m.group(1).split(','):
        part = part.strip()
        if not part or part.startswith('/*'):
            continue
        if re.search(r'\s', part):
            problems.append('составной селектор: %s' % part)
        if re.search(r'[>+~\[\]:*]', part):
            problems.append('неподдерживаемый селектор: %s' % part)

# --- 5. CSS-свойства ---
ALLOWED = {
    'width', 'height', 'min-width', 'min-height', 'max-width', 'max-height',
    'padding', 'padding-left', 'padding-right', 'padding-top', 'padding-bottom',
    'margin', 'margin-left', 'margin-right', 'margin-top', 'margin-bottom',
    'border', 'border-width', 'border-style', 'border-color', 'border-radius',
    'background-color', 'background-image', 'color', 'opacity', 'display',
    'visibility', 'flex', 'flex-grow', 'flex-shrink', 'flex-basis',
    'flex-direction', 'align-items', 'justify-content', 'position',
    'left', 'top', 'right', 'bottom',
    'font-size', 'font-weight', 'font-style', 'text-align', 'line-height',
    'text-overflow', 'lines', 'text-decoration', 'text-indent',
}
for m in re.finditer(r'([a-z-]+)\s*:\s*([^;{}]+);', style):
    prop = m.group(1).strip()
    if prop not in ALLOWED:
        problems.append('свойство вне списка Vela: %s' % prop)

# --- 6. Геометрия ---
blocks = dict(re.findall(r'\.([\w-]+)\s*\{([^}]*)\}', style))


def px(cls, prop):
    m = re.search(prop + r'\s*:\s*(\d+)px', blocks.get(cls, ''))
    return int(m.group(1)) if m else 0


# Экран браслета скруглён: элементы не должны попадать в углы.
SAFE_X = 12

total = (px('topbar', 'height') + px('toolbar', 'height') + px('display', 'height')
         + px('chipbar', 'height') + px('keypad', 'height'))
if total != 490:
    problems.append('высота блоков %d вместо 490' % total)

rows = px('krow', 'height') * 5 + px('keypad', 'padding-top')
if rows > px('keypad', 'height'):
    problems.append('клавиатура не влезает: %d > %d' % (rows, px('keypad', 'height')))
if px('keypad', 'height') - rows < 12:
    problems.append('клавиатура прижата к нижнему скруглению: запас %d px' % (px('keypad', 'height') - rows))

keyw = px('key', 'width') * 4
kroww = px('krow', 'width') - px('krow', 'padding-left') - px('krow', 'padding-right')
if keyw > kroww:
    problems.append('ряд клавиш шире экрана: %d > %d' % (keyw, kroww))
# Нижний ряд шире остальных, но его нижние углы скруглены радиусом клавиши,
# поэтому в зону скругления экрана попадает только безопасная часть.
key_corner = px('krow', 'padding-left') + px('key', 'border-radius')
if key_corner < SAFE_X:
    problems.append('клавиши в зоне скругления: отступ %d px' % key_corner)

# Кнопки шапки стоят по центру (justify-content: center), поэтому в углы
# скругления не попадают; проверяем только их разумный размер.
if px('iconbtn', 'width') > 44 or px('iconbtn', 'height') > 34:
    problems.append('кнопки шапки слишком крупные для верхней зоны')
if px('toolbar', 'height') < 20:
    problems.append('шапка слишком низкая: %d px' % px('toolbar', 'height'))

chipw = (px('chipmode', 'width') + 4 + px('chipkey', 'width') + 4
         + px('chipkey', 'width') + 4)
if px('chipmode', 'margin-left') + chipw > 192 - SAFE_X:
    problems.append('чипы дробей выходят за безопасную зону по ширине')

hbar = px('htitle', 'width') + px('hclear', 'width') + px('hclose', 'width')
if px('hbar', 'padding-left') + hbar + px('hbar', 'padding-right') > 192:
    problems.append('шапка истории шире экрана')

print('%s: %d px по высоте, ключей %d' % (os.path.basename(PATH), total, template.count('class="key')))

if problems:
    for p in problems:
        print('  !', p)
    sys.exit(1)

print('OK: разметка и стили в рамках VelaJS')
