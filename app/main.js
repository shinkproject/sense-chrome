'use strict'
;(function () {
  const D = Documentation.text
  const $ = (id) => document.getElementById(id)
  const sample = 'GET /_search\n{\n  "query": {\n    "match_all": {}\n  },\n  "size": 10\n}'
  const defaultProfile = {
    name: '本地集群',
    url: 'http://localhost:9200',
    auth: 'none',
    user: '',
    version: '8.19',
  }
  const profiles = JSON.parse(localStorage.getItem('sense.profiles') || 'null') || [defaultProfile]
  let profile = profiles[Number(localStorage.getItem('sense.index'))] || profiles[0]
  const secrets = new WeakMap(),
    drafts = new WeakMap(),
    history = new WeakMap(),
    verified = new WeakSet()
  let controller,
    reference,
    generation = 0,
    busy = false,
    language = 'rest',
    editing
  const folding = {
    gutters: ['CodeMirror-linenumbers', 'CodeMirror-foldgutter'],
    foldGutter: true,
    foldOptions: { rangeFinder: CodeMirror.fold.brace, widget: ' ⋯ ' },
  }
  const cm = CodeMirror($('edit'), {
    ...folding,
    value: sample,
    mode: { name: 'javascript', json: true },
    lineNumbers: true,
    autoCloseBrackets: true,
    matchBrackets: true,
    indentUnit: 2,
    lineWrapping: true,
    undoDepth: 60,
    extraKeys: {
      'Ctrl-Enter': run,
      'Cmd-Enter': run,
      'Alt-L': (editor) => editor.foldCode(editor.getCursor()),
      'Ctrl-I': format,
      'Cmd-I': format,
      Tab: (editor) => editor.execCommand('indentMore'),
    },
  })
  function message(s, error) {
    $('notice').textContent = s
    $('notice').className = error ? 'error' : ''
  }
  function saveLocal(key, data) {
    try {
      localStorage.setItem('sense.' + key, JSON.stringify(data))
    } catch (e) {
      message('本地存储已满，未能保存', true)
    }
  }
  function theme(dark) {
    document.body.classList.toggle('dark', dark)
    localStorage.setItem('sense.theme', dark ? 'dark' : 'light')
    cm.refresh()
  }
  $('theme').onclick = () => theme(!document.body.classList.contains('dark'))
  theme(localStorage.getItem('sense.theme') === 'dark')
  function current() {
    return Sense.request(cm.getValue().split('\n'), cm.getCursor().line)
  }
  function snapshot() {
    const d = drafts.get(profile) || {}
    d[language] = cm.getDoc()
    drafts.set(profile, d)
  }
  function mode(next, switching = false) {
    if (!switching) {
      if (next === language) return
      stop()
      reset()
      snapshot()
    }
    language = next
    const docs = drafts.get(profile) || {}
    if (!docs[next])
      docs[next] = new CodeMirror.Doc(
        next === 'rest' ? sample : 'ROW message = "你好，Sense"\n| LIMIT 10',
        next === 'rest' ? { name: 'javascript', json: true } : null,
      )
    drafts.set(profile, docs)
    if (cm.getDoc() !== docs[next]) cm.swapDoc(docs[next])
    runs.sync()
    for (const id of ['rest', 'esql']) $(id).classList.toggle('active', next === id)
    $('format').disabled = $('template').disabled = next === 'esql'
    $('compose').hidden = next === 'esql'
    describe()
  }
  $('rest').onclick = () => mode('rest')
  $('esql').onclick = () => mode('esql')
  function select(p) {
    assistant.reset()
    snapshot()
    stop()
    reset()
    profile = p
    $('cluster').length = 0
    profiles.forEach((x, i) => $('cluster').add(new Option(x.name, String(i))))
    $('cluster').selectedIndex = profiles.indexOf(p)
    saveLocal('profiles', profiles)
    saveLocal('index', profiles.indexOf(p))
    $('endpoint').textContent = p.url + ' · ' + (p.auth === 'none' ? '无认证' : p.auth)
    mode('rest', true)
    message('')
    loadDocs()
  }
  $('cluster').onchange = () => select(profiles[$('cluster').selectedIndex])
  async function loadDocs(preserve = false) {
    const ticket = ++generation
    reference = null
    if (!preserve && $('manualDialog').open) $('manualDialog').close()
    if ($('catDialog').open) $('catDialog').close()
    $('catChoose').hidden = true
    const version = profile.version
    doc(null)
    $('version').textContent = 'ES ' + version + (verified.has(profile) ? ' · 已连接' : ' · 离线参考')
    $('light').className = verified.has(profile) ? 'ok' : ''
    $('esql').disabled = !Sense.esql(version)
    if ($('esql').disabled && language === 'esql') mode('rest')
    try {
      const data = await (await fetch('app/docs/' + version[0] + '.json')).json()
      if (ticket !== generation) return
      const minor = Number(version.split('.')[1])
      const key =
        data.index[minor] ||
        (version.startsWith('8.3.') || version === '8.3'
          ? '8.2'
          : version.startsWith('6.') && minor < 7
            ? '6.7'
            : null)
      const delta = key ? await (await fetch('app/docs/' + key + '.json')).json() : null
      if (ticket !== generation) return
      Documentation.prepare(data, delta)
      reference = Reference(data, version, delta)
      updateCatButton()
      if (resultRecord && viewer && resultPath) resultDoc(viewer.getCursor())
      if ($('manualDialog').open) lookup()
      describe()
    } catch (e) {
      message('离线参考加载失败，请检查安装包', true)
    }
  }
  function edit(p) {
    editing = p
    for (const k of ['name', 'url', 'auth', 'user']) $(k).value = p ? p[k] : k === 'auth' ? 'none' : ''
    $('secret').value = (p && secrets.get(p)) || ''
    $('manual').value = p ? p.version : '8.19'
    if (!$('manual').value) $('manual').add(new Option(p.version, p.version, true, true))
    $('remove').disabled = !p || profiles.length === 1
    $('auth').onchange()
    if (!$('profile').open) $('profile').showModal()
  }
  $('auth').onchange = () => {
    $('userLabel').hidden = $('auth').value !== 'Basic'
    $('passLabel').hidden = $('auth').value === 'none'
  }
  for (const k of ['url', 'auth', 'user'])
    $(k).addEventListener('input', () => {
      $('secret').value = ''
    })
  $('settings').onclick = () => edit(profile)
  $('cancel').onclick = () => $('profile').close()
  $('profile').onclose = () => {
    $('secret').value = ''
  }
  $('create').onclick = () => edit(null)
  $('remove').onclick = () => {
    if (confirm('删除该连接和它的临时草稿？')) {
      runs.discard(drafts.get(editing))
      profiles.splice(profiles.indexOf(editing), 1)
      $('profile').close()
      select(profiles[0])
    }
  }
  $('config').onsubmit = (e) => {
    e.preventDefault()
    try {
      const url = Sense.endpoint($('url').value.trim()),
        auth = $('auth').value,
        secret = $('secret').value
      if (
        auth !== 'none' &&
        url.startsWith('http:') &&
        !confirm('HTTP 将以明文传输凭据。继续使用此端点？')
      )
        return
      const p = {
        name: $('name').value.trim(),
        url,
        auth,
        user: auth === 'Basic' ? $('user').value : '',
        version: $('manual').value,
      }
      if (!p.name) throw Error('名称不能为空')
      if (profiles.some((x) => x !== editing && x.name === p.name)) throw Error('请使用不同的集群名称')
      if (editing) {
        snapshot()
        runs.discard(drafts.get(editing))
        profiles[profiles.indexOf(editing)] = p
        if (editing.url === url && drafts.has(editing)) {
          const copy = {}
          for (const [lang, doc] of Object.entries(drafts.get(editing)))
            copy[lang] = new CodeMirror.Doc(
              doc.getValue(),
              lang === 'rest' ? { name: 'javascript', json: true } : null,
            )
          drafts.set(p, copy)
        }
      } else profiles.push(p)
      if (auth !== 'none') secrets.set(p, secret)
      $('profile').close()
      select(p)
    } catch (err) {
      alert(err.message)
    }
  }
  function stop() {
    clearTimeout(timer)
    if (cm.state.completionActive) cm.closeHint()
    if (controller) controller.abort()
    controller = null
    busy = false
    runs.stop()
    $('run').textContent = '▶　运行  Ctrl ↵'
    $('connect').disabled = false
  }
  async function send(r, signal) {
    const res = await fetch(
      Sense.target(profile.url, r.path),
      Sense.options(profile, secrets.get(profile), r, signal),
    )
    return res
  }
  async function read(res, limit) {
    if (!res.body) return ''
    const reader = res.body.getReader(),
      decoder = new TextDecoder('utf-8')
    let value = '',
      count = 0
    try {
      while (true) {
        const x = await reader.read()
        if (x.done) return value + decoder.decode()
        count += x.value.length
        if (count > limit) {
          await reader.cancel()
          throw Error('响应超过安全上限，请减少 size 或使用 filter_path')
        }
        value += decoder.decode(x.value, { stream: true })
      }
    } finally {
      reader.releaseLock()
    }
  }
  async function detect(signal) {
    const res = await send({ method: 'GET', path: '/' }, signal)
    if (!res.ok) throw Error('版本检测失败 · HTTP ' + res.status + '，可手动设置参考版本')
    const info = JSON.parse(await read(res, 1024 * 1024))
    if (signal.aborted) return
    const v = info.version && info.version.number
    if (!/^[6789]\.\d+/.test(v)) throw Error('仅支持 Elasticsearch 6 至 9')
    profile.version = v
    verified.add(profile)
    saveLocal('profiles', profiles)
    await loadDocs()
  }
  async function execute(probe) {
    if (busy) {
      stop()
      message('已取消')
      return
    }
    let r
    try {
      if (!probe) {
        if (language === 'esql') {
          if (!Sense.esql(profile.version)) throw Error('ES|QL 需要 8.11 或更高版本')
          r = { method: 'POST', path: '/_query', body: JSON.stringify({ query: cm.getValue() }) }
        } else r = current()
        if (r.method === 'DELETE' && !confirm('确认对 ' + profile.url + ' 执行 DELETE ' + r.path + '？'))
          return
        reset()
      }
      const submitted = probe
        ? ''
        : language === 'rest'
          ? cm.getValue().split('\n').slice(r.first, r.last).join('\n')
          : cm.getValue()
      const submittedMode = language
      const ticket = probe ? null : runs.start()
      const ac = new AbortController()
      controller = ac
      busy = true
      const timeout = setTimeout(() => ac.abort(), 90000)
      $('connect').disabled = true
      $('run').textContent = '■　取消'
      message(probe ? '正在检测版本…' : '请求中…')
      try {
        if (probe) {
          await detect(ac.signal)
          if (controller === ac) message('已更新离线参考')
          return
        }
        const start = performance.now()
        if (!verified.has(profile)) {
          try {
            await detect(ac.signal)
          } catch (e) {
            if (ac.signal.aborted) throw e
          }
          if (controller !== ac) return
          if (r.path === '/_query' && !Sense.esql(profile.version))
            throw Error('ES|QL 需要 8.11 或更高版本')
        }
        const res = await send(r, ac.signal)
        const text = await read(res, 64 * 1024 * 1024)
        if (controller !== ac) return
        const ms = Math.round(performance.now() - start)
        const input = submitted
        if (input.length <= 32768) {
          const h = history.get(profile) || []
          history.set(
            profile,
            [{ input, language: submittedMode }].concat(h.filter((x) => x.input !== input)).slice(0, 20),
          )
        }
        message(r.method === 'GET' && r.body ? '含请求体的 GET 已通过 POST 发送' : '')
        runs.finish(ticket, {
          text,
          status: res.status,
          ok: res.ok,
          ms,
          finished: Date.now(),
          language: submittedMode,
          request: { method: r.method, path: r.path },
        })
      } catch (err) {
        if (ac === controller) {
          message(ac.signal.aborted ? '请求超时' : err.message, true)
          if (probe) {
            verified.delete(profile)
            loadDocs()
          } else $('status').textContent = '请求失败'
        }
      } finally {
        clearTimeout(timeout)
        if (controller === ac) stop()
      }
    } catch (e) {
      message(e.message, true)
    }
  }
  function run() {
    execute(false)
  }
  $('run').onclick = run
  $('connect').onclick = () => execute(true)
  function format() {
    try {
      const r = current(),
        lines = cm.getValue().split('\n'),
        body = lines.slice(r.first + 1, r.last).join('\n')
      if (!body.trim()) return
      if (r.ndjson) throw Error('NDJSON 每行一个对象，保留原有换行')
      JSON.parse(Sense.strip(body))
      cm.replaceRange(
        Sense.pretty(body),
        { line: r.first + 1, ch: 0 },
        { line: r.last - 1, ch: lines[r.last - 1].length },
      )
    } catch (e) {
      message(e.message, true)
    }
  }
  $('format').onclick = format

  let response = null,
    table = null,
    page = 0,
    pages = 1,
    tab = 'json'
  const raw = $('raw'),
    grid = document.querySelector('table')

  let viewer = null
  let resultRecord = null,
    resultPath = null
  function resultDoc(pos) {
    if (!resultRecord || !resultPath) return
    const path = resultPath(pos.line)
    const key = path[path.length - 1]
    const api = reference && reference.find(resultRecord.request)
    const note = key && reference && reference.responses.explain(api, path, null, !resultRecord.ok)
    $('resultKey').textContent = key || D('响应结构')
    $('resultKey').title = [api && api.id, ...path].filter(Boolean).join(' › ')
    $('resultHint').textContent =
      note ||
      (key
        ? D('当前离线模型未定义此字段的业务含义。路径 ') + path.join('.')
        : D('悬停查看字段，选中文字可固定说明。'))
    $('explain').scrollTop = 0
  }
  function tree(value) {
    const show = value !== null
    for (const id of ['tree', 'explain', 'collapse', 'expand']) $(id).hidden = !show
    resultPath = null
    if (!show) {
      if (viewer) {
        viewer.setValue('')
        viewer.clearHistory()
      }
      return
    }
    if (!viewer) {
      viewer = CodeMirror($('tree'), {
        ...folding,
        mode: { name: 'javascript', json: true },
        readOnly: true,
        lineNumbers: true,
        lineWrapping: true,
        undoDepth: 0,
      })
      viewer.on('cursorActivity', () => resultDoc(viewer.getCursor('from')))
      $('tree').onmousemove = (e) =>
        !viewer.somethingSelected() &&
        resultDoc(viewer.coordsChar({ left: e.clientX, top: e.clientY }, 'window'))
      $('collapse').onclick = () => viewer.foldCode({ line: 0, ch: 0 }, null, 'fold')
      $('expand').onclick = () =>
        viewer
          .getAllMarks()
          .filter((m) => m.__isFold)
          .forEach((m) => m.clear())
    }
    viewer.setValue(value)
    resultPath = ResponseHelp.index(viewer)
    viewer.clearHistory()
    viewer.refresh()
    resultDoc({ line: 0 })
  }
  function display(record, cached) {
    reset()
    resultRecord = record
    response = record.text
    $('status').className = record.ok ? '' : 'error'
    $('status').textContent =
      (cached ? '缓存 · ' : '') + record.status + ' · ' + record.ms + ' ms · ' + record.stamp
    $('status').title = response.length.toLocaleString() + ' 字符'
    view(
      record.language === 'esql' && record.ok
        ? 'grid'
        : response.length < 65536 && /^\s*[\[{]/.test(response)
          ? 'pretty'
          : 'json',
    )
  }
  function reset() {
    runs.hide()
    resultRecord = null
    tree(null)
    response = null
    table = null
    page = 0
    pages = 1
    raw.textContent = ''
    grid.textContent = ''
    raw.hidden = grid.hidden = true
    $('empty').hidden = false
    $('status').title = ''
    $('status').textContent = '尚无响应'
    $('status').className = ''
    $('page').textContent = ''
    $('next').disabled = $('prev').disabled = true
    for (const id of ['json', 'pretty', 'grid']) $(id).classList.toggle('active', id === 'json')
  }
  $('clear').onclick = () => runs.clear()
  function parsed() {
    if (response.length > 8 * 1024 * 1024)
      throw Error('表格与分隔符导出限 8M 字符，请缩小查询或导出原文')
    if (!table) table = Sense.records(response)
    return table
  }
  function view(id, index) {
    if (response === null) return
    try {
      if (id === 'grid') parsed()
      if (id === 'pretty') {
        if (response.length > 512 * 1024) throw Error('超过 512K 字符，请使用分页原文')
        JSON.parse(response)
      }
      tab = id
      page = index || 0
      for (const k of ['json', 'pretty', 'grid']) $(k).classList.toggle('active', id === k)
      $('empty').hidden = true
      grid.hidden = id !== 'grid'
      raw.hidden = !grid.hidden || id === 'pretty'
      if (id !== 'pretty') tree(null)
      raw.textContent = ''
      grid.textContent = ''
      $('result').scrollTop = 0
      if (id === 'grid') {
        const { cols, rows } = table
        if (cols.length > 500) throw Error('超过 500 列，请缩小字段范围')
        pages = Math.max(1, Math.ceil(rows.length / 50))
        const tr = grid.createTHead().insertRow()
        for (const col of cols) {
          const th = document.createElement('th')
          th.textContent = col
          if (reference && resultRecord) {
            const api = reference.find(resultRecord.request)
            const path = api && api.id === 'search' ? ['_source', col] : [col]
            th.title = reference.responses.explain(api, path) || col
          }
          tr.appendChild(th)
        }
        const body = grid.createTBody()
        for (const row of rows.slice(page * 50, page * 50 + 50)) {
          const line = body.insertRow()
          cols.forEach((k, i) => {
            line.insertCell().textContent = Sense.display(Sense.cell(row, k, i))
          })
        }
        if (!rows.length) body.insertRow().insertCell().textContent = '0 条记录'
      } else if (id === 'pretty') {
        table = null
        pages = 1
        tree(Sense.pretty(response))
      } else {
        table = null
        const data = response
        const size = 65536
        pages = Math.max(1, Math.ceil(data.length / size))
        function boundary(i) {
          return /[\uDC00-\uDFFF]/.test(data.charAt(i)) ? i - 1 : i
        }
        raw.textContent = data.slice(boundary(page * size), boundary((page + 1) * size))
      }
      $('prev').disabled = page === 0
      $('next').disabled = page + 1 >= pages
      $('page').textContent = (table ? table.rows.length + ' 行 · ' : '') + (page + 1) + ' / ' + pages
    } catch (e) {
      message(e.message, true)
      if (id !== 'json') view('json')
    }
  }
  for (const id of ['json', 'pretty', 'grid']) $(id).onclick = () => view(id)
  $('next').onclick = () => view(tab, page + 1)
  $('prev').onclick = () => view(tab, page - 1)
  $('copy').onclick = async () => {
    try {
      if (response !== null) {
        await navigator.clipboard.writeText(response)
        message('已复制完整原文')
      }
    } catch (e) {
      message(e.message, true)
    }
  }
  $('export').onchange = () => {
    const kind = $('export').value.toLowerCase()
    $('export').selectedIndex = 0
    if (!kind || response === null) return
    try {
      const blob =
        kind === 'json'
          ? new Blob([response], { type: 'application/json' })
          : new Blob(Array.from(Sense.delimited(parsed(), kind === 'csv' ? ',' : '\t')), {
              type: (kind === 'csv' ? 'text/csv' : 'text/tab-separated-values') + ';charset=utf-8',
            })
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = 'sense-' + Date.now() + '.' + kind
      a.click()
      const link = a.href
      setTimeout(() => URL.revokeObjectURL(link), 3000)
    } catch (e) {
      message(e.message, true)
    } finally {
      if (tab !== 'grid') table = null
    }
  }
  function directory(q) {
    const root = $('directory')
    root.textContent = ''
    const all = reference.commandsFor(q)
    if (!all.length) return
    const el = (parent, tag, text) => {
      const node = document.createElement(tag)
      node.textContent = text
      parent.appendChild(node)
      return node
    }
    el(root, 'h3', D('REST 命令 · ') + all.length)
    const more = el(root, 'button', D('更多命令'))
    let i = 0
    function describeFields(parent, label, fields, depth = 0) {
      if (!fields.length) return
      const section = el(parent, 'details', '')
      el(section, 'summary', label + ' · ' + fields.length)
      section.ontoggle = () => {
        if (!section.open || section.children.length > 1) return
        for (const field of fields) {
          const line = el(section, 'div', '')
          el(line, 'b', field.key + ' · ' + field.type)
          if (field.info) el(line, 'p', field.info)
          if (depth < 7)
            describeFields(
              line,
              D('子字段'),
              field.output
                ? reference.responses.entries(field.api, field.path, field.type)
                : reference.children(field.type),
              depth + 1,
            )
        }
      }
    }
    function next() {
      for (const item of all.slice(i, i + 15)) {
        const { api, paths } = item
        const group = document.createElement('details')
        root.insertBefore(group, more)
        el(group, 'summary', api.id + ' · ' + api.methods.join('/') + ' ' + paths[0])
        group.ontoggle = () => {
          if (!group.open || group.children.length > 1) return
          el(group, 'p', reference.summary(api))
          el(group, 'pre', paths.map((p) => api.methods.join(' / ') + ' ' + p).join('\n'))
          const d = reference.describe(api)
          const changes = reference.changes(api.id)
          if (changes.length) {
            const section = el(group, 'details', '')
            el(section, 'summary', D('小版本差异 · ') + changes.length + D(' 项'))
            el(
              section,
              'pre',
              changes.map((x) => x.key + '  ' + x.info).join('\n') +
                D('\n? 表示 URL 参数，: 表示请求体。快照未收录不等于服务端不支持。'),
            )
          }
          describeFields(group, D('路径参数'), d.path)
          describeFields(group, D('URL 参数'), d.query)
          describeFields(group, D('请求体'), d.body)
          describeFields(group, D('响应字段'), d.response)
          for (const [title, fields] of [
            [D('请求'), d.body],
            [D('响应'), d.response],
          ]) {
            if (fields.length) {
              el(group, 'small', title + D('结构 · 尖括号表示类型，字段不一定同时出现'))
              el(
                group,
                'pre',
                JSON.stringify(
                  Object.fromEntries(fields.map((x) => [x.key, '<' + x.type + '>'])),
                  null,
                  2,
                ),
              )
            } else el(group, 'small', title + D('未提供固定对象结构。 '))
          }
        }
        group.open = all.length === 1 || api.id === q
      }
      i += 15
      more.hidden = i >= all.length
    }
    more.onclick = next
    next()
  }
  function lookup() {
    const q = $('lookup').value.trim().toLowerCase()
    const list = reference.search(q)
    const scope = $('scope')
    const warning = reference.caution(q, q === 'interval' ? ['date_histogram'] : [], 'search')
    scope.textContent = [reference.badge, warning, ...reference.compare(q)].filter(Boolean).join('\n')
    scope.classList.toggle('warning', !reference.matched || !!warning)
    $('manualDialog').querySelector('h2').textContent = 'ES ' + profile.version[0] + D('.x 离线手册')
    directory(q)
    $('recipes').textContent = ''
    for (const id of Guide.ids) {
      const g = Guide.guide(id, profile.version)
      if (!g || (q && !JSON.stringify(g).toLowerCase().includes(q) && !id.includes(q))) continue
      const group = document.createElement('details'),
        title = document.createElement('summary'),
        lead = document.createElement('p')
      title.textContent = g.title + D(' · 请求与响应')
      lead.textContent = g.intro
      group.append(title, lead)
      group.open =
        !!q && (id === q || g.title.toLowerCase().endsWith(q) || !$('recipes').children.length)
      for (const [body, out] of [
        [g.body, false],
        [g.response, true],
      ]) {
        const label = document.createElement('b'),
          code = document.createElement('pre')
        label.textContent = out ? D('响应示例 · 字段说明') : D('请求正文 · 参数设置')
        code.textContent = Guide.annotated(body, out)
        group.append(label, code)
      }
      $('recipes').appendChild(group)
    }
    $('count').textContent =
      'Elastic JS ' +
      reference.version +
      ' · ' +
      list.length +
      D(' 项') +
      (list.length > 100 ? D('，显示前 100 项，请细化关键词') : '')
    $('matches').textContent = ''
    for (const item of list.slice(0, 100)) {
      const line = document.createElement('section'),
        title = document.createElement('b'),
        type = document.createElement('small'),
        note = document.createElement('div')
      title.textContent = item.key
      type.textContent = item.owner + ' · ' + item.type
      note.textContent = item.note
      line.append(title, type, note)
      const values = Guide.example(item, profile.version)
      if (values) {
        const details = document.createElement('details'),
          summary = document.createElement('summary'),
          example = document.createElement('pre')
        summary.textContent = D('JSON 写法 · 结构示意')
        example.textContent = JSON.stringify(values, null, 2)
        details.append(summary, example)
        line.appendChild(details)
      }
      $('matches').appendChild(line)
    }
  }
  $('docs').onclick = () => {
    if (!reference) return
    $('manualDialog').showModal()
    $('lookup').value = (lastDoc && lastDoc.key) || ''
    lookup()
    $('lookup').focus()
    $('lookup').select()
  }
  $('done').onclick = () => $('manualDialog').close()
  $('manualDialog').onclose = () => {
    $('scope').textContent = ''
    $('directory').textContent = ''
    $('matches').textContent = ''
    $('recipes').textContent = ''
  }
  let debounce
  $('lookup').oninput = () => {
    clearTimeout(debounce)
    debounce = setTimeout(() => {
      if (reference && $('manualDialog').open) lookup()
    }, 120)
  }
  function bookmarks() {
    return JSON.parse(localStorage.getItem('sense.saved') || '[]')
  }
  $('save').onclick = () => {
    const title = prompt('本机收藏名称 · 请勿保存包含凭据的请求')
    if (title) {
      saveLocal('saved', bookmarks().concat({ title, input: cm.getValue(), language, url: profile.url }))
      message('已收藏')
    }
  }
  function library() {
    $('items').textContent = ''
    const saved = bookmarks()
    for (const item of saved.filter((x) => x.url === profile.url).concat(history.get(profile) || [])) {
      const line = document.createElement('div'),
        b = document.createElement('button')
      line.className = 'line'
      b.textContent =
        (item.title ? '★ ' + item.title : '↺ ' + item.input.slice(0, 80)) +
        ' · ' +
        item.language.toUpperCase()
      b.title = item.input.slice(0, 500)
      b.onclick = () => {
        if (item.language === 'esql' && $('esql').disabled) return
        mode(item.language)
        if (language === 'esql') cm.setValue(item.input)
        else
          cm.replaceRange('\n\n' + item.input, {
            line: cm.lastLine(),
            ch: cm.getLine(cm.lastLine()).length,
          })
        $('queries').close()
        cm.focus()
      }
      line.appendChild(b)
      if (item.title) {
        const del = document.createElement('button')
        del.textContent = '删除'
        del.onclick = () => {
          saveLocal(
            'saved',
            saved.filter((x) => x !== item),
          )
          library()
        }
        line.appendChild(del)
      }
      $('items').appendChild(line)
    }
    if (!$('items').children.length) $('items').textContent = '当前集群暂无记录'
    if (!$('queries').open) $('queries').showModal()
  }
  $('library').onclick = library
  $('close').onclick = () => $('queries').close()
  $('purge').onclick = () => {
    history.delete(profile)
    library()
  }
  let lastDoc
  function doc(item) {
    lastDoc = item
    $('term').title = item ? item.key : ''
    $('term').textContent = item ? item.key : D('离线参考')
    $('source').textContent = reference ? reference.badge + ' · Elastic JS ' + reference.version : ''
    $('source').classList.toggle('warning', !!reference && !reference.matched)
    $('note').textContent = item
      ? item.info + (item.type && item.info.indexOf(item.type) < 0 ? '\n' + item.type : '')
      : D('光标移到参数上看用法。点击补全或使用旁边的快捷键。输入 {} 或在空括号中按 Enter 插入模板。')
    const example = item && item.sample
    $('syntax').hidden = !example
    $('syntax').textContent = example || ''
    $('comment').disabled = !item
  }
  function info(pos) {
    const lines = cm.getValue().split('\n')
    if (language === 'esql') return { items: reference.entries(null, [], false, true) }
    const r = Sense.request(lines, pos.line),
      header = pos.line === r.first
    const prefix = lines[pos.line].slice(0, pos.ch)
    const params = header && prefix.includes('?')
    const before = lines.slice(r.first + 1, pos.line)
    if (r.ndjson) {
      const prior = before.map((x) => Sense.strip(x).trim()).filter(Boolean)
      for (const line of prior) {
        if (r.bulkSource) {
          r.bulkSource = null
          continue
        }
        const op = line.match(/^\{\s*"(index|update|create)"\s*:/)
        if (op) r.bulkSource = op[1]
      }
    }
    const stack = Sense.context((r.ndjson ? [] : before).concat(header ? '' : prefix).join('\n'))
    return { items: reference.entries(r, stack, params), header, params, r, stack }
  }
  function enrich(item, a) {
    if (!a.r || (a.header && !a.params)) return item
    const hint = Guide.help(item.key, a.stack)
    const ex = Guide.example(item, profile.version)
    if (item.key === 'index' && ['source', 'dest'].includes(a.stack[0]))
      ex.index = a.stack[0] === 'source' ? 'source-index' : 'target-index'
    if (item.key === 'size' && a.stack[0] === 'source') ex.size = 1000
    return {
      ...item,
      info: hint && !item.info.includes(hint) ? hint + ' ' + item.info : item.info,
      sample:
        !a.params && item.values && item.values.length
          ? JSON.stringify(
              {
                [item.key]:
                  /boolean/.test(item.type) && item.values[0] === 'true' ? true : item.values[0],
              },
              null,
              2,
            )
          : a.params
            ? '?' + item.key + '=' + String(item.type === 'boolean' ? true : item.values[0] || '…')
            : ex
              ? JSON.stringify(ex, null, 2)
              : '',
    }
  }
  function describe(pos) {
    if (!reference) return
    try {
      if (!pos || pos.line === undefined) pos = cm.getCursor()
      const a = info(pos),
        line = cm.getLine(pos.line)
      const key =
        line.slice(0, pos.ch).match(/[\w.]*$/)[0] + line.slice(pos.ch).match(/^[\w.]*/)[0] ||
        (line.match(/"([^"]+)"\s*:/) || [])[1]
      if (a.params && a.r) {
        const api = reference.find(a.r)
        if (api) {
          const u = reference.completion.url(api, a.items, line, pos.ch)
          if (u && u.kind === 'urlValue') {
            const entry = u.items.find((x) => x.key === line.slice(u.from, u.to))
            if (entry) return doc(entry)
          }
        }
      }
      const item = a.items.find((x) => x.key === key)
      if (!item && a.r) {
        const api = reference.find(a.r)
        const warning = reference.caution(a.header && !a.params ? a.r.path : key, a.stack, api && api.id)
        const diff = api && !a.stack.length && reference.difference(api.id, (a.params ? '?' : ':') + key)
        if (warning || diff) return doc({ key, info: [warning, diff].filter(Boolean).join(' ') })
      }
      if (item) return doc(enrich(item, a))
      if (a.stack && a.stack[a.stack.length - 1] === 'range' && key) {
        return doc({
          key,
          info: D('这里填写实际索引字段名。数值字段用数字，日期字段可用日期数学表达式。'),
          sample: JSON.stringify({ [key]: { gte: 100, lt: 500 } }, null, 2),
        })
      }
      if (a.header) {
        const api = reference.find(a.r)
        if (api)
          return doc({
            key: api.id,
            sample: Guide.guide(api.id, profile.version)
              ? JSON.stringify(Guide.guide(api.id, profile.version).body, null, 2)
              : '',
            info:
              reference.summary(api) + ' ' + api.methods.join(' / ') + '  ' + api.paths.join('  ·  '),
            type: api.req,
          })
      }
      doc(null)
    } catch (e) {
      doc(null)
    }
  }
  $('comment').onclick = () => {
    if (!lastDoc) return
    const pos = cm.getCursor()
    let line = pos.line
    if (language === 'rest' && line === current().first) line++
    const comment = '// ' + lastDoc.key + ' — ' + lastDoc.info.replace(/\s+/g, ' ')
    if (line > cm.lastLine())
      cm.replaceRange('\n' + comment, { line: cm.lastLine(), ch: cm.getLine(cm.lastLine()).length })
    else cm.replaceRange(cm.getLine(line).match(/^\s*/)[0] + comment + '\n', { line, ch: 0 })
  }
  function hints() {
    if (!reference) return
    const pos = cm.getCursor(),
      line = cm.getLine(pos.line),
      pre = line.slice(0, pos.ch),
      post = line.slice(pos.ch)
    const comment = /\/\/\s*[\w.]*$/.test(pre)
    let partial = pre.match(/[\w.]*$/)[0],
      items = [],
      from = pos.ch - partial.length,
      to = pos.ch + post.match(/^[\w.]*/)[0].length,
      kind = 'field'
    if (
      language === 'rest' &&
      /^\s*[A-Z]*$/i.test(pre) &&
      !comment &&
      (!pos.line || (partial && /^(G|P|D|H)/i.test(partial)))
    ) {
      kind = 'method'
      items = ['GET', 'POST', 'PUT', 'DELETE', 'HEAD', 'PATCH'].map((key) => ({
        key,
        info: D('HTTP 请求方法'),
      }))
    } else {
      let a
      try {
        a = info(pos)
      } catch (e) {
        const head = pre.match(/^(GET|HEAD|POST|PUT|DELETE|PATCH)\s+$/i)
        if (!head) return
        a = { items: [], header: true }
      }
      items = a.items.map((item) => enrich(item, a))
      const value = pre.match(/"([^"]+)"\s*:\s*"?[\w.]*$/)
      if (value && !comment && language === 'rest') {
        const field = items.find((x) => x.key === value[1])
        if (field && field.values.length) {
          kind =
            field.values.includes('true') && field.values.includes('false') && line[from - 1] !== '"'
              ? 'boolean'
              : 'value'
          items = field.values.map((key) => ({ key, type: field.type, info: field.info }))
        } else return
      }
      if (language === 'esql') kind = 'esql'
      else if (a.params && !comment) {
        const api = reference.find(a.r)
        const u = api && reference.completion.url(api, items, line, pos.ch)
        if (!u) return
        ;({ kind, items, from, to, partial } = u)
      } else if (a.header && !comment) {
        kind = 'path'
        const method = pre.trim().split(/\s/)[0]
        const prefix = pre.match(/\S*$/)[0]
        from = pos.ch - prefix.length
        to = pos.ch + post.match(/^[^\s?]*/)[0].length
        partial = ''
        items = reference.paths(method.toUpperCase(), prefix)
      }
    }
    if (comment) kind = 'comment'
    const list = items
      .filter((x) => x.key.toLowerCase().startsWith(partial.toLowerCase()))
      .sort(
        (a, b) =>
          Number((a.canonical && a.canonical !== a.key) || false) -
            Number((b.canonical && b.canonical !== b.key) || false) || a.key.length - b.key.length,
      )
      .map((item) => {
        const k = item.key
        let text = k
        if (kind === 'comment') text += ' — ' + item.info.replace(/\s+/g, ' ')
        if (
          (kind === 'value' || (kind === 'boolean' && !['true', 'false'].includes(k))) &&
          line[from - 1] !== '"'
        )
          text = JSON.stringify(k)
        else if (kind === 'value' && line[to] !== '"') text += '"'
        if (kind === 'method' && !post.startsWith(' ')) text += ' '
        if (kind === 'param' && line[to] !== '=') text += '='
        if (kind === 'field') {
          const quoted = line[from - 1] === '"',
            closed = line[to] === '"'
          text = (quoted ? '' : '"') + k + (closed ? '' : '"')
          if (!closed && !/^\s*:/.test(line.slice(to))) text += ': '
        }
        return {
          text,
          displayText: k,
          render(li) {
            li.appendChild(document.createTextNode(k))
            const note = document.createElement('small')
            note.textContent = item.info
            li.appendChild(note)
            li.title = item.info
          },
          item,
        }
      })
    if (kind === 'field' && line[to] === '"' && !/^\s*:/.test(line.slice(to + 1))) {
      to++
      for (const x of list) x.text += '": '
    }
    const result = { from: { line: pos.line, ch: from }, to: { line: pos.line, ch: to }, list }
    CodeMirror.on(result, 'select', (x) => doc(x.item))
    CodeMirror.on(result, 'pick', (x) => {
      if (
        (kind === 'param' && x.text.endsWith('=')) ||
        (kind === 'field' && x.item.values && x.item.values.length && x.text.endsWith(': '))
      ) {
        clearTimeout(timer)
        timer = setTimeout(() => {
          if (cm.hasFocus() && !cm.state.completionActive) complete()
        }, 30)
      }
    })
    return result
  }
  function complete() {
    if (composing) return
    clearTimeout(timer)
    cm.showHint({ hint: hints, completeSingle: false, closeCharacters: /[\s()[\]{};>,]/ })
  }
  let timer,
    composing = false
  cm.getInputField().addEventListener('compositionstart', () => {
    composing = true
    clearTimeout(timer)
  })
  cm.getInputField().addEventListener('compositionend', () => {
    composing = false
  })
  cm.on('inputRead', (editor, change) => {
    clearTimeout(timer)
    if (
      !composing &&
      change.origin === '+input' &&
      (/[\w"/.]$/.test(change.text.join('')) ||
        (/[?&=,:]$/.test(change.text.join('')) &&
          /^\s*\w+\s+\S*\?/.test(editor.getLine(change.from.line))))
    )
      timer = setTimeout(() => {
        if (!composing && !cm.state.completionActive && cm.hasFocus()) complete()
      }, 180)
  })
  function updateCatButton() {
    $('catChoose').hidden = true
    if (!reference || language !== 'rest') return
    const m = cm.getLine(cm.getCursor().line).match(/^\s*GET\s+(\/?_cat\/\S+)/i)
    if (m)
      $('catChoose').hidden = !reference.completion.columns(
        reference.find({ method: 'GET', path: m[1] }),
      ).length
  }
  cm.on('cursorActivity', () => {
    updateCatButton()
    describe()
  })
  cm.on('changes', updateCatButton)
  cm.on('swapDoc', updateCatButton)
  const catDialog = $('catDialog')
  $('catClose').onclick = () => catDialog.close()
  catDialog.onclose = () => {
    $('catList').textContent = ''
    $('catPicked').textContent = ''
    $('catFind').oninput = $('catApply').onclick = null
    cm.focus()
  }
  $('catChoose').onclick = () => {
    const r = current(),
      api = reference.find(r)
    const columns = reference.completion.columns(api)
    if (!columns.length) return
    const row = r.first,
      line = cm.getLine(row),
      offset = line.indexOf(r.path)
    const match = r.path.match(/[?&]h=([^&]*)/)
    const chosen = match ? match[1].split(',').filter(Boolean) : []
    const canonical = (k) => {
      const item = columns.find((c) => c.key === k)
      return item ? item.canonical : k
    }
    const panel = $('catList')
    $('catTitle').textContent = api.id + D(' · 返回列')
    $('catFind').value = ''
    function draw() {
      const q = $('catFind').value.toLowerCase().trim()
      panel.textContent = ''
      $('catPicked').textContent = ''
      for (const key of chosen) {
        const chip = document.createElement('button')
        chip.textContent = key + ' ×'
        chip.onclick = () => {
          chosen.splice(chosen.indexOf(key), 1)
          draw()
        }
        $('catPicked').appendChild(chip)
      }
      if (!chosen.length)
        $('catPicked').textContent = D('未选列时使用服务端默认列。勾选顺序即显示顺序。')
      for (const x of columns) {
        if (x.key !== x.canonical || ![x.key, x.info].join(' ').toLowerCase().includes(q)) continue
        const label = document.createElement('label'),
          box = document.createElement('input'),
          title = document.createElement('b'),
          note = document.createElement('small')
        box.type = 'checkbox'
        box.value = x.key
        box.checked = chosen.some((k) => canonical(k) === x.key)
        box.onchange = () => {
          if (box.checked) chosen.push(x.key)
          else
            for (let i = chosen.length - 1; i >= 0; i--)
              if (canonical(chosen[i]) === x.key) chosen.splice(i, 1)
          draw()
        }
        title.textContent = x.key
        note.textContent = x.info
        label.append(box, title, note)
        panel.appendChild(label)
      }
      if (!panel.children.length) panel.textContent = D('没有匹配的列')
    }
    $('catFind').oninput = () => {
      draw()
      panel.scrollTop = 0
    }
    $('catApply').onclick = () => {
      const value = chosen.join(',')
      const next = match
        ? r.path
            .replace(/[?&]h=[^&]*/, (m) => (value ? m[0] + 'h=' + value : ''))
            .replace(/^([^?&]*)&/, '$1?')
        : r.path +
          (value ? (/[?&]$/.test(r.path) ? '' : r.path.includes('?') ? '&' : '?') + 'h=' + value : '')
      if (next !== r.path && cm.getLine(row) === line)
        cm.replaceRange(
          next,
          { line: row, ch: offset },
          { line: row, ch: offset + r.path.length },
          'complete',
        )
      catDialog.close()
    }
    if (cm.state.completionActive) cm.closeHint()
    catDialog.showModal()
    draw()
    $('catFind').focus()
  }
  let hover
  $('edit').addEventListener('mousemove', (e) => {
    clearTimeout(hover)
    const pos = cm.coordsChar({ left: e.clientX, top: e.clientY }, 'window')
    hover = setTimeout(() => {
      if (!cm.state.completionActive) describe(pos)
    }, 110)
  })
  $('edit').onmouseleave = () => {
    clearTimeout(hover)
    if (!cm.state.completionActive) describe()
  }

  function fillTemplate(manual) {
    if (
      !reference ||
      language !== 'rest' ||
      composing ||
      cm.somethingSelected() ||
      cm.listSelections().length !== 1
    )
      return false
    const pos = cm.getCursor(),
      text = cm.getValue(),
      at = cm.indexFromPos(pos)
    let req
    try {
      req = current()
    } catch (e) {
      return false
    }
    if (req.ndjson) return false
    const api = reference.find(req)
    if (!api) return false
    let start = at,
      end = at
    if (text[at] === '{') end++
    else if (text[at - 1] === '}') start--
    while (start > 0 && /\s/.test(text[start - 1])) start--
    while (end < text.length && /\s/.test(text[end])) end++
    if (text[at] === '{') start = at
    else start--
    if (text[at - 1] === '}') end = at - 1
    if (manual && !/^\{\s*\}$/.test(text.slice(start, end + 1)) && /^\{\s*\}$/.test(req.body)) {
      const first = cm.indexFromPos({ line: req.first + 1, ch: 0 })
      const found = /^\s*(\{\s*\})\s*$/.exec(
        cm.getRange(
          { line: req.first + 1, ch: 0 },
          { line: req.last - 1, ch: cm.getLine(req.last - 1).length },
        ),
      )
      if (found) {
        start = first + found[0].indexOf('{')
        end = start + found[1].length - 1
      }
    }
    if (manual) {
      const line = cm.getLine(pos.line)
      const m = /"[^"]+"\s*:\s*\{/.exec(line)
      if (m && pos.ch <= m.index + m[0].length && pos.ch >= m.index) {
        const open = cm.indexFromPos({ line: pos.line, ch: m.index + m[0].length - 1 })
        const empty = /^\{\s*\}/.exec(text.slice(open))
        if (empty) {
          start = open
          end = open + empty[0].length - 1
        }
      }
    }
    if (start < 0 || !/^\{\s*\}$/.test(text.slice(start, end + 1))) return false
    const from = cm.posFromIndex(start),
      to = cm.posFromIndex(end + 1)
    if (from.line <= req.first || to.line >= req.last) return false
    if (/comment|string/.test(cm.getTokenTypeAt({ line: from.line, ch: from.ch + 1 }) || ''))
      return false
    const before = cm.getRange({ line: req.first + 1, ch: 0 }, from)
    const stack = Sense.context(before + '{')
    if (!stack.length && !/^\{\s*\}$/.test(req.body)) return false
    const entries = stack.length
      ? reference.entries(req, stack.slice(0, -1))
      : reference.bodyEntries(req)
    let value = Guide.template(api.id, stack, profile.version, entries)
    if (!value) return false
    const indent = cm.getLine(from.line).match(/^\s*/)[0]
    value = value.replace(/\n/g, '\n' + indent)
    clearTimeout(timer)
    cm.closeHint()
    cm.getDoc().changeGeneration(true)
    cm.replaceRange(value, from, to, 'template')
    const offset = value.indexOf(api.id === 'reindex' ? 'source-index' : 'price')
    if (offset >= 0)
      cm.setSelection(
        cm.posFromIndex(start + offset),
        cm.posFromIndex(start + offset + (api.id === 'reindex' ? 12 : 5)),
      )
    else cm.setCursor({ line: from.line + 1, ch: indent.length + 2 })
    cm.getDoc().changeGeneration(true)
    message(D('已插入模板，Ctrl + Z 可还原为空对象'))
    return true
  }
  $('template').onclick = () => {
    cm.focus()
    if (!fillTemplate(true)) message(D('请将光标放在支持模板的空对象中，已有内容不会被覆盖。'))
  }
  function pair() {
    const pos = cm.getCursor()
    if (!/^\s*\}/.test(cm.getLine(pos.line).slice(pos.ch))) return CodeMirror.Pass
    return fillTemplate(false) ? undefined : CodeMirror.Pass
  }
  cm.addKeyMap({ "'}'": pair, Enter: pair })
  cm.on('changes', (editor, changes) => {
    const last = changes[changes.length - 1]
    if (
      !composing &&
      last &&
      ['paste', '+input'].includes(last.origin) &&
      last.text.join('\n').trim().endsWith('{}')
    ) {
      const at = cm.indexFromPos(cm.getCursor())
      if (cm.getValue().slice(at - 2, at) === '{}') fillTemplate(false)
    }
  })
  let completionMap = {}
  function setShortcut() {
    cm.removeKeyMap(completionMap)
    const key = $('shortcut').value
    completionMap = key === 'none' ? {} : { [key]: complete }
    cm.addKeyMap(completionMap)
    localStorage.setItem('sense.shortcut', key)
    $('complete').title = '手动补全' + (key === 'none' ? '' : ' · ' + key)
  }
  $('shortcut').value = localStorage.getItem('sense.shortcut') || 'F2'
  $('shortcut').onchange = setShortcut
  setShortcut()
  $('complete').onclick = () => {
    cm.focus()
    complete()
  }
  const runs = StatementRuns.attach(cm, {
    message,
    reset,
    display,
    run,
    cancel: run,
    busy: () => busy,
    esql: () => language === 'esql',
  })
  const assistant = Assistant.attach({
    read,
    send,
    cm,
    ref: () => reference,
    profile: () => profile,
    language: () => language,
    busy: () => busy,
    message,
  })
  function docMode(mode, refresh) {
    Documentation.select(mode, navigator.language)
    const en = Documentation.en
    for (const id of ['docLanguage', 'manualLanguage']) {
      const select = $(id)
      select.value = mode
      select.options[0].textContent = en ? 'Browser · EN' : '跟随浏览器 · 中'
      select.onchange = () => {
        localStorage.setItem('sense.docLanguage', select.value)
        docMode(select.value, true)
      }
    }
    const labels = {
      done: ['关闭', 'Close'],
      docs: ['离线手册', 'Reference'],
      template: ['填模板', 'Template'],
      comment: ['＋ 注释', '＋ Comment'],
      catChoose: ['选列', 'Columns'],
      catClose: ['取消', 'Cancel'],
      catApply: ['应用', 'Apply'],
      complete: ['补全', 'Suggest'],
    }
    for (const [id, values] of Object.entries(labels)) $(id).textContent = values[en ? 1 : 0]
    $('lookup').placeholder = en
      ? 'Find a path, parameter, type or description, e.g. date_histogram'
      : '搜索路径、参数、类型或说明，例如 date_histogram'
    $('catFind').placeholder = en ? 'Search columns, aliases or descriptions' : '搜索列名、别名或说明'
    $('template').title = en
      ? 'Fill the empty object without replacing existing parameters'
      : '填入当前空对象，不覆盖已有参数'
    $('comment').title = en ? 'Insert reference as a // comment' : '将当前参考插入为 // 注释'
    if (!refresh) return
    if (cm.state.completionActive) cm.closeHint()
    Guide = makeGuide()
    ResponseHelp = makeResponseHelp()
    Completion = makeCompletion()
    Reference = makeReference()
    loadDocs(true)
  }
  function preference() {
    return localStorage.getItem('sense.docLanguage') || 'auto'
  }
  docMode(preference())
  window.addEventListener('languagechange', () => {
    if (preference() === 'auto') docMode('auto', true)
  })
  const splitter = $('splitter')
  function resize(percent) {
    const width = Math.round(Math.min(68, Math.max(32, percent)))
    $('workbench').style.setProperty('--split', width + '%')
    splitter.setAttribute('aria-valuenow', width)
    cm.refresh()
    if (viewer) viewer.refresh()
  }
  splitter.onpointerdown = (e) => splitter.setPointerCapture(e.pointerId)
  splitter.onpointermove = (e) => {
    if (!splitter.hasPointerCapture(e.pointerId)) return
    const rect = $('workbench').getBoundingClientRect()
    resize(((e.clientX - rect.left) * 100) / rect.width)
  }
  splitter.ondblclick = () => resize(50)
  splitter.onkeydown = (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      resize(Number(splitter.getAttribute('aria-valuenow')) + (e.key === 'ArrowLeft' ? -2 : 2))
    } else if (e.key === 'Home') resize(50)
  }
  select(profile)
})()
