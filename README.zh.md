![MoA+ — Intelligence, multiplied. Coordinator 连接四个 Worker，通过直接通信与共享上下文协作。](docs/media/moa-plus-banner.png)

# MoA+

**强大的多智能体架构，让智能更进一步。**

先看一个真实任务：两个 Worker 一起完成 CLI，直接交换消息，再把用户对子会话的补充要求同步回 Coordinator。

[![MoA+：字标切换与真实协作任务](docs/media/moa-plus-workflow.gif)](docs/media/moa-plus-workflow.mp4)

[观看 MP4](docs/media/moa-plus-workflow.mp4) · [复现这个任务](docs/demo-moa-plus.md)。使用最新插件界面重新录制，回看已完成的真实协作任务。[录制说明](docs/demo-moa-plus.md#what-the-walkthrough-shows)。

MoA+ 是 DeepSeek Harness 的 **Mixture of Agents 多智能体协作插件**。它通过独立上下文、直接通信与共享知识，连接能够持续工作的 Agent，目标是通过协作提升整个系统解决复杂问题的能力。

Coordinator 把握目标与全局方向；Workers 在各自的会话中调查、构建、质疑和审阅，并在下一次分工到来时继续工作。团队可以探索不同思路、并行推进任务，把已有发现用于后续工作。

[English](README.md) | 简体中文

[为什么用 MoA+](#为什么用-moa) · [快速开始](#快速开始) · [协作如何运作](#协作如何运作) · [观看演示](#在原生对话中协作) · [文档][roles]

## 为什么用 MoA+

单线程 Agent 在面对长排障、大代码库探索或高风险修改时，会撞上三个单靠写长 Prompt 无法根治的结构瓶颈：

1. **上下文腐化（熵隔离）**：几十轮命令输出、试错堆栈与全量搜索日志永久堆积在主线程里，稀释注意力并让 Token 滚雪球。MoA+ 将高熵执行剥离到一次性干净上下文的 Worker 中，超长报告自动落盘并以指针回传（Pointer over Payload），让主协调器始终保持高信噪比。
2. **自我确认偏误（独立盲检）**：同一个上下文里“自己写、自己解释、自己验收”极易漏检隐性约束。MoA+ 在发生写入、多线综合或异常恢复时，自动启动看不见主线程推理链的 Rubric Builder 与独立 Blind Verifier，直接对照原始需求与一手产物核验。
3. **串行延迟与同构算力（真并行 + 算力分层）**：多假设排障与多模块探索可并行派发最多 20 个专家子智能体，并按任务难度分配不同推理档位 `effort`（`low`/`medium`/`high`）或模型。

同时，这套架构刻意避免了“为多 Agent 而多 Agent”的副作用：

- **简单任务不降级**：纯对话、概念问答和轻量 `read`/`glob` 由主协调器 1 步零开销直答；单次干净的只读查证不触发盲检验收。只有在真正涉及文件修改、多线协同或异常恢复时，才按风险自动拉起验证闭环。
- **人机随时介入**：团队执行期间主会话保持清爽可响应，随时支持原生 `steer`/`queue` 纠偏或销毁旧分支重来；每个 Worker 胶囊本身也是原生子会话，可直接点进去跟子智能体对话，主协调器会自动感知你的补充指示。

> **真实模型三臂对照（DeepSeek-V4.1-Flash High）**：简单直答 `acknowledge` 100/100（1 秒、0 子助手、5.8k tokens）；复杂排障 `analysis-incident` 100/100（并行子助手 + 独立盲检，比单线硬扛的旧版 0.2.12 **耗时降低 42%、Token 降低 28%**）；高难度多约束任务 `hard-journal-ledger` 100/100 且总 Token 低于单 Agent。

## 快速开始

本页说明 **[MoA+ v0.3.0 稳定版](https://github.com/Burns1028/moa-plus/releases/tag/v0.3.0)**。

本版使用经过审查的 **DSH 0.2.1-rc.3** 与
**DSH 0.2.2-rc.1 / DSH Next 2.0.22-next** 兼容配置。rc.3 清单扩展了
**22 个原生包、50 个文件路径**。插件与对应兼容配置必须来自同一版本，
原版或其他版本准备的运行时不能替代。桌面准备步骤和精确支持范围见
[原生兼容配置](docs/native-compatibility.md)。

需要 **Node 24.9+**、npm 和 Git。下方独立 Web 启动器准备锁定的 rc.3 运行时；Desktop Next 使用单独的对应兼容配置。

更新后的 rc.2 Desktop Next 配置支持 Windows 受保护 Worker 使用原生非持久 PowerShell，以及已安装的 Bash。Coordinator 原子更新现有记录时，保护持续生效，进程必须由原生 Windows Job 管理。持久终端和未适配生命周期的进程提供者仍拒绝受保护调用。rc.3 配置仍需 macOS Seatbelt 或 Linux bubblewrap，尚未加入这项 Windows 扩展。支持的策略与文件范围见[后端要求][compatibility]。

下方命令安装 `v0.3.0`，并准备同一版本的兼容运行时。

克隆项目，准备独立的 Web 运行环境：

```sh
git clone --branch v0.3.0 --single-branch https://github.com/Burns1028/moa-plus.git
cd moa-plus
npm ci
node scripts/apply-native-compat.mjs --dry-run
node scripts/apply-native-compat.mjs --backup "$PWD/.superpowers/native-backup"
npm run build
node scripts/moa.mjs setup --dir /absolute/empty-moa-runtime
node scripts/moa.mjs start --dir /absolute/empty-moa-runtime
```

兼容命令先备份将要修改的文件，再扩展当前 checkout 的依赖。安装流程准备独立的运行时、home、配置、文档与原生文件备份，保留个人 Desktop 应用与 `~/.dsh` 配置。选择 checkout 之外的空目录，后续命令沿用同一个 `--dir`。

在原生设置中配置模型，创建会话，并在首条消息前选择 **MoA+**。首次引导会提示点亮 MoA+ 按钮，并在启用后提供可编辑的示例任务。会话开始后模式身份固定。工作区默认使用 `auto`：只读角色与非 Git 目录自动共享运行，Git 仓库内的 `Executor` 自动使用隔离 worktree（显式指定 `isolated` 时保持严格 Git 校验）。模型配置、`doctor` 与恢复步骤见[首次运行指南][quickstart]，手动安装与回滚见[兼容说明][compatibility]。

使用此前已发布的 Project Mode，请按 [v0.1.23 安装说明](https://github.com/Burns1028/moa-plus/tree/v0.1.23#quick-start)操作。该 tag 使用 Project 标识和此前的三个兼容扩展。

## 协作如何运作

![Coordinator 统筹持久化 Workers，同伴互发消息并共享索引知识；主、子 Agent 使用同一套 DSH 原生运行时。](docs/media/moa-collaboration.svg)

### 薄协调器与认知-执行物理分离

MoA+ 从能力拓扑层分离“认知控制”与“高熵执行”，不依赖脆弱的补丁式提醒：

- **薄协调器（控制面）**：专注用户意图、任务拆解、证据裁判、风险控制与最终交付。开启 MoA+ 后，重型与高噪音工具（`pwsh`、`bash`、`edit`、`write`、`grep`、`read_image`、`web_search`、`web_fetch`）从 Coordinator 物理剥离，主上下文不会被冗长的命令行试错和日志腐烂；纯聊天或简单概念问答仍 1 步零开销直答。
- **四个正交专家角色（执行面）**：`moa_dispatch` 可并行启动最多 20 个干净上下文的专家：`Investigator`（读/查/搜/诊断取证，禁止改文件）、`Executor`（全量原生执行、修改、构建与测试）、`Critic`（独立盲审与可复现核查，禁止改产物）、`Researcher`（联网与文档深度检索）。`moa_branch` 从已提交历史分叉，适合反事实方案对比。
- **零摩擦工作区与异构算力路由**：`workspace` 默认 `auto`——只读角色和非 Git 目录自动以 `shared` 模式运行，Git 仓库内的 `Executor` 自动用独立 Git worktree 隔离并行修改（显式 `isolated` 保持严格校验）。支持 `evidence_required`、`constraints`、按 Worker 粒度的推理强度 `effort`（`low` / `medium` / `high`，通过原生 `agent.model.select()` 路由）以及可选 `model` 覆盖。
- **直接通信与反脆弱止损**：`moa_message` 支持 `notify`（`steer`/`queue`）与带死锁环检测的阻塞 `request`/`reply_to`；`moa_observe` 查看状态/历史或原生等待；`moa_stop(destroy=true)` 可干净销毁被污染或过时的分支再重新派发。慢工具自动转原生后台并回流结果。

Worker 结束一轮工作时，最终报告自动送达 `reportTo`。超过内联阈值（默认 6,000 字符）的超长输出会自动落盘到会话私有 `reports/` 目录，只向 Coordinator 投递有界头尾预览与文件指针（**Pointer over Payload**），守住主上下文信噪比。

### 反脆弱协作与可选 `@` 编排

默认协调策略以算力换更强智能：面对未知排障或开放问题，并行启动多名 `Investigator` 检验竞争假设；确认事实后再交由单一负责制 `Executor` 推进；同伴结论冲突时定点核查而非和稀泥；用户纠偏时立刻作废旧前提、回到一手事实重新核验。

已启用 MoA+ 的 Coordinator 还提供五个内置 `@` 提示：**并行攻坚**用于独立切片，**多方会审**用于争议决策，**协同探索**用于交织探索，**迭代精修**用于制品迭代审阅，**统筹推进**用于多阶段协作。输入 `@` 后，点击中文候选项或按 Enter、Tab 选择。提示会展开为可编辑的输入框文本，补充任务后照常发送。Worker 和普通会话不提供这些提示。

这些本地提示文本沿用现有工具与角色预设。原生发送、文件引用、上传、queue 和 steer 保持原有行为。模式边界与用法见[编排指南][orchestration]。

### 会话隔离记忆、共享知识与风险触发盲审

- **会话私有工作记忆（`moa_notes`）**：每个 MoA+ 会话将自身的 `notes.md`、`archived.md`、`rubrics.md` 与落盘 `reports/` 隔离保存在 `<workspace>/.moa/sessions/<projectId>/`，彻底消除同一工作区内不同会话互相串味。Coordinator 通过专属 `moa_notes` 工具维护笔记，每次推理仅注入一份当前完整快照，旧快照退出模型输入。
- **工作区共享已验证知识（`moa_context`）**：Coordinator 与 Workers 通过 `context/index.md` 共同沉淀跨任务可复用的已证实事实，支持乐观版本写入，共享与隔离 worktree 均可访问。
- **风险触发式盲审门禁（Epistemic Gate）**：默认 `completionVerification: "risk-triggered"`——纯聊天与单次干净的只读查询零开销直接结束；一旦任务启动了 `Executor`、产生工作区文件变更、协调了多个 Worker、经历了 Worker 异常重试，或显式调用了 `moa_review`，MoA+ 会在交付前自动运行隐藏的 Rubric Builder 与独立盲审 Outcome Verifier（物理隔离于 Coordinator 内部推理链），对照原始人类需求与一手产物核验后再闭环。完整契约见[角色与常见流程][roles]、[代码架构][architecture]和[工具 API][tools]。

## 在原生对话中协作

首条消息前，点击小巧的 **MoA+ 字标**选择模式：灰色为关闭，绿色为开启。MoA+ 会话开始后，字标保留为固定身份标识。控件适配深浅主题，鼠标悬停时也保持透明背景。

MoA+ 沿用 DSH 原生界面。**胶囊就是子会话**：点击进入 Worker，也可以在原生左侧列表的 Coordinator 下找到同一个 Worker。用户可以直接给它下达指令，通过 Back 回到 Coordinator。胶囊保留在 Worker 参与工作的 turn 或消息段中。

Worker 新一轮收到的主代理任务保持可见，作为这一轮的输入；执行期间的后续内部交流使用紧凑卡片，完成后收起。卡片保留完整 Markdown，思考内容单独折叠。团队工作期间，新的用户输入仍能及时接入。

可关闭的 Workers 标签页按时间从上往下展示，每轮只有输入、输出和产物。同一轮的全部输入放在一起，点击文本预览即可查看完整 Markdown；文件链接仍使用原生附件和产物打开方式。面板只读，不调用模型生成摘要；notes.md 标签页保留当前工作记录。

页首演示先展示字标的开关状态和主题适配，再打开保留的 Note Bundle 任务，查看胶囊、Worker 会话、Agent 原始来信、Workers 时间线、notes 和结果。在这次真实执行中，Exporter 实现标题排序，Docs 编写指南；用户直接给 Docs 补充要求，Coordinator 查看 Worker 记录后核对最终结果。这次录制回看已有执行，没有新跑模型任务。可以查看[任务与实际检查](docs/demo-moa-plus.md)或[运行时验证记录][verification]。早期 Project Mode 视频保留在 [v0.1.23 演示归档](docs/demo-workflow.md)中。

## 文档与参与

- [角色、生命周期与常见流程][roles]
- [自适应协调与可选 `@` 编排][orchestration]
- [代码架构][architecture]与[工具 API][tools]
- [首次运行指南][quickstart]与[兼容及回滚说明][compatibility]
- [验证记录][verification]
- [构建、测试与贡献指南][contributing]
- [反馈试用或安装问题](https://github.com/Burns1028/moa-plus/issues/new?template=project-mode-trial.yml)

MoA+ 是非官方 DSH 插件。包名 `dsh-plugin-project-mode` 与已保存的协议标识继续兼容已有数据。

MIT。见 [LICENSE](LICENSE) 与[第三方声明](THIRD_PARTY_NOTICES.md)。

[roles]: https://github.com/Burns1028/moa-plus/blob/main/docs/moa-architecture.md
[orchestration]: docs/orchestration.md
[architecture]: https://github.com/Burns1028/moa-plus/blob/main/docs/architecture.md
[tools]: https://github.com/Burns1028/moa-plus/blob/main/docs/tool-api.md
[verification]: https://github.com/Burns1028/moa-plus/blob/main/docs/verification.md
[compatibility]: https://github.com/Burns1028/moa-plus/blob/main/docs/compatibility.md
[quickstart]: https://github.com/Burns1028/moa-plus/blob/main/docs/quickstart.md
[contributing]: https://github.com/Burns1028/moa-plus/blob/main/CONTRIBUTING.md
