const assert = require('node:assert/strict')
module.exports = async function (p) {
  const read = () => p.evaluate(() => document.querySelector('#edit .CodeMirror').CodeMirror.getValue())
  const before = await read()
  const auto = await p.evaluate(() => /^zh/i.test(navigator.language))
  assert.equal(await p.inputValue('#docLanguage'), 'auto')
  assert.equal(await p.evaluate(() => Documentation.en), !auto)
  await p.selectOption('#docLanguage', 'en')
  await p.waitForFunction(() =>
    document.getElementById('source').textContent.includes('Minor version match'),
  )
  await p.click('#docs')
  await p.fill('#lookup', 'reindex')
  await p.waitForFunction(() =>
    document.querySelector('#recipes').textContent.includes('destination index'),
  )
  assert.doesNotMatch(await p.textContent('#recipes'), /[\u3400-\u9fff]/)
  await p.evaluate(() => {
    for (const id of Guide.ids) {
      const g = Guide.guide(id, '8.19')
      if (g && g.body) JSON.parse(Sense.strip(Guide.template(id, [], '8.19')))
    }
  })
  await p.selectOption('#manualLanguage', 'zh')
  await p.waitForFunction(() => document.querySelector('#recipes').textContent.includes('目标索引'))
  assert.equal(await p.inputValue('#docLanguage'), 'zh')
  await p.click('#done')
  assert.equal(await read(), before)
  await p.focus('#splitter')
  await p.keyboard.press('ArrowRight')
  assert.equal(await p.getAttribute('#splitter', 'aria-valuenow'), '52')
  await p.keyboard.press('Home')
  console.log('PASS auto language, English templates, manual language switch and splitter')
}
