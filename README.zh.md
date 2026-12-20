![MoA+ — Intelligence, multiplied. Coordinator 连接多个专业 Worker，通过独立会话、直接通信与共享工作区协作。](docs/media/moa-plus-banner.png)

# MoA+

**DeepSeek Harness 的多智能体协作插件。让子助手并行处理独立任务，随时向其中一位补充要求，最后在主会话里看结论。**

[English](README.md) | 简体中文

[架构设计](#架构设计) · [快速开始](#快速开始) · [原生交互](#原生交互) · [文档](#文档与参与)

[![MoA+ 真实多智能体协作演示](docs/media/moa-plus-workflow.gif)](docs/media/moa-plus-workflow.mp4)

> 真实协作任务演示：两名 Worker 协同实现 CLI、直接交换消息，并同步用户在子会话中追加的要求。[观看完整 MP4](docs/media/moa-plus-workflow.mp4) · [复现步骤](docs/demo-moa-plus.md)

---

## 架构设计

已有信息够用时，主助手可以直接回答。遇到复杂排障，它可以让一名子助手追踪失败的请求，同时让另一名子助手核对服务是否宕机。两边各自汇报，主助手对照证据后给你一个结论。

MoA+ 在 DSH 上增加六个协调工具。

- **分派和分支。** `moa_dispatch` 一次最多分派 20 名子助手。`moa_branch` 让新助手继承指定会话已提交的历史。
- **消息沟通。** 助手之间用 `moa_message` 沟通。主助手可以通过 `moa_send_user_message` 在工作中途告诉你重要进展。
- **观察和停止。** `moa_observe` 查看进度或等待汇报。`moa_stop` 停止子助手，也可以让它接手调整后的任务。

子助手默认共用工作区，每项改动指定一位写入者。需要独立 Git 工作树时，可以指定 `workspace: "isolated"`。调查员（`Investigator`）负责查证，研究员（`Researcher`）检索资料，执行员（`Executor`）修改文件、运行测试。遇到需要独立复核的结论，主助手可请核查员（`Critic`）检查证据。执行工具和权限由 DSH 提供。默认由子助手执行命令，设置 `thinCoordinator: false` 后，主助手也能使用 DSH 授权的执行工具。

在已启用 MoA+ 的主会话中输入 `@`，还可使用五个内置中文编排模板（**并行攻坚**、**多方会审**、**协同探索**、**迭代精修**、**统筹推进**），展开后可直接编辑发送。详见[编排指南](docs/orchestration.md)。

---

## 快速开始

上文的六个协调工具对应这份源码。下方命令安装的是稳定版 **[MoA+ v0.3.4](https://github.com/Burns1028/moa-plus/releases/tag/v0.3.4)**，它仍使用此前的工具集。要体验这份源码，请在当前仓库根目录从 `npm ci` 开始执行。

需要 **Node 24.9+**、npm 和 Git。每次测试不同构建时，请在仓库外另选一个空目录。以下示例在 `$HOME/moa-plus-web` 中准备独立的 DSH `0.2.1-rc.3` Web 环境，不影响本机 Desktop 应用或 `~/.dsh`。

```sh
git clone --branch v0.3.4 --single-branch https://github.com/Burns1028/moa-plus.git
cd moa-plus
npm ci
node scripts/apply-native-compat.mjs --dry-run
node scripts/apply-native-compat.mjs --backup "$PWD/.superpowers/native-backup"
npm run build
node scripts/moa.mjs setup --dir "$HOME/moa-plus-web"
node scripts/moa.mjs start --dir "$HOME/moa-plus-web"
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
- **子智能体时间线。** 在会话的视图菜单里点「子智能体」，按轮查看输入、输出和文件产物。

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
