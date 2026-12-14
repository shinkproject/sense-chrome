'use strict'
// Local examples. Keep request bodies, parameter help and response examples together.
const Guide = (function () {
  const range = { price: { gte: 100, lt: 500 } }
  const query = { match_all: {} }
  const tips = {
    analyzer: '指定分词器，例如 standard。',
    text: '待分析的一段文本或字符串数组。',
    match_none: '不命中任何文档。',
    'script.source': '脚本正文。示例将操作设为 noop，不进行写入。',
    index: '索引配置，内部填写要调整的设置。',
    source: '必填。定义要读取的文档。源索引必须启用 _source。',
    'source.index': '必填。替换成源索引、别名或索引列表。',
    'source.size': '每批读取的文档数，默认 1000。不同于总量限制 max_docs。',
    'source.query': '只复制匹配的文档。match_all 匹配全部，可改为 range 或 bool。',
    'source._source': '可选。只复制列出的字段，默认复制完整源文档。',
    dest: '必填。目标索引应提前配置映射及分片，重建不会复制这些设置。',
    'dest.index': '必填。目标索引不能与源索引相同。',
    'dest.op_type': 'create 只新增，遇到同 ID 会冲突。index 允许覆盖已有文档。',
    'dest.pipeline': '目标端写入前执行的 ingest pipeline 名称。',
    'dest.version_type': 'internal 使用内部版本；external 按源文档版本判断是否更新。',
    conflicts: 'abort 遇到版本冲突时停止。proceed 记录冲突并继续。',
    max_docs: '限制处理的文档总数。模板设为 100 方便试跑，完整迁移时按需调整或删除。',

    refresh: 'URL 参数。true 在操作完成后刷新受影响的分片。',
    wait_for_completion: 'URL 参数。false 异步执行并返回 task，使用 GET /_tasks/任务ID 查看进度。',
    requests_per_second: 'URL 参数。限制写入速率，-1 表示不限速。',
    slices: 'URL 参数。并行切片数量，可使用 auto。',
    query: '查询条件。match_all 匹配所有文档，也可以使用 bool 或 range。',
    match_all: '匹配所有文档。空对象是有效参数。',
    range: '字段名是第一级键。数值用数字，日期用字符串。gte 和 lte 包含端点，gt 和 lt 不包含。',
    price: '示例字段。替换成映射中的数值字段，如日期字段则改用日期字符串。',
    gte: '大于或等于下界，包含该值。',
    gt: '严格大于下界，不含该值。',
    lte: '小于或等于上界，包含该值。',
    lt: '严格小于上界，不含该值。',
    from: '从第几条开始返回，起始位置为 0。',
    size: '最多返回的命中条数。设为 0 时只看统计。',
    _source: '返回原始文档，可指定字段数组或 false。',
    filter: '只筛选，不参与相关性评分。',
    must: '必须命中，参与评分。',
    should: '可选条件，可结合 minimum_should_match 设置命中数量。',
    must_not: '排除匹配的文档。',
    settings: '索引级配置。',
    number_of_shards: '主分片数量，创建后不能直接调整。',
    number_of_replicas: '每个主分片的副本数，单节点试用可设 0。',
    mappings: '定义字段及其类型。',
    properties: '字段名及映射配置。',
    type: '字段的数据类型。',
    aggs: '自定义聚合名作为键，值为聚合定义。',
    field: '改为可聚合的字段。',
    terms: '按字段值分桶。',
    doc: '只更新指定字段，未指定的字段保留。',
    script: '按文档执行的脚本。',
    lang: '脚本语言。',
    match: '全文匹配，按字段的分析器分词。',
    term: '精确值匹配，字符串通常使用 keyword 字段。',
  }
  const result = {
    tokens: '分析得到的词项列表。',
    token: '当前词项。',
    position: '词项在词流中的位置。',
    valid: '查询结构是否合法。',
    took: '服务端处理耗时，单位毫秒。',
    timed_out: '是否发生超时。true 时需检查结果是否完整。',
    total: '处理的文档总数。',
    created: '新建的文档数。',
    updated: '更新的文档数。',
    deleted: '删除的文档数。',
    batches: '读取和写入的批次数。',
    version_conflicts: '发生版本冲突的文档数。',
    noops: '脚本决定跳过的文档数。',
    retries: '自动重试次数，bulk 为写入，search 为读取。',
    bulk: '批量写入重试次数。',
    search: '查询重试次数。',
    failures: '失败详情。非空时检查 index、id、status 和 cause。',
    task: '异步任务 ID。使用 GET /_tasks/任务ID 查询。',
    throttled_millis: '因限速而等待的毫秒数。',
    requests_per_second: '操作采用的限速值，-1 表示不限速。',
    throttled_until_millis: '距下一批次还需等待的毫秒数。',
    hits: '搜索命中信息。内层 hits 数组包含当前页文档。',
    'hits.total': '匹配总数。ES 6 通常返回数字，7+ 默认返回 value 和 relation。',
    value: '总数值。',
    relation: 'eq 表示精确值，gte 表示至少为该值。',
    _index: '命中文档所属索引。',
    _id: '文档标识。',
    _source: '返回的源文档字段。',
    _score: '相关性评分，不计算时可为 null。',
    _shards: '参与请求的分片统计。',
    successful: '成功的分片数量。',
    failed: '失败的分片数量，非零时检查 failures。',
    skipped: '跳过的分片数。',
    aggregations: '各个具名聚合的结果。',
    buckets: '按条件分组后的桶列表。',
    doc_count: '当前桶中的文档数量。',
    key: '当前桶的键。',
    count: '匹配的文档数量。',
    error: '服务端错误，查看 type、reason 和 root_cause。',
    reason: '服务端对错误原因的说明。',
    status: '请求状态或集群健康状态，具体含义取决于接口。',
    columns: '每列的名称和数据类型。',
    values: '每行按 columns 的顺序排列。',
    acknowledged: '集群是否已确认本次操作。',
    result: '文档操作结果，例如 created 或 updated。',
    _version: '文档当前版本。',
    _seq_no: '分片内本次操作的序列号。',
    _primary_term: '执行本次操作的主分片任期。',
    cluster_name: '集群名称。',
    number_of_nodes: '当前集群的节点总数。',
    number: '服务端版本号。',
    name: '节点或列的名称。',
  }
  const guides = {
    'indices.analyze': {
      title: 'POST /_analyze',
      intro: '指定分析器查看文本的分词结果。',
      body: { analyzer: 'standard', text: '中文 Elasticsearch' },
      response: { tokens: [{ token: 'elasticsearch', position: 0 }] },
    },
    'indices.validate_query': {
      title: 'POST /products/_validate/query',
      intro: '校验查询结构，不返回命中文档。',
      body: { query },
      response: { valid: true },
    },
    update_by_query: {
      title: 'POST /products/_update_by_query',
      intro: '批量更新。示例使用 match_none，不命中任何文档。更改筛选条件前请先用搜索验证。',
      body: { query: { match_none: {} }, script: { lang: 'painless', source: 'ctx.op = "noop"' } },
      response: { took: 2, total: 0, updated: 0, failures: [] },
    },
    delete_by_query: {
      title: 'POST /products/_delete_by_query',
      intro: '批量删除。示例使用 match_none，不命中任何文档。请先用搜索确认条件。',
      body: { query: { match_none: {} } },
      response: { took: 2, total: 0, deleted: 0, failures: [] },
    },

    reindex: {
      title: 'POST /_reindex',
      intro:
        '将文档复制到另一个索引。先准备目标映射。URL 可加 ?refresh=true&wait_for_completion=false&requests_per_second=100&slices=1，异步模式返回 task。',
      body: {
        source: { index: 'source-index', size: 1000, query },
        dest: { index: 'target-index', op_type: 'create' },
        conflicts: 'abort',
        max_docs: 100,
      },
      response: {
        took: 38,
        timed_out: false,
        total: 2,
        created: 2,
        updated: 0,
        deleted: 0,
        batches: 1,
        version_conflicts: 0,
        noops: 0,
        retries: { bulk: 0, search: 0 },
        failures: [],
      },
    },
    search: {
      title: 'GET /products/_search',
      intro: '从匹配结果中取一页。下例使用 match_all，按价格筛选请查看 range。',
      body: { from: 0, size: 10, query, _source: true },
      response: {
        took: 3,
        timed_out: false,
        _shards: { total: 1, successful: 1, failed: 0 },
        hits: {
          total: { value: 1, relation: 'eq' },
          hits: [{ _index: 'products', _id: '1', _source: { price: 180 } }],
        },
      },
    },
    range: {
      title: 'range',
      intro:
        '数值区间 [100, 500)。日期可用 {"range":{"@timestamp":{"gte":"now-7d/d","lt":"now"}}}。不要同时给同一边界指定 gt 和 gte。',
      body: { query: { range } },
      response: { hits: { hits: [{ _source: { price: 180 } }] } },
    },
    count: {
      title: 'GET /products/_count',
      intro: '只统计符合条件的文档。',
      body: { query },
      response: { count: 1, _shards: { total: 1, successful: 1, failed: 0 } },
    },
    'indices.create': {
      title: 'PUT /products',
      intro: '示例为单节点索引设置，生产集群请按实际冗余要求配置副本。',
      body: {
        settings: { number_of_shards: 1, number_of_replicas: 0 },
        mappings: { properties: { price: { type: 'double' } } },
      },
      response: { acknowledged: true },
    },
    'indices.put_settings': {
      title: 'PUT /products/_settings',
      intro: '修改可动态更新的设置。',
      body: { index: { number_of_replicas: 1 } },
      response: { acknowledged: true },
    },
    'indices.put_mapping': {
      title: 'PUT /products/_mapping',
      intro: '新增字段映射。',
      body: { properties: { price: { type: 'double' } } },
      response: { acknowledged: true },
    },
    'esql.query': {
      title: 'POST /_query',
      intro: '在 REST 模式提交 ES|QL。',
      body: { query: 'ROW n = 1 | LIMIT 1' },
      response: { columns: [{ name: 'n', type: 'integer' }], values: [[1]] },
    },
    update: {
      title: 'POST /products/_update/1',
      intro: '按 ID 局部更新文档。',
      body: { doc: { price: 180 } },
      response: { _id: '1', result: 'updated' },
    },
  }
  function help(key, path = [], out = false) {
    const dict = out ? result : tips
    const name = path.concat(key).join('.')
    return Object.prototype.hasOwnProperty.call(dict, name)
      ? dict[name]
      : Object.prototype.hasOwnProperty.call(dict, key)
        ? dict[key]
        : ''
  }
  function annotated(body, out = false, base = []) {
    const stack = base.slice()
    return JSON.stringify(body, null, 2)
      .split('\n')
      .map((line) => {
        const key = line.match(/^\s*"([^"]+)":/)
        if (/^\s*[}\]]/.test(line) && stack.length > base.length) stack.pop()
        if (!key) return line
        const hint =
          !out && key[1] === 'size' && !stack.length && body.dest
            ? 'ES 6 限制复制文档总数，完整迁移时按需删除。'
            : help(key[1], stack, out)
        if (/[{\[]$/.test(line)) stack.push(key[1])
        return hint ? line + ' // ' + hint : line
      })
      .join('\n')
  }
  function guide(id, version) {
    const g = Object.prototype.hasOwnProperty.call(guides, id) && guides[id]
    if (!g || (id === 'esql.query' && !Sense.esql(version))) return null
    const copy = JSON.parse(JSON.stringify(g))
    if (version[0] === '6') {
      if (id === 'reindex') {
        copy.body.size = copy.body.max_docs
        delete copy.body.max_docs
      }
      if (id === 'indices.create') copy.body.mappings = { _doc: copy.body.mappings }
      if (id === 'indices.put_mapping') copy.title = 'PUT /products/_mapping/_doc'
      if (id === 'update') copy.title = 'POST /products/_doc/1/_update'
      if (id === 'search') copy.response.hits.total = 1
    }
    return copy
  }
  function template(id, stack, version, entries = []) {
    const key = stack[stack.length - 1]
    if (!stack.length) {
      const g = guide(id, version)
      if (g) {
        let body = annotated(g.body)
        if (id === 'reindex') {
          body = body
            .replace('{\n', '{\n  // URL 参数放在请求行，例如 ?refresh=true&wait_for_completion=false\n')
            .replace(
              '    "query":',
              '    // "_source": ["title", "price"], // 可选。只复制指定字段\n    "query":',
            )
            .replace(
              '    "op_type":',
              '    // "pipeline": "my-pipeline", // 可选。写入前执行管道\n    "op_type":',
            )
        }
        return body
      }
      if (!entries.length) return ''
      const lines = entries.slice(0, 10).map((item) => {
        const sample = example(item, version)
        const hint = item.info.replace(/\s+/g, ' ').slice(0, 90)
        return (
          '  // ' +
          JSON.stringify(item.key) +
          ': ' +
          JSON.stringify(sample ? sample[item.key] : {}) +
          '  // ' +
          hint
        )
      })
      return ['{', '  // 可选参数示意。移除行首注释后，按需调整示例值和逗号。', ...lines, '}'].join('\n')
    }
    const examples = {
      query,
      range,
      bool: { must: [], filter: [], should: [], must_not: [] },
      match: { title: '关键词' },
      term: { 'status.keyword': 'active' },
      aggs: { by_status: { terms: { field: 'status.keyword', size: 10 } } },
      aggregations: { by_status: { terms: { field: 'status.keyword', size: 10 } } },
    }
    if (id === 'reindex' && stack.length === 1 && (key === 'source' || key === 'dest'))
      return annotated(guides.reindex.body[key], false, stack)
    if (stack[stack.length - 2] === 'range') return annotated(range.price, false, stack)
    if (
      Object.prototype.hasOwnProperty.call(examples, key) &&
      entries.some(
        (x) =>
          x.key === key &&
          /Query|Aggregation|Record/.test(x.type) &&
          (key !== 'range' || !x.type.includes('Aggregation')),
      )
    )
      return annotated(examples[key], false, stack)
    return ''
  }
  function example(item, version, output = false) {
    const key = item.key
    const g = guide(key, version)
    if (g && !output && key !== 'range') return g.body
    if (output) {
      for (const row of Object.values(guides))
        if (Object.prototype.hasOwnProperty.call(row.response, key)) return { [key]: row.response[key] }
    }
    const special = {
      source: guides.reindex.body.source,
      dest: guides.reindex.body.dest,
      query,
      range,
      match: { title: '关键词' },
      bool: { filter: [{ range }] },
      aggs: { by_status: { terms: { field: 'status.keyword' } } },
      sort: [{ price: 'asc' }],
      _source: ['title', 'price'],
      gte: 100,
      lt: 500,
      lte: 500,
      gt: 100,
      from: 0,
      size: 10,
      conflicts: 'abort',
      op_type: 'create',
      max_docs: 100,
      settings: guides['indices.create'].body.settings,
    }
    if (Object.prototype.hasOwnProperty.call(special, key)) return { [key]: special[key] }
    const type = item.type || ''
    const val = (item.values || [])[0]
    if (type === 'ES|QL' || key.startsWith('/')) return null
    return {
      [key]: /boolean/.test(type)
        ? true
        : val !== undefined
          ? val
          : /integer|long|float|double|number/i.test(type)
            ? 1
            : /\[\]|Array</.test(type)
              ? []
              : /string|Field|IndexName|Indices|Duration/i.test(type)
                ? '示例值'
                : {},
    }
  }
  return { help, guide, template, example, annotated, ids: Object.keys(guides) }
})()
if (typeof module !== 'undefined') module.exports = Guide
