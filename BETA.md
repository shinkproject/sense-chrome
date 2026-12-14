# Sense 0.2.0-beta.3 · 本地验收版

- 新增逐语句运行、取消、完成时间、结果回看、反向定位。撤销或整块恢复可找回结果，再次提交会替换旧缓存。
- 手册按 ES 6、7、8、9 隔离。补充 REST 命令目录、路径补全、可展开参数及响应结构、同大版本收录差异。8.11 的 ES|QL 入口依据官方服务端文档补入。
- 46 个版本合计 18,044 条命令记录（跨版本重复计数）。自动检查目录与补全一致性，不对每个写接口发请求。缺少固定类型的返回、早期客户端声明及 ES|QL 预览语法仍需结合目标集群核验。
- 本版增加了有上限的内存缓存。旧版内存数据不适用于本版。未在 Windows 7 真机验证，未发布到公共渠道。

## 0.2.0-beta.2 · 本地试用版

本次恢复请求与响应的 JSON 折叠。补全改为可配置的 F2，新增按钮、空对象模板、参数示例、响应字段解释。请在 POST /_reindex 下输入 {} 试用。生成不会执行写操作。常用示例来自本地编写的说明，接口参数来自随包保存的客户端模型。非通用的业务字段需要用户结合映射解释。

此版补充测试使用 Chrome 158 和本机 ES 8.19。下方旧版矩阵仅供回归对照，并不代表此版本已在所有环境重新验收。

## 0.2.0-beta.1 · 历史验收记录

本轮面向使用 Elasticsearch 6–9 的离线团队。目标是先验证浏览器兼容性、查询准确性、凭据隔离与重复查询的资源占用。测试包不用于替换未经验证的生产工具。

## 变更摘要

- 两个独立安装包。Chrome 79–108 用 MV2，109 及以上用 MV3。参阅 [Chrome 的 MV2 退役时间表](https://developer.chrome.com/docs/extensions/develop/migrate/mv2-deprecation-timeline)。
- 集群选单、代理前缀、版本检测、HTTP(S)、Basic、ApiKey、Bearer、页面级凭据、分集群草稿和临时历史。
- 编辑器支持 IME、Unicode、双斜线注释、路径和参数提示、枚举提示、光标参考及本地手册。所有运行资源本地化。
- 原文分页、可选 JSON 格式化、表格以及保留数字词法的 CSV 和 TSV。ES|QL 通过 [POST /_query](https://www.elastic.co/docs/api/elasticsearch/operation/operation-esql-query) 提交，入口从 [8.11](https://www.elastic.co/guide/en/elasticsearch/reference/8.11/esql.html) 开始可用。
- 取消重复解析、预生成 CSV 和全量结果编辑器。支持取消、超时和响应大小限制。导出完成后释放 Blob URL。

## 上游问题评估

上游为 [StephaneBour/sense-chrome](https://github.com/StephaneBour/sense-chrome)。下列处理仅适用于本 fork 的新安装包，未修改上游 issue 状态。

| 反馈 | 评估及本轮措施 |
| --- | --- |
| [#3 ES 6 Content-Type](https://github.com/StephaneBour/sense-chrome/issues/3) | 普通正文使用 application/json，批量接口使用 application/x-ndjson 并保留末尾换行。 |
| [#7 聚合补全](https://github.com/StephaneBour/sense-chrome/issues/7) | 识别聚合别名及嵌套类型。用服务端检查名称，过滤不识别的 line、旧 moving_avg 等。 |
| [#10 加载异常](https://github.com/StephaneBour/sense-chrome/issues/10) 和 [#20 加载异常](https://github.com/StephaneBour/sense-chrome/issues/20) | 两个包分别检查清单和浏览器实际加载。已修复首轮打包共享清单对象的问题。 |
| [#21 后台代码风险反馈](https://github.com/StephaneBour/sense-chrome/issues/21) | 新后台只响应工具栏点击。打包白名单排除旧的 GitHub 检查、旧依赖及调试代码。此项并非对上游恶意行为的认定。 |
| [#22 中文输入](https://github.com/StephaneBour/sense-chrome/issues/22) | 组合输入期间暂停自动补全，验证中文和 emoji 从请求到导出保真。真实输入法候选框仍需人工体验。 |
| [#23 废弃字段](https://github.com/StephaneBour/sense-chrome/issues/23) | 对比官方客户端版本，按对象位置排除 ES 8+ 已删除的查询类型，保留映射中的同名参数。 |
| [#26 HTTPS 与 X-Pack](https://github.com/StephaneBour/sense-chrome/issues/26) | 支持独立认证头、受信 HTTPS 及代理路径。自签名证书需正确配置信任。未测试所有 X-Pack 与单点登录组合。 |

## 验收矩阵

使用 Windows Server 2025 Datacenter 临时浏览器配置和仅绑定 127.0.0.1 的独立 Elasticsearch 实例。每个组合执行版本探测、写入专用测试索引、带注释搜索、原文及表格核对。8.19 和 9.0 另执行 ES|QL ROW 查询。6.8 和 7.17 检查 ES|QL 入口禁用。

| 浏览器 / 包 | 6.8.23 | 7.17.29 | 8.19.0 | 9.0.0 |
| --- | --- | --- | --- | --- |
| Chromium 79.0.3945.0 / MV2 | 通过 | 通过 | 通过 | 通过 |
| Chromium 109.0.5389.0 / MV3 | 通过 | 通过 | 通过 | 通过 |
| Chrome 159.0.8154.58 / MV3 | 通过 | 通过 | 通过 | 通过 |

| 检查 | 结果 |
| --- | --- |
| 核心测试与构建 | 14 项自动化测试。含 ES2019 语法、42 个历史客户端的嵌套补全、两包 CRC、SHA-256 和逐文件核对。 |
| 离线 | 本地手册和编辑不访问外部服务。浏览器冒烟测试拦截网络，仅允许检测与用户查询。 |
| 传输与隔离 | Chrome 159 本地 HTTPS 测试服务通过三种认证头、中文 Basic 用户名、代理路径、拒绝重定向、切换时取消、秘密不进 localStorage。仅临时测试进程信任本次证书的公钥，扩展本身不改变 TLS 策略。 |
| 精度与 Unicode | 真实 ES 原文及表格核对 1.23000000000000000001、9007199254740993、上海和 🐼。109 和 159 另核对下载的 CSV/TSV BOM、分隔符、数字与中文。 |
| 自动补全 | 检查 query、bool、range、aggs、terms、settings、bulk、msearch、参数、注释和离线检索。覆盖官方模型可提取内容，未证明每一个小版本的所有 DSL 参数均有完整解释。 |
| 系统兼容性 | 未在 Windows 7 机器上实际运行。没有逐一启动所有中间 Chrome 或 ES 补丁版本。 |

## 内存测量

Chromium 109，使用相同模拟搜索响应。旧版基于提交 8e4f435，拦截上游联网行为并把固定响应交给旧渲染回调。新版走默认分页原文。通过浏览器调试协议触发垃圾回收，采集 Runtime.getHeapUsage.usedSize。单位为 KiB，数值用于比较 JS 堆，未统计渲染进程的原生内存、网络缓冲或完整峰值。

| 3,000 条记录，417,472 字节 | 旧版 | 本版 |
| --- | ---: | ---: |
| 查询前 | 3,115 | 5,204 |
| 第 3 次查询后 | 14,308 | 5,209 |
| 第 12 次查询后 | 未测 | 5,249 |
| 清空后 | 未测 | 5,269 |

第三次查询后总 JS 堆下降约 63.6%。空闲堆因本地参考库增加。8,000 条记录的压力用例中旧版报告调用栈溢出，该组不计算收益。短期重复请求没有出现按结果大小线性增长的迹象。未证明消除所有内存泄露，未达到整体降低 90% 的目标。

## 发布门槛与回退

- 交付物为 MV2、MV3 两份 ZIP 和 SHA256SUMS。安装方法、离线参考来源、兼容性回退、响应大小限制见 [README](README.md)。
- 在隔离环境优先使用只读账号，验证自有证书、认证代理、索引模板、常用 DSL 和导出。对于不在测试矩阵内的系统，先试装再推广。
- 没有稳定版升级通道或自动更新。保留旧目录和原配置。需要回退时禁用测试版，重新启用旧版。
- 稳定版前计划补充 Win7 中文输入法实机回归、旧版 ES 语法核对、集群扩展参数、更多小版本和长时间堆快照。反馈请提供浏览器版本、ES 版本、去敏的最短复现请求、预期与实际结果。不要附带凭据或真实业务数据。
