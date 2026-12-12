![MoA+ — Intelligence, multiplied. Coordinator 连接多个专业 Worker，通过独立上下文、直接通信与共享知识协作。](docs/media/moa-plus-banner.png)

# MoA+

**DeepSeek Harness 的多智能体协作插件——以结构化的并行算力与独立盲检，拓展单个底座模型的智能上限。**

[English](README.md) | 简体中文

[架构设计](#架构设计) · [快速开始](#快速开始) · [原生交互](#原生交互) · [文档](#文档与参与)

[![MoA+ 真实多智能体协作演示](docs/media/moa-plus-workflow.gif)](docs/media/moa-plus-workflow.mp4)

> 真实协作任务演示：两名 Worker 协同实现 CLI、直接交换消息，并同步用户在子会话中追加的要求。[观看完整 MP4](docs/media/moa-plus-workflow.mp4) · [复现步骤](docs/demo-moa-plus.md)

---

## 架构设计

![Coordinator 统筹持久化 Workers，同伴互发消息并共享索引知识；主、子 Agent 运行在同一套 DSH 原生运行时之上。](docs/media/moa-collaboration.svg)

单线程 Agent 在复杂排障、大代码库探索与高风险修改中面临三个物理上限：**上下文腐化**、**串行探索瓶颈**与**自我确认偏误**。MoA+ 在 DSH 原生运行时之上，把任务拆分为清晰的控制面、执行面与独立验证面：

- **薄协调器（控制面）**：专注理解意图、任务拆解、证据裁判与最终交付。高熵执行工具（`pwsh`、`bash`、`edit`、`write`、`grep`、`read_image`、`web_search`、`web_fetch`）仅挂载在 Worker 上，主上下文不会被冗长的命令行试错和搜索日志稀释；纯问答与轻量 `read`/`glob` 仍由主协调器 1 步零开销直答。
- **四类正交专家（执行面）**：`moa_dispatch` 可并行调度最多 20 个干净上下文的持久化 Worker——`Investigator`（只读查证与诊断）、`Executor`（代码修改、构建与测试）、`Critic`（独立审阅与可复现核查）、`Researcher`（联网与文档检索）；`moa_branch` 支持从已提交历史分叉，进行反事实方案对比。
- **自适应工作区与算力路由**：`workspace` 默认 `auto`——只读角色、非 Git 目录和单写者任务直接在 `shared` 共享工作区运行，并发启动 ≥ 2 个写任务时自动使用独立 Git worktree 隔离并行写入（显式 `isolated` 保持严格校验），并通过 `moa_workspace`（`diff` / `land`）免 shell 检视差异与安全合流。每次派发可独立配置 `effort`（`low` / `medium` / `high`，通过原生 `agent.model.select()` 路由）、可选 `model`、`evidence_required` 与 `constraints`。
- **直接通信与干净止损**：支持同伴点对点通信（`moa_message` 提供 `steer`/`queue` 异步通知与带死锁检测的同步 `request`/`reply_to`）、状态观察（`moa_observe`）与干净销毁重派（`moa_stop(destroy=true)`）；长耗时命令自动转入原生后台任务并在完成后回流。
- **会话隔离记忆与指针回传**：每个会话的 `notes.md`、`archived.md`、`rubrics.md` 与落盘报告独立保存在 `<workspace>/.moa/sessions/<projectId>/`，通过主协调器专属 `moa_notes` 维护，消除跨会话污染；跨任务可复用的已证实事实沉淀在共享的 `context/index.md`（`moa_context`）。超过内联阈值（默认 6,000 字符）的子报告自动落盘并以有界预览 + 文件指针回传（**Pointer over Payload**）。
- **风险触发式独立盲检**：纯对话与单次干净只读查证零额外验证开销；一旦任务涉及 `Executor` 写入、工作区变更、多 Worker 综合、异常恢复或显式 `moa_review`，系统会在交付前自动运行隔离于主线程推理链的 Rubric Builder 与 Blind Outcome Verifier，对照原始需求与一手产物核验闭环。

在已启用 MoA+ 的主会话中输入 `@`，还可使用五个内置中文编排模板（**并行攻坚**、**多方会审**、**协同探索**、**迭代精修**、**统筹推进**），展开后可直接编辑发送。详见[编排指南](docs/orchestration.md)。

---

## 快速开始

当前稳定版：**[MoA+ v0.3.4](https://github.com/Burns1028/moa-plus/releases/tag/v0.3.4)**。需要 **Node 24.9+**、npm 和 Git。

克隆仓库并启动独立的 Web 运行时（内置匹配的 DSH `0.2.1-rc.3` 兼容环境，不会改动你本机的 Desktop 应用或 `~/.dsh`）：

```sh
git clone --branch v0.3.4 --single-branch https://github.com/Burns1028/moa-plus.git
cd moa-plus
npm ci
node scripts/apply-native-compat.mjs --dry-run
node scripts/apply-native-compat.mjs --backup "$PWD/.superpowers/native-backup"
npm run build
node scripts/moa.mjs setup --dir /absolute/empty-moa-runtime
node scripts/moa.mjs start --dir /absolute/empty-moa-runtime
```

启动后在原生设置中配置模型，新建会话并在首条消息前点亮 **MoA+** 即可开始。

- Desktop Next（DSH `0.2.2-rc.1`）安装与各平台支持矩阵见[原生兼容配置](docs/native-compatibility.md)。
- 模型配置、`doctor` 自检与回滚步骤见[首次运行指南](docs/quickstart.md)和[兼容说明](docs/compatibility.md)。

---

## 原生交互

MoA+ 完全复用 DSH 原生界面与交互语义：

- **会话级切换**：发送首条消息前点击 **MoA+** 字标启用，会话启动后锁定为该会话模式。
- **主会话里的进展**。主助手可以在工作中途告诉你哪些发现会影响结果。想看子助手的往来，可以点开对应的子会话。最终答复出现后，展开本轮过程即可回看进展。
- **胶囊即子会话**：点击消息流中的 Worker 胶囊（或在侧边栏展开主会话）即可进入对应的原生子会话，随时直接向子智能体补充指令，主协调器会自动感知你的变更。
- **随时人机纠偏**：团队执行期间主会话保持清爽可响应，原生 `steer`、`queue`、附件与文件引用照常可用。
- **子智能体时间线与工作笔记**。在会话的视图菜单里点「子智能体」，就能按轮查看输入、输出和文件产物。工作笔记也可以从这里打开。

---

## 文档与参与

- [角色、生命周期与常见流程](docs/moa-architecture.md)
- [自适应协调与 `@` 编排指南](docs/orchestration.md)
- [代码架构](docs/architecture.md) · [工具 API](docs/tool-api.md)
- [首次运行指南](docs/quickstart.md) · [原生兼容配置](docs/native-compatibility.md) · [兼容与回滚](docs/compatibility.md)
- [验证记录](docs/verification.md) · [变更日志](CHANGELOG.md)
- [构建、测试与贡献指南](CONTRIBUTING.md) · [反馈问题](https://github.com/Burns1028/moa-plus/issues/new?template=project-mode-trial.yml)

MoA+ 是 DeepSeek Harness 的非官方插件（包名 `dsh-plugin-project-mode`）。

MIT License · 见 [LICENSE](LICENSE) 与 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
