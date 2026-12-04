/* Управление запущенным эмулятором через gRPC: скриншоты и нажатия.

   node tools/emulator.js shot preview.png
   node tools/emulator.js tap 119 312
   node tools/emulator.js type 3 a/b 4 =
*/
const fs = require('fs')
const path = require('path')
const grpc = require('@grpc/grpc-js')
const protoLoader = require('@grpc/proto-loader')
const e = require('@aiot-toolkit/emulator')

const VVD = process.env.VVD || 'Vela_Band9'

// Координаты клавиш на экране 192×490 (см. index.ux).
const KEYS = {
  '0': [75, 438], '1': [34, 375], '2': [75, 375], '3': [117, 375],
  '4': [34, 312], '5': [75, 312], '6': [117, 312],
  '7': [34, 249], '8': [75, 249], '9': [117, 249],
  '.': [117, 438], '=': [159, 438], '+': [159, 375], '-': [159, 312],
  'x': [159, 249], '/': [159, 186], '%': [117, 186], '()': [75, 186],
  'ac': [34, 186], '+/-': [34, 438],
  'a/b': [107, 142], 'mixed': [153, 142], 'mode': [48, 142],
  'hist': [71, 39], 'back': [121, 39],
  'hclear': [132, 42], 'hclose': [173, 42],
}

function connect() {
  const conf = e.getRunningAvdConfigByName(VVD)
  if (!conf) throw new Error('эмулятор ' + VVD + ' не запущен')

  const emulatorRoot = path.dirname(require.resolve('@aiot-toolkit/emulator/package.json'))
  const definition = protoLoader.loadSync(
    path.join(emulatorRoot, 'lib/static/proto/emulator_controller.proto'),
    { keepCase: true, longs: String, enums: String, defaults: true, oneofs: true }
  )
  const control = grpc.loadPackageDefinition(definition).android.emulation.control
  const client = new control.EmulatorController(
    '127.0.0.1:' + conf['grpc.port'],
    grpc.credentials.createInsecure()
  )
  return { client, conf }
}

function call(client, method, request) {
  return new Promise((resolve, reject) => {
    client[method](request, (err, response) => (err ? reject(err) : resolve(response)))
  })
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function tap(client, x, y) {
  const touch = { x: x, y: y, identifier: 1, pressure: 1, touch_major: 2, touch_minor: 2, expiration: 'NEVER_EXPIRE' }
  await call(client, 'sendTouch', { touches: [touch] })
  await sleep(60)
  touch.pressure = 0
  await call(client, 'sendTouch', { touches: [touch] })
  await sleep(250)
}

async function main() {
  const { client } = connect()
  const [cmd, ...args] = process.argv.slice(2)

  if (cmd === 'shot') {
    const out = args[0] || 'preview.png'
    const res = await call(client, 'getScreenshot', { format: 'PNG' })
    fs.writeFileSync(out, res.image)
    console.log('скриншот:', path.resolve(out), res.width + '×' + res.height)
  } else if (cmd === 'mtap') {
    await call(client, 'sendMouse', { x: Number(args[0]), y: Number(args[1]), buttons: 1 })
    await sleep(80)
    await call(client, 'sendMouse', { x: Number(args[0]), y: Number(args[1]), buttons: 0 })
    console.log('мышь:', args[0], args[1])
  } else if (cmd === 'tap') {
    await tap(client, Number(args[0]), Number(args[1]))
    console.log('нажатие:', args[0], args[1])
  } else if (cmd === 'mhold') {
    const x = Number(args[0])
    const y = Number(args[1])
    const ms = Number(args[2] || 1000)
    await call(client, 'sendMouse', { x, y, buttons: 1 })
    await sleep(ms)
    await call(client, 'sendMouse', { x, y, buttons: 0 })
    console.log('удержание:', x, y, ms + 'ms')
  } else if (cmd === 'mtype') {
    for (const key of args) {
      const pos = KEYS[key]
      if (!pos) throw new Error('неизвестная клавиша: ' + key)
      await call(client, 'sendMouse', { x: pos[0], y: pos[1], buttons: 1 })
      await sleep(80)
      await call(client, 'sendMouse', { x: pos[0], y: pos[1], buttons: 0 })
      await sleep(120)
      process.stdout.write(key + ' ')
    }
    console.log()
  } else if (cmd === 'type') {
    for (const key of args) {
      const pos = KEYS[key]
      if (!pos) throw new Error('неизвестная клавиша: ' + key)
      await tap(client, pos[0], pos[1])
      process.stdout.write(key + ' ')
    }
    console.log()
  } else {
    console.log('команды: shot <файл> | tap <x> <y> | mtap <x> <y> | type ... | mtype ...')
  }

  client.close()
}

main().catch((err) => {
  console.error('ОШИБКА:', err && err.message ? err.message : err)
  process.exit(1)
})
