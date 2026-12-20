'use strict'
function makeResponseHelp() {
  const D = typeof module === 'undefined' ? Documentation.text : (s) => s
  const notes =
    typeof module !== 'undefined' ? require('./response-fields') : Documentation.fields(ResponseFields)
  const guide = typeof module !== 'undefined' ? require('./guide') : Guide
  const health = {
    status: D(
      '当前范围内最差的分片健康状态。green 表示主分片和副本全部活跃，yellow 表示主分片活跃但有副本未就绪，red 表示有主分片不可用。',
    ),
    timed_out: D(
      '等待请求指定的健康条件是否超时。true 表示在超时前未满足条件，false 不等同于集群一定为绿色。',
    ),
    indices: D('按索引名展开的健康统计，使用 level=indices 或 level=shards 查看。'),
    shards: D('按分片编号展开的健康统计，使用 level=shards 查看。'),
  }
  const own = (o, k) => (o && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined)
  function catalog(db, delta) {
    const models = db.responseModels || {}
    const output = (api) =>
      (api && (own(delta && delta.outputs, api.req) || own(db.outputs, api.req))) || {}
    function children(type) {
      const map = Object.create(null)
      for (const name of type.match(/\b[A-Z]\w*/g) || []) Object.assign(map, own(models, name))
      return map
    }
    function resolve(api, path) {
      let fields = output(api),
        type = '',
        note = '',
        dynamic = false
      for (const key of path) {
        if (dynamic) {
          dynamic = false
          continue
        }
        const entry = own(fields, key)
        if (!entry) return {}
        ;[type, note] = entry
        dynamic = /\b(?:Record|Map)</.test(type)
        fields = children(type)
      }
      if (!note && api && path.length === 1) note = own(own(db.responseNotes, api.req), path[0])
      return { type, note, dynamic }
    }
    function explain(api, path, decl, failed = false) {
      const key = path[path.length - 1],
        parent = path[path.length - 2],
        id = (api && api.id) || ''
      const parents = path.slice(0, -1)
      const field = decl || resolve(api, path)
      const text = own(notes, key)
      if (parents.includes('_source') || parents.includes('fields') || parents.includes('highlight')) {
        const container = parents.includes('_source')
          ? D('源文档')
          : parents.includes('highlight')
            ? D('高亮片段')
            : D('提取结果')
        return (
          container +
          D('中的业务字段「') +
          key +
          D('」。字段路径为 ') +
          path.join('.') +
          D('，业务含义由写入方定义。')
        )
      }
      if (
        failed ||
        parents.includes('error') ||
        parents.includes('root_cause') ||
        parents.includes('caused_by')
      ) {
        if (key === 'status')
          return D('此次请求失败的 HTTP 状态码，结合 error.type 和 reason 判断原因。')
        if (key === 'type') return D('Elasticsearch 抛出的异常类别，用于区分参数、权限、索引等错误。')
        if (key === 'index') return D('发生错误的索引名称。')
        if (text) return text
      }
      if (id === 'cluster.health') {
        if (parent === 'indices') return D('索引「') + key + D('」的健康状态及其主分片和副本分配统计。')
        if (parent === 'shards')
          return D('编号为 ') + key + D(' 的分片组，包含该主分片与所有副本的状态。')
        if (own(health, key)) return health[key]
      }
      if (parent === 'aggregations' || parent === 'aggs')
        return D('请求中名为「') + key + D('」的聚合结果，子字段由所用的聚合算法决定。')
      if (parent === 'nodes') return D('节点标识「') + key + D('」对应的节点信息及本次查询的指标。')
      if (parent === 'indices') return D('索引「') + key + D('」对应的配置或统计结果。')
      if (parent === 'properties') return D('映射字段「') + key + D('」的类型及索引参数。')
      if (parent === 'buckets' && key === 'key') return D('用于区分当前分组的桶键。')
      if (parent === '_shards' && key === 'total')
        return D('本次请求涉及的分片总数，包含成功、跳过或失败的分片。')
      if (parent === '_nodes' && key === 'total') return D('本次操作涉及的节点总数。')
      if (parent === '_nodes' && ['successful', 'failed'].includes(key))
        return key === 'failed' ? D('执行失败的节点数。') : D('成功响应的节点数。')
      if (
        parent === '_clusters' &&
        ['total', 'successful', 'failed', 'skipped', 'running', 'partial'].includes(key)
      )
        return (
          {
            total: D('参与查询'),
            successful: D('成功响应'),
            failed: D('执行失败'),
            skipped: D('被跳过'),
            running: D('仍在查询'),
            partial: D('仅返回部分结果'),
          }[key] + D('的集群数。')
        )
      if (parent === 'hits' && key === 'total')
        return D(
          '匹配查询的文档总数，不是当前页条数。对象形式中 value 表示数量，relation 表示统计精度。',
        )
      if (key === 'value' && parent === 'total')
        return D('命中文档数量。relation 为 gte 时这是下限，为 eq 时是精确值。')
      if (key === 'value' && parents.includes('aggregations'))
        return D('当前聚合计算得到的指标值，计算方式由请求中对应的聚合定义决定。')
      if (key === 'value_as_string') return D('按聚合的 format 参数格式化后的指标值。')
      if (key === 'status' && parents.includes('items'))
        return D('这项批量操作的 HTTP 状态码，外层请求成功时单项仍可能失败。')
      if (id === 'cat.indices' && key === 'status')
        return D('索引的打开或关闭状态，open 可访问，close 已关闭。')
      if (
        id.startsWith('cat.') &&
        field.note &&
        !['docs.count', 'docs.deleted', 'store.size', 'pri.store.size', 'health'].includes(key)
      )
        return field.note
      if (id === 'info' && key === 'name') return D('响应本次请求的 Elasticsearch 节点名称。')
      if (id === 'info' && key === 'version') return D('当前节点的软件版本、构建信息和兼容范围。')
      if (parent === 'columns' && key === 'type')
        return D('本列的数据类型，决定如何读取 values 中相同列位置的值。')
      if (parent === 'columns' && key === 'name')
        return D('结果列名，按 columns 顺序对应 values 中的各列。')
      if (parent === 'thread_pool' || parents.includes('thread_pool')) {
        if (key === 'completed') return D('线程池累计执行完成的任务数。')
        if (key === 'active') return D('线程池中正在执行任务的线程数。')
      }
      if (parents.includes('jvm') && key === 'version') return D('节点使用的 Java 虚拟机版本。')
      if (parents.includes('nodes') && key === 'roles') return notes.roles_node
      if (parent === 'version' && key === 'number') return D('当前响应节点的 Elasticsearch 版本号。')
      if (typeof module === 'undefined' && Documentation.en && field.note && id !== 'cluster.health')
        return field.note
      if (field.dynamic && !text && !field.note)
        return D('按名称或标识符分组的结果。展开后，每个键对应一个 ') + field.type + D(' 条目。')
      if (
        text &&
        (!field.note ||
          id === 'cluster.health' ||
          id === 'info' ||
          path.length > 1 ||
          ![
            'index',
            'type',
            'state',
            'settings',
            'version',
            'size',
            'count',
            'profile',
            'data',
            'roles',
            'errors',
            'status',
            'query',
            'name',
            'fields',
          ].includes(key))
      )
        return text
      if (field.note) return field.note
      const basic = guide.help(key, parents, true)
      if (basic) return basic
      return ''
    }
    function entries(api, path = [], type) {
      const fields = type ? children(type) : output(api)
      return Object.entries(fields).map(([key, [t, n]]) => {
        const note = n || (!type && own(own(db.responseNotes, api.req), key))
        return {
          key,
          type: t,
          info: explain(api, path.concat(key), { type: t, note }),
          output: true,
          path: path.concat(key),
          api,
        }
      })
    }
    return { explain, entries, resolve }
  }
  // Sense.pretty places each property on its own line. Store one parent index per line.
  function index(view) {
    const parent = new Int32Array(view.lineCount()),
      stack = []
    for (let i = 0; i < parent.length; i++) {
      const line = view.getLine(i).trim()
      if (/^[}\]]/.test(line)) stack.pop()
      parent[i] = stack.length ? stack[stack.length - 1] : -1
      if (/[\[{]$/.test(line)) stack.push(i)
    }
    return (row) => {
      const path = []
      while (row >= 0 && row < parent.length) {
        const m = view.getLine(row).match(/^\s*("(?:[^"\\]|\\.)*")\s*:/)
        if (m) path.push(JSON.parse(m[1]))
        row = parent[row]
      }
      return path.reverse()
    }
  }
  return { catalog, index }
}
let ResponseHelp = makeResponseHelp()
if (typeof module !== 'undefined') module.exports = ResponseHelp
