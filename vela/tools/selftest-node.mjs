/* Прогоняет selftest.html в Node без браузера: node tools/selftest-node.mjs
   Проверяется та же логика страницы, что и в браузере. */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const html = fs.readFileSync(path.join(root, 'selftest.html'), 'utf8')
const ux = fs.readFileSync(path.join(root, 'src/pages/index/index.ux'), 'utf8')

let source = /<script type="module">([\s\S]*?)<\/script>/.exec(html)[1]
source = source.replace(/^import MiCalc from '.*'$/m, '')

let summary = ''
const fakeElement = () => ({ appendChild() {}, set textContent(v) {}, set className(v) {} })

globalThis.document = {
  getElementById: (id) => (id === 'summary' ? { set textContent(v) { summary = v } } : fakeElement()),
  createElement: fakeElement,
  set title(v) { summary = summary },
}
globalThis.fetch = async () => ({ text: async () => ux })

const MiCalc = (await import(pathToFileURL(path.join(root, 'src/common/calc.js')).href)).default
const run = new Function('MiCalc', 'nodeHarnessAsync', 'return (async () => {' + source + '\n})()')
await run(MiCalc)

if (!summary) {
  console.error('итог не получен')
  process.exit(1)
}
console.log(summary)
process.exit(summary.startsWith('✓') ? 0 : 1)
