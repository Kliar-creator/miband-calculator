/* Поднимает виртуальный браслет, ставит собранный rpk и держит эмулятор живым. */
const fs = require('fs')
const path = require('path')
const { execFileSync } = require('child_process')
const e = require('@aiot-toolkit/emulator')

const VVD = 'Vela_Band9'
const PKG = 'com.micalc.band9'
const DIST = path.resolve(__dirname, '..', 'dist')

/** Берём самый свежий собранный .rpk, чтобы не править версию вручную. */
function newestRpk() {
  const files = fs.readdirSync(DIST)
    .filter((name) => name.indexOf(PKG + '.debug.') === 0 && name.endsWith('.rpk'))
    .map((name) => ({ name, time: fs.statSync(path.join(DIST, name)).mtimeMs }))
    .sort((a, b) => b.time - a.time)
  if (!files.length) throw new Error('в dist нет собранного .rpk — сначала выполните npx aiot build')
  return path.join(DIST, files[0].name)
}

const RPK = newestRpk()

async function main() {
  const manager = new e.VvdManager({ sdkHome: e.defaultSDKHome })
  console.log('запускаю', VVD, '…')

  const started = await manager.startVvd({
    vvdName: VVD,
    origin: e.IStartOrigin.Terminal,
  })
  console.log('эмулятор поднят, холодная загрузка:', started.coldBoot)

  const instance = started.emulatorInstance
  const serial = instance.sn
  console.log('adb видит устройство:', await instance.isConnected(), serial)

  const target = await instance.pushRpk(RPK, PKG)
  await instance.install(target, { packageName: PKG })
  console.log('пакет установлен')

  // am start сам возвращается, когда activity запущена; ждать «Start main loop» из лога не нужно.
  execFileSync('adb', ['-s', serial, 'shell', 'am', 'start', PKG], { stdio: 'inherit' })
  console.log('ПРИЛОЖЕНИЕ ЗАПУЩЕНО')

  const keepAlive = setInterval(() => console.log('эмулятор работает:', serial), 60000)
  process.on('SIGINT', () => {
    clearInterval(keepAlive)
    process.exit(0)
  })
}

main().catch((err) => {
  console.error('ОШИБКА:', err && err.message ? err.message : err)
  process.exit(1)
})
