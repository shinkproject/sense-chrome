const assert = require('node:assert/strict')
module.exports = async function check(p) {
  async function write(text) {
    await p.evaluate((text) => {
      const cm = document.querySelector('#edit .CodeMirror').CodeMirror
      if (cm.state.completionActive) cm.closeHint()
      cm.setValue(text.replace('|', ''))
      cm.setCursor(cm.posFromIndex(text.indexOf('|')))
      cm.focus()
    }, text)
  }
  const read = () => p.evaluate(() => document.querySelector('#edit .CodeMirror').CodeMirror.getValue())
  async function pick(key) {
    await p.waitForFunction(
      (k) =>
        Array.from(document.querySelectorAll('.CodeMirror-hint')).some(
          (x) => x.firstChild.nodeValue === k,
        ),
      key,
    )
    await p.evaluate(
      (k) =>
        Array.from(document.querySelectorAll('.CodeMirror-hint'))
          .find((x) => x.firstChild.nodeValue === k)
          .click(),
      key,
    )
  }
  await write(
    'PUT /products\n{\n "settings": { // 索引级配置\n "number_of_shards": 1,\n "index|"\n }\n}',
  )
  await p.keyboard.type('.')
  await pick('index.refresh_interval')
  await pick('30s')
  assert.match(await read(), /"index.refresh_interval": "30s"/)
  await write('PUT /products/_settings\n{"index.blocks.re|": true}')
  await p.keyboard.press('F2')
  await pick('index.blocks.read_only')
  assert.match(await read(), /"index.blocks.read_only": true/)
  await write('PUT /_cluster/settings\n{"persistent":{"cluster.routing.allocation.en|"}}')
  await p.keyboard.press('F2')
  await pick('cluster.routing.allocation.enable')
  await pick('primaries')
  assert.match(await read(), /"cluster.routing.allocation.enable": "primaries"/)
  await write('GET /_cat/indices?v=true&h|&format=json')
  await p.keyboard.type('=')
  await pick('index')
  await p.keyboard.type(',')
  await pick('docs.count')
  assert.equal(await read(), 'GET /_cat/indices?v=true&h=index,docs.count&format=json')
  await p.click('#catChoose')
  await p.fill('#catFind', 'ss')
  await p.check('#catList input[value="store.size"]')
  await p.click('#catApply')
  assert.equal(await read(), 'GET /_cat/indices?v=true&h=index,docs.count,store.size&format=json')
  await write('GET /_cat/nodes?h=ip,heap.|,name&v=true')
  await p.keyboard.press('F2')
  await pick('heap.percent')
  assert.equal(await read(), 'GET /_cat/nodes?h=ip,heap.percent,name&v=true')
  await write('GET /_cat/indices?s=docs.count|&v=true')
  await p.keyboard.type(':')
  await pick('docs.count:desc')
  assert.equal(await read(), 'GET /_cat/indices?s=docs.count:desc&v=true')
  await write('GET /_cat/shards?format=js|')
  await p.keyboard.press('F2')
  await pick('json')
  assert.equal(await read(), 'GET /_cat/shards?format=json')
  console.log('PASS dotted settings, quoted keys, CAT columns, sort, picker and URL values')
}
