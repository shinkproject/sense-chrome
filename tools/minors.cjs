// Optional maintainer tool. Network access is confined to rebuilding reference data.
const fs = require('node:fs'),
  crypto = require('node:crypto'),
  cp = require('node:child_process')
async function main() {
  const dir = 'node_modules/.sense-reference'
  fs.mkdirSync(dir, { recursive: true })
  const lock = 'tools/clients.json'
  let clients = {}
  if (fs.existsSync(lock)) clients = require('./clients.json')
  else {
    const { versions } = await (
      await fetch('https://registry.npmjs.org/@elastic%2felasticsearch')
    ).json()
    for (const [v, info] of Object.entries(versions)) {
      if (!/^[6789]\.\d+\.\d+$/.test(v)) continue
      const [major, minor] = v.split('.')
      if (+minor >= [0, 0, 0, 0, 0, 0, 8, 17, 19, 6][major]) continue
      clients[major + '.' + minor] = { v, integrity: info.dist.integrity }
    }
    fs.writeFileSync(lock, JSON.stringify(clients, null, 2) + '\n')
  }
  const queue = Object.values(clients)
  async function worker() {
    while (queue.length) {
      const { v, integrity } = queue.shift()
      const dest = dir + '/' + v
      if (fs.existsSync(dest + '/ok')) continue
      for (let i = 0; i < 4; i++)
        try {
          const res = await fetch(
            'https://registry.npmjs.org/@elastic/elasticsearch/-/elasticsearch-' + v + '.tgz',
            { signal: AbortSignal.timeout(60000) },
          )
          const buf = Buffer.from(await res.arrayBuffer())
          if ('sha512-' + crypto.createHash('sha512').update(buf).digest('base64') !== integrity)
            throw Error('Integrity check failed ' + v)
          fs.mkdirSync(dest, { recursive: true })
          cp.execFileSync('tar', ['-xzf', '-', '-C', dest, '--strip-components=1'], {
            input: buf,
            windowsHide: true,
          })
          fs.writeFileSync(dest + '/ok', '')
          console.log(v)
          break
        } catch (e) {
          if (i === 3) throw e
        }
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker))
}
main()
