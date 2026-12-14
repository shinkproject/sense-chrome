// Compare generated local request models within each major. A missing field is
// evidence about the client snapshot only, never proof of server rejection.
const fs = require('node:fs')
global.Sense = require('../app/core')
const catalog = require('../app/reference')
for (const v of [6, 7, 8, 9]) {
  const file = 'app/docs/' + v + '.json',
    db = JSON.parse(fs.readFileSync(file))
  delete db.coverage
  const versions = [...Object.values(db.index), db.version.split('.').slice(0, 2).join('.')]
  const map = {}
  for (const [i, ver] of versions.entries()) {
    const delta = i === versions.length - 1 ? null : require('../app/docs/' + ver + '.json')
    const c = catalog(structuredClone(db), ver, delta)
    const mark = (id, key) => {
      const m = map[id] || (map[id] = {})
      m[key] = (m[key] || 0) | (1 << i)
    }
    for (const { api, paths } of c.commandsFor()) {
      const d = c.describe(api)
      mark(api.id, '@')
      for (const path of paths) mark(api.id, path)
      for (const field of d.query) mark(api.id, '?' + field.key)
      for (const field of d.body) mark(api.id, ':' + field.key)
    }
  }
  for (const [id, m] of Object.entries(map)) {
    for (const [k, value] of Object.entries(m)) if (k !== '@' && value === m['@']) delete m[k]
    if (m['@'] === (1 << versions.length) - 1) delete m['@']
    if (!Object.keys(m).length) delete map[id]
  }
  db.coverage = { versions, map }
  fs.writeFileSync(file, JSON.stringify(db))
  console.log(v, versions.length, Object.keys(map).length)
}
