// Build-time only. Derive local reference data from pinned Apache-2.0 clients.
const fs = require('fs'),
  ts = require('typescript'),
  path = require('path')
let override
const dir = (v) =>
  (override || path.dirname(require.resolve('es' + v))) + (v >= 8 ? '/lib' : '') + '/api'
const norm = (s) => s.replace(/\W|_/g, '').toLowerCase()
function types(v) {
  const src = ts.createSourceFile(
    'types.ts',
    fs.readFileSync(dir(v) + '/types.d.ts', 'utf8'),
    ts.ScriptTarget.Latest,
    true,
  )
  const nodes = {},
    aliases = {},
    names = {},
    enums = {}
  function members(name, node) {
    const map = (nodes[name] = {})
    for (const h of node.heritageClauses || [])
      aliases[name] = h.types.map((t) => t.expression.getText())
    for (const p of node.members || []) {
      if (!p.name || !p.type) continue
      const key = p.name.getText().replace(/['"]/g, '')
      let type = p.type.getText().replace(/\s+/g, ' ')
      if (ts.isTypeLiteralNode(p.type)) {
        type = name + '_' + key
        members(type, p.type)
      }
      const note = p.jsDoc?.[0]?.comment
      map[key] = [
        type.slice(0, 1000),
        typeof note === 'string' ? note.replace(/\s+/g, ' ').slice(0, 1400) : '',
      ]
    }
  }
  for (const n of src.statements) {
    if (!n.name) continue
    const name = n.name.text
    names[norm(name)] = name
    if (ts.isInterfaceDeclaration(n)) members(name, n)
    if (ts.isTypeAliasDeclaration(n)) {
      if (ts.isTypeLiteralNode(n.type)) members(name, n.type)
      else if (
        ts.isUnionTypeNode(n.type) &&
        n.type.types.every((t) => ts.isLiteralTypeNode(t) && ts.isStringLiteral(t.literal))
      )
        enums[name] = n.type.types.map((t) => t.literal.text)
      else if (!n.type.getText().includes("'"))
        aliases[name] = n.type.getText().match(/\b[A-Z]\w*/g) || []
    }
  }
  function resolve(name, seen = new Set()) {
    if (seen.has(name)) return {}
    seen.add(name)
    return Object.assign({}, ...(aliases[name] || []).map((x) => resolve(x, seen)), nodes[name])
  }
  const graph = { ...nodes }
  for (const name of Object.keys(names)) {
    const id = names[name],
      m = resolve(id)
    if (Object.keys(m).length) graph[id] = m
  }
  return { graph, names, enums }
}
function endpoints(v, names) {
  const out = []
  for (const file of fs.readdirSync(dir(v) + '/api').filter((x) => x.endsWith('.js'))) {
    const code = fs.readFileSync(dir(v) + '/api/' + file, 'utf8'),
      base = file.slice(0, -3)
    const chunks = code.split(v >= 8 ? /(?=^    async \w+\()/m : /(?=^\w+\.prototype\.\w+ = function)/m)
    for (const part of chunks) {
      const sub = part.match(/^(?:    async |\w+\.prototype\.)(\w+)/)?.[1]
      const id = sub ? base + '.' + sub.replace(/[A-Z]/g, (c) => '_' + c.toLowerCase()) : base
      const paths = [],
        methods = new Set()
      for (const m of part.matchAll(/\bmethod = ([^;\n]+)/g))
        for (const x of m[1].matchAll(/'(GET|PUT|HEAD|DELETE|POST|PATCH)'/g)) methods.add(x[1])
      for (const m of part.matchAll(/\bpath = ([^;\n]+)/g)) {
        const p = m[1]
          .replace(/\$?\{?encodeURIComponent\((?:params\.)?(\w+)(?:\.toString\(\))?\)\}?/g, '{$1}')
          .replace(/['"\x60 +]/g, '')
        if (p.startsWith('/') && !p.includes('(')) paths.push(p)
      }
      if (!paths.length || !methods.size) continue
      const req =
        names[norm(id + 'Request')] || names[norm(id.replace(/^xpack\./, '') + 'Request')] || ''
      const modern = v === 9 && !part.includes('const acceptedBody =') && code.includes('acceptedParams')
      const spec = modern && sub ? code.split("'" + id + "': {")[1] || '' : part
      const keys = (re) => Array.from((spec.match(re)?.[1] || '').matchAll(/'([^']+)'/g), (m) => m[1])
      const body = keys(modern ? /body:\s*\[([^\]]*)\]/ : /acceptedBody = \[([^\]]*)\]/)
      const query = keys(modern ? /query:\s*\[([^\]]*)\]/ : /acceptedQuerystring = \[([^\]]*)\]/)
      const doc = {}
      if (v === 6)
        for (const m of part.matchAll(/@param \{([^}]+)\} (\w+) - (.*)/g)) doc[m[2]] = [m[1], m[3]]
      out.push({ id, req, paths: [...new Set(paths)], methods: [...methods], body, query, doc })
    }
  }
  return out
}
function descriptions(v) {
  const result = {}
  for (const file of fs.readdirSync(dir(v) + '/api').filter((x) => x.endsWith('.d.ts'))) {
    const src = fs.readFileSync(dir(v) + '/api/' + file, 'utf8')
    for (const m of src.matchAll(/\/\*\*([\s\S]*?)\*\/\s*([^\n]+)/g)) {
      const req = m[2].match(/params\??:\s*T\.(\w+Request)/)
      const msg = m[1]
        .split('@')[0]
        .replace(/^\s*\*\s*/gm, ' ')
        .replace(/\s+/g, ' ')
        .trim()
      if (req && msg) result[req[1]] = msg
    }
  }
  return result
}
if (require.main !== module) {
  module.exports = types
  return
}
const english = { 8: descriptions(8), 9: descriptions(9) }
const fallback = types(9).graph
for (const v of [6, 7, 8, 9]) {
  const { graph, names, enums } = types(Math.max(v, 7))
  const apis = endpoints(v, names),
    keep = {}
  if (v === 6) {
    for (const [name, keys] of Object.entries({
      QueryDslQueryContainer:
        'combined_fields intervals match_bool_prefix distance_feature rank_feature pinned',
      SearchRequest_body: 'pit runtime_mappings fields',
      AggregationsAggregationContainer:
        'multi_terms variable_width_histogram rare_terms top_metrics string_stats normalize boxplot t_test',
      AggregationsDateHistogramAggregation: 'calendar_interval fixed_interval',
    }))
      for (const key of keys.split(' ')) if (graph[name]) delete graph[name][key]
  }
  function visit(name) {
    if (!graph[name] || keep[name]) return
    const fields = (keep[name] = {})
    for (const [key, [type, note]] of Object.entries(graph[name])) {
      fields[key] = [type, note || fallback[name.replace(/_body$/, '')]?.[key]?.[1] || '']
      if (graph[type]) visit(type)
      for (const ref of type.match(/\b[A-Z]\w*/g) || []) visit(ref)
    }
  }
  const summaries = {},
    outputs = {}
  function describe(api, model) {
    const req = api.req
    if (!req) return
    const text = (english[v] || {})[req] || english[8][req] || english[9][req]
    if (text) summaries[req] = text
    const response = req.replace(/Request$/, 'Response')
    const fields = model[response + '_body'] || model[response]
    if (fields) outputs[req] = fields
  }
  for (const api of apis) {
    visit(api.req)
    describe(api, graph)
  }
  for (const key of [
    'SearchRequest',
    'QueryDslQueryContainer',
    'AggregationsAggregationContainer',
    'MappingTypeMapping',
    'IndicesIndexSettings',
  ])
    visit(key)
  console.log(
    v,
    apis.length,
    apis.filter((a) => a.req).length,
    Object.keys(keep).length,
    apis.find((a) => a.id === 'search')?.paths,
  )
  const version = require(path.dirname(require.resolve('es' + v)) + '/package.json').version
  const index = {}
  const baseOutputs = { ...outputs }
  const byId = Object.fromEntries(apis.map((a) => [a.id, a]))
  for (const [release, client] of Object.entries(require('./clients.json'))) {
    if (Number(release[0]) !== v) continue
    override = 'node_modules/.sense-reference/' + client.v
    const local = fs.existsSync(dir(v) + '/types.d.ts') ? types(v) : null
    const methods = endpoints(v, local ? { ...local.names, ...names } : names)
    if (!methods.some((x) => x.id === 'search')) throw Error(client.v)
    const delta = { version: client.v, exclude: [], extra: [], fields: {}, enums: {} }
    for (const api of apis) if (!methods.some((x) => x.id === api.id)) delta.exclude.push(api.id)
    for (const api of methods) {
      if (local && api.req) {
        if (!summaries[api.req]) summaries[api.req] = english[8][api.req] || english[9][api.req]
        const name = api.req.replace(/Request$/, 'Response')
        // Keep response overrides separate from request type lookup.
        const fields = local.graph[name + '_body'] || local.graph[name]
        if (fields && JSON.stringify(fields) !== JSON.stringify(baseOutputs[api.req])) {
          if (!delta.outputs) delta.outputs = {}
          delta.outputs[api.req] = fields
        }
        if (!keep[api.req] && local.graph[api.req]) delta.fields[api.req] = local.graph[api.req]
      }
      const latest = byId[api.id]
      if (!latest) {
        delta.extra.push(api)
        continue
      }
      if (v === 9 && !api.body.length && latest.body.length && local)
        api.body = latest.body.filter((k) => local.graph[api.req]?.[k])
      if (!api.query.length) api.query = latest.query
      api.doc = latest.doc
      if (JSON.stringify(latest) !== JSON.stringify(api)) delta.extra.push(api)
    }
    if (local) {
      // Some clients (notably 7.13) predate namespace-qualified type names.
      function dependencies(type) {
        for (const ref of type.match(/\b[A-Z]\w*/g) || []) {
          if (!keep[ref] && !delta.fields[ref] && local.graph[ref]) {
            delta.fields[ref] = local.graph[ref]
            for (const [t] of Object.values(local.graph[ref])) dependencies(t)
          }
        }
      }
      for (const [name, map] of Object.entries(keep)) {
        const prior = local.graph[name]
        if (!prior) continue
        const fields = {}
        for (const key of Object.keys(map)) if (!prior[key]) fields[key] = null
        for (const [key, [t, n]] of Object.entries(prior)) {
          dependencies(t)
          if (!map[key]) fields[key] = [t, n]
          else if (map[key][0] !== t && t.length < 240) fields[key] = [t, n || map[key][1]]
        }
        if (Object.keys(fields).length) delta.fields[name] = fields
      }
      for (const [key, values] of Object.entries(local.enums))
        if (JSON.stringify(values) !== JSON.stringify(enums[key])) delta.enums[key] = values
    }
    index[release.split('.')[1]] = release
    console.log(release, methods.length, Object.keys(delta.fields).length, delta.extra.length)
    fs.writeFileSync('app/docs/' + release + '.json', JSON.stringify(delta))
    override = null
  }
  fs.writeFileSync(
    'app/docs/' + v + '.json',
    JSON.stringify({ version, apis, graph: keep, enums, index, summaries, outputs: baseOutputs }),
  )
}
