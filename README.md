# Sense · 离线 Elasticsearch 工作台

**0.2.0-beta.3** 面向内网和隔离网络的 Chrome 扩展。适用于 Elasticsearch 6.x 至 9.x 的 REST 调试、搜索、聚合、ES|QL 和结果导出。基于 [StephaneBour/sense-chrome](https://github.com/StephaneBour/sense-chrome) 和 elastic/sense，由社区独立维护。

请先阅读[预发布说明及验收记录](BETA.md)。此版本用于测试，建议先使用只读账号。

## 语句执行与回看

请求行右侧的 ▶ 只执行这一块，转动时可点按取消。执行完成后显示本地完成时间 `HH:mm:ss.SSS`，右侧另列 HTTP 状态和毫秒耗时。点击带时间的图标可回看成功或错误响应，不产生网络请求。点击结果工具栏的行号定位到原语句。需要真正重发时用运行按钮或 Ctrl+Enter。

修改请求行或正文后，旧结果隐藏。用 Ctrl+Z 撤销至执行时的原文，或点回退箭头一次恢复整块。重新提交会立即淘汰该块旧结果，之后即使取消或失败，也无法撤销找回旧响应。REST 按请求块区分，ES|QL 按整个编辑区区分。

缓存仅在当前页面内存，按连接及编辑模式隔离。各区合计最多 40 条、约 3200 万 UTF-16 码元，按最近查看淘汰，单条超限时只保留这一条。关闭页面、编辑或删除连接会丢弃相应缓存。“清缓存”清除当前连接和模式的缓存，历史与收藏单独管理。

## 版本提示

离线手册按大版本切换。小版本一致指主、次版本与客户端快照一致，不保证补丁、权限和插件相同。手册搜 `retriever`、`runtime_mappings` 或 `/_query`，可见当前收录情况和同大版本的差异。展开命令下的“小版本差异”查看路径、URL 参数和请求体字段。版本范围仅表示本地参考的收录情况。没有匹配快照时会标出实际使用的版本。补全列表以当前参考为准，未核对小版本的 ES|QL 扩展命令仅供手册检索。

重点核对了[映射类型](https://www.elastic.co/docs/manage-data/data-store/mapping/removal-of-mapping-types)、[7.11 运行时字段](https://www.elastic.co/blog/introducing-elasticsearch-runtime-fields)、[8.0 日期直方图](https://www.elastic.co/guide/en/elasticsearch/reference/8.19/migrating-8.0.html)、[8.11 ES|QL](https://www.elastic.co/docs/api/elasticsearch/v8/operation/operation-esql-query)、[8.14 检索器](https://www.elastic.co/blog/whats-new-elasticsearch-platform-8-14-0/) 与 [9.0 范围边界](https://www.elastic.co/guide/en/elastic-stack/9.0/release-notes-elasticsearch-9.0.0.html)。这些链接供维护者追溯，扩展运行时不会请求它们。

## 选择安装包

| 浏览器 | 文件 | 说明 |
| --- | --- | --- |
| Chrome 79 至 108 | `sense-0.2.0-beta.3-mv2.zip` | 旧版扩展接口，仅在允许 MV2 的旧环境中使用 |
| Chrome 109 及更新版 | `sense-0.2.0-beta.3-mv3.zip` | 包括 Win7 常用的 Chrome 109。新版 Chrome 已移除 MV2 |

1. 在联网的准备机上取得 ZIP 和 SHA256SUMS。Windows 可用 `Get-FileHash 文件名.zip -Algorithm SHA256` 比对。
2. 将对应 ZIP 拷到目标机并解压到固定目录。不要同时启用两个版本。
3. 在 `chrome://extensions/` 开启开发者模式，点击“加载已解压的扩展程序”，选择直接包含 manifest.json 的目录。点击扩展图标打开工作台。
4. 点“连接设置”，填写端点和认证方式，保存后点“检测版本”。若只需查语法，可以直接选离线参考版本。

升级前请自行备份旧版收藏。扩展存储依赖扩展 ID，移动目录可能导致 ID 变化。新版不会自动导入旧版历史、密码或收藏。旧版 PHP、elasticdump 和 cURL 复制菜单尚未迁移。

## 使用工作台

每个 REST 请求独占一行方法和相对路径，正文另起一行。可以放多个请求，光标所在请求会单独执行。含正文的 GET 经 POST 发送。Bulk 和 msearch 按 NDJSON 发送，每行一个完整 JSON 对象。支持行首或行尾双斜线注释，字符串中的双斜线原样保留。

```http
GET /_cluster/health

GET /products/_search
{
  // 只需要前 5 条
  "size": 5,
  "query": {
    "bool": {
      "must": [{ "match": { "title": "无线耳机" } }],
      "filter": [{ "range": { "price": { "lte": 500 } } }]
    }
  }
}
```

- **Ctrl / Cmd + Enter** 执行，运行中再次点击可取消浏览器请求。取消不保证服务端任务终止。
- **F2** 或“补全”打开候选列表，方向键选择，Enter 或 Tab 接受，Esc 关闭。按钮旁可以改键或关闭手动快捷键，选项保存在本机。
- 在请求行下输入 `{}` 或在空括号中按 Enter，自动填入带中文注释的常用参数。已有空对象可点“填模板”。Ctrl + Z 撤回展开。不会自动执行请求。模板只用于 REST，批量 NDJSON 不自动填充。部分接口只给出注释中的参数结构，需自行调整类型、逗号和取值。
- **折叠** 点击请求区或 JSON 响应区行号旁的三角。请求区也可以按 Alt + L。小型 JSON 响应默认显示可折叠结构，较大响应优先保留分页原文。悬停响应字段可查看常用字段的解释。
- 在离线手册搜索 `_reindex`、`range`，查看请求和响应示例。示例仅说明结构，不代表当前集群中的数据。重建前替换 source.index、dest.index，核对目标映射、op_type 和数量限制。
- **Ctrl / Cmd + I** 格式化当前 JSON。NDJSON 保持原换行。
- **离线手册** 可搜索路径、字段名、类型和说明。移动光标或悬停查看下方说明，点击“＋ 注释”插入说明。输入 `// qu` 后可补全注释。
- **历史与收藏** 按集群浏览。每个连接临时保留最近 20 个不超过 32,768 字符的请求。收藏会把编辑区内容保存在本机，不要收藏敏感请求。
- **ES|QL** 适用于提供该接口的 ES 8.11+ 和 9.x。在独立编辑区直接输入语句，插件以 POST /_query 提交。例如以下查询无需预建索引。

```esql
ROW city = "上海", amount = 12.5
| EVAL total = amount * 2
| KEEP city, total
```

原文视图显示解码后的响应，不用 JavaScript 浮点数重写 JSON。JSON 视图保留数字词法。表格支持搜索 hits 的 _source 或 fields、ES|QL 默认行式 values、SQL rows 和普通 JSON 数组。嵌套对象显示为 JSON 文本。ES|QL 的 columnar 模式及聚合专用透视表不在本轮支持范围。

CSV 和 TSV 导出当前完整响应中的行，包含 UTF-8 BOM、双引号转义与 CRLF。可能被表格软件当作公式的字符串会加单引号。表格软件仍可能自动舍入长数字，请按文本列导入。需要与服务端逐字符核对时请使用原文或 JSON 导出。不会自动向集群翻页。

## 连接和数据边界

- 地址可为 `http://localhost:9200` 或带反向代理路径的 `https://es.example.internal/proxy`。支持无认证、Basic、ApiKey（填写已编码的 API Key）和 Bearer。凭据只在当前页面内存中保存。端点、用户名、认证方式、参考版本及收藏由浏览器本地存储，关闭标签页后重新输入密码或令牌。
- 保存、打开页面和编辑不访问集群。点击检测或首次执行时会对当前端点发送 GET / 读取版本。如果根接口受限，插件按手动档位继续执行用户请求。切换连接会取消旧请求并清空结果。
- 插件需要 HTTP(S) 主机访问权来访问用户指定的内网地址。拒绝绝对请求路径、跨路径逃逸和重定向，不附带浏览器 Cookie，不探测其他节点。生产环境请用可信 HTTPS 证书及最小权限账号。HTTP 会暴露凭据及正文。
- 脚本、编辑器、样式、图标及参考文件均随包分发。无 CDN、遥测、远程版本检查、后台轮询或外部字体。文档里的链接仅供人工查阅，不会自动打开。无需开放集群的通配 CORS。
- 超时 90 秒，响应解码前限制 64 MiB，原文每页约 65,536 个 UTF-16 代码单元。格式化限 512 Ki 字符，表格与 CSV/TSV 限 8 Mi 字符，表格和分隔符导出最多 500 列，分隔符导出最多 200 万单元格，表格每页 50 行。超限请使用 size、_source 或 filter_path 缩小结果。
- 控制台支持写操作。DELETE 有二次确认，POST / PUT 也可能修改数据。请先核对选中的集群。

## 离线版本库及来源

`app/docs` 内置 4 个主版本快照和 42 个官方客户端小版本修正文件。根据集群返回的 major.minor 载入对应数据。6.0–6.6 使用 6.7 路径，8.3 使用 8.2，超出快照范围的小版本使用所在主版本基线。补全是编辑提示，不能替代服务端校验。

路径及说明来自 [Elastic 官方 JavaScript 客户端](https://github.com/elastic/elasticsearch-js) 的 Apache-2.0 API 文件和类型注释。早期 6.x、7.x 缺少完整的嵌套声明，复用了经过过滤的 7.17 类型。没有注释的同名字段可复用 9.6 的说明，仍无说明时显示类型。中文解释、示例和 ES|QL 常用命令为本项目补充。动态字段、插件扩展参数和集群自定义设置无法静态穷举。未打包 Elastic 官网全文。

## 开发与验收

使用 Node.js 22 或更高版本。在仓库根目录执行以下命令。

```sh
npm ci --ignore-scripts
npm test
```

打包和单元测试使用仓内快照，不会连接 ES。两个 ZIP、解压目录和校验和位于 dist。可将 CHROMIUM 环境变量指向支持加载未打包扩展的 Chromium，运行 `npm run smoke`，在临时配置中使用拦截的测试响应验证离线加载和查询。

维护者可在联网构建机运行 `npm run knowledge`，根据 package-lock.json 和 tools/clients.json 校验、提取官方客户端元数据。重新生成后检查差异并重新执行 npm test。安装和使用插件不需要 Node.js 或 npm。根目录中的旧 src、kb、lib 和 tests 保留供上游对照，不进入发行包。请使用 npm 构建或 package.sh。

[Apache-2.0](LICENSE) · [第三方声明](NOTICE.md) · [历史记录](CHANGELOG.md)
