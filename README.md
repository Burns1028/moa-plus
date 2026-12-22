![MoA+ — Intelligence, multiplied. A Coordinator connects specialist Workers through separate conversations, direct messages, and a shared workspace in DeepSeek Harness.](docs/media/moa-plus-banner.png)

# MoA+

**DeepSeek Harness 的多智能体协作插件。子助手并行处理任务，你可以随时补充要求，最后在主会话看结论。** [中文快速开始](README.zh.md#快速开始)

**Multi-agent collaboration for DeepSeek Harness. Run independent tasks in parallel, steer individual Workers, and get one answer in the main conversation.**

[简体中文](README.zh.md) | English

[Architecture](#architecture) · [Quick start](#quick-start) · [Native experience](#native-experience) · [Documentation](#documentation)

[![MoA+ real multi-agent collaboration walkthrough](docs/media/moa-plus-workflow.gif)](docs/media/moa-plus-workflow.mp4)

> This walkthrough replays a v0.2.0 task. Two Workers build a CLI and exchange messages. A user adds a requirement in a Worker conversation. [Watch full MP4](docs/media/moa-plus-workflow.mp4) · [Try the task](docs/demo-moa-plus.md)

---

## Architecture

When the answer is already in the conversation, the Coordinator can reply directly. For a bug in a command-line tool, one Worker can reproduce the bug, fix it and run the tests. Another can check the published behavior independently. Both report back automatically. If you ask for one more test, the original Worker can continue with its files, conversation and test output.

MoA+ adds [five coordination tools](docs/tool-api.md) to DSH.

- **Start work.** `moa_spawn` creates one Worker with a name and a task. Independent assignments can run in parallel. An optional `source` lets a new Worker inherit a direct child’s committed conversation and tool results.
- **Stay in touch.** `moa_message` continues an existing conversation. The Coordinator can use `moa_send_user_message` to share an important update while work continues.
- **Wait or stop.** `moa_wait` waits for all or selected direct Workers. `moa_stop` stops a Worker and keeps its session by default.

New Workers use the native DSH Executor with DSH permissions. They share a workspace by default. Give each change one writer, or request `workspace: "isolated"` for a separate Git worktree. Set `thinCoordinator: false` if the Coordinator also needs native execution tools.

Type `@` in the main MoA+ conversation to choose one of five editable prompts (**并行攻坚**, **多方会审**, **协同探索**, **迭代精修**, **统筹推进**). See the [collaboration guide](docs/orchestration.md).

---

## Quick start

For **MoA+ v0.4.1**, run these commands in the root of this checkout. For a stable installation, follow the instructions from the [latest release](https://github.com/Burns1028/moa-plus/releases/latest).

You’ll need **Node 24.9+**, npm and Git. Use a new, empty directory outside the checkout for each build. This example prepares DSH `0.2.1-rc.3` in `$HOME/moa-plus-web-0.4.1`, separate from your Desktop app and `~/.dsh`.

```sh
npm ci
node scripts/apply-native-compat.mjs --dry-run
node scripts/apply-native-compat.mjs --backup "$PWD/.superpowers/native-backup"
npm run build
node scripts/moa.mjs setup --dir "$HOME/moa-plus-web-0.4.1"
node scripts/moa.mjs doctor --dir "$HOME/moa-plus-web-0.4.1"
node scripts/moa.mjs start --dir "$HOME/moa-plus-web-0.4.1"
```

After `doctor` passes, start the Web UI. Configure a model in native settings, open a new conversation, and toggle **MoA+** on before your first message. The guide can fill in a sample task for you to edit and send.

**Upgrading?** Keep the previous runtime for its conversations. Use a fresh Web directory and [update custom prompts and settings](docs/quickstart.md#upgrading).

- For Desktop Next (DSH `0.2.2-rc.1`) setup and platform support details, see [native compatibility profiles](docs/native-compatibility.md).
- For model setup, `doctor` diagnostics, and rollback instructions, see the [first-run guide](docs/quickstart.md) and [compatibility guide](docs/compatibility.md).

---

## Native experience

- **Per-conversation toggle.** Click **MoA+** before the first message. The conversation keeps that mode.
- **Updates in the main chat.** After the final answer, expand the turn to review earlier updates.
- **Direct instructions.** Click a Worker capsule or expand the Coordinator in the sidebar to open a Worker conversation. Native `steer`, `queue`, attachments and file references remain available.
- **Worker timeline.** Open *Views → Workers* for each Worker’s inputs, outputs and files by turn.

---

## Documentation

- [Worker conversations and common flows](docs/moa-architecture.md)
- [Choosing a collaboration prompt with `@`](docs/orchestration.md)
- [Code architecture](docs/architecture.md) · [Tool API](docs/tool-api.md)
- [First-run guide](docs/quickstart.md) · [Native compatibility profiles](docs/native-compatibility.md) · [Compatibility & rollback](docs/compatibility.md)
- [Verification records](docs/verification.md) · [Changelog](CHANGELOG.md)
- [Build, test, and contributing](CONTRIBUTING.md) · [Report an issue](https://github.com/Burns1028/moa-plus/issues/new?template=project-mode-trial.yml)

MoA+ is an unofficial plugin for DeepSeek Harness (package name `dsh-plugin-project-mode`).

MIT License · See [LICENSE](LICENSE) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
