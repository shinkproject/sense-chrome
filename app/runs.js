'use strict'
// Keep one completed revision per statement. A new execution retires it before any await.
const StatementRuns = (function () {
  const header = /^\s*(?:GET|HEAD|POST|PUT|DELETE|PATCH)\s+\S/i
  function blocks(lines, esql) {
    if (esql) return [{ first: 0, last: lines.length, input: lines.join('\n') }]
    const result = []
    for (let i = 0; i < lines.length; i++) if (header.test(lines[i])) result.push({ first: i })
    result.forEach((b, i) => {
      b.last = result[i + 1] ? result[i + 1].first : lines.length
      while (b.last > b.first + 1 && !lines[b.last - 1].trim()) b.last--
      b.input = lines.slice(b.first, b.last).join('\n')
    })
    return result
  }
  const icons = {
    ready: '<path d="M6 4l12 8-12 8z" fill="currentColor"/>',
    running: '<path d="M12 3a9 9 0 1 1-9 9"/><path d="M10 10h4v4h-4z" fill="currentColor"/>',
    done: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    failed: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6m0 3v.2"/>',
    restore: '<path d="M8 4 3 9l5 5M4 9h10a6 6 0 1 1 0 12h-3"/>',
  }
  function attach(cm, ops) {
    const $ = (id) => document.getElementById(id)
    const layer = document.createElement('div')
    layer.className = 'statement-actions'
    $('edit').appendChild(layer)
    const cache = new Set()
    let list = [],
      pending = null,
      shown = null,
      hidden = null,
      frame = 0
    function active(doc = cm.getDoc()) {
      return [...cache, ...(pending ? [pending] : [])].filter((x) => x.doc === doc)
    }
    function get(record) {
      return list.find((b) => b.record === record && b.input === record.input)
    }
    function hide() {
      shown = null
      $('locate').disabled = true
      $('locate').title = ''
      $('locate').textContent = '定位语句'
      paint()
    }
    function show(record, cached) {
      const b = get(record)
      if (!b || !cache.has(record)) return
      hidden = null
      cache.delete(record)
      cache.add(record)
      ops.display(record, cached)
      shown = record
      $('locate').disabled = false
      $('locate').textContent = '↖ 第 ' + (b.first + 1) + ' 行'
      $('locate').title = '定位到 ' + record.input.split('\n')[0].slice(0, 100) + ' · ' + record.stamp
      paint()
    }
    function sync(undo = false) {
      const doc = cm.getDoc()
      list = blocks(doc.getValue().split('\n'), ops.esql())
      const rows = new Map(list.map((b) => [b.first, b]))
      for (const record of active()) {
        let row = ops.esql() ? 0 : doc.getLineNumber(record.handle)
        if (row == null && undo) {
          const b = rows.get(record.row)
          if (b && b.input === record.input && !b.record) {
            row = b.first
            record.handle = doc.getLineHandle(row)
          }
        }
        if (row == null) continue
        record.row = row
        const b = rows.get(row)
        if (b) b.record = record
      }
      if (shown) {
        const b = get(shown)
        if (!b) {
          hidden = shown
          ops.reset()
        } else $('locate').textContent = '↖ 第 ' + (b.first + 1) + ' 行'
      }
      if (hidden && get(hidden) && cache.has(hidden) && !pending) show(hidden, true)
      paint()
    }
    function start() {
      sync()
      const row = cm.getCursor().line
      const block = list.filter((b) => b.first <= row).pop()
      if (!block) throw Error('未找到可执行语句')
      if (block.record) cache.delete(block.record)
      // A replacement spanning whole lines can detach the original CodeMirror handle.
      for (const old of active())
        if (old.row === block.first && old.doc.getLineNumber(old.handle) == null) cache.delete(old)
      hidden = null
      pending = {
        doc: cm.getDoc(),
        handle: cm.getLineHandle(block.first),
        row: block.first,
        input: block.input,
      }
      sync()
      return pending
    }
    function finish(record, result) {
      if (record !== pending) return
      pending = null
      Object.assign(record, result, {
        stamp:
          new Date(result.finished).toTimeString().slice(0, 8) +
          '.' +
          String(result.finished % 1000).padStart(3, '0'),
      })
      cache.add(record)
      // Bound dormant undo snapshots as well as visible results.
      let units = 0
      for (const item of cache) units += item.input.length + item.text.length
      while (cache.size > 1 && (cache.size > 40 || units > 32 * 1024 * 1024)) {
        const oldest = cache.values().next().value
        units -= oldest.text.length + oldest.input.length
        cache.delete(oldest)
        if (oldest === shown) ops.reset()
        if (oldest === hidden) hidden = null
      }
      sync()
      if (get(record) && !shown) show(record, false)
      else if (!get(record)) {
        if (!shown) hidden = record
        ops.message('执行期间语句已变更，恢复原文可查看结果')
      }
    }
    function stop() {
      pending = null
      sync()
    }
    function locate() {
      if (!shown) return
      const b = get(shown)
      if (!b) return
      cm.focus()
      cm.setCursor(b.first, 0)
      cm.scrollIntoView({ line: b.first, ch: 0 }, 70)
      const handle = cm.getLineHandle(b.first)
      cm.addLineClass(handle, 'background', 'source-flash')
      setTimeout(() => {
        if (cm.getLineNumber(handle) != null) cm.removeLineClass(handle, 'background', 'source-flash')
      }, 1300)
    }
    $('locate').onclick = locate
    function paint() {
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        const rect = layer.getBoundingClientRect(),
          vp = cm.getViewport()
        const nodes = document.createDocumentFragment()
        for (const b of list) {
          if (b.first < vp.from || b.first >= vp.to) continue
          const coords = cm.charCoords({ line: b.first, ch: 0 }, 'window')
          const y = coords.top - rect.top
          if (y < -24 || y > rect.height) continue
          const box = document.createElement('div')
          const record = b.record,
            valid = record && record.input === b.input
          box.className = 'statement'
          box.dataset.line = b.first + 1
          box.style.top = Math.round(y + (coords.bottom - coords.top - 23) / 2) + 'px'
          function button(key, title, click, label) {
            const btn = document.createElement('button')
            btn.type = 'button'
            btn.className = 'stmt-' + key
            btn.title = title
            btn.setAttribute('aria-label', title)
            btn.innerHTML =
              '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
              icons[key] +
              '</svg>'
            if (label) btn.appendChild(document.createTextNode(label))
            btn.onclick = () => {
              if (list.includes(b)) click()
            }
            box.appendChild(btn)
            return btn
          }
          if (record && record === pending) {
            button('running', '执行中，点击取消', ops.cancel)
          } else if (valid) {
            const btn = button(
              record.ok ? 'done' : 'failed',
              '查看缓存 · ' + record.stamp + ' · ' + record.status + ' · ' + record.ms + ' ms',
              () => show(record, true),
              record.stamp,
            )
            btn.classList.toggle('selected', shown === record)
          } else {
            if (record)
              button('restore', '恢复上次执行的语句和结果', () => {
                cm.replaceRange(
                  record.input,
                  { line: b.first, ch: 0 },
                  { line: b.last - 1, ch: cm.getLine(b.last - 1).length },
                  'restore',
                )
                sync(true)
                show(record, true)
              })
            button('ready', '运行第 ' + (b.first + 1) + ' 行语句', () => {
              if (ops.busy()) {
                ops.message('请先等待当前请求结束或取消')
                return
              }
              cm.setCursor(b.first, 0)
              ops.run()
            })
          }
          nodes.appendChild(box)
        }
        layer.textContent = ''
        layer.appendChild(nodes)
      })
    }
    cm.on('renderLine', (editor, line, el) => {
      if (ops.esql() ? editor.getLineNumber(line) === 0 : header.test(line.text))
        el.style.paddingRight = '146px'
    })
    cm.on('changes', (editor, changes) =>
      sync(changes.some((c) => c.origin === 'undo' || c.origin === 'redo')),
    )
    cm.on('swapDoc', () => {
      hidden = null
      sync()
    })
    for (const event of ['refresh', 'viewportChange', 'scroll', 'fold', 'unfold', 'update'])
      cm.on(event, paint)
    window.addEventListener('resize', paint)
    function clear() {
      for (const r of active()) cache.delete(r)
      hidden = null
      ops.reset()
      sync()
    }
    sync()
    function discard(docs) {
      for (const doc of Object.values(docs || {})) for (const r of active(doc)) cache.delete(r)
    }
    return { start, finish, stop, hide, clear, sync, discard }
  }
  return { attach, blocks }
})()
if (typeof module !== 'undefined') module.exports = StatementRuns
