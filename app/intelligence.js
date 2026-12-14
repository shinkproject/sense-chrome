'use strict'
const Intelligence = (function () {
  function configuration(input, secret) {
    const url = new URL(input.url)
    if (
      !/^https?:$/.test(url.protocol) ||
      url.username ||
      url.password ||
      url.hash ||
      [...url.searchParams.keys()].some((k) => k !== 'api-version')
    )
      throw Error('请输入完整 HTTP(S) 接口地址，凭据请使用独立字段。只允许 api-version 查询参数。')
    if (!input.model.trim()) throw Error('请填写模型名')
    const headers = { 'Content-Type': 'application/json', Accept: 'application/json' }
    if (input.auth !== 'none') {
      if (!secret || /[\r\n]/.test(secret)) throw Error('请填写本次会话的凭据')
      if (input.auth === 'Basic') {
        if (!input.user || input.user.includes(':')) throw Error('请填写 Basic 用户名')
        headers.Authorization = 'Basic ' + btoa(unescape(encodeURIComponent(input.user + ':' + secret)))
      } else if (['Bearer', 'ApiKey'].includes(input.auth))
        headers.Authorization = input.auth + ' ' + secret
      else if (['api-key', 'x-api-key'].includes(input.auth)) headers[input.auth] = secret
      else throw Error('未知凭据类型')
    }
    return { url: url.href, model: input.model.trim(), headers }
  }
  function targets(value) {
    const names = [...new Set(value.split(/[,，]/).map((x) => x.trim()))]
    if (
      names.length > 8 ||
      names.some(
        (x) =>
          !x ||
          x.length > 200 ||
          x === '.' ||
          x === '..' ||
          /^[-_+.]/.test(x) ||
          !/^[-a-z0-9_.\u3400-\u9fff]+$/.test(x),
      )
    )
      throw Error('请指定 1–8 个具体索引，不支持通配符、隐藏索引或全库检索')
    return names
  }
  function scope(raw, now) {
    const names = targets(raw.index)
    const fields = Array.from(new Set(raw.fields.split(/[,，]/).map((s) => s.trim())))
    const valid = (x) =>
      /^[a-zA-Z0-9@\u3400-\u9fff][\w.@\u3400-\u9fff-]{0,99}$/.test(x) &&
      !x.includes('..') &&
      !x.endsWith('.')
    if (fields.length > 6 || fields.some((k) => !valid(k)))
      throw Error('需要 1–6 个具体检索字段，不能使用通配符')
    const hours = Number(raw.hours)
    if (![0, 1, 24, 168, 720].includes(hours) || (hours && !valid(raw.clock)))
      throw Error('请填写有效的时间字段')
    const period = hours
      ? { gte: new Date(now - hours * 3600000).toISOString(), lt: new Date(now).toISOString() }
      : null
    return { names, fields, clock: hours ? raw.clock : '', period, hours, samples: !!raw.samples }
  }
  function shards(scope, res) {
    let total = 0
    if (Object.keys(res).length !== scope.names.length)
      throw Error('索引范围不符。请使用具体索引名，避免别名展开。')
    for (const name of scope.names) {
      const item = res[name]
      const n = Number(
        item && item.settings && item.settings.index && item.settings.index.number_of_shards,
      )
      if (!Number.isInteger(n) || n < 1)
        throw Error('无法核实索引 ' + name + ' 的主分片数，请检查索引名和设置读取权限')
      total += n
    }
    if (total > 64)
      throw Error('范围包含 ' + total + ' 个主分片，超过单次 64 个的限制。请拆分索引范围。')
    return total
  }
  function json(content) {
    return JSON.parse(
      content
        .trim()
        .replace(/^\x60\x60\x60(?:json)?\s*/i, '')
        .replace(/\s*\x60\x60\x60$/, ''),
    )
  }
  function terms(content, seen, limit) {
    const result = json(content)
    if (!Array.isArray(result.terms)) throw Error('模型没有按约定返回关键词列表')
    return [
      ...new Set(
        result.terms
          .filter((t) => typeof t === 'string')
          .map((t) => t.trim())
          .filter((t) => t && t.length <= 64 && !/[\x00-\x1f]/.test(t) && !seen.includes(t)),
      ),
    ].slice(0, limit)
  }
  function query(scope, group, major) {
    const bool = {
      minimum_should_match: 1,
      should: group.map((term) => ({
        multi_match: { query: term, fields: scope.fields, operator: 'and', lenient: true },
      })),
    }
    if (scope.period) bool.filter = [{ range: { [scope.clock]: scope.period } }]
    const body = {
      size: scope.samples ? 4 : 0,
      timeout: '5s',
      _source: scope.samples ? scope.fields : false,
      query: { bool },
    }
    if (major >= 7) body.track_total_hits = 10000
    return body
  }
  function summary(raw, fields, expected) {
    const s = raw._shards || {},
      h = raw.hits || {},
      t = h.total
    const count = typeof t === 'number' ? t : t && t.value
    if (!Number.isSafeInteger(count) || count < 0) throw Error('无法可靠读取命中数量')
    const exact = typeof t === 'number' || t.relation === 'eq'
    const complete =
      s.total === expected &&
      s.failed === 0 &&
      s.successful === s.total &&
      !raw.timed_out &&
      !raw.terminated_early
    const samples = []
    for (const hit of (h.hits || []).slice(0, 4)) {
      const entry = {}
      for (const field of fields) {
        let x = hit._source
        for (const part of field.split('.')) {
          if (!x || !Object.prototype.hasOwnProperty.call(x, part)) {
            x = null
            break
          }
          x = x[part]
        }
        if (typeof x === 'string' || typeof x === 'boolean' || Number.isFinite(x))
          entry[field] = String(x).slice(0, 180)
      }
      if (Object.keys(entry).length) samples.push(entry)
    }
    return {
      count,
      exact,
      complete,
      timeout: !!raw.timed_out,
      failed: s.failed,
      total: s.total,
      successful: s.successful,
      samples,
    }
  }
  function boundedCache() {
    const map = new Map()
    return {
      get(k) {
        const v = map.get(k)
        if (v && Date.now() - v.at < 90000) return v
        map.delete(k)
      },
      set(k, data) {
        if (JSON.stringify(data).length > 10000) return
        map.delete(k)
        map.set(k, { at: Date.now(), data })
        if (map.size > 24) map.delete(map.keys().next().value)
      },
      clear() {
        map.clear()
      },
      size() {
        return map.size
      },
    }
  }
  function grounding(db, question) {
    const keywords = {
      range: '范围 时间 日期 介于 大于 小于 最近',
      bool: '组合 条件 过滤 排除',
      terms: '分组 前十 枚举 排名 分类',
      term: '精确 等于',
      match: '全文 关键词 文本 搜索',
      date_histogram: '趋势 每天 按天 每小时',
      avg: '平均 均值',
      sum: '求和 总和',
      cardinality: '去重 唯一',
      sort: '排序 最新 最早',
      size: '条数 分页',
      aggregations: '分组 聚合 统计',
      exists: '存在 缺失',
      multi_match: '多字段',
    }
    const wanted = new Set(question.toLowerCase().match(/[a-z_]\w*/g) || [])
    for (const [key, tags] of Object.entries(keywords))
      if (tags.split(' ').some((t) => question.includes(t))) wanted.add(key)
    const r = { method: 'POST', path: '/_search' }
    const hints = []
    for (const stack of [[], ['query'], ['aggs', 'group']]) {
      for (const x of db.entries(r, stack)) {
        if (wanted.has(x.key) && hints.length < 12)
          hints.push(stack.concat(x.key).join('.') + ' · ' + x.info.slice(0, 250))
      }
    }
    if (!hints.length) hints.push('query · ' + db.summary(db.find(r)).slice(0, 280))
    return hints
  }
  function draft(content, index) {
    const body = json(content)
    if (!body || Array.isArray(body) || typeof body !== 'object' || Object.keys(body).length === 0)
      throw Error('模型未返回搜索 JSON 对象')
    if ('size' in body && (!Number.isInteger(body.size) || body.size < 0 || body.size > 100))
      throw Error('生成的 size 必须在 0–100 之间')
    const out = JSON.stringify(body, null, 2)
    if (out.length > 16000) throw Error('生成内容过长，请缩小问题范围')
    if (
      /"(script|script_fields|runtime_mappings|script_score|scripted_metric|pit|profile|wrapper)"\s*:/.test(
        out,
      )
    )
      throw Error('请勿在智能生成的请求中使用脚本、分析追踪或外部游标')
    return 'POST /' + targets(index).join(',') + '/_search\n' + out
  }
  return { configuration, scope, targets, shards, terms, query, summary, boundedCache, grounding, draft }
})()
if (typeof module !== 'undefined') module.exports = Intelligence
