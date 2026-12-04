/* Скачивает эмулятор Vela и образ часов, затем создаёт виртуальный браслет 192x490. */
const path = require('path')
const e = require('@aiot-toolkit/emulator')

const IMAGE = 'vela-watch-5.0'
const NAME = 'Vela_Band9'

async function main() {
  const manager = new e.VvdManager({ sdkHome: e.defaultSDKHome })

  const existing = manager.getVvdList ? manager.getVvdList().map((v) => v.name || v) : []
  console.log('существующие VVD:', existing.length ? existing.join(', ') : 'нет')

  console.log('проверяю, чего не хватает в SDK…')
  const missing = await manager.hasSDKPartUpdate()
  console.log('не хватает:', missing.length ? missing.join(', ') : 'ничего')

  const downloader = await manager.downloadSDK({
    force: false,
    imageTypeArr: [IMAGE],
    cliProgress: true,
    parallelDownloads: 6,
  })
  await downloader.downlodPromise
  console.log('SDK скачан')

  const imageDir = path.resolve(e.defaultSDKHome, e.SDKParts.SYSTEM_IMAGES, IMAGE)
  console.log('образ:', imageDir)

  manager.createVvd({
    name: NAME,
    width: 192,
    height: 490,
    arch: e.IVvdArchType.arm,
    imageDir,
    imageType: IMAGE,
    customLcdRadius: '',
  })
  console.log('VVD создан:', NAME, JSON.stringify(manager.getVvdInfo(NAME)))
}

main().catch((err) => {
  console.error('ОШИБКА:', err && err.message ? err.message : err)
  process.exit(1)
})
