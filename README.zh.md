![MoA+ — Intelligence, multiplied. Coordinator 连接多个专业 Worker，通过独立会话、直接通信与共享工作区协作。](docs/media/moa-plus-banner.png)

# MoA+

**DeepSeek Harness 的多智能体协作插件。让子助手并行处理独立任务，随时向其中一位补充要求，最后在主会话里看结论。**

[English](README.md) | 简体中文

[架构设计](#架构设计) · [快速开始](#快速开始) · [原生交互](#原生交互) · [文档](#文档与参与)

[![MoA+ 真实多智能体协作演示](docs/media/moa-plus-workflow.gif)](docs/media/moa-plus-workflow.mp4)

> 这段视频回放了 v0.2.0 的真实任务。两名子助手协作实现命令行工具，用户在子会话里追加了要求。[观看完整 MP4](docs/media/moa-plus-workflow.mp4) · [用 v0.4.1 试做同一任务](docs/demo-moa-plus.md)

---

## 架构设计

已有信息够用时，主助手可以直接回答。遇到复杂排障，它可以让一名子助手追踪失败的请求，同时让另一名子助手核对服务是否宕机。两边各自汇报，主助手对照证据后给你一个结论。

MoA+ 在 DSH 上增加六个协调工具。

- **分派和分支。** `moa_dispatch` 每次为一个交付目标新建一名助手，独立任务可并行。主助手可用 `moa_branch` 让新助手继承主会话或直属子助手已提交的对话和工具结果。
- **消息沟通。** 用 `moa_message` 让原助手接着做，或向它提问。主助手可以通过 `moa_send_user_message` 在工作中途告诉你重要进展。
- **观察和停止。** `moa_observe` 查看进度或等待汇报。`moa_stop` 停止子助手，也可以让它接手调整后的任务。

主助手自主决定如何分工，用任务名写明职责，用 [`access`](docs/moa-architecture.md#选择角色) 选择完成整项工作所需的 DSH 工具。子助手记录使用以下角色名。

- **Reader** 在本地检索文件、查看文本和图片。
- **Editor** 用 DSH 的文件工具读写本地文件。例如，读几份日志并写成报告，整个过程无需启动命令行。
- **Researcher** 检索网页和文件。
- **LocalExecutor** 读写本地文件、运行命令和测试，管理后台作业。
- **Executor** 使用 DSH 授权的原生工具，包括已启用的技能和外部集成。

核对已有日志可以选 `read_only`。需要复现故障、修改代码并运行测试时，可以选 `read_write_and_run`。需要调用技能或外部集成时选 `native_tools`。需要独立判断时，主助手可以另请一名子助手复核。

子助手默认共用工作区，修改同一份材料时可以提前约定各自的范围和顺序。需要独立 Git 工作树时，可以指定 `workspace: "isolated"`。设置 `thinCoordinator: false` 后，主助手也能使用 DSH 授权的执行工具。

在已启用 MoA+ 的主会话中输入 `@`，还可使用五个内置中文编排模板（**并行攻坚**、**多方会审**、**协同探索**、**迭代精修**、**统筹推进**），展开后可直接编辑发送。详见[编排指南](docs/orchestration.md)。

---

## 快速开始

下面的命令安装稳定版 **[MoA+ v0.4.1](https://github.com/Burns1028/moa-plus/releases/tag/v0.4.1)** 和配套的原生兼容配置。已检出该标签的用户可在仓库根目录从 `npm ci` 开始执行。

需要 **Node 24.9+**、npm 和 Git。每次测试不同构建时，请在仓库外另选一个空目录。以下示例在 `$HOME/moa-plus-web-0.4.1` 中准备独立的 DSH `0.2.1-rc.3` Web 环境，不影响本机 Desktop 应用或 `~/.dsh`。

```sh
git clone --branch v0.4.1 --single-branch https://github.com/Burns1028/moa-plus.git moa-plus-0.4.1
cd moa-plus-0.4.1
npm ci
node scripts/apply-native-compat.mjs --dry-run
node scripts/apply-native-compat.mjs --backup "$PWD/.superpowers/native-backup"
npm run build
node scripts/moa.mjs setup --dir "$HOME/moa-plus-web-0.4.1"
node scripts/moa.mjs doctor --dir "$HOME/moa-plus-web-0.4.1"
node scripts/moa.mjs start --dir "$HOME/moa-plus-web-0.4.1"
```

确认 `doctor` 自检通过后再启动。进入原生设置配置模型，新建会话，在首条消息前点亮 **MoA+**。首次引导可以填入示例任务，你可以编辑后再发送。

**从 v0.3.x 升级时**，请保留旧环境及其中的会话，在新目录安装 Web 版。新版只提供上述六个协调工具，多个写入者也默认共享工作区。需要分开修改时请显式指定 `workspace: "isolated"`。自定义提示词和配置的迁移方式见[升级说明](docs/moa-architecture.md#从旧版升级)。

- Desktop Next（DSH `0.2.2-rc.1`）安装与各平台支持矩阵见[原生兼容配置](docs/native-compatibility.md)。
- 模型配置、`doctor` 自检与回滚步骤见[首次运行指南](docs/quickstart.md)和[兼容说明](docs/compatibility.md)。

---

## 原生交互

- **会话级切换。** 发送首条消息前点击 **MoA+** 字标启用，会话启动后锁定为该会话模式。
- **主会话里的进展**。主助手可以在工作中途告诉你哪些发现会影响结果。想看子助手的往来，可以点开对应的子会话。最终答复出现后，展开本轮过程即可回看进展。
- **进入子会话。** 点击消息流中的 Worker 胶囊（或在侧边栏展开主会话）即可进入对应的原生子会话，随时直接向子智能体补充指令，主协调器会自动感知你的变更。
- **中途补充要求。** 团队执行期间主会话保持清爽可响应，原生 `steer`、`queue`、附件与文件引用照常可用。
- **子智能体时间线。** 在会话的视图菜单里点「子智能体」，按轮查看输入、输出和文件产物。

---

## 文档与参与

- [角色、生命周期与常见流程](docs/moa-architecture.md)
- [用 `@` 选择协作方案](docs/orchestration.md)
- [代码架构](docs/architecture.md) · [工具 API](docs/tool-api.md)
- [首次运行指南](docs/quickstart.md) · [原生兼容配置](docs/native-compatibility.md) · [兼容与回滚](docs/compatibility.md)
- [验证记录](docs/verification.md) · [变更日志](CHANGELOG.md)
- [构建、测试与贡献指南](CONTRIBUTING.md) · [反馈问题](https://github.com/Burns1028/moa-plus/issues/new?template=project-mode-trial.yml)

MoA+ 是 DeepSeek Harness 的非官方插件（包名 `dsh-plugin-project-mode`）。

MIT License · 见 [LICENSE](LICENSE) 与 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
