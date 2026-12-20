# Sense ·  Elasticsearch 工作台

**2.0.0** 面向离线使用的 Chrome 扩展。适用于 Elasticsearch 6.x 至 9.x 的 REST 调试、搜索、聚合、ES|QL 和结果导出。基于 [StephaneBour/sense-chrome](https://github.com/StephaneBour/sense-chrome) 和 elastic/sense，由社区独立维护。

## 补全和语言

- 在建索引请求的 `settings` 中输入 `"index.`，可继续选择 `index.refresh_interval` 等完整键名和建议值。也支持嵌套的 `index`、映射类型和集群的 `persistent`、`transient`。候选值包含示例，修改前请核对设置是否允许动态更新。
- 在 `GET /_cat/indices?h=` 后选择列名，输入逗号继续选列。也可以点击「选列」按列名、别名和说明搜索。用 `s=docs.count:desc` 排序，添加 `format=json` 可在表格里查看。CAT 基于本地版本快照及 ES 8.19 的列名和别名，其他版本可能存在差异。
- 工具栏与手册内均可选择文档语言。默认跟随浏览器，中文环境使用简体中文，其他环境使用英语。手动选择在本机保存。补全、悬停说明、版本提示和新插入的注释同步切换。已有请求、注释和结果保持原样。控制台其他界面保留中文，API 名称、类型和枚举保留原文。
- 全部参考内容随包安装，切换语言无需联网。部分说明采用机器翻译和摘要，可能存在术语误差。执行生产操作前请核对目标版本和参数。
- 拖动分隔条调整编辑器宽度，双击恢复均分。键盘聚焦分隔条后可用左右方向键调整，Home 恢复均分。

阅读 [2.0 发布说明](RELEASE.md) 和 [历史测试记录](BETA.md)。首次使用建议连接只读测试账号。

## 控制台与集群问答

常规查询、文档、补全和结果解释均可离线使用。模型功能可选。点“模型设置”，输入兼容 [Chat Completions](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create) 的完整地址和模型名，例如 `https://model.example/v1/chat/completions`。采用非流式 messages 请求，读取 choices[0].message.content。支持 Bearer、ApiKey、Basic、api-key、x-api-key 和无认证。密钥和 Basic 用户名仅在当前页有效。请勿把凭据写入 URL。请使用可信内网 HTTPS 服务。保存设置不会测试连接。

- **自然语言生成 DSL** 在 REST 编辑区指定索引和问题。只在确认后向模型发送问题、ES 版本和按关键词匹配的离线说明。模型返回搜索请求体，插件限制为指定索引的 _search，先预览再追加，需手动执行。未自动获取映射，请在问题中写明字段名并复核语法和开销。
- **集群问答** 输入具体索引、检索字段和问题。默认最近 24 小时，截至当前整分钟，可改时间字段和范围。建议先检测集群版本。模型只给出两轮关键词，插件构造只读 multi_match 和时间过滤，串行执行最多五组独立检索，再合并检索一次取得并集。每项可展开复核原请求，引用编号只校验是否存在，不能验证推断正确性。
- 默认模型接收问题、版本、时间范围、同范围最近三轮摘要、关键词与命中统计。勾选发送片段后，每组最多四条，每条只选白名单字段的标量值，每字段最多 180 字符。用户输入和片段可能包含敏感信息，发送前请确认有权分享。不会转发集群认证头。
- 每次先读取具体索引的分片设置，需要读取索引设置和搜索的权限。限 8 个具体索引、6 个字段和 64 个主分片。不枚举目录，拒绝通配符和无法确认范围的别名。ES 7+ 每节点最多 2 个并发分片请求，命中精确计数阈值为 10,000。出现下限、超时、失败或未覆盖时会提示。不能将未命中视为不存在。未使用跨查询快照，数据会变化。
- 单次搜索设置 5 秒超时，客户端集群请求限 12 秒、256 KiB。模型每次限 45 秒、128 KiB。整轮最多 145 秒，可停止。仅缓存最多 24 份小型结果摘要，90 秒过期，页面显示最近 6 轮。切换集群、变更模型或清空问答时清除会话。浏览器中止请求不能确保服务端已停止计算。

## 返回字段说明

在 JSON 结果上悬停或点击字段，选中文字后固定说明。缓存按原请求解析。悬停底部字段名查看完整路径。手册可检索响应字段，命令目录提供嵌套响应结构。内置说明来自客户端类型注释和本项目编写的中文释义。早期客户端的同名类型可能复用新版说明。自定义字段、动态聚合、第三方插件以及缺少模型声明的字段需结合实际映射判断。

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
| Chrome 79 至 108 | `sense-2.0.0-mv2.zip` | 包括已支持 MV3 的 Chrome 88 至 108 |
| Chrome 109 及更新版 | `sense-2.0.0-mv3.zip` | Windows 7 上的 Chrome 109 也选此包 |

### 为什么提供两个包，且以 Chrome 109 为界？

Chrome 79 只能使用 Manifest V2（MV2），而 [Chrome 139 起已完全移除 MV2 支持](https://developer.chrome.com/docs/extensions/develop/migrate/mv2-deprecation-timeline)。为了兼顾这两端，Sense 从同一份代码构建两个包。两者共用编辑器、离线文档和查询功能，构建时按浏览器要求调整后台运行方式、工具栏按钮、主机权限和内容安全策略。

**109 是 Sense 2.0.0 的 MV3 安装下限。** [Chrome 从 88 起就支持 MV3](https://developer.chrome.com/blog/new-in-chrome-88)，但 109 是 [最后支持 Windows 7 的 Chrome 版本](https://support.google.com/chrome/a/answer/7100626?hl=zh-Hans)，也是本项目实际验证过的最低 MV3 版本。为避免把未经验证的早期 MV3 版本列为支持范围，项目在 [manifest.json](manifest.json) 中将 MV3 的最低版本设为 109。因此 Chrome 88 至 108 安装本版时仍需选择 MV2 包。

2.0.0 已在 Chromium 79 上验证 MV2，在 Chromium 109 和 Chrome 158 上验证 MV3。测试未覆盖每个中间版本，也未在 Windows 7 真机上验证。

### 安装步骤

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
- 在请求行下输入 `{}` 或在空括号中按 Enter，自动填入带当前文档语言注释的常用参数。已有空对象可点“填模板”。Ctrl + Z 撤回展开。不会自动执行请求。模板只用于 REST，批量 NDJSON 不自动填充。部分接口只给出注释中的参数结构，需自行调整类型、逗号和取值。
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

## 许可范围

本分支由上游改造而来。自 2.0.0 起，衍生作品整体及维护者有权许可的新增内容按 [MIT + NO CLAUDE 1.0](LICENSE) 提供，标识为 `LicenseRef-MITNC-1.0`。该许可允许一般商业使用，排除 Anthropic 及协议第 2 条定义的相关主体，并要求再分发保留排除条款。这是源码可见的限制性许可，不符合 OSI 开源定义。上游和既有版本已授予的权利不变。原项目、图标、客户端数据和其他第三方内容按各自许可提供。

[原 Apache-2.0 许可](LICENSES/Apache-2.0.txt) · [第三方声明](NOTICE.md) · [历史记录](CHANGELOG.md)
