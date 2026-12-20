'use strict'
const Sense = (function () {
  const verbs = /^\s*(GET|HEAD|POST|PUT|DELETE|PATCH)\s+(\S+)/i
  function strip(text) {
    return text.replace(/"(?:[^"\\]|\\.)*"|\/\/[^\r\n]*/g, (m) => (m.startsWith('//') ? '' : m))
  }
  function request(lines, row) {
    let first = row,
      last = row + 1
    while (first > 0 && !verbs.test(lines[first])) first--
    while (last < lines.length && !verbs.test(lines[last])) last++
    const header = verbs.exec(lines[first])
    if (!header) throw Error('以 GET /_search 或 POST /索引/_search 开始请求')
    const method = header[1].toUpperCase(),
      path = header[2]
    if (!/^(?:\s*|\s+\/\/.*)$/.test(lines[first].slice(header[0].length)))
      throw Error('请求体请另起一行')
    let body = strip(lines.slice(first + 1, last).join('\n')).trim()
    const ndjson = /\/_(bulk|msearch(?:\/template)?|mpercolate)(?:\?|$)/.test('/' + path)
    if (body && ndjson)
      body =
        body
          .split(/\r?\n/)
          .filter((x) => x.trim())
          .join('\n') + '\n'
    return { first, last, method, path, body, ndjson }
  }
  function endpoint(input) {
    const u = new URL(input)
    if (!/^https?:$/.test(u.protocol) || u.username || u.password || u.search || u.hash)
      throw Error('请填写 HTTP(S) 地址，凭据请单独填写')
    return u.href.replace(/\/+$/, '')
  }
  function target(base, path) {
    const root = endpoint(base)
    if (/^[a-z]+:|^\/\/|\\|#|[\r\n]/i.test(path) || /(?:^|\/)(?:\.|%2e){1,2}(?:\/|$|\?)/i.test(path))
      throw Error('只允许当前集群的相对路径')
    const url = new URL(root + '/' + path.replace(/^\//, ''))
    if (!url.href.startsWith(root + '/')) throw Error('请求超出当前集群')
    return url.href
  }
  function options(p, secret, r, signal) {
    const headers = { Accept: 'application/json, text/plain, */*' }
    if (p.auth !== 'none') {
      if (!secret) throw Error('请在连接设置中填写凭据')
      headers.Authorization =
        p.auth +
        ' ' +
        (p.auth === 'Basic' ? btoa(unescape(encodeURIComponent(p.user + ':' + secret))) : secret)
    }
    let method = r.method
    if (r.body) {
      if (method === 'HEAD') throw Error('HEAD 不允许请求体')
      if (method === 'GET') method = 'POST'
      headers['Content-Type'] = r.ndjson ? 'application/x-ndjson' : 'application/json'
    }
    return {
      method,
      headers,
      body: r.body || undefined,
      cache: 'no-store',
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      signal,
    }
  }
  function esql(version) {
    const [major, minor] = version.split('.').map(Number)
    return major > 8 || (major === 8 && minor >= 11)
  }
  // JSON numbers never pass through IEEE-754 conversion when rendered or exported.
  const numeric = /"(?:[^"\\]|\\.)*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g
  function records(text) {
    // Mark numeric tokens and escape marker-prefixed strings, including Unicode escapes.
    const data = JSON.parse(
      text.replace(numeric, (x, i) =>
        x[0] === '"'
          ? /^\s*:/.test(text.slice(i + x.length, i + x.length + 64))
            ? x
            : x.startsWith('"~') || /^"\\u007[eE]/.test(x)
              ? '"~' + x.slice(1)
              : x
          : '"~' + x + '"',
      ),
    )
    let cols, rows
    if (data && Array.isArray(data.columns) && Array.isArray(data.values || data.rows)) {
      cols = data.columns.map((c) => display(c.name))
      rows = data.values || data.rows
    } else {
      rows = Array.isArray(data)
        ? data
        : data && data.hits && Array.isArray(data.hits.hits)
          ? data.hits.hits.map((h) => h._source || h.fields || h)
          : [data]
      if (rows.length === 0) return { cols: [], rows: [] }
      if (rows.some((row) => !row || typeof row !== 'object')) rows = rows.map((value) => ({ value }))
      cols = Array.from(
        rows.reduce((s, r) => {
          Object.keys(r).forEach((k) => s.add(k))
          return s
        }, new Set()),
      )
    }
    return { cols, rows }
  }
  function display(x) {
    if (x === undefined) return ''
    if (typeof x === 'object' && x !== null)
      return JSON.stringify(x).replace(/"(?:[^"\\]|\\.)*"(\s*:)?/g, (m, key) =>
        key || !m.startsWith('"~') ? m : m[2] === '~' ? '"' + m.slice(2) : m.slice(2, -1),
      )
    return typeof x === 'string' && x.startsWith('~') ? x.slice(1) : String(x)
  }
  function cell(row, k, i) {
    return Array.isArray(row)
      ? row[i]
      : Object.prototype.hasOwnProperty.call(row, k)
        ? row[k]
        : undefined
  }
  function* delimited({ cols, rows }, sep) {
    if (cols.length > 500 || cols.length * rows.length > 2000000)
      throw Error('分隔符导出限 500 列、200 万单元格，请减少字段或导出原文')
    const escape = (value, header) => {
      let str = header ? value : display(value)
      if (
        (header || (typeof value === 'string' && !value.startsWith('~'))) &&
        /^\s*[=+@-]|^[\t\r\n]/.test(str)
      )
        str = "'" + str
      return '"' + str.replace(/"/g, '""') + '"'
    }
    yield '\ufeff' + cols.map((c) => escape(c, true)).join(sep) + '\r\n'
    let chunk = ''
    for (const row of rows) {
      chunk += cols.map((k, i) => escape(cell(row, k, i), false)).join(sep) + '\r\n'
      if (chunk.length >= 65536) {
        yield chunk
        chunk = ''
      }
    }
    if (chunk) yield chunk
  }
  function pretty(text) {
    let result = '',
      level = 0,
      prior = '',
      comment = false
    const nl = () => '\n' + '  '.repeat(Math.min(level, 100))
    for (const m of text.matchAll(/"(?:[^"\\]|\\.)*"|\/\/[^\r\n]*|[^\s{}\[\],:"]+|[{}\[\],:]/g)) {
      const t = m[0],
        close = t === '}' || t === ']',
        open = prior === '{' || prior === '['
      if (close) level = Math.max(0, level - 1)
      if (comment || prior === ',' || (open && !close) || (close && !open)) result += nl()
      else if (prior === ':' || t.startsWith('//')) result += ' '
      result += t
      if (t === '{' || t === '[') level++
      prior = t
      comment = t.startsWith('//')
    }
    return result
  }
  function context(text) {
    const stack = []
    let key = '',
      pending = ''
    for (const m of text.matchAll(/"(?:[^"\\]|\\.)*"|\/\/[^\n]*|[{}[\]:,]/g)) {
      const t = m[0]
      if (t[0] === '"') pending = t.slice(1, -1)
      if (t === ':') key = pending
      if (t === ',' || t === '}') key = ''
      if (t === '{') {
        stack.push(key)
        key = ''
      }
      if (t === '}') stack.pop()
    }
    return stack.filter(Boolean)
  }
  return {
    strip,
    request,
    endpoint,
    target,
    options,
    esql,
    records,
    display,
    cell,
    delimited,
    pretty,
    context,
  }
})()
if (typeof module !== 'undefined') module.exports = Sense
