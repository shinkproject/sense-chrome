const fs = require('fs'),
  zip = require('jszip'),
  crypto = require('crypto')
const files = [
  'index.html',
  'app',
  'icons',
  'LICENSE',
  'LICENSES',
  'RELEASE.md',
  'CHANGELOG.md',
  'NOTICE.md',
  'README.md',
  'BETA.md',
]
async function build(mv) {
  const m = structuredClone(require('../manifest.json')),
    z = new zip()
  const name = 'sense-' + m.version_name + '-mv' + mv
  const dest = 'dist/' + name
  if (mv === 2) {
    m.manifest_version = 2
    m.minimum_chrome_version = '79'
    m.browser_action = m.action
    delete m.action
    m.background = { scripts: ['app/background.js'], persistent: false }
    m.permissions = m.host_permissions
    delete m.host_permissions
    m.content_security_policy = m.content_security_policy.extension_pages
  }
  function put(file, data) {
    fs.mkdirSync(require('path').dirname(dest + '/' + file), { recursive: true })
    fs.writeFileSync(dest + '/' + file, data)
    z.file(file, data, { createFolders: false, date: new Date('2020-01-01T00:00:00Z') })
  }
  function add(file) {
    if (fs.statSync(file).isDirectory()) {
      for (const f of fs.readdirSync(file).sort()) add(file + '/' + f)
    } else put(file, fs.readFileSync(file))
  }
  files.forEach(add)
  put('manifest.json', JSON.stringify(m, null, 2))
  const bytes = await z.generateAsync({
    type: 'nodebuffer',
    compression: 'DEFLATE',
    compressionOptions: { level: 9 },
  })
  fs.writeFileSync(dest + '.zip', bytes)
  return crypto.createHash('sha256').update(bytes).digest('hex') + '  ' + name + '.zip'
}
Promise.all([build(2), build(3)]).then((lines) =>
  fs.writeFileSync('dist/SHA256SUMS', lines.join('\n') + '\n'),
)
