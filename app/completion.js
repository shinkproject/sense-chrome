'use strict'
function makeCompletion() {
  const D = typeof module === 'undefined' ? Documentation.text : (s) => s
  const cat819 = typeof module === 'undefined' ? Cat819 : require('./cat-819')
  const notes =
    typeof module === 'undefined' ? Documentation.fields(ResponseFields) : require('./response-fields')
  const hints = {
    number_of_shards: D('索引主分片数。创建后不能直接修改。'),
    number_of_replicas: D('每个主分片的副本数，允许动态调整。单节点试用可设 0。'),
    refresh_interval: D('刷新间隔，决定写入后多久可供搜索。-1 关闭周期性刷新。'),
    max_result_window: D('一次分页允许的 from + size 上限。深分页优先使用 search_after。'),
    max_inner_result_window: D('inner_hits 和 top_hits 的分页窗口上限。'),
    max_ngram_diff: D('ngram 最大和最小切分长度的差值上限。'),
    max_shingle_diff: D('shingle 最大和最小词组长度的差值上限。'),
    'mapping.total_fields.limit': D('映射字段总数上限，包含对象和字段别名。提高上限会增加内存开销。'),
    'mapping.nested_fields.limit': D('允许定义的不同 nested 字段数量上限。'),
    'mapping.nested_objects.limit': D('单个文档中所有 nested 对象数量上限。'),
    'mapping.depth.limit': D('对象映射可嵌套的最大深度。'),
    'search.idle.after': D('多久无搜索后分片可进入空闲状态。'),
    'lifecycle.name': D('管理该索引的 ILM 策略名称。'),
    'lifecycle.rollover_alias': D('滚动到新索引时切换的写入别名。'),
    'routing.allocation.enable': D('指定哪些分片可以分配。none 会阻止新的分配。'),
    'routing.rebalance.enable': D('指定允许参与再平衡的分片。'),
    'routing.allocation.total_shards_per_node': D('每个节点最多容纳此索引的分片数，包含副本。'),
    'routing.allocation.include._tier_preference': D(
      '按顺序选择数据层，用逗号分隔。优先使用第一个可用层。',
    ),
    'translog.durability': D(
      'request 每次写请求同步事务日志，async 周期同步，故障时可能丢失最近的写入。',
    ),
    'translog.sync_interval': D('异步事务日志同步间隔，例如 5s。'),
    'sort.field': D('创建时定义索引段排序字段。与 sort.order 顺序对应。'),
    'sort.order': D('索引段排序方向。asc 升序，desc 降序。'),
    codec: D('底层存储压缩方式。best_compression 偏向节省空间。'),
    mode: D('索引的工作模式。不同模式可能要求特定映射或数据流。'),
    'analysis.analyzer': D('按自定义名称配置分析器，包含 tokenizer 和 filter。'),
    'analysis.filter': D('按名称定义分词后处理规则。'),
    'analysis.char_filter': D('分词前的字符转换。'),
    'analysis.tokenizer': D('把文本切分为词项的分词器。'),
    'analysis.normalizer': D('keyword 字段写入时采用的规范化规则。'),
    similarity: D('按名称设置相似度算法，映射中通过 similarity 引用。'),
    h: D('选择显示列，英文逗号分隔，支持列名、别名和通配符。'),
    s: D('按一个或多个列排序，列名后可加 :asc 或 :desc。'),
    v: D('是否显示列标题。'),
    help: D('显示当前 CAT 命令可用列、别名和解释。'),
    bytes: D('指定存储容量的显示单位。'),
    time: D('指定时间的显示单位。'),
    format: D('响应格式。选择 json 后可切换到表格并导出。'),
    health: D('按索引健康状态筛选。'),
    pri: D('是否仅显示主分片统计。'),
    filter_path: D('限制返回字段，多个路径用逗号分隔，减小响应体积。'),
    expand_wildcards: D('控制通配符匹配的索引类型，可选多个。'),
  }
  const enums = {
    'routing.allocation.enable': ['all', 'primaries', 'new_primaries', 'none'],
    'routing.rebalance.enable': ['all', 'primaries', 'replicas', 'none'],
    'translog.durability': ['request', 'async'],
    codec: ['default', 'best_compression'],
    'sort.order': ['asc', 'desc'],
    'sort.mode': ['min', 'max'],
    'sort.missing': ['_first', '_last'],
    refresh_interval: ['1s', '5s', '30s', '-1'],
    auto_expand_replicas: ['false', '0-1', '0-all'],
    'translog.sync_interval': ['5s', '10s'],
    'routing.allocation.include._tier_preference': [
      'data_hot',
      'data_content',
      'data_warm,data_hot',
      'data_cold,data_warm,data_hot',
    ],
  }
  const clusterExtra = {
    'cluster.routing.allocation.node_concurrent_incoming_recoveries': [
      'integer',
      D('每个节点同时接收的分片恢复数。'),
    ],
    'cluster.routing.allocation.node_concurrent_outgoing_recoveries': [
      'integer',
      D('每个节点同时向外发送的分片恢复数。'),
    ],
    'cluster.routing.allocation.node_initial_primaries_recoveries': [
      'integer',
      D('节点重启后从本地同时恢复的主分片数。'),
    ],
    'cluster.routing.allocation.total_shards_per_node': ['integer', D('每个节点容纳的分片总数上限。')],
    'cluster.routing.allocation.awareness.attributes': [
      'string',
      D('按机架或可用区等属性分散同一分片的副本。'),
    ],
    'cluster.routing.allocation.same_shard.host': [
      'boolean',
      D('是否禁止把同一分片的多个副本分配到同一主机。'),
    ],
    'cluster.routing.allocation.balance.threshold': ['float', D('触发分片再平衡所需的最小收益。')],
    'cluster.routing.allocation.balance.shard': ['float', D('平衡各节点总分片数的权重。')],
    'cluster.routing.allocation.balance.index': ['float', D('平衡各节点同一索引分片数的权重。')],
    'cluster.routing.use_adaptive_replica_selection': ['boolean', D('按历史延迟和队列选择搜索副本。')],
    'indices.recovery.max_concurrent_file_chunks': ['integer', D('一次恢复并行传输的文件块数。')],
    'indices.recovery.max_concurrent_operations': ['integer', D('恢复时并行回放的操作数。')],
    'indices.breaker.request.limit': ['string', D('单请求熔断器限制，如堆内存百分比。')],
    'indices.breaker.fielddata.limit': ['string', D('字段数据熔断器的内存限制。')],
    'indices.breaker.total.limit': ['string', D('父熔断器的总内存限制。')],
    'indices.breaker.request.overhead': ['float', D('估算请求内存时的放大系数。')],
    'indices.breaker.fielddata.overhead': ['float', D('估算字段数据内存时的放大系数。')],
    'search.default_search_timeout': ['duration', D('未指定超时时间的搜索采用的默认值。')],
    'search.default_allow_partial_results': ['boolean', D('部分分片失败时默认是否返回部分结果。')],
    'search.max_open_scroll_context': ['integer', D('单节点可同时持有的滚动查询上下文上限。')],
    'search.max_keep_alive': ['duration', D('查询上下文可设置的最长保留时间。')],
    'logger._root': ['log level', D('根日志级别。用 null 清除覆盖值。')],
    'logger.org.elasticsearch': ['log level', D('Elasticsearch 日志级别，调试日志可能包含业务信息。')],
  }
  const commonCat = {
    index: D('索引名称'),
    status: D('索引打开或关闭状态'),
    health: D('分片健康状态'),
    node: D('所在节点名称'),
    name: D('节点或资源名称'),
    ip: D('节点 IP 地址'),
    id: D('节点或资源标识'),
    shard: D('分片编号'),
    prirep: D('p 表示主分片，r 表示副本'),
    state: D('分片当前的分配状态'),
    docs: D('分片中的文档数'),
    store: D('分片占用的磁盘空间'),
    'heap.percent': D('JVM 堆内存使用百分比'),
    'ram.percent': D('系统内存使用百分比'),
    cpu: D('CPU 使用百分比'),
    'node.role': D('节点承担的角色缩写'),
    master: D('星号标识当前主节点'),
    'dataset.size': D('数据集总大小，包括远程存储'),
    'dense_vector.value_count': D('稠密向量值数量'),
    'sparse_vector.value_count': D('稀疏向量值数量'),
    'indexing.index_failed_due_to_version_conflict': D('版本冲突引起的写入失败数'),
    'mappings.total_count': D('映射字段总数'),
    'mappings.total_estimated_overhead_in_bytes': D('映射估算额外开销，单位字节'),
    'shard_stats.total_count': D('节点上的分片总数'),
  }
  function build(db, ver, dynamic, allowed, responses) {
    const [v, n] = ver.split('.').map(Number)
    const index = Object.create(null),
      cluster = Object.assign(Object.create(null), dynamic, clusterExtra)
    if (v >= 7) {
      cluster['indices.lifecycle.poll_interval'] = ['duration', D('ILM 检查索引状态的时间间隔。')]
      cluster['cluster.max_shards_per_node.frozen'] = ['integer', D('专用冻结节点的分片数量限制。')]
      if (v === 7 && n < 12) delete cluster['cluster.max_shards_per_node.frozen']
    }
    if (v === 6) delete cluster['cluster.max_shards_per_node']
    if (v >= 8) {
      cluster['cluster.routing.allocation.disk.watermark.flood_stage.frozen'] = [
        'string',
        D('冻结层洪泛水位。'),
      ]
      if (v > 8 || n >= 6)
        for (const k of ['low', 'high', 'flood_stage', 'flood_stage.frozen'])
          cluster['cluster.routing.allocation.disk.watermark.' + k + '.max_headroom'] = [
            'byte size',
            D('按百分比设置水位时要求保留的最大磁盘空间。'),
          ]
    }
    function walk(type, prefix, seen) {
      if (seen.has(type) || seen.size > 7) return
      const fields = db.graph[type]
      if (!fields) return
      const next = new Set(seen).add(type)
      for (const [key, [t, note]] of Object.entries(fields)) {
        if (
          !prefix &&
          /^(index\.|index$|settings$|creation_date|provided_name$|uuid$|version$|verified_before_close$|format$)/.test(
            key,
          )
        )
          continue
        const full = prefix + key
        if (
          !allowed(key, ver) ||
          !allowed('index.' + full, ver) ||
          (v < 8 && /^(time_series|mode$|routing_path)/.test(full))
        )
          continue
        if (
          v === 6 &&
          /^(hidden|final_pipeline|soft_deletes\.retention_lease|search.idle|top_metrics_max_size)/.test(
            full,
          )
        )
          continue
        if (v === 7 && n < 7 && /^(hidden|final_pipeline)/.test(full)) continue
        if (/^(routing\.allocation\.initial_recovery|routing\.allocation\.disk)/.test(full)) continue
        index[full] = [
          t,
          hints[full] ||
            note ||
            notes['index.' + full] ||
            notes[full] ||
            notes[key] ||
            D('索引设置 ') + full,
        ]
        if (!t.includes('Record<')) walk(t, full + '.', next)
      }
    }
    walk('IndicesIndexSettings', '', new Set())
    function add(k, type, note) {
      index[k] = [type, hints[k] || note || notes['index.' + k] || notes[k]]
    }
    for (const k of [
      'mapping.total_fields.limit',
      'mapping.nested_fields.limit',
      'mapping.nested_objects.limit',
      'mapping.depth.limit',
      'routing.allocation.total_shards_per_node',
    ])
      add(k, 'integer')
    add('routing.allocation.enable', 'string')
    add('routing.rebalance.enable', 'string')
    add('translog.sync_interval', 'duration')
    for (const key of [
      'analysis.analyzer',
      'analysis.tokenizer',
      'analysis.filter',
      'analysis.char_filter',
      'analysis.normalizer',
      'similarity',
    ])
      add(key, 'object')
    for (const op of [
      'indexing.slowlog.threshold.index',
      'search.slowlog.threshold.query',
      'search.slowlog.threshold.fetch',
    ]) {
      for (const level of ['warn', 'info', 'debug', 'trace'])
        add(
          op + '.' + level,
          'duration',
          (op.startsWith('indexing') ? D('写入') : op.endsWith('fetch') ? D('获取文档') : D('查询')) +
            D('阶段的 ') +
            level.toUpperCase() +
            D(' 慢日志耗时阈值，如 2s。-1 表示关闭。'),
        )
    }
    for (const mode of ['require', 'include', 'exclude'])
      for (const attr of [
        '_name',
        '_ip',
        '_host_ip',
        '_publish_ip',
        '_host',
        '_id',
        ...(v > 7 || (v === 7 && n >= 10) ? ['_tier'] : []),
      ]) {
        const k = 'routing.allocation.' + mode + '.' + attr
        const msg =
          { require: D('必须匹配全部条件'), include: D('匹配任一条件'), exclude: D('排除匹配节点') }[
            mode
          ] +
          D('，按节点 ') +
          attr +
          D(' 过滤分片分配。')
        add(k, 'string', msg)
        cluster['cluster.' + k] = ['string', msg]
      }
    if (v > 7 || (v === 7 && n >= 10)) add('routing.allocation.include._tier_preference', 'string')
    if (v === 6 && n < 6)
      for (const k of Object.keys(index)) if (k.startsWith('lifecycle')) delete index[k]
    for (const k of [
      'search.slowlog.source',
      'search.slowlog.reformat',
      'indexing_pressure',
      'indexing_pressure.memory',
      'indexing_pressure.memory.limit',
      'store.allow_mmap',
    ])
      delete index[k]
    if (v >= 8) {
      delete index['soft_deletes.enabled']
      delete index.check_on_startup
    }
    const extra = {
      'allocation.max_retries': ['integer', D('分片连续分配失败后停止自动重试的次数上限。')],
      'unassigned.node_left.delayed_timeout': [
        'duration',
        D('节点离开后延迟重新分配副本的时间，例如 1m。'),
      ],
      'requests.cache.enable': ['boolean', D('是否为该索引启用分片请求缓存。')],
      'query.default_field': ['string[]', D('未指定字段时查询的默认字段，可填写字段列表。')],
      'query.parse.allow_unmapped_fields': ['boolean', D('查询解析时是否允许未映射的字段。')],
      'write.wait_for_active_shards': [
        'string',
        D('写入前需要活跃的分片副本数，1 仅等待主分片，all 等待所有副本。'),
      ],
      'merge.scheduler.auto_throttle': ['boolean', D('根据段合并负载自动调整合并写入速度。')],
      'merge.policy.deletes_pct_allowed': ['float', D('段合并策略允许保留的删除文档百分比。')],
      'merge.policy.expunge_deletes_allowed': ['float', D('仅清理删除文档时，触发清理的删除比例阈值。')],
      'merge.policy.floor_segment': ['byte size', D('合并策略计算小段大小时采用的下限。')],
      'merge.policy.max_merge_at_once': ['integer', D('一次普通合并最多处理的索引段数。')],
      'merge.policy.max_merged_segment': ['byte size', D('普通合并生成的段大小目标上限。')],
      'merge.policy.segments_per_tier': ['double', D('每层允许的段数量，调低会加大合并压力。')],
      'translog.generation_threshold_size': ['byte size', D('创建下一代事务日志的大小阈值。')],
      'warmer.enabled': ['boolean', D('刷新时是否执行预热。')],
      'store.preload': ['string[]', D('打开索引时尝试预加载的文件扩展名列表。')],
      'fielddata.cache': ['string', D('字段数据的缓存策略。')],
      'percolator.map_unmapped_fields_as_text': [
        'boolean',
        D('注册反向查询时，是否将未映射字段按文本处理。'),
      ],
      'shard.check_on_startup': ['string', D('打开分片前是否校验索引，完整校验会增加启动耗时。')],
    }
    if (v >= 8) {
      extra['look_ahead_time'] = ['duration', D('时间序列数据流允许写入未来时间戳的窗口。')]
    }
    if (v >= 9 || (v === 8 && n >= 19)) {
      extra['mapping.ignore_above'] = [
        'integer',
        D('对适用的字符串字段设置索引级长度上限，超过时跳过索引。'),
      ]
      extra['mapping.synthetic_source_keep'] = ['string', D('重建源文档时保留的原始内容范围。')]
      for (const name of ['search', 'indexing'])
        extra[name + '.slowlog.include.user'] = ['boolean', D('慢日志是否记录发起请求的用户信息。')]
    }
    for (const [key, [type, note]] of Object.entries(extra)) add(key, type, note)
    const maps = new Map()
    function settings(api, stack) {
      if (!api) return null
      const clusterMode = api.id === 'cluster.put_settings'
      let path = stack.join('.')
      if (clusterMode) {
        if (!/^(persistent|transient)(\.|$)/.test(path)) return null
        path = stack.slice(1).join('.')
      } else if (api.id === 'indices.put_settings') path = path.replace(/^settings(?:\.|$)/, '')
      else if (
        [
          'indices.create',
          'indices.put_template',
          'indices.put_index_template',
          'cluster.put_component_template',
          'indices.simulate_template',
          'indices.put_data_stream_settings',
        ].includes(api.id) &&
        /^(template\.)?settings(\.|$)/.test(path)
      )
        path = path.replace(/^(template\.)?settings\.?/, '')
      else return null
      const cacheKey = String(clusterMode) + '/' + path
      if (maps.has(cacheKey)) return maps.get(cacheKey)
      const result = Object.create(null)
      const root = clusterMode ? cluster : index
      const prefix = clusterMode ? path : path.replace(/^index(?:\.|$)/, '')
      function put(key, t, note, full) {
        const overrides = {
          'write.wait_for_active_shards': ['1', 'all'],
          'fielddata.cache': ['node', 'none'],
          'mapping.synthetic_source_keep': ['none', 'arrays', 'all'],
          mode: [
            'standard',
            ...(v >= 9 || (v === 8 && n >= 5) ? ['time_series'] : []),
            ...(v >= 9 || (v === 8 && n >= 17) ? ['logsdb'] : []),
          ],
          'shard.check_on_startup': ['false', 'true', 'checksum'],
        }
        const values =
          overrides[full] ||
          enums[full] ||
          db.enums[t] ||
          (/^boolean\b|<boolean>/.test(t)
            ? ['true', 'false']
            : t === 'log level'
              ? ['TRACE', 'DEBUG', 'INFO', 'WARN', 'ERROR', 'OFF']
              : t.includes(' / ') && !t.includes('boolean')
                ? t.split(' / ')
                : [])
        const info = note || D('配置项 ') + full
        result[key] = [t, info, values]
      }
      for (const [full, [type, note]] of Object.entries(root)) {
        if (prefix && !full.startsWith(prefix + '.')) continue
        const key = prefix ? full.slice(prefix.length + 1) : full
        put(key, type, note, full)
        if (!clusterMode && !path) put('index.' + key, type, note, full)
      }
      if (!clusterMode && !path)
        put('index', 'object', D('索引配置分组，也可使用 index. 开头的完整键名。'), 'index')
      for (const key of Object.keys(result)) {
        const first = key.split('.')[0]
        if (!result[first])
          put(first, 'object', D('展开 ') + first + D(' 子设置，也可以直接补全点号路径。'), first)
      }
      if (!clusterMode) {
        const a = prefix.match(/^analysis\.(analyzer|tokenizer|filter|char_filter|normalizer)\.[^.]+$/)
        if (a) {
          const types = {
            analyzer: 'AnalysisAnalyzer',
            filter: 'AnalysisTokenFilter',
            tokenizer: 'AnalysisTokenizer',
            char_filter: 'AnalysisCharFilter',
            normalizer: 'AnalysisNormalizer',
          }
          const known = {
            analyzer: [
              'custom',
              'standard',
              'simple',
              'whitespace',
              'stop',
              'keyword',
              'pattern',
              'fingerprint',
            ],
            tokenizer: [
              'standard',
              'keyword',
              'whitespace',
              'pattern',
              'ngram',
              'edge_ngram',
              'path_hierarchy',
            ],
            filter: [
              'lowercase',
              'uppercase',
              'stop',
              'stemmer',
              'synonym',
              'synonym_graph',
              'ngram',
              'edge_ngram',
              'shingle',
              'asciifolding',
              'length',
            ],
            char_filter: ['html_strip', 'mapping', 'pattern_replace'],
            normalizer: ['custom'],
          }
          const fields = db.graph[types[a[1]]] || {}
          for (const [k, [t, note]] of Object.entries(fields)) put(k, t, note || notes[k], k)
          result.type = ['string', D('指定 ') + a[1] + D(' 的实现类型。'), known[a[1]]]
          if (a[1] === 'analyzer')
            result.tokenizer = [
              'string',
              D('切分文本的分词器名称，也可以引用自定义分词器。'),
              known.tokenizer,
            ]
          return result
        }
      }
      if (!Object.keys(result).length) return null
      maps.set(cacheKey, result)
      return result
    }
    const catCache = new Map()
    function columns(api) {
      if (!api || !api.id.startsWith('cat.') || api.id === 'cat.help') return []
      if (catCache.has(api)) return catCache.get(api)
      const fields = new Map(responses.entries(api).map((x) => [x.key, x.info]))
      const lookup = cat819[api.id] || []
      const exact = v === 8 && n === 19 && lookup.length > 0
      const result = [],
        used = new Set()
      for (const row of lookup) {
        const [key, ...aliases] = row.split(',')
        if (!exact && !fields.has(key)) continue
        const names = aliases.filter((k) => exact || fields.has(k))
        const label =
          (typeof module === 'undefined' && Documentation.en && fields.get(key)) ||
          (key === 'status' && api.id !== 'cat.indices' ? fields.get(key) : commonCat[key]) ||
          notes[key] ||
          fields.get(key) ||
          (key.startsWith('pri.') && commonCat[key.slice(4)]
            ? D('仅主分片 · ') + commonCat[key.slice(4)]
            : '')
        const info = label + (names.length ? D(' · 别名 ') + names.join(' / ') : '')
        for (const k of [key, ...names]) {
          if (used.has(k)) continue
          used.add(k)
          result.push({
            key: k,
            canonical: key,
            type: D('CAT 列'),
            info: k === key ? info : D('别名 → ') + key + ' · ' + label,
          })
        }
      }
      if (!exact)
        for (const [key, info] of fields)
          if (!used.has(key))
            result.push({ key, canonical: key, type: D('CAT 列'), info: commonCat[key] || info })
      catCache.set(api, result)
      return result
    }
    function url(api, entries, line, ch) {
      const start = line.indexOf('?') + 1,
        head = line.slice(start, ch),
        tail = line.slice(ch)
      if (!start || /\s/.test(head)) return null
      const part = head.split('&').pop(),
        equal = part.indexOf('=')
      if (equal < 0) {
        const used = line
          .slice(start)
          .split(/\s/)[0]
          .split('&')
          .filter((x, i) => i !== head.split('&').length - 1)
          .map((x) => x.split('=')[0])
        return {
          items: entries.filter((x) => !used.includes(x.key)),
          kind: 'param',
          partial: part,
          from: ch - part.length,
          to: ch + tail.match(/^[\w.]*/)[0].length,
        }
      }
      const name = part.slice(0, equal),
        field = entries.find((x) => x.key === name)
      if (!field) return null
      const typed = part
          .slice(equal + 1)
          .split(',')
          .pop(),
        from = ch - typed.length,
        to = ch + tail.match(/^[^,\s&]*/)[0].length
      const chosen = line
        .slice(ch - part.length + equal + 1, from)
        .split(',')
        .concat(line.slice(to).split(/[\s&]/)[0].split(','))
        .filter(Boolean)
      const cat = api.id.startsWith('cat.')
      let items = []
      if (cat && ['h', 's'].includes(name)) {
        const cols = columns(api)
        const canonical = (k) => {
          const col = cols.find((x) => x.key === k.split(':')[0])
          return col ? col.canonical : k
        }
        const used = chosen.map(canonical)
        items = cols.filter((x) => !used.includes(x.canonical))
        if (name === 's' && typed.includes(':')) {
          const col = typed.split(':')[0]
          items = items
            .filter((x) => x.key === col)
            .reduce(
              (a, x) =>
                a.concat(
                  ['asc', 'desc'].map((dir) => ({
                    ...x,
                    key: col + ':' + dir,
                    info: (dir === 'asc' ? D('升序') : D('降序')) + ' · ' + x.info,
                  })),
                ),
              [],
            )
        }
      } else if (name === 'filter_path') {
        const prefix = typed.slice(0, typed.lastIndexOf('.') + 1)
        const path = prefix.split('.').filter(Boolean)
        const target = responses.resolve(api, path)
        const fields = path.length
          ? target.type
            ? responses.entries(api, path, target.type)
            : []
          : responses.entries(api)
        items = fields.map((x) => ({ ...x, key: prefix + x.key }))
      } else {
        const choices = {
          bytes: db.enums.Bytes || ['b', 'kb', 'mb', 'gb', 'tb', 'pb'],
          time: db.enums.TimeUnit || ['nanos', 'micros', 'ms', 's', 'm', 'h', 'd'],
          health: ['green', 'yellow', 'red'],
          wait_for_status: ['green', 'yellow', 'red'],
          refresh: ['true', 'false', 'wait_for'],
          expand_wildcards: [
            'open',
            'closed',
            'all',
            'none',
            ...(v > 7 || (v === 7 && n >= 7) ? ['hidden'] : []),
          ],
          level:
            api.id === 'nodes.stats'
              ? ['node', 'indices', 'shards']
              : api.id === 'cluster.health' || api.id === 'indices.stats'
                ? ['cluster', 'indices', 'shards']
                : undefined,
          search_type: ['query_then_fetch', 'dfs_query_then_fetch'],
          op_type: ['index', 'create'],
          conflicts: ['abort', 'proceed'],
          timeout: ['5s', '30s', '1m'],
          master_timeout: ['30s', '1m'],
          wait_for_active_shards: ['1', 'all'],
        }
        if (cat) choices.format = ['json', 'txt', 'yaml', 'cbor', 'smile']
        const values =
          choices[name] ||
          (field.values.length
            ? field.values
            : /boolean/i.test(field.type) ||
                [
                  'v',
                  'pretty',
                  'help',
                  'human',
                  'error_trace',
                  'pri',
                  'local',
                  'flat_settings',
                  'include_defaults',
                  'ignore_unavailable',
                  'allow_no_indices',
                  'wait_for_completion',
                ].includes(name)
              ? ['true', 'false']
              : [])
        items = values.map((key) => ({ key, info: field.info, type: field.type }))
      }
      return {
        kind: 'urlValue',
        from,
        to,
        partial: typed,
        items: items
          .filter((x) => !chosen.includes(x.key))
          .map((item) => ({ ...item, sample: '?' + name + '=' + item.key })),
      }
    }
    function valueOptions(stack, key, type) {
      if (['properties', 'fields', 'runtime'].includes(stack[stack.length - 2]) && key === 'type') {
        if (stack[stack.length - 2] === 'runtime')
          return (
            db.enums.MappingRuntimeFieldType || ['keyword', 'long', 'double', 'date', 'boolean', 'ip']
          )
        const fields = db.enums.MappingFieldType || [
          'text',
          'keyword',
          'long',
          'double',
          'integer',
          'boolean',
          'date',
          'object',
          'nested',
        ]
        return fields.filter(
          (x) =>
            x !== 'none' &&
            allowed(x, ver) &&
            !(
              v === 6 &&
              [
                'date_nanos',
                'search_as_you_type',
                'rank_feature',
                'rank_features',
                'flattened',
                'shape',
                'histogram',
                'constant_keyword',
                'aggregate_metric_double',
              ].includes(x)
            ) &&
            !(x === 'semantic_text' && v === 8 && n < 15),
        )
      }
      if (['analyzer', 'search_analyzer', 'search_quote_analyzer'].includes(key))
        return [
          'standard',
          'simple',
          'whitespace',
          'keyword',
          'stop',
          'pattern',
          'fingerprint',
          'english',
          'cjk',
        ]
      if (key === 'dynamic')
        return ['true', 'false', 'strict', ...(v > 7 || (v === 7 && n >= 11) ? ['runtime'] : [])]
      if (key === 'similarity' && type === 'string') return ['BM25', 'boolean']
      if (type.includes('boolean') && !type.includes('[]') && !type.includes('Record<'))
        return ['true', 'false']
      return db.enums[type] || []
    }
    function settingsPath(method, prefix) {
      const m = prefix.match(/^(\/?(?:[^/]+\/)?_settings\/)([^?]*)$/)
      if (method !== 'GET' || !m) return null
      const names = m[2].split(','),
        partial = names.pop()
      const prefixPath = m[1] + (names.length ? names.join(',') + ',' : '')
      return Object.entries(index)
        .filter(([key]) => ('index.' + key).startsWith(partial) && !names.includes('index.' + key))
        .map(([key, [type, info]]) => ({ key: prefixPath + 'index.' + key, type, info }))
    }
    return { settings, columns, url, index, cluster, hints, valueOptions, settingsPath }
  }
  return { build }
}
let Completion = makeCompletion()
if (typeof module !== 'undefined') module.exports = Completion
