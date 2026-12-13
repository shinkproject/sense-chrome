'use strict'
const Reference = (function () {
  const tips = {
    query: '定义命中文档的查询条件。全文检索通常使用 match，精确值使用 term。',
    bool: '组合多个查询条件。must 参与评分，filter 仅筛选，must_not 用于排除。',
    match: '先经过分析器分词，再按字段检索。例 {"match":{"title":"中文"}}',
    term: '按字段中索引的精确词项匹配，适合 keyword、数字等字段。',
    range: '设置范围边界。gt、lt 不包含端点，gte、lte 包含端点。',
    aggs: '以自定义名称组织聚合。仅需统计时，可将 size 设为 0。',
    size: '控制返回的条数或桶数，具体含义取决于所在对象。',
    from: '从 0 开始的偏移量。深分页建议配合排序使用 search_after。',
    filter: '筛选符合条件的记录。布尔查询中的 filter 不参与相关性评分。',
    _source: '控制返回的原始字段，支持布尔值、字段列表或 includes / excludes。',
    sort: '按一个或多个字段排序，升序 asc，降序 desc。',
    track_total_hits: '决定是否精确统计命中总数，也可以指定统计上限。',
    mappings: '定义文档字段及其索引方式。properties 中的键为字段名。',
    settings: '索引设置，例如分片数、副本数和分析器。',
    field: '目标字段名。聚合和排序通常使用启用了 doc_values 的字段。',
    minimum_should_match: '指定 should 条件至少要命中的数量或比例。',
  }
  const commands = {
    FROM: '选择索引、数据流或别名，例如 FROM logs-*',
    ROW: '创建一行数据，例如 ROW n = 1',
    WHERE: '按布尔表达式筛选行',
    EVAL: '计算新列，例如 EVAL ms = duration / 1000',
    STATS: '分组统计，例如 STATS n = COUNT(*) BY host',
    SORT: '排序，例如 SORT n DESC',
    LIMIT: '限制结果行数，例如 LIMIT 100',
    KEEP: '保留指定列',
    DROP: '删除指定列',
    RENAME: '更改列名，例如 RENAME old AS new',
    DISSECT: '按分隔符提取字段',
    GROK: '通过模式提取字段',
    ENRICH: '用已有策略补充字段',
    MV_EXPAND: '将多值列展开成多行',
    COUNT: '统计非空值，COUNT(*) 统计行数',
    AVG: '平均值',
    SUM: '求和',
    MAX: '最大值',
    MIN: '最小值',
  }
  function allowed(key, ver) {
    const [m, n] = ver.split('.').map(Number)
    if (key === 'route_slice' && m === 9 && n < 6) return false
    if (m === 6 && ['runtime', 'runtime_mappings', 'runtime_fields', 'dense_vector'].includes(key))
      return false
    if (
      m < 8 &&
      [
        'time_series_dimension',
        'time_series_metric',
        'index.mode',
        'routing_path',
        'index.routing_path',
      ].includes(key)
    )
      return false
    if (m === 8) {
      if (
        (key === 'retriever' && n < 14) ||
        (key === 'rank' && n < 8) ||
        (key === 'knn' && n < 4) ||
        (key === 'rrf' && n < 8) ||
        (key === 'semantic' && n < 15)
      )
        return false
    }
    if (
      m === 7 &&
      ((key === 'runtime_mappings' && n < 11) ||
        (key === 'pit' && n < 10) ||
        (key === 'combined_fields' && n < 13))
    )
      return false
    return true
  }
  function catalog(db, ver, delta) {
    // Each load receives a fresh local snapshot, never a shared reference across clusters.
    if (delta) {
      const blocked = new Set(delta.exclude.concat(delta.extra.map((a) => a.id)))
      db.apis = db.apis.filter((a) => !blocked.has(a.id)).concat(delta.extra)
      for (const [name, fields] of Object.entries(delta.fields)) {
        if (!db.graph[name]) db.graph[name] = {}
        for (const [key, value] of Object.entries(fields)) {
          if (value === null) delete db.graph[name][key]
          else db.graph[name][key] = value
        }
      }
      Object.assign(db.enums, delta.enums)
      db.version = delta.version
    }
    // The generated clients retain deprecated aliases after server parsers have dropped them.
    const major = Number(ver[0])
    for (const [name, fields] of Object.entries(db.graph)) {
      if (/^(QueryDsl)?QueryContainer(ExclusiveProps)?$/.test(name)) {
        if (major >= 8) {
          delete fields.common
          delete fields.type
        }
        if (major === 6) {
          delete fields.script_score
          delete fields.shape
        }
      }
      if (/^(Aggregations)?AggregationContainer(ExclusiveProps)?$/.test(name)) {
        delete fields.line
        if (major >= 8) delete fields.moving_avg
        if (major === 6)
          for (const key of [
            'cumulative_cardinality',
            'geo_line',
            'geotile_grid',
            'inference',
            'moving_percentiles',
            'rate',
          ])
            delete fields[key]
      }
    }
    const dynamicSettings = {
      'cluster.routing.allocation.enable': [
        'all / primaries / new_primaries / none',
        '允许分配哪些类型的分片。',
      ],
      'cluster.routing.rebalance.enable': [
        'all / primaries / replicas / none',
        '指定允许重新平衡的分片类型。',
      ],
      'cluster.routing.allocation.allow_rebalance': [
        'always / indices_primaries_active / indices_all_active',
        '控制集群重新平衡的时机。',
      ],
      'cluster.routing.allocation.disk.threshold_enabled': [
        'boolean',
        '根据磁盘使用率决定是否允许分配。',
      ],
      'cluster.routing.allocation.disk.watermark.low': ['string', '达到低水位时限制新分片分配。'],
      'cluster.routing.allocation.disk.watermark.high': ['string', '达到高水位时尝试迁移分片。'],
      'cluster.routing.allocation.disk.watermark.flood_stage': [
        'string',
        '达到此水位时可能触发只读保护。',
      ],
      'cluster.routing.allocation.cluster_concurrent_rebalance': [
        'integer',
        '因不均衡而同时迁移的分片数限制。',
      ],
      'cluster.routing.allocation.node_concurrent_recoveries': ['integer', '节点并发恢复数量设置。'],
      'cluster.max_shards_per_node': ['integer', '每个节点计入集群分片总数上限的分片数。'],
      'cluster.blocks.read_only': ['boolean', '限制整个集群的写入及元数据更新。'],
      'cluster.blocks.read_only_allow_delete': ['boolean', '限制写入但允许删除索引。'],
      'cluster.info.update.interval': ['duration', '集群磁盘状态的更新间隔。'],
      'indices.recovery.max_bytes_per_sec': ['byte size', '限制每个节点的恢复带宽。'],
      'search.max_buckets': ['integer', '聚合请求一次响应可返回的桶数上限。'],
      'action.auto_create_index': ['boolean / string', '允许或限制自动创建索引。'],
    }
    const routes = []
    for (const api of db.apis) {
      if (api.id.startsWith('esql.') && !Sense.esql(ver)) continue
      for (const path of api.paths) {
        if (path.includes('{route_slice}') && !allowed('route_slice', ver)) continue
        routes.push({ api, path, parts: path.split('/'), score: path.replace(/\{.*?\}/g, '').length })
      }
    }
    routes.sort((a, b) => b.score - a.score)
    function find(r) {
      const parts = ('/' + r.path.replace(/^\//, '').split('?')[0]).split('/')
      const entry = routes.find(
        (x) =>
          x.api.methods.includes(r.method) &&
          x.parts.length === parts.length &&
          x.parts.every((p, i) => p === parts[i] || p.startsWith('{')),
      )
      return entry && entry.api
    }
    function refs(type) {
      const result = Object.create(null)
      for (const ref of type.match(/\b[A-Z]\w*/g) || [])
        if (Object.prototype.hasOwnProperty.call(db.graph, ref)) Object.assign(result, db.graph[ref])
      return result
    }
    function fields(r, stack, params) {
      const api = find(r)
      if (!api) return {}
      const req = db.graph[api.req] || {}
      if (params) {
        const ks = api.query.length
          ? api.query
          : Object.keys(req).filter(
              (k) =>
                !api.body.includes(k) &&
                k !== 'body' &&
                !api.paths.some((p) => p.includes('{' + k + '}')),
            )
        const p = Object.create(null)
        for (const k of ks.concat(['pretty', 'filter_path', 'human', 'error_trace']))
          p[k] = api.doc[k] || req[k] || ['string', '']
        return p
      }
      let map = db.graph[api.req + '_body'] || req
      if (api.body.length) map = Object.fromEntries(api.body.map((k) => [k, req[k] || ['object', '']]))
      if (
        api.id === 'cluster.put_settings' &&
        stack.length === 1 &&
        ['persistent', 'transient'].includes(stack[0])
      )
        return dynamicSettings
      if (api.id === 'bulk')
        map =
          r.bulkSource === 'update'
            ? db.graph.BulkUpdateAction
            : r.bulkSource
              ? {}
              : db.graph.BulkOperationContainer
      if (api.id === 'msearch') map = db.graph.MsearchRequestItem
      if (api.id === 'msearch_template') map = db.graph.MsearchTemplateRequestItem
      if (api.id === 'indices.put_settings') map = db.graph.IndicesIndexSettings
      if (
        !api.body.length &&
        req.body &&
        db.graph[req.body[0]] &&
        !['bulk', 'msearch', 'msearch_template'].includes(api.id)
      )
        map = db.graph[req.body[0]]
      if (!map) return {}
      let dynamic = false
      for (const k of stack) {
        if (dynamic) {
          dynamic = false
          continue
        }
        const item = Object.prototype.hasOwnProperty.call(map, k) && map[k]
        if (!item) {
          if (ver[0] === '6' && stack[0] === 'mappings' && stack[1] === k) {
            map = db.graph.MappingTypeMapping
            continue
          }
          return {}
        }
        dynamic = /Record<|Map<|\[key:/.test(item[0])
        map = refs(item[0])
      }
      return dynamic ? {} : map
    }
    function entries(r, stack, params, esql) {
      if (esql) return Object.keys(commands).map((key) => ({ key, info: commands[key], type: 'ES|QL' }))
      const map = fields(r, stack, params)
      return Object.keys(map)
        .filter((k) => allowed(k, ver) && k !== 'body')
        .map((key) => {
          const [type, note] = map[key]
          const tip = key === 'query' && r.path.includes('_query') ? 'ES|QL 查询文本。' : tips[key]
          const values = db.enums[type] || (type === 'boolean' ? ['true', 'false'] : [])
          return {
            key,
            type,
            values,
            info:
              [tip, note, values.length ? '可选值 ' + values.join(' / ') : '']
                .filter(Boolean)
                .join(' ') || 'Elastic JS · ' + type,
          }
        })
    }
    function paths(method, prefix) {
      const typed = prefix.replace(/^\//, '').split('/')
      const list = []
      for (const { api, path, parts } of routes) {
        if (!api.methods.includes(method)) continue
        const key = parts
          .map((p, i) =>
            p.startsWith('{') && typed[i - 1] && !typed[i - 1].startsWith('_') ? typed[i - 1] : p,
          )
          .join('/')
        if (key.startsWith('/' + typed.join('/')))
          list.push({ key, info: method + ' ' + path + ' · ' + api.id, type: api.req })
      }
      return list
    }
    function search(q) {
      const words = q.toLowerCase().trim().split(/\s+/)
      const list = []
      function add(key, type, note, owner) {
        const text = [key, type, note, owner].join(' ').toLowerCase()
        if (words.every((x) => text.includes(x))) list.push({ key, type, note, owner })
      }
      for (const [key, [type, note]] of Object.entries(dynamicSettings))
        add(key, type, note, 'cluster.put_settings')
      for (const { api, path } of routes) add(path, api.methods.join(' / '), api.id, api.req)
      for (const name of Object.keys(db.graph)) {
        if (name.startsWith('Esql') && !Sense.esql(ver)) continue
        for (const key of Object.keys(db.graph[name])) {
          if (!allowed(key, ver) || key === 'body') continue
          const [type, note] = db.graph[name][key]
          add(key, type, note || tips[key] || '', name)
        }
      }
      for (const api of db.apis)
        for (const key of Object.keys(api.doc)) add(key, api.doc[key][0], api.doc[key][1], api.id)
      if (Sense.esql(ver))
        for (const [key, note] of Object.entries(commands)) add(key, '命令或函数', note, 'ES|QL')
      if (q)
        list.sort(
          (a, b) =>
            Number(b.key.toLowerCase() === q.toLowerCase()) -
            Number(a.key.toLowerCase() === q.toLowerCase()),
        )
      return list
    }
    return { entries, paths, find, search, version: db.version }
  }
  return catalog
})()
if (typeof module !== 'undefined') module.exports = Reference
