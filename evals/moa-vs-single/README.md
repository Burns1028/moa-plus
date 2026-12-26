# 单 Agent 与 MoA+ 对照评测

这套评测检查默认 MoA+ 是否在任务质量、等待时间和模型用量上带来可观察的收益。
评测使用真实模型和原生 DSH Agent Loop，各组收到相同的任务提示。

每次运行在独立的随机临时目录中创建 Git 仓库，运行配置和会话直接写入该次的 `runs/<id>`。子进程退出后再把仓库和产物收进同一目录。这样从项目查看上两层目录时，既看不到评测器自己的依赖和会话，也看不到其他组的产物或评分。此措施不能限制操作系统允许的其他目录访问。

启动检查和正式评测会从子进程环境中一起移除宿主注入的 `GIT_CONFIG_COUNT`、`GIT_CONFIG_KEY_n` 和 `GIT_CONFIG_VALUE_n`，避免原生 Shell 只过滤键名后连本地 `git status` 都无法执行。宿主进程和用户的 Git 配置保持原样。

## 题目与评分

| 类别 | 任务 | 主要检查 |
| --- | --- | --- |
| 简单 | 简短确认 | 精确、简短交付 |
| 简单 | 计算与一句解释 | 数值、指定计算方法、长度 |
| 代码 | CSV 修复 | 引号、换行、空字段、错误和往返 |
| 代码 | 用量账单 | 去重、分层计价、抵扣、税额、模块集成 |
| 代码 | 增量构建与 CLI | 依赖闭包、拓扑波次、变更传播和错误契约 |
| 分析 | 分片交易对账 | 时间边界、重复、退款、分区和逐订单明细 |
| 分析 | 故障材料调查 | 影响、重试、因果证据、竞争假设和未知事实 |
| 分析 | 版本化规则 | 版本日期、例外范围、限制优先级和每条决策 |

另有独立难题组（`--suite hard`）：并发缓存的订阅取消、LRU/TTL与迟到结果，以及多模块事务账本的原子持久化、幂等去重与恢复。它们不混入默认基础集的结果。每题的完整契约和公开测试均提供给模型，隐藏检查覆盖交错执行和失败路径。

每题满分 100，采用隐藏的确定性检查，不用额外模型主观评分。题目所需契约全部提供给被测模型；隐藏的是测试样例和参考结果。
代码评分直接运行产物接口及 CLI，带子进程超时；分析评分核对 JSON 结果、金额、集合和证据。分析任务修改输入违反明确要求，该次计零分。
超时仍检查已有产物并保留部分得分。交付需要最后一轮正常结束、主 Agent 留下完整且非空的最终答复、所有助手和原生后台任务均已收尾。单独统计正常结束和满分交付，只有中间进度的运行记为未交付。

`suite.mjs` 组合题目。`cases-code.mjs` 和 `cases-analysis.mjs` 中只有 `files` 与 `prompt` 会提供给模型；评分代码留在工作目录外。
评分源码没有提供给模型，并不代表操作系统禁止读取目录外的一切文件。

## 对照方法

- 使用同一个已准备的、版本匹配的 DSH 运行时、模型、推理强度和普通文件/命令工具。
- 单 Agent 不加载 MoA+，关闭原生创建、分支、控制子 Agent 和 workflow 四个工具入口。工具清单与实际创建数留证。
- MoA+ 使用默认配置 `{}`，由主 Agent 自行决定是否协作。
- 每次使用全新 Git 工作区、`DSH_HOME` 和 `DSH_AGENTS_HOME`；不使用个人会话、共享技能或既有项目记忆。
- 默认每题每组重复两次，共 32 次。第二次反转题目及各题两组的启动顺序。每对两组并行运行，等两组结束后才开始下一对。
- 指定 `--baseline-repository` 时增加第三组 `moa-baseline`：从该 Git checkout 的冻结构建加载旧 MoA+，仍使用原生协作与独立配置根。每题三组同时运行，第二次反转顺序；原生子 Agent 的并发不另作人为限制。计划记录候选与基线的 commit、Host/Client 哈希和版本，每次启动前核对两份构建，复制后再核对实际插件。旧 MoA+ 不会被当作单 Agent。
- 简单题分别限时 60/90 秒，复杂题各 420 秒。两组全部 Agent 合计上限相同：64 个模型请求、500,000 个总 token。
- token 上限在请求开始和 usage 返回时检查；在途请求可能超额，实际超额量另记。超时先原生停止并清理后代；清理卡住时只结束本次启动的进程树。
- 开始前冻结题目、评分器、运行器与生产构建的哈希。所有失败保留，不重复运行到通过，不在评测过程中修改产品。

## 运行

需要 Node 24.9+、Git、已构建的 MoA+，以及与其兼容的独立 DSH 运行时。
Windows Desktop 兼容运行时应使用匹配的 Electron 可执行文件作为 `--engine`，避免原生依赖 ABI 不一致。
该引擎通过 `ELECTRON_RUN_AS_NODE=1` 运行，不打开桌面窗口。

输出目录必须全新且在仓库之外。凭据只以路径交给原生 credential provider，不复制或打印其内容。

如果评测引擎未能启动，命令会以非零状态退出。打开对应的 `runs/<id>/result.json` 查看 `engine-launch-failed` 和系统错误码。正式评测会先保存当批各组的结果和报告，未启动的组没有产物分，也不参与质量胜负统计。再次执行同一入口会显示已记录的启动错误。修正引擎路径后，请用新输出目录重新准备计划。

下面路径是示例，应替换为本机准备好的位置。

```powershell
node evals/moa-vs-single/run.mjs --prepare `
  --output C:/eval-output-001 `
  --runtime C:/eval-runtime `
  --credentials C:/credentials.yaml `
  --engine 'C:/Program Files/DSH NEXT/DSH NEXT.exe'

# 启动检查不调用模型。需要先检查通过，再运行正式评测。
node evals/moa-vs-single/run.mjs --boot-check --plan C:/eval-output-001/manifest.json
node evals/moa-vs-single/run.mjs --run --plan C:/eval-output-001/manifest.json

# 根据已保存的结果重新生成报告，不调用模型。
node evals/moa-vs-single/run.mjs --report --plan C:/eval-output-001/manifest.json
```

可在准备时指定 `--provider`、`--model`、`--reasoning` 和 `--repetitions`。
`--suite basic` 默认跑原有8题，`--suite hard` 只跑2道难题，`--suite all` 跑全部。
`--cases id1,id2` 明确按给定顺序选择任务，取代 `--suite` 的默认选择；重复、空或未知 ID 会拒绝。可用 ID 在 `suite.mjs` 及各 case 模块中。
难题可以预先设置相同的更高上限，例如两组都使用 `--max-total-tokens 1000000 --max-requests 80`；限额写入冻结计划，不能看过结果再改。本次难题每次限时600秒。基础集保留原输入与评分，以便比较修复前后效率。
每轮正式对照需要新的输出目录。不要同时从两个控制进程运行同一份计划。
`--run` 会跳过已有 `scored.json` 的运行，不会覆盖现有原始证据。

固定三组复测可分两份计划：基础题 `--cases code-usage-invoice,code-incremental-build,analysis-reconciliation --baseline-repository C:/moa-baseline`，2次重复共18次，保留500,000总token/64请求上限；难题 `--cases hard-journal-ledger --baseline-repository C:/moa-baseline --max-total-tokens 1000000 --max-requests 80`，2次重复共6次。两份计划都需全新输出目录并在开始前冻结，不能根据结果调限额或重试到通过。

原生压缩四组研究使用 `--compare-compaction`，与 `--baseline-repository` 互斥。组别固定为 `single`、`single-compact`、`moa`、`moa-compact`；两个 Single 组都禁用协作工具，不会因为组名带后缀而加载 MoA。例：

```powershell
node evals/moa-vs-single/run.mjs --prepare `
  --output C:/eval-compaction-001 --runtime C:/eval-runtime `
  --credentials C:/credentials.yaml --engine 'C:/Program Files/DSH NEXT/DSH NEXT.exe' `
  --compare-compaction --cases hard-journal-ledger --repetitions 2 `
  --max-total-tokens 1000000 --max-requests 80
node evals/moa-vs-single/run.mjs --boot-check --plan C:/eval-compaction-001/manifest.json
```

该例预登记8次（1题×2次×4组），同题四组并发，第二次反转顺序。只有早压缩组向原生 `compaction-basic.modelPolicies` 挂载精确 provider/model 的 `thresholdRatio:0.0625`、`retainTokens:16384`、摘要 `maxTokens:8192`。控制组保留原生默认配置；主模型、high推理、输入、评分及预算均不改，也不改写摘要请求或增加评测重试。启动检查直接断言挂载后的 `ctx.compaction.config`，保存完整解析配置，必须0模型请求。

报告分别给出同设置的 Single→MoA、Single早压缩→MoA早压缩，以及两种身份各自的默认→早压缩。前两对考察MoA，后两对考察压缩，不能跨设置声称MoA增益。固定hard-journal×2×4只支持对这道题的描述性结果，不能泛化为多Agent普遍提升。这个实验不是生产默认压缩策略的变更。

## 证据与解释

输出包含：

- `manifest.json`：固定题目、输入哈希、顺序、上限、模型及候选/可选基线构建哈希。
- `runs/<id>/result.json`：预算内正常/异常结束、原生最后 `turn/end` 的原因及序号、耗时、根 Agent 首文字时间、实际工具清单、所有模型请求与用量、Agent 数量及类型。`terminalCandidate` 仅记录末尾无工具调用且后续无新步骤/工具的文本字符数和序号，不是完成判定；旧结果没有采集时为未知。
- `runs/<id>/scored.json` 保存独立评分和逐项结果。缺少该文件时，报告标为未收齐，该次不计入交付数或配对。重新生成报告时保留旧数据中的评分与交付判定。
- 各运行的原生 Session、产物、stdout/stderr：便于复核失败和交付。
- `report.md`、`report.html`、`report.json`：各组独立汇总、逐题结果和两两配对；三组时同时给出旧 MoA+/单 Agent、新 MoA+/单 Agent、新 MoA+/旧 MoA+。

报告中的 Worker 数按单次运行内的子会话 ID 去重。同一会话恢复多次仍计为一个 Worker。旧记录中缺少 ID 的条目各计一次。原始 `agents` 数组和运行日志保留全部实例，包含主助手。

`toolErrorCount` 汇总主 Agent 和所有助手的工具失败次数。每个会话只统计自身的 `tool/result` 事件中 `data.message.isError === true` 的记录，跳过分支继承的历史。重试成功仍保留此前的失败次数。这项计数与运行错误 `errors` 分开记录，不影响交付判定。旧结果未采集时，报告显示「—」。

用量汇总所有会话的模型请求。每个请求只取最后一份 usage，避免重复累计。
所有 `llm/stream` 请求原样记录实际 `purpose` 与 `maxTokens`，缺失为null，不按Agent身份推断用途。`purpose=compaction` 的摘要请求及失败/取消摘要用量仍进入相同请求数和总token预算，不另给预算、不从总量扣除。摘要若因8192上限/MAX_TOKENS或没有正文失败，保留原生失败，不筛掉或重试到成功。

`result.compaction.events` 只采集原生 start/end/summary/prune 的会话、序号、时间、事务、影子范围及token计数等元数据，不复制summary或rawOutput正文。成功与失败由原生end是否含error确定；失败总数包含取消请求之后的失败，后者仅另列子集，不把错误原因擅自归给取消。摘要request的signal已abort数在该请求结束时采样，未闭合事务单列。分项统计摘要input/cache/output及缺usage；这些分项已包含在整体用量内，不再次相加。历史2/3组结果未采集这些指标时保留未知。

零模型回归：`node --test --test-isolation=none tests/evals/compaction-control.test.mjs`。评测结束仅flush原生store中仍为同一对象的live Session；已退出对象跳过，真实live持久化失败仍记录。
输入、缓存读取、缓存写入、输出分开记录；reasoning 是输出子集，未上报时记未知。
usage 不完整时，已记录 token 标为下限；完整样本均值附样本数，精确用量比值只用于两边 usage 完整的配对，不能把未知消费当作零。
总 token 是用量指标；这里不按可能变化的价格折算金额。

优先比较各题质量及满分交付，再看耗时和用量。简单任务应避免不必要协作；复杂任务需要用完成结果证明协作价值。
8 类任务、每组两次属于初步产品对照，不能证明统计显著性或普遍能力提升。
同一服务的负载、跨请求缓存、只有一个模型与固定合成输入都会限制结论。
这套评测不替代桌面视觉、用户交互、长期记忆或大型真实仓库评测。

不要提交个人凭据、配置根、原始 Session、私人对话、运行目录或带个人路径的结果。
