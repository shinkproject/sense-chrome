const assert = require('node:assert/strict')
module.exports = async function aiTest(p, realIndex) {
  const endpoint = 'http://127.0.0.1:10244'
  const name = realIndex || 'qa-sense'
  const prompts = [],
    searches = [],
    errors = []
  let fail = false,
    slow = false,
    large = false
  p.on('pageerror', (e) => errors.push(e.message))
  await p.route('http://127.0.0.1:19021/v1/chat/completions', async (r) => {
    const req = r.request(),
      body = req.postDataJSON()
    assert.equal(req.headers().authorization, 'Bearer session-test')
    prompts.push(body)
    const user = JSON.parse(body.messages[1].content)
    let content
    if (user.docs) {
      assert.ok(user.docs.some((x) => x.startsWith('query.range')))
      assert.ok(!JSON.stringify(user).includes(name))
      content = JSON.stringify({ query: { range: { price: { gte: 12 } } } })
    } else if (user.seen)
      content = JSON.stringify({
        terms: user.seen.length ? ['reset', 'timeout'] : ['timeout', 'disconnect'],
      })
    else content = '超时记录 [Q1]，另有连接重置 [Q3]。'
    if (slow) await new Promise((resolve) => setTimeout(resolve, 900))
    await r.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ choices: [{ message: { content } }] }),
    })
  })
  await p.route(endpoint + '/**', async (r) => {
    const req = r.request()
    assert.ok(!req.headers().authorization)
    if (req.method() === 'POST') searches.push(req.postDataJSON())
    if (realIndex) return r.continue()
    if (large && req.method() === 'POST') return r.fulfill({ body: ' '.repeat(300000) })
    const data =
      req.method() === 'GET'
        ? { [name]: { settings: { index: { number_of_shards: '1' } } } }
        : {
            _shards: { successful: fail ? 0 : 1, total: 1, failed: fail ? 1 : 0 },
            timed_out: fail,
            hits: {
              total: { value: 4, relation: fail ? 'gte' : 'eq' },
              hits: [{ _source: { message: 'timeout example', other: 'PRIVATE_DATA' } }],
            },
          }
    await r.fulfill({ contentType: 'application/json', body: JSON.stringify(data) })
  })
  await p.click('#settings')
  await p.fill('#url', endpoint)
  await p.click('#config .primary')
  await p.waitForFunction(() => document.getElementById('source').textContent.includes('Elastic'))
  await p.click('#modelSettings')
  await p.fill('#modelURL', 'http://127.0.0.1:19021/v1/chat/completions')
  await p.fill('#modelName', 'fixture')
  await p.fill('#modelSecret', 'session-test')
  await p.click('#modelForm .primary')
  assert.equal(prompts.length, 0)
  assert.ok(!(await p.evaluate(() => JSON.stringify(localStorage).includes('session-test'))))
  await p.click('#writeMode')
  await p.fill('#targetIndex', name)
  await p.fill('#instruction', '按价格范围查询')
  await p.click('#generate')
  await p.click('#agree')
  await p.waitForSelector('#preview[open]')
  assert.match(await p.textContent('#generated'), /gte/)
  await p.click('#append')
  assert.equal(searches.length, 0)
  await p.click('#askMode')
  await p.fill('#askFields', 'message')
  await p.selectOption('#windowSize', '0')
  async function ask(n) {
    await p.fill('#question', '统计错误 ' + n)
    await p.click('#ask')
    await p.click('#agree')
    await p.waitForFunction((n) => document.querySelectorAll('.answerText').length === n, n)
  }
  await ask(1)
  assert.equal(searches.length, 4)
  assert.ok(!JSON.stringify(prompts).includes('timeout example'))
  assert.ok(searches.every((x) => x._source === false))
  await ask(2)
  assert.equal(searches.length, 4)
  assert.match(await p.textContent('#thread'), /缓存/)
  await p.check('#includeExamples')
  await ask(3)
  assert.equal(searches.length, 8)
  assert.match(JSON.stringify(prompts), /timeout example/)
  assert.ok(!JSON.stringify(prompts).includes('PRIVATE_DATA'))
  if (!realIndex) {
    fail = true
    await p.click('#clearChat')
    await ask(1)
    assert.match(await p.textContent('#thread'), /覆盖不完整/)
    assert.match(await p.textContent('#thread'), /已停止推断/)
    fail = false
    large = true
    await p.fill('#question', '大响应')
    await p.click('#ask')
    await p.click('#agree')
    await p.waitForFunction(() => document.getElementById('thread').textContent.includes('安全上限'))
    large = false
  } else assert.match(await p.textContent('#thread'), /关键词并集3 条/)
  await p.click('#clearChat')
  slow = true
  await p.fill('#question', '停止')
  await p.click('#ask')
  await p.click('#agree')
  await p.waitForFunction(() => document.getElementById('ask').textContent === '停止')
  await p.click('#ask')
  await p.waitForFunction(() => document.getElementById('ask').textContent.includes('开始'))
  assert.equal(searches.length, realIndex ? 8 : 13)
  assert.deepEqual(errors, [])
  console.log('PASS AI', realIndex ? 'local ES' : 'mock ES', searches.length, prompts.length)
}
