/* Снимает серию кадров с идущего эмулятора: node tools/demo-shots.js <папка> */
const fs = require('fs')
const path = require('path')
const grpc = require('@grpc/grpc-js')
const protoLoader = require('@grpc/proto-loader')
const e = require('@aiot-toolkit/emulator')

const VVD = 'Vela_Band9'
const OUT = process.argv[2] || '.'

const conf = e.getRunningAvdConfigByName(VVD)
if (!conf) throw new Error('эмулятор ' + VVD + ' не запущен')

const root = path.dirname(require.resolve('@aiot-toolkit/emulator/package.json'))
const definition = protoLoader.loadSync(
  path.join(root, 'lib/static/proto/emulator_controller.proto'),
  { keepCase: true, longs: String, enums: String, defaults: true, oneofs: true }
)
const control = grpc.loadPackageDefinition(definition).android.emulation.control
const client = new control.EmulatorController(
  '127.0.0.1:' + conf['grpc.port'],
  grpc.credentials.createInsecure()
)

const shot = () =>
  new Promise((resolve, reject) =>
    client.getScreenshot({ format: 'PNG' }, (err, res) => (err ? reject(err) : resolve(res)))
  )

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function main() {
  fs.mkdirSync(OUT, { recursive: true })
  const count = Number(process.argv[3] || 26)
  for (let i = 0; i < count; i++) {
    const res = await shot()
    const file = path.join(OUT, 'shot-' + String(i).padStart(2, '0') + '.png')
    if (res.image && res.image.length) fs.writeFileSync(file, res.image)
    process.stdout.write(i + ' ')
    await sleep(1500)
  }
  console.log('\nготово:', path.resolve(OUT))
  client.close()
}

main().catch((err) => {
  console.error('ОШИБКА:', err && err.message ? err.message : err)
  process.exit(1)
})
