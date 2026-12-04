const e = require('@aiot-toolkit/emulator')
const conf = e.getRunningAvdConfigByName('Vela_Band9')
console.log(JSON.stringify(conf, null, 2))
