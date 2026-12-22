![MoA+ — Intelligence, multiplied. Coordinator 连接多个专业 Worker，通过独立会话、直接通信与共享工作区协作。](docs/media/moa-plus-banner.png)

# MoA+

**DeepSeek Harness 的多智能体协作插件。让子助手并行处理独立任务，随时向其中一位补充要求，最后在主会话里看结论。**

[English](README.md) | 简体中文

[架构设计](#架构设计) · [快速开始](#快速开始) · [原生交互](#原生交互) · [文档](#文档与参与)

[![MoA+ 真实多智能体协作演示](docs/media/moa-plus-workflow.gif)](docs/media/moa-plus-workflow.mp4)

> 这段视频回放了 v0.2.0 的真实任务。两名子助手协作实现命令行工具，用户在子会话里追加了要求。[观看完整 MP4](docs/media/moa-plus-workflow.mp4) · [试做同一任务](docs/demo-moa-plus.md)

---

## 架构设计

对话里的信息足够时，主助手可以直接回答。比如要修一个命令行工具的缺陷，一名子助手可以负责复现、修复和测试，另一名同时核对文档里约定的行为。两人完成后自动汇报，主助手给出结论。你再要求补一个测试时，原助手可以沿用已有对话和测试结果接着做。

MoA+ 在 DSH 中提供[五个协调工具](docs/tool-api.md)。

- **分工。** 每次调用 `moa_spawn` 新建一名子助手，指定名字和任务。独立任务可以并行。新任务需要已有证据时，指定 `source` 即可继承一名直属子助手已提交的对话和工具结果。
- **沟通。** `moa_message` 让原助手接着做或回答问题。主助手可以用 `moa_send_user_message` 告知你影响结果的重要进展。
- **等待与停止。** `moa_wait` 等待全部或指定的直属子助手。`moa_stop` 停止执行，默认保留会话。

新助手使用 DSH 原生 Executor，实际权限由 DSH 控制。子助手默认共享工作区，建议每项改动由一人写入。需要独立 Git 工作树时指定 `workspace: "isolated"`。设置 `thinCoordinator: false` 后，主助手也能使用 DSH 授权的执行工具。

在已启用 MoA+ 的主会话中输入 `@`，还可使用五个内置中文编排模板（**并行攻坚**、**多方会审**、**协同探索**、**迭代精修**、**统筹推进**），展开后可直接编辑发送。详见[编排指南](docs/orchestration.md)。

---

## 快速开始

从源码安装 **MoA+ v0.4.1** 时，请在这份源码的仓库根目录运行以下命令。安装稳定版请按[最近一次正式发布](https://github.com/Burns1028/moa-plus/releases/latest)的说明操作。

需要 **Node 24.9+**、npm 和 Git。每次测试不同构建时，请在仓库外另选一个空目录。以下示例在 `$HOME/moa-plus-web-0.4.1` 中准备独立的 DSH `0.2.1-rc.3` Web 环境，不影响本机 Desktop 应用或 `~/.dsh`。

```sh
npm ci
node scripts/apply-native-compat.mjs --dry-run
node scripts/apply-native-compat.mjs --backup "$PWD/.superpowers/native-backup"
npm run build
node scripts/moa.mjs setup --dir "$HOME/moa-plus-web-0.4.1"
node scripts/moa.mjs doctor --dir "$HOME/moa-plus-web-0.4.1"
node scripts/moa.mjs start --dir "$HOME/moa-plus-web-0.4.1"
```

确认 `doctor` 自检通过后再启动。进入原生设置配置模型，新建会话，在首条消息前点亮 **MoA+**。首次引导可以填入示例任务，你可以编辑后再发送。

**从旧版升级**时，请保留旧环境和会话，在新目录安装 Web 版。自定义提示词和配置的迁移方式见[升级说明](docs/moa-architecture.md#从旧版升级)。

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

- [子会话与协作流程](docs/moa-architecture.md)
- [用 `@` 选择协作方案](docs/orchestration.md)
- [代码架构](docs/architecture.md) · [工具 API](docs/tool-api.md)
- [首次运行指南](docs/quickstart.md) · [原生兼容配置](docs/native-compatibility.md) · [兼容与回滚](docs/compatibility.md)
- [验证记录](docs/verification.md) · [变更日志](CHANGELOG.md)
- [构建、测试与贡献指南](CONTRIBUTING.md) · [反馈问题](https://github.com/Burns1028/moa-plus/issues/new?template=project-mode-trial.yml)

MoA+ 是 DeepSeek Harness 的非官方插件（包名 `dsh-plugin-project-mode`）。

MIT License · 见 [LICENSE](LICENSE) 与 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
