![MoA+ — Intelligence, multiplied. A Coordinator connects specialist Workers through separate conversations, direct messages, and a shared workspace in DeepSeek Harness.](docs/media/moa-plus-banner.png)

# MoA+

**DeepSeek Harness 的多智能体协作插件。子助手并行处理任务，你可以随时补充要求，最后在主会话看结论。** [中文快速开始](README.zh.md#快速开始)

**Multi-agent collaboration for DeepSeek Harness. Run independent tasks in parallel, steer individual Workers, and get one answer in the main conversation.**

[简体中文](README.zh.md) | English

[Architecture](#architecture) · [Quick start](#quick-start) · [Native experience](#native-experience) · [Documentation](#documentation)

[![MoA+ real multi-agent collaboration walkthrough](docs/media/moa-plus-workflow.gif)](docs/media/moa-plus-workflow.mp4)

> This walkthrough replays a v0.2.0 task. Two Workers build a CLI and exchange messages. A user adds a requirement in a Worker conversation. [Watch full MP4](docs/media/moa-plus-workflow.mp4) · [Try the task on v0.4.1](docs/demo-moa-plus.md)

---

## Architecture

The Coordinator can answer directly from the conversation. For a debugging task, it might ask one Worker to trace a failing request and another to check whether the service was down. Both report their findings to the Coordinator, who reconciles the evidence and replies to you.

MoA+ adds six coordination tools to DSH.

- **Delegate and branch.** `moa_dispatch` starts one Worker per deliverable. Independent calls can run in parallel. `moa_branch` starts a new Worker for a specific follow-up using committed conversation and tool results from a direct Worker or the Coordinator’s own session.
- **Exchange messages.** Use `moa_message` to continue with the same Worker or ask a question. `moa_send_user_message` lets the Coordinator share an important update with you while work continues.
- **Follow and stop work.** `moa_observe` reads progress or waits for reports. `moa_stop` stops a Worker and can give it a revised task.

Name each assignment for the work it covers. Use [`access`](docs/tool-api.md#choose-a-role-by-the-tools-needed) to select the DSH tools needed for the whole assignment. The Coordinator decides how to divide the work. The following role names appear in Worker records.

- **Reader** searches local files and reads text and images.
- **Editor** reads and writes local files using DSH file tools. It can turn existing material into a report without running commands.
- **Researcher** searches the web and reads files.
- **LocalExecutor** reads and writes files, runs commands and tests, and manages background jobs.
- **Executor** uses the native tools available in DSH, including enabled skills and integrations.

Use `read_only` to check a saved log, `read_write_and_run` to reproduce and fix a failure and run tests, or `native_tools` for skills and integrations. The Coordinator can request an independent check when needed.

Workers share the workspace by default. Coordinate overlapping edits before changing the same files. Request `workspace: "isolated"` for a separate Git worktree. Set `thinCoordinator: false` to let the Coordinator use DSH's permitted execution tools as well.

Type `@` in the main MoA+ conversation to choose one of five editable prompts (**并行攻坚**, **多方会审**, **协同探索**, **迭代精修**, **统筹推进**). See the [collaboration guide](docs/orchestration.md).

---

## Quick start

Install **[MoA+ v0.4.1](https://github.com/Burns1028/moa-plus/releases/tag/v0.4.1)** with its matching native compatibility profile. If you already have this tag checked out, start at `npm ci` in its root directory.

You’ll need **Node 24.9+**, npm and Git. Use a new, empty directory outside the checkout for each build. This example prepares DSH `0.2.1-rc.3` in `$HOME/moa-plus-web-0.4.1`, separate from your Desktop app and `~/.dsh`.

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

After `doctor` passes, start the Web UI. Configure a model in native settings, open a new conversation, and toggle **MoA+** on before your first message. The guide can fill in a sample task for you to edit and send.

**Upgrading from v0.3.x?** Keep the previous runtime for its conversations. Use a fresh Web directory and [update custom prompts and settings](docs/quickstart.md#upgrade-from-v03x) for the six tools. Workers now share the workspace even when several can write. Request `workspace: "isolated"` for a separate Git worktree.

- For Desktop Next (DSH `0.2.2-rc.1`) setup and platform support details, see [native compatibility profiles](docs/native-compatibility.md).
- For model setup, `doctor` diagnostics, and rollback instructions, see the [first-run guide](docs/quickstart.md) and [compatibility guide](docs/compatibility.md).

---

## Native experience

MoA+ integrates directly into DSH's native interface and interaction model:

- **Per-conversation toggle**: click the **MoA+** wordmark before the first message to enable the mode; once started, the conversation keeps that identity.
- **Updates in the main chat**. The Coordinator can share a finding while work continues. Open a Worker to follow its conversations. After the final answer, earlier updates are available in the turn’s process.
- **Capsules are live child conversations**: click any Worker capsule (or expand the Coordinator in the sidebar) to open its native conversation and give direct instructions; the Coordinator observes your updates automatically.
- **Live human steering**: while Workers execute, the Coordinator stays clean and responsive to native `steer`, `queue`, attachments, and file references.
- **Worker timeline.** Open *Views → Workers* for each Worker’s inputs, outputs, and files by turn.

---

## Documentation

- [Roles, lifecycle, and common flows](docs/moa-architecture.md)
- [Choosing a collaboration prompt with `@`](docs/orchestration.md)
- [Code architecture](docs/architecture.md) · [Tool API](docs/tool-api.md)
- [First-run guide](docs/quickstart.md) · [Native compatibility profiles](docs/native-compatibility.md) · [Compatibility & rollback](docs/compatibility.md)
- [Verification records](docs/verification.md) · [Changelog](CHANGELOG.md)
- [Build, test, and contributing](CONTRIBUTING.md) · [Report an issue](https://github.com/Burns1028/moa-plus/issues/new?template=project-mode-trial.yml)

MoA+ is an unofficial plugin for DeepSeek Harness (package name `dsh-plugin-project-mode`).

MIT License · See [LICENSE](LICENSE) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
