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
    assert.equal(m.minimum_chrome_version, mv === 2 ? '79' : '109')
    assert.ok(mv === 2 ? m.browser_action : m.action)
    for (const path of Object.keys(z.files))
      if (!z.files[path].dir && path !== 'manifest.json') {
        assert.match(path, /^(app\/|icons\/|LICENSE|index.html|README.md|BETA.md|NOTICE.md)/)
        assert.deepEqual(await z.file(path).async('nodebuffer'), fs.readFileSync(path))
      }
  }
})
