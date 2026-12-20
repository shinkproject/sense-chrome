'use strict'
function makeReference() {
  const D = typeof module === 'undefined' ? Documentation.text : (s) => s
  const tips = {
    query: D('定义命中文档的查询条件。全文检索通常使用 match，精确值使用 term。'),
    bool: D('组合多个查询条件。must 参与评分，filter 仅筛选，must_not 用于排除。'),
    match: D('先经过分析器分词，再按字段检索。例 {"match":{"title":"中文"}}'),
    term: D('按字段中索引的精确词项匹配，适合 keyword、数字等字段。'),
    range: D('设置范围边界。gt、lt 不包含端点，gte、lte 包含端点。'),
    aggs: D('以自定义名称组织聚合。仅需统计时，可将 size 设为 0。'),
    size: D('控制返回的条数或桶数，具体含义取决于所在对象。'),
    from: D('从 0 开始的偏移量。深分页建议配合排序使用 search_after。'),
    filter: D('筛选符合条件的记录。布尔查询中的 filter 不参与相关性评分。'),
    _source: D('控制返回的原始字段，支持布尔值、字段列表或 includes / excludes。'),
    sort: D('按一个或多个字段排序，升序 asc，降序 desc。'),
    track_total_hits: D('决定是否精确统计命中总数，也可以指定统计上限。'),
    mappings: D('定义文档字段及其索引方式。properties 中的键为字段名。'),
    settings: D('索引设置，例如分片数、副本数和分析器。'),
    field: D('目标字段名。聚合和排序通常使用启用了 doc_values 的字段。'),
    minimum_should_match: D('指定 should 条件至少要命中的数量或比例。'),
  }
  const commands = {
    FROM: D('选择索引、数据流或别名，例如 FROM logs-*'),
    ROW: D('创建一行数据，例如 ROW n = 1'),
    WHERE: D('按布尔表达式筛选行'),
    EVAL: D('计算新列，例如 EVAL ms = duration / 1000'),
    STATS: D('分组统计，例如 STATS n = COUNT(*) BY host'),
    SORT: D('排序，例如 SORT n DESC'),
    LIMIT: D('限制结果行数，例如 LIMIT 100'),
    KEEP: D('保留指定列'),
    DROP: D('删除指定列'),
    RENAME: D('更改列名，例如 RENAME old AS new'),
    DISSECT: D('按分隔符提取字段'),
    GROK: D('通过模式提取字段'),
    ENRICH: D('用已有策略补充字段'),
    MV_EXPAND: D('将多值列展开成多行'),
    COUNT: D('统计非空值，COUNT(*) 统计行数'),
    AVG: D('平均值'),
    SUM: D('求和'),
    MAX: D('最大值'),
    MIN: D('最小值'),
  }
  const legacy = {
    'indices.exists_type': D('检查索引中是否存在指定映射类型。'),
    'indices.flush_synced': D('对分片执行同步刷新。'),
    'indices.freeze': D('冻结索引，减少非活跃索引的资源占用。'),
    'indices.get_upgrade': D('检查索引段的升级状态。'),
    'indices.upgrade': D('升级旧格式的索引段。'),
    'migration.get_assistance': D('检查升级前需要处理的兼容性问题。'),
    'migration.upgrade': D('执行迁移升级。'),
    'ml.find_file_structure': D('根据文件样本推断分隔符、列及字段类型。'),
    'watcher.restart': D('重新启动 Watcher 服务。'),
    'fleet.msearch': D('批量执行 Fleet 搜索。'),
    'fleet.search': D('执行 Fleet 搜索。'),
    'indices.field_usage_stats': D('读取字段使用统计。'),
    'indices.modify_data_stream': D('修改数据流的后备索引。'),
    'migration.get_feature_upgrade_status': D('检查系统功能迁移进度。'),
    'migration.post_feature_upgrade': D('启动系统功能迁移。'),
    'searchable_snapshots.repository_stats': D('查看可搜索快照仓库统计。'),
    'security.query_api_keys': D('按条件查找 API 密钥元数据。'),
    'security.saml_authenticate': D('使用 SAML 响应进行身份验证。'),
    'security.saml_complete_logout': D('完成 SAML 注销流程。'),
    'security.saml_invalidate': D('处理 SAML 注销请求并使关联令牌失效。'),
    'security.saml_logout': D('发起 SAML 注销。'),
    'security.saml_prepare_authentication': D('生成 SAML 身份验证请求。'),
    'snapshot.repository_analyze': D('分析快照仓库的读写行为。'),
    'sql.delete_async': D('删除异步 SQL 查询。'),
    'sql.get_async': D('读取异步 SQL 结果。'),
    'sql.get_async_status': D('读取异步 SQL 状态。'),
    'data_frame.get_data_frame_transform': D('查看数据转换配置。'),
    'data_frame.preview_data_frame_transform': D('预览数据转换结果。'),
    scripts_painless_context: D('查看 Painless 脚本的上下文。'),
    'ml.estimate_memory_usage': D('估算分析所需内存。'),
    'autoscaling.get_autoscaling_decision': D('查询自动扩缩容决策。'),
    'indices.get_data_streams': D('获取数据流信息。'),
    'ml.infer_trained_model_deployment': D('使用已部署模型执行推理。'),
    'rollup.rollup': D('生成汇总索引。'),
    '_internal.health': D('内部健康检查。'),
    'inference.stream_inference': D('流式获取推理结果。'),
  }
  function fallbackSummary(api) {
    const id = api.id.replace(/^xpack\./, '')
    if (legacy[id]) return legacy[id]
    const [group, action] = id.split('.')
    const verb = {
      get: D('读取'),
      list: D('列出'),
      put: D('设置'),
      delete: D('删除'),
      update: D('更新'),
    }[(action || '').split('_')[0]]
    const target = {
      _internal: D('期望节点配置'),
      synonyms: D('同义词集合'),
      query_ruleset: D('查询规则集'),
      inference: D('推理模型'),
      indices: id.endsWith('stats')
        ? D('采样统计')
        : id.endsWith('configuration')
          ? D('索引采样配置')
          : D('索引样本'),
    }[group]
    return verb && target ? verb + target + '。' : id
  }
  const advanced = {
    SHOW: D('显示版本信息，例如 SHOW INFO'),
    TS: D('读取时序数据'),
    PROMQL: D('使用 PromQL 查询时间序列'),
    CHANGE_POINT: D('检测序列中的变化点'),
    COMPLETION: D('通过推理生成文本'),
    DEDUP: D('按指定列去重'),
    DENSE_VECTOR: D('生成稠密向量'),
    DESCRIBE: D('查看列结构'),
    FILLNULL: D('填充空值'),
    FORK: D('分别处理多个查询分支'),
    FUSE: D('合并多个分支的排名'),
    HIGHLIGHT: D('突出匹配片段'),
    'LOOKUP JOIN': D('按键关联查找索引，例如 LOOKUP JOIN users ON user_id'),
    METRICS_INFO: D('查看指标元数据'),
    'INLINE STATS': D('保留原行并附加聚合列'),
    IP_LOCATION: D('解析 IP 地理信息'),
    MMR: D('兼顾相关性和多样性重排'),
    REGISTERED_DOMAIN: D('提取注册域名'),
    RERANK: D('使用重排模型调整结果顺序'),
    SAMPLE: D('抽样选择行'),
    TS_INFO: D('查看时序信息'),
    TS_COLLAPSE: D('合并时间序列'),
    USER_AGENT: D('解析客户端标识'),
    URI_PARTS: D('拆解 URI 组成部分'),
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
    const esCommands = Sense.esql(ver) ? { ...commands, SHOW: advanced.SHOW } : {}
    const [majorVersion, minorVersion] = ver.split('.').map(Number)
    if (majorVersion >= 9 || (majorVersion === 8 && minorVersion >= 18))
      esCommands['LOOKUP JOIN'] = advanced['LOOKUP JOIN']
    const extraCommands = {}
    if (majorVersion >= 9)
      for (const [key, info] of Object.entries(advanced)) {
        if (!esCommands[key]) extraCommands[key] = info + D('（扩展参考，需核对小版本及预览功能）')
      }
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
    // Elastic lists POST /_query from 8.11, before the JS API appeared.
    if (majorVersion === 8 && minorVersion === 11 && !db.apis.some((a) => a.id === 'esql.query'))
      db.apis.push({
        id: 'esql.query',
        req: 'EsqlQueryRequest',
        methods: ['POST'],
        paths: ['/_query'],
        body: ['query'],
        query: ['format'],
        doc: {},
      })
    // The generated clients retain deprecated aliases after server parsers have dropped them.
    const major = Number(ver[0])
    const target = ver.split('.').slice(0, 2).join('.')
    const snapshot = db.version.split('.').slice(0, 2).join('.')
    const { versions, map: diff } = db.coverage || { versions: [], map: {} }
    const matched = target === snapshot
    const badge = 'ES ' + ver + ' · ' + (matched ? D('小版本一致') : D('小版本不同，参考 ') + snapshot)
    function difference(id, key) {
      const mask = diff[id] && diff[id][key]
      if (!mask || typeof mask !== 'number') return ''
      let groups = []
      for (let i = 0; i < versions.length; i++) {
        if (!(mask & (1 << i))) continue
        const start = i
        while (
          mask & (1 << (i + 1)) &&
          i + 1 < versions.length &&
          Number(versions[i + 1].split('.')[1]) === Number(versions[i].split('.')[1]) + 1
        )
          i++
        groups.push(versions[start] + (i > start ? '–' + versions[i] : ''))
      }
      const state = !matched
        ? D('参考版本不同')
        : mask & (1 << versions.indexOf(target))
          ? D('当前收录')
          : D('当前未收录')
      return (
        state +
        D(' · 快照 ') +
        groups.join(typeof module === 'undefined' && Documentation.en ? ', ' : '、')
      )
    }
    function changes(id) {
      return Object.keys(diff[id] || {})
        .filter((k) => k !== '@')
        .map((k) => ({ key: k, info: difference(id, k) }))
    }
    function compare(q) {
      if (!q) return []
      const matches = []
      for (const [id, fields] of Object.entries(diff)) {
        if (
          fields['@'] &&
          (id === q ||
            (id === 'esql.query' && q === '/_query') ||
            '/_' + id.split('.')[0] + '/' + id.split('.')[1] === q)
        )
          matches.push(id + ' · ' + difference(id, '@'))
        for (const k of Object.keys(fields)) {
          if (k === '@' || !(k === q || k.slice(1) === q)) continue
          matches.push(id + ' ' + k + ' · ' + difference(id, k))
        }
      }
      return matches
    }
    function caution(key, stack = [], id = '') {
      if (
        stack.includes('range') &&
        ['from', 'to', 'include_lower', 'include_upper'].includes(key) &&
        major >= 9
      )
        return D('ES 9 已移除 range 旧边界参数，请使用 gt、gte、lt、lte。')
      if (key === 'interval' && stack.includes('date_histogram') && major >= 8)
        return D('ES 8 起日期直方图改用 calendar_interval 或 fixed_interval。')
      if (key === 'include_type_name' || key === 'mappings' || key === 'indices.put_mapping') {
        if (major === 6) return D('ES 6 新建索引只支持一个映射类型。')
        if (major === 7) return D('ES 7 默认省略映射类型层，include_type_name 仅用于迁移。')
        return D('ES 8 起已移除映射类型，不要使用 include_type_name 或类型包装层。')
      }
      if (major === 7 && key === 'runtime_mappings')
        return minorVersion < 11
          ? D('当前小版本不支持，运行时字段从 7.11 开始提供。')
          : D('当前版本支持运行时字段，7.11 引入。')
      if (major === 8 && key === 'knn' && stack.includes('query'))
        return minorVersion < 12
          ? D('当前版本不能在 query 内写 knn，8.12 起支持。')
          : D('当前版本支持 query.knn，8.12 引入。')
      if (major === 8 && key === 'retriever' && id === 'search')
        return minorVersion < 14
          ? D('当前小版本不支持 retriever，需 8.14 起。')
          : D('当前版本支持 retriever，8.14 引入。')
      if (major === 8 && ['/_query', 'esql.query'].includes(key))
        return minorVersion < 11
          ? D('当前版本不支持 ES|QL，需 8.11 起。')
          : minorVersion < 14
            ? D('当前 ES|QL 为预览功能，8.14 起正式可用。')
            : D('当前版本支持 ES|QL，8.14 起正式可用。')
      return ''
    }
    for (const [name, fields] of Object.entries(db.graph)) {
      if (major >= 9 && /RangeQuery(Base)?$/.test(name))
        for (const k of ['from', 'to', 'include_lower', 'include_upper']) delete fields[k]
      if (major >= 8 && /DateHistogram/.test(name)) delete fields.interval
      if (major === 8 && minorVersion < 12 && /QueryContainer(ExclusiveProps)?$/.test(name))
        delete fields.knn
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
        D('允许分配哪些类型的分片。'),
      ],
      'cluster.routing.rebalance.enable': [
        'all / primaries / replicas / none',
        D('指定允许重新平衡的分片类型。'),
      ],
      'cluster.routing.allocation.allow_rebalance': [
        'always / indices_primaries_active / indices_all_active',
        D('控制集群重新平衡的时机。'),
      ],
      'cluster.routing.allocation.disk.threshold_enabled': [
        'boolean',
        D('根据磁盘使用率决定是否允许分配。'),
      ],
      'cluster.routing.allocation.disk.watermark.low': ['string', D('达到低水位时限制新分片分配。')],
      'cluster.routing.allocation.disk.watermark.high': ['string', D('达到高水位时尝试迁移分片。')],
      'cluster.routing.allocation.disk.watermark.flood_stage': [
        'string',
        D('达到此水位时可能触发只读保护。'),
      ],
      'cluster.routing.allocation.cluster_concurrent_rebalance': [
        'integer',
        D('因不均衡而同时迁移的分片数限制。'),
      ],
      'cluster.routing.allocation.node_concurrent_recoveries': ['integer', D('节点并发恢复数量设置。')],
      'cluster.max_shards_per_node': ['integer', D('每个节点计入集群分片总数上限的分片数。')],
      'cluster.blocks.read_only': ['boolean', D('限制整个集群的写入及元数据更新。')],
      'cluster.blocks.read_only_allow_delete': ['boolean', D('限制写入但允许删除索引。')],
      'cluster.info.update.interval': ['duration', D('集群磁盘状态的更新间隔。')],
      'indices.recovery.max_bytes_per_sec': ['byte size', D('限制每个节点的恢复带宽。')],
      'search.max_buckets': ['integer', D('聚合请求一次响应可返回的桶数上限。')],
      'action.auto_create_index': ['boolean / string', D('允许或限制自动创建索引。')],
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
    function fields(r, stack, params, api = find(r)) {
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
        if (api.id === 'cat.help') {
          delete p.h
          delete p.s
        }
        return p
      }
      const configuration = completion.settings(api, stack)
      if (configuration) return configuration
      let map = db.graph[api.req + '_body'] || req
      if (!api.body.length && !req.body && !db.graph[api.req + '_body']) map = {}
      if (api.body.length) map = Object.fromEntries(api.body.map((k) => [k, req[k] || ['object', '']]))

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
    function entries(r, stack, params, esql, api) {
      if (esql)
        return Object.keys(esCommands).map((key) => ({ key, info: esCommands[key], type: 'ES|QL' }))
      api = api || find(r)
      const map = fields(r, stack, params, api)
      return Object.keys(map)
        .filter((k) => allowed(k, ver) && k !== 'body')
        .map((key) => {
          const [type, note, choices] = map[key]
          const tip = key === 'query' && r.path.includes('_query') ? D('ES|QL 查询文本。') : tips[key]
          const values = choices || completion.valueOptions(stack, key, type)
          return {
            key,
            type,
            values,
            info:
              [
                caution(key, stack, api.id),
                !stack.length && difference(api.id, (params ? '?' : ':') + key),
                (params && completion.hints[key]) ||
                  (typeof module === 'undefined' && Documentation.en && note) ||
                  tip ||
                  note,
                values.length ? D('可选值 ') + values.join(' / ') : '',
              ]
                .filter(Boolean)
                .join(' ') || 'Elastic JS · ' + type,
          }
        })
    }
    const directory = new Map()
    for (const { api, path } of routes) {
      if (!directory.has(api)) directory.set(api, { api, paths: [] })
      directory.get(api).paths.push(path)
    }
    function summary(api) {
      const text = (db.summaries || {})[api.req]
      return [
        caution(api.id),
        difference(api.id, '@'),
        text ? (major < 8 ? D('通用释义 · ') + text.split('. ')[0] : text) : fallbackSummary(api),
      ]
        .filter(Boolean)
        .join(' ')
    }
    function commandsFor(q = '') {
      const terms = q.trim().toLowerCase().split(/\s+/)
      return Array.from(directory.values())
        .filter(({ api, paths }) => {
          const text = [
            api.id,
            api.req,
            ...api.methods,
            ...paths,
            summary(api),
            ...api.query,
            ...api.body,
          ]
            .join(' ')
            .toLowerCase()
          return terms.every((x) => text.includes(x))
        })
        .sort(
          (a, b) => Number(b.api.id === q) - Number(a.api.id === q) || a.api.id.localeCompare(b.api.id),
        )
    }
    const responses = (typeof module !== 'undefined' ? require('./response') : ResponseHelp).catalog(
      db,
      delta,
    )
    const completion = (typeof module !== 'undefined' ? require('./completion') : Completion).build(
      db,
      ver,
      dynamicSettings,
      allowed,
      responses,
    )
    function describe(api) {
      const paths = directory.get(api).paths
      const r = { path: paths[0], method: api.methods[0] }
      const req = db.graph[api.req] || {}
      const pathKeys = new Set(paths.join(' ').match(/\{\w+\}/g) || [])
      const path = Array.from(pathKeys, (x) => {
        const key = x.slice(1, -1),
          [type, info] = api.doc[key] || req[key] || ['string', D('替换为实际路径值')]
        return { key, type, info }
      })

      return {
        path,
        query: entries(r, [], true, false, api),
        body: entries(r, [], false, false, api),
        response: responses.entries(api),
      }
    }
    function children(type) {
      return Object.entries(refs(type))
        .filter(([key]) => allowed(key, ver))
        .map(([key, [type, info]]) => ({ key, type, info: info || tips[key] }))
    }
    function paths(method, prefix) {
      const configuration = completion.settingsPath(method, prefix)
      if (configuration) return configuration
      const typed = prefix.replace(/^\//, '').split('/')
      const list = []
      for (const { api, path, parts } of routes) {
        if (!api.methods.includes(method)) continue
        const key = parts
          .map((p, i) =>
            p.startsWith('{') && typed[i - 1] && !typed[i - 1].startsWith('_') ? typed[i - 1] : p,
          )
          .join('/')
        if (key.toLowerCase().startsWith('/' + typed.join('/').toLowerCase()))
          list.push({
            key,
            info:
              (difference(api.id, path) ? difference(api.id, path) + ' · ' : '') +
              method +
              ' ' +
              path +
              ' · ' +
              api.id +
              ' · ' +
              summary(api).slice(0, 320),
            type: api.req,
          })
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
      for (const [key, [type, note]] of Object.entries(completion.cluster))
        add(key, type, note, 'cluster.put_settings')
      for (const [key, [type, note]] of Object.entries(completion.index))
        add('index.' + key, type, note, 'indices.put_settings')
      if (q)
        for (const api of directory.keys())
          for (const col of completion.columns(api))
            add(col.key, col.type, col.info, api.id + ' · h / s')
      for (const { api, path } of routes)
        add(path, api.methods.join(' / '), api.id + ' · ' + summary(api), api.req)
      if (q)
        for (const api of directory.keys())
          for (const field of responses.entries(api))
            add(field.key, field.type, field.info, api.id + D(' · 响应'))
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
        for (const [key, note] of Object.entries({ ...esCommands, ...extraCommands }))
          add(key, D('命令或函数'), note, 'ES|QL')
      if (q)
        list.sort(
          (a, b) =>
            Number(b.key.toLowerCase() === q.toLowerCase()) -
            Number(a.key.toLowerCase() === q.toLowerCase()),
        )
      return list
    }
    function bodyEntries(r) {
      const api = find(r)
      if (!api || (!api.body.length && !db.graph[api.req + '_body'])) return []
      return entries(r, [])
    }
    return {
      entries,
      paths,
      find,
      search,
      bodyEntries,
      commandsFor,
      badge,
      matched,
      difference,
      changes,
      compare,
      caution,
      describe,
      summary,
      children,
      responses,
      completion,
      version: db.version,
    }
  }
  return catalog
}
let Reference = makeReference()
if (typeof module !== 'undefined') module.exports = Reference
