const test = require('node:test'),
  assert = require('node:assert/strict'),
  fs = require('node:fs')
const S = (global.Sense = require('../app/core'))
const ref = require('../app/reference')
test('ES2019 syntax for Chrome 79', () => {
  for (const name of fs.readdirSync('app', { recursive: true }).filter((x) => x.endsWith('.js')))
    require('acorn').parse(fs.readFileSync('app/' + name, 'utf8'), { ecmaVersion: 2019 })
})
test('JSON, slash comments, URL strings and Unicode', () => {
  const r = S.request(
    ['GET _search', '{ // 备注', ' "url":"https://例子/🐼//", "q":"\\"//"', '}', 'POST /next', '{}'],
    2,
  )
  assert.deepEqual(JSON.parse(r.body), { url: 'https://例子/🐼//', q: '"//' })
  assert.equal(S.options({ auth: 'none' }, null, r).method, 'POST')
  assert.equal(S.request(['GET _search', '{}', 'PUT /例子', '{}'], 3).path, '/例子')
  assert.throws(() => S.request(['GET /_search {}'], 0))
})
test('NDJSON, content type and terminal newline', () => {
  const r = S.request(['POST /index/_bulk', '// comment', '{"index":{}}', '{"n":1}'], 1)
  assert.equal(r.body, '{"index":{}}\n{"n":1}\n')
  assert.equal(S.options({ auth: 'none' }, null, r).headers['Content-Type'], 'application/x-ndjson')
})
test('Endpoint isolation and authentication', () => {
  const url = 'https://localhost:9200/proxy'
  for (const path of [
    '//offsite',
    'http://offsite',
    '../other',
    '/%2e%2e/other',
    '\\other',
    '#fragment',
  ])
    assert.throws(() => S.target(url, path))
  for (const address of ['file:///x', 'https://user:pass@localhost', 'https://localhost?token=abc'])
    assert.throws(() => S.endpoint(address))
  assert.equal(S.target(url, '/中文'), url + '/%E4%B8%AD%E6%96%87')
  for (const auth of ['Basic', 'ApiKey', 'Bearer']) {
    const o = S.options({ auth, user: '测试' }, 'abc', { method: 'GET' })
    assert.equal(
      o.headers.Authorization,
      auth + ' ' + (auth === 'Basic' ? Buffer.from('测试:abc').toString('base64') : 'abc'),
    )
    assert.equal(o.redirect, 'error')
    assert.equal(o.credentials, 'omit')
  }
})
test('Raw numeric tokens and nested values survive formatting, table and export', () => {
  const body =
    '{"hits":{"hits":[{"_source":{"城市":"广州 🐼","float":0.123456789012345678900,"int":9223372036854775807,"n":-0.00e+10,"meta":{"a":"~ok","b":1.2000},"s":"\\u007E23","unsafe":"=2+1","quotes":"a\\"b\\nc"}}]}}'
  const t = S.records(body)
  assert.equal(S.display(t.rows[0].meta), '{"a":"~ok","b":1.2000}')
  for (const sep of [',', '\t']) {
    const file = Array.from(S.delimited(t, sep)).join('')
    assert.ok(file.startsWith('\ufeff'))
    assert.ok(file.includes('"城市"' + sep))
    for (const k of ['0.123456789012345678900', '9223372036854775807', '-0.00e+10', '广州 🐼']) {
      assert.ok(file.includes(k))
      assert.ok(S.pretty(body).includes(k))
    }
    for (const k of ['~23', "'=2+1", 'a""b\nc']) assert.ok(file.includes(k))
  }
  assert.deepEqual(JSON.parse(S.pretty(body)), JSON.parse(body))
  assert.throws(() => Array.from(S.delimited({ cols: Array(501), rows: [] }, ',')))
  assert.deepEqual(S.records('null').rows, [{ value: null }])
})
test('ES|QL and SQL table shapes', () => {
  for (const key of ['values', 'rows']) {
    const t = S.records('{"columns":[{"name":"城市"}],"' + key + '":[["上海"]]}')
    assert.deepEqual(t.cols, ['城市'])
    assert.equal(t.rows[0][0], '上海')
  }
  assert.equal(S.esql('8.10.2'), false)
  assert.equal(S.esql('8.11.0'), true)
})
test('Nested DSL context and quoted delimiters', () => {
  assert.deepEqual(S.context('{"query":{"bool":{"must":[{"term":{"msg":"{}\\"//"}} ,{'), [
    'query',
    'bool',
  ])
})
for (const v of [6, 7, 8, 9])
  test('Offline ES ' + v + ' schema', () => {
    const db = require('../app/docs/' + v + '.json')
    const catalog = ref(db, v + '.19.0'),
      r = { method: 'GET', path: '/logs-*/_search' }
    assert.ok(db.apis.length > 200)
    for (const [stack, k] of [
      [[], 'query'],
      [['query'], 'match'],
      [['query', 'bool'], 'must_not'],
      [['query', 'bool', 'must'], 'range'],
      [['query', 'range', 'cost'], 'gte'],
      [['aggs', 'by_city'], 'terms'],
      [['aggs', 'by_city', 'terms'], 'field'],
    ]) {
      const item = catalog.entries(r, stack).find((x) => x.key === k)
      assert.ok(item && item.info, k)
    }
    assert.ok(catalog.entries({ method: 'POST', path: '/_bulk' }, []).some((x) => x.key === 'create'))
    assert.ok(
      catalog
        .entries({ method: 'PUT', path: '/demo/_settings' }, [])
        .some((x) => x.key === 'number_of_replicas'),
    )
    assert.ok(catalog.entries({ method: 'POST', path: '/_msearch' }, []).some((x) => x.key === 'query'))
    assert.ok(catalog.entries(r, [], true).some((x) => x.key === 'pretty'))
    assert.equal(
      catalog.entries(r, []).some((x) => x.key === 'knn'),
      v >= 8,
    )
    assert.equal(
      catalog.paths('POST', '/_query').some((x) => x.key === '/_query'),
      v >= 8,
    )
    assert.ok(catalog.search('date_histogram').some((x) => x.key === 'date_histogram'))
    assert.ok(catalog.find({ method: 'GET', path: '/_cluster/health' }))
  })
test('Offline runtime and no external imports', () => {
  const html = fs.readFileSync('index.html', 'utf8')
  for (const m of html.matchAll(/(?:src|href)="([^"]+)"/g)) assert.ok(fs.existsSync(m[1]))
  const code = fs.readFileSync('app/main.js', 'utf8')
  assert.equal((code.match(/\bfetch\(/g) || []).length, 3)
  assert.match(code, /fetch\(\s*Sense.target/)
  assert.match(code, /fetch\(\s*['"]app\/docs\//)
  assert.doesNotMatch(code, /innerHTML|eval\(|XMLHttpRequest|sendBeacon|WebSocket/)
})
test('All shipped minor corrections preserve nested queries and buckets', () => {
  for (const [minor, client] of Object.entries(require('./clients.json'))) {
    const db = JSON.parse(fs.readFileSync('app/docs/' + minor[0] + '.json'))
    const delta = require('../app/docs/' + minor + '.json')
    const c = ref(db, minor + '.0', delta),
      r = { path: '/products/_search', method: 'GET' }
    assert.equal(c.version, client.v)
    assert.ok(
      c.entries(r, ['query', 'bool']).some((x) => x.key === 'filter'),
      minor,
    )
    assert.ok(
      c.entries(r, ['aggs', 'a']).some((x) => x.key === 'terms'),
      minor,
    )
    assert.equal(
      c.entries(r, ['query']).some((x) => x.key === 'type'),
      +minor[0] < 8,
      minor,
    )
    assert.ok(!c.entries(r, ['aggs', 'a']).some((x) => x.key === 'line'), minor)
    assert.ok(c.find({ method: 'GET', path: '/_cluster/health' }))
  }
})
const Guide = require('../app/guide')
test('Annotated recipes yield valid JSON without comments for every supported major', () => {
  for (const version of ['6.8', '7.17', '8.19', '9.0']) {
    for (const id of Guide.ids) {
      const entry = Guide.guide(id, version)
      if (!entry) continue
      assert.deepEqual(JSON.parse(S.strip(Guide.template(id, [], version))), entry.body)
      assert.deepEqual(JSON.parse(S.strip(Guide.annotated(entry.response, true))), entry.response)
    }
    const r = JSON.parse(S.strip(Guide.template('reindex', [], version)))
    assert.equal(r.dest.op_type, 'create')
    assert.notEqual(r.source.index, r.dest.index)
    assert.equal(version === '6.8' ? r.size : r.max_docs, 100)
  }
})
test('Templates respect the DSL context and use safe fallbacks', () => {
  const c = ref(require('../app/docs/8.json'), '8.19')
  const req = { method: 'GET', path: '/_search' }
  const fields = c.entries(req, ['query'])
  const example = Guide.template('search', ['query', 'range'], '8.19', fields)
  assert.deepEqual(JSON.parse(S.strip(example)), { price: { gte: 100, lt: 500 } })
  assert.equal(Guide.template('search', ['query', 'match_all'], '8.19', fields), '')
  assert.equal(
    Guide.template('search', ['aggs', 'x', 'range'], '8.19', c.entries(req, ['aggs', 'x'])),
    '',
  )
  assert.match(Guide.help('created', [], true), /新建/)
  assert.match(Guide.help('index', ['dest']), /目标/)
})
test('Both installable archives, hash and file list', async () => {
  const zip = require('jszip'),
    sums = fs.readFileSync('dist/SHA256SUMS', 'utf8')
  for (const mv of [2, 3]) {
    const name = 'sense-' + require('../manifest.json').version_name + '-mv' + mv + '.zip'
    const bytes = fs.readFileSync('dist/' + name)
    assert.ok(
      sums.includes(require('crypto').createHash('sha256').update(bytes).digest('hex') + '  ' + name),
    )
    const z = await zip.loadAsync(bytes, { checkCRC32: true })
    const m = JSON.parse(await z.file('manifest.json').async('string'))
    assert.equal(m.manifest_version, mv)
    assert.equal(m.version, require('../manifest.json').version)
    assert.equal(m.version_name, require('../manifest.json').version_name)
    for (const file of [
      'LICENSE',
      'LICENSES/Apache-2.0.txt',
      'NOTICE.md',
      'app/vendor/LICENSE',
      'RELEASE.md',
    ]) {
      assert.ok(z.file(file), file)
    }
    assert.match(await z.file('LICENSE').async('string'), /LicenseRef-MITNC-1.0/)
    assert.match(await z.file('LICENSES/Apache-2.0.txt').async('string'), /Apache License/)
    assert.equal(m.minimum_chrome_version, mv === 2 ? '79' : '109')
    assert.ok(mv === 2 ? m.browser_action : m.action)
    for (const path of Object.keys(z.files))
      if (!z.files[path].dir && path !== 'manifest.json') {
        assert.match(
          path,
          /^(app\/|icons\/|LICENSE|RELEASE.md|CHANGELOG.md|index.html|README.md|BETA.md|NOTICE.md)/,
        )
        assert.deepEqual(await z.file(path).async('nodebuffer'), fs.readFileSync(path))
      }
  }
})
test('Every bundled REST endpoint has a directory entry and path hints', () => {
  let total = 0,
    count = 0
  for (const ver of ['6.8', '7.17', '8.19', '9.6', ...Object.keys(require('./clients.json'))]) {
    const db = JSON.parse(fs.readFileSync('app/docs/' + ver[0] + '.json'))
    const delta = db.index[ver.split('.')[1]] ? require('../app/docs/' + ver + '.json') : null
    const c = ref(db, ver + '.0', delta),
      items = c.commandsFor()
    const settings = c.entries({ method: 'PUT', path: '/products' }, ['settings'])
    assert.ok(
      settings.some((x) => x.key === 'index.refresh_interval' && x.values.includes('30s')),
      ver,
    )
    assert.ok(
      settings.some((x) => x.key === 'index.number_of_replicas'),
      ver,
    )
    const hints = {}
    assert.equal(
      items.length,
      db.apis.filter((x) => !x.id.startsWith('esql.') || S.esql(ver)).length,
      ver,
    )
    for (const { api, paths } of items) {
      const doc = c.describe(api)
      if (api.id.startsWith('cat.') && doc.query.some((x) => x.key === 'h')) {
        const columns = c.completion.columns(api)
        assert.ok(columns.length, ver + ' ' + api.id)
        assert.equal(new Set(columns.map((x) => x.key)).size, columns.length)
        for (const x of columns) assert.ok(x.info, ver + ' ' + api.id + ' ' + x.key)
      }
      assert.ok(doc.query.some((x) => x.key === 'pretty'))
      assert.notEqual(c.summary(api), api.id, ver + ' ' + api.id)
      for (const method of api.methods) {
        if (!hints[method]) hints[method] = new Set(c.paths(method, '').map((x) => x.key))
        for (const path of paths) assert.ok(hints[method].has(path), ver + ' ' + method + ' ' + path)
      }
      total++
    }
    count++
  }
  console.log(count + ' versions ' + total + ' entries')
})
test('Minor model differences, fallbacks and major-specific DSL warnings', () => {
  function model(ver, key = ver) {
    const db = JSON.parse(fs.readFileSync('app/docs/' + ver[0] + '.json'))
    return ref(db, ver, db.index[key.split('.')[1]] ? require('../app/docs/' + key + '.json') : null)
  }
  const r = { method: 'GET', path: '/_search' }
  const before = model('8.13'),
    after = model('8.14')
  assert.match(before.compare('retriever').join(' '), /search :retriever · 当前未收录/)
  assert.match(after.compare('retriever').join(' '), /search :retriever · 当前收录/)
  assert.ok(!before.entries(r, []).some((x) => x.key === 'retriever'))
  assert.ok(after.entries(r, []).some((x) => x.key === 'retriever' && x.info.includes('8.14')))
  assert.match(model('8.3', '8.2').badge, /不同.*8.2/)
  assert.match(model('6.5', '6.7').badge, /不同.*6.7/)
  assert.match(model('9.10').badge, /不同.*9.6/)
  assert.ok(
    !model('8.10')
      .paths('POST', '/_query')
      .some((x) => x.key === '/_query'),
  )
  assert.ok(
    model('8.11')
      .paths('POST', '/_query')
      .some((x) => x.key === '/_query' && x.info.includes('预览')),
  )
  assert.ok(
    !model('7.10')
      .entries(r, [])
      .some((x) => x.key === 'runtime_mappings'),
  )
  assert.ok(
    model('7.11')
      .entries(r, [])
      .some((x) => x.key === 'runtime_mappings'),
  )
  const nine = model('9.0')
  assert.ok(!nine.entries(r, ['query', 'range', 'price']).some((x) => x.key === 'from'))
  assert.match(nine.caution('from', ['query', 'range', 'price']), /gte/)
  assert.equal(nine.caution('from', []), '')
  assert.ok(nine.entries(r, []).some((x) => x.key === 'from'))
  assert.match(nine.caution('interval', ['aggs', 't', 'date_histogram']), /fixed_interval/)
  assert.equal(nine.caution('interval', ['aggs', 't', 'histogram']), '')
})
test('Every declared response property has an offline explanation', () => {
  const help = require('../app/response')
  let top = 0,
    nested = 0
  for (const v of [6, 7, 8, 9]) {
    const db = require('../app/docs/' + v + '.json')
    for (const data of [
      db,
      ...Object.values(db.index).map((k) => require('../app/docs/' + k + '.json')),
    ]) {
      const c = help.catalog(db, data)
      for (const [req, obj] of Object.entries(data.outputs || {})) {
        const api = { req, id: req === 'ClusterHealthRequest' ? 'cluster.health' : 'other' }
        for (const key of Object.keys(obj)) {
          assert.ok(c.explain(api, [key]), v + ' ' + req + ' ' + key)
          top++
        }
      }
    }
    const c = help.catalog(db)
    for (const [model, fields] of Object.entries(db.responseModels)) {
      for (const [key, [type, note]] of Object.entries(fields)) {
        assert.ok(c.explain({ id: 'other' }, [key], { type, note }), model + ' ' + key)
        nested++
      }
    }
    const health = { id: 'cluster.health', req: 'ClusterHealthRequest' }
    assert.match(c.explain(health, ['task_max_waiting_in_queue_millis']), /等待最久.*毫秒/)
    assert.match(c.explain(health, ['number_of_in_flight_fetch']), /分片信息/)
    assert.match(c.explain(health, ['indices', 'status', 'shards', '1', 'primary_active']), /主分片/)
    assert.match(c.explain(health, ['indices', 'status']), /索引/)
  }
  const lines = S.pretty('{"hits":{"hits":[{"_source":{"status":1,"a\\"b":true}}]}}').split('\n')
  const at = help.index({ getLine: (i) => lines[i], lineCount: () => lines.length })
  assert.deepEqual(at(6), ['hits', 'hits', '_source', 'a"b'])
  const c = help.catalog({})
  assert.match(c.explain(null, at(5)), /业务字段/)
  assert.notEqual(c.explain(null, ['hits', 'total']), c.explain(null, ['_shards', 'total']))
  console.log({ top, nested })
})
const I = require('../app/intelligence')
test('Model URL and credentials are isolated', () => {
  const base = { url: 'https://models.example/v1/chat/completions', model: 'qa', user: 'qa' }
  for (const auth of ['Bearer', 'Basic', 'ApiKey', 'none', 'api-key', 'x-api-key']) {
    const conf = I.configuration({ ...base, auth }, 'token')
    assert.equal(conf.url, base.url)
    assert.equal(Object.keys(conf.headers).length, auth === 'none' ? 2 : 3)
    assert.ok(!JSON.stringify(conf).includes('localhost:9200'))
  }
  for (const url of [
    'file:///data',
    'https://user:token@server/path',
    'https://server/path?token=abc',
    'https://server/#token',
  ])
    assert.throws(() => I.configuration({ ...base, url, auth: 'none' }, ''))
  assert.throws(() => I.configuration({ ...base, auth: 'Bearer' }, ''))
})
test('Bounded, read-only agent query and evidence', () => {
  for (const index of [
    '_all',
    '.system',
    'orders-*',
    'a/_delete_by_query',
    'logs:remote',
    'a,b,c,d,e,f,g,h,i',
    '*',
    '..',
  ])
    assert.throws(() => I.targets(index))
  const scope = I.scope({ hours: 24, index: 'logs', fields: 'message', clock: '@timestamp' }, Date.now())
  assert.throws(() => I.shards(scope, { logs: { settings: { index: { number_of_shards: '65' } } } }))
  assert.throws(() => I.shards(scope, { other: { settings: { index: { number_of_shards: '1' } } } }))
  assert.throws(() => I.scope({ ...scope, index: 'logs', fields: '*' }, Date.now()))
  const terms = I.terms('{"terms":["timeout","timeout","reset","cancel","blocked"]}', [], 3)
  assert.equal(terms.length, 3)
  for (const v of [6, 7, 8, 9]) {
    const q = I.query(scope, terms, v)
    assert.equal(q.size, 0)
    assert.equal(q._source, false)
    assert.equal(q.query.bool.should.length, 3)
    assert.equal(q.track_total_hits, v === 6 ? undefined : 10000)
    assert.ok(q.query.bool.filter[0].range['@timestamp'].gte)
  }
  const raw = {
    _shards: { total: 5, successful: 4, failed: 1 },
    hits: {
      total: { value: 10000, relation: 'gte' },
      hits: [{ _source: { message: 'x'.repeat(1000), password: 'private' } }],
    },
  }
  const s = I.summary(raw, scope.fields, 5)
  assert.equal(s.complete, false)
  assert.equal(s.exact, false)
  assert.equal(s.samples[0].message.length, 180)
  assert.equal(s.samples[0].password, undefined)
  const cache = I.boundedCache()
  for (let i = 0; i < 100000; i++) cache.set('test' + i, s)
  assert.equal(cache.size(), 24)
  assert.equal(cache.get('test0'), undefined)
  cache.set('large', 'z'.repeat(12000))
  assert.equal(cache.get('large'), undefined)
  cache.clear()
  assert.equal(cache.size(), 0)
})
test('Assistant drafts are search-only and bounded', () => {
  assert.match(I.draft('{"size":4,"query":{"match_all":{}}}', 'logs'), /^POST \/logs\/_search/)
  for (const bad of [
    '{"size":100000}',
    '{"script_fields":{}}',
    '{}',
    'DELETE /logs',
    '[]',
    '{"query":{"script":{}}}',
  ])
    assert.throws(() => I.draft(bad, 'logs'))
  const source = fs.readFileSync('app/assistant.js', 'utf8')
  assert.doesNotMatch(source, /innerHTML|eval\(|XMLHttpRequest|sendBeacon|WebSocket/)
  assert.equal((source.match(/\bfetch\(/g) || []).length, 1)
  assert.match(source, /fetch\(config.url/)
})
test('Offline language tables cover each client snapshot and local field note', () => {
  const vm = require('node:vm')
  const scope = vm.createContext({ Sense: S })
  for (const file of [
    'doc-en',
    'doc-zh',
    'language',
    'guide',
    'response-fields',
    'response',
    'cat-819',
    'completion',
    'reference',
  ])
    vm.runInContext(fs.readFileSync('app/' + file + '.js', 'utf8'), scope)
  const doc = vm.runInContext('Documentation', scope)
  for (const [browser, en] of [
    ['zh-CN', false],
    ['zh-TW', false],
    ['en-US', true],
    ['de', true],
  ]) {
    doc.select('auto', browser)
    assert.equal(doc.en, en)
  }
  const notes = doc.fields(require('../app/response-fields'))
  for (const text of Object.values(notes)) assert.doesNotMatch(text, /[\u3400-\u9fff]|%s|▁/)
  assert.match(notes.task_max_waiting_in_queue_millis, /milliseconds/)
  assert.match(notes.active_primary_shards, /primary shards/)
  doc.select('zh', 'en-US')
  for (const file of fs.readdirSync('app/docs').filter((f) => f.endsWith('.json'))) {
    const d = JSON.parse(fs.readFileSync('app/docs/' + file))
    doc.prepare(d)
    function check(s) {
      if (s) assert.match(s, /[\u3400-\u9fff]/, file + ' ' + s.slice(0, 60))
    }
    for (const map of [d.graph, d.fields, d.outputs, d.responseModels]) {
      for (const row of Object.values(map || {}))
        for (const item of Object.values(row)) if (item) check(item[1])
    }
    for (const a of d.apis || d.extra || [])
      for (const item of Object.values(a.doc || {})) check(item[1])
    for (const row of [d.summaries, ...Object.values(d.responseNotes || {})])
      Object.values(row || {}).forEach(check)
  }
})
