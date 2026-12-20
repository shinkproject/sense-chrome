const assert = require('node:assert/strict')
module.exports = async function check(p) {
  let calls = 0
  const route = async (r) => {
    const root = new URL(r.request().url()).pathname === '/'
    const body = root ? { version: { number: '8.19.0' } } : { sequence: ++calls }
    if (!root) await new Promise((resolve) => setTimeout(resolve, 350))
    await r.fulfill({ contentType: 'application/json', body: JSON.stringify(body) })
  }
  await p.route('http://localhost:9200/**', route)
  const cm = (method, ...args) =>
    p.evaluate(
      ([method, ...a]) => document.querySelector('#edit .CodeMirror').CodeMirror[method](...a),
      [method, ...args],
    )
  const btn = (line, state) => '.statement[data-line="' + line + '"] .stmt-' + state
  const wait = (line, state) => p.waitForSelector(btn(line, state))
  const click = (line, state) => p.click(btn(line, state))
  const first = 'GET /_search\n{ "size": 1 }'
  await cm('setValue', first + '\n\n' + first)
  await click(1, 'ready')
  await wait(1, 'running')
  await wait(1, 'done')
  assert.match(await p.textContent(btn(1, 'done')), /^\d\d:\d\d:\d\d\.\d{3}$/)
  await click(4, 'ready')
  await wait(4, 'done')
  await click(1, 'done')
  assert.match(await p.textContent('#tree'), /sequence\D+1/)
  assert.equal(calls, 2)
  await p.click('#locate')
  assert.equal((await cm('getCursor')).line, 0)
  const edit = () => cm('replaceRange', '2', { line: 1, ch: 10 }, { line: 1, ch: 11 }, '+input')
  await edit()
  await wait(1, 'ready')
  await wait(4, 'done')
  assert.ok(await p.isDisabled('#locate'))
  await cm('undo')
  await wait(1, 'done')
  await edit()
  await click(1, 'restore')
  await wait(1, 'done')
  await edit()
  await click(1, 'ready')
  await wait(1, 'done')
  await cm('undo')
  await wait(1, 'ready')
  await click(1, 'restore')
  await wait(1, 'done')
  assert.match(await p.textContent('#tree'), /sequence\D+3/)
  await cm('replaceRange', '\n', { line: 2, ch: 0 })
  await click(5, 'done')
  await p.click('#locate')
  assert.equal((await cm('getCursor')).line, 4)
  await cm('replaceRange', 'x', { line: 4, ch: 12 })
  await wait(5, 'ready')
  await cm('undo')
  await wait(5, 'done')
  await p.click('#run')
  await wait(5, 'running')
  await cm('replaceRange', 'x', { line: 4, ch: 12 })
  await wait(5, 'restore')
  assert.ok(await p.isDisabled('#locate'))
  await cm('undo')
  await wait(5, 'done')
  await p.click('#esql')
  await wait(1, 'ready')
  await p.click('#rest')
  await wait(5, 'done')
  await p.click('#clear')
  await wait(5, 'ready')
  assert.equal(calls, 4)
  await click(1, 'ready')
  await click(1, 'running')
  await wait(1, 'ready')
  await p.unroute('http://localhost:9200/**', route)
  console.log(
    'PASS statement cache, undo, restore, rerun, duplicates, locate, late response, mode, clear, cancel',
  )
}
