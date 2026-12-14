// Only follow output types reached from this major's response declarations.
const fs = require('node:fs'),
  types = require('./knowledge.cjs')
const latest = types(9).graph
for (const v of [6, 7, 8, 9]) {
  const file = 'app/docs/' + v + '.json',
    db = JSON.parse(fs.readFileSync(file))
  const local = v === 9 ? latest : types(Math.max(7, v)).graph
  const models = {},
    notes = {},
    unknown = new Set()
  const fieldNotes = (name, key) =>
    latest[name]?.[key]?.[1] || latest[name.replace(/_body$/, '')]?.[key]?.[1] || ''
  function visit(type) {
    for (const ref of type.match(/\b[A-Z]\w*/g) || []) {
      if (models[ref] || !local[ref]) continue
      const map = (models[ref] = {})
      for (const [k, [t, n]] of Object.entries(local[ref])) {
        map[k] = [t, n || fieldNotes(ref, k)]
        visit(t)
      }
    }
  }
  for (const data of [
    db,
    ...Object.values(db.index).map((x) => require('../app/docs/' + x + '.json')),
  ]) {
    for (const [req, fields] of Object.entries(data.outputs || {})) {
      const name = req.replace(/Request$/, 'Response')
      for (const [key, [type, note]] of Object.entries(fields)) {
        visit(type)
        if (!note) {
          const text = fieldNotes(name, key)
          if (text) (notes[req] || (notes[req] = {}))[key] = text
          else unknown.add(key)
        }
      }
    }
  }
  db.responseModels = models
  db.responseNotes = notes
  fs.writeFileSync(file, JSON.stringify(db))
  console.log(v, Object.keys(models).length, unknown.size, JSON.stringify(models).length)
}
