![MoA+ — Intelligence, multiplied. A Coordinator connects specialist Workers through separate conversations, direct messages, and a shared workspace in DeepSeek Harness.](docs/media/moa-plus-banner.png)

# MoA+

**Multi-agent collaboration for DeepSeek Harness. Run independent tasks in parallel, steer individual Workers, and get one answer in the main conversation.**

[简体中文](README.zh.md) | English

[Architecture](#architecture) · [Quick start](#quick-start) · [Native experience](#native-experience) · [Documentation](#documentation)

[![MoA+ real multi-agent collaboration walkthrough](docs/media/moa-plus-workflow.gif)](docs/media/moa-plus-workflow.mp4)

> Live collaboration walkthrough: two Workers build a CLI together, exchange messages directly, and fold a human instruction from a child session back into the Coordinator. [Watch full MP4](docs/media/moa-plus-workflow.mp4) · [Reproduce this task](docs/demo-moa-plus.md)

---

## Architecture

The Coordinator can answer directly from the conversation. For a debugging task, it might ask one Worker to trace a failing request and another to check whether the service was down. Both report their findings to the Coordinator, who reconciles the evidence and replies to you.

MoA+ adds six coordination tools to DSH.

- **Delegate and branch.** `moa_dispatch` can start up to 20 Workers in a batch. `moa_branch` starts a new Worker with a copy of a session's committed history.
- **Exchange messages.** `moa_message` connects participants. `moa_send_user_message` lets the Coordinator share an important update with you while work continues.
- **Follow and stop work.** `moa_observe` reads progress or waits for reports. `moa_stop` stops a Worker and can give it a revised task.

Workers share the workspace by default. Give each change one writer. Request `workspace: "isolated"` for a separate Git worktree. An `Investigator` gathers evidence, a `Researcher` looks up sources, and an `Executor` edits files or runs tests. When a claim needs a second opinion, the Coordinator can ask a `Critic` to check it. DSH supplies the underlying tools and permissions. By default, Workers handle execution. Set `thinCoordinator: false` to let the Coordinator use DSH's permitted execution tools as well.

Type `@` in the main MoA+ conversation to choose one of five editable prompts (**并行攻坚**, **多方会审**, **协同探索**, **迭代精修**, **统筹推进**). See the [collaboration guide](docs/orchestration.md).

---

## Quick start

The six tools above describe this source checkout. The commands below install **[MoA+ v0.3.4](https://github.com/Burns1028/moa-plus/releases/tag/v0.3.4)**, the stable release with the earlier tool set. To test this checkout instead, open its root directory and start at `npm ci`.

You’ll need **Node 24.9+**, npm and Git. Use a new, empty directory outside the checkout for each build. This example prepares DSH `0.2.1-rc.3` in `$HOME/moa-plus-web`, separate from your Desktop app and `~/.dsh`.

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

Configure a model in native settings, open a new conversation, and toggle **MoA+** on before your first message.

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
- [Adaptive coordination and `@` packs](docs/orchestration.md)
- [Code architecture](docs/architecture.md) · [Tool API](docs/tool-api.md)
- [First-run guide](docs/quickstart.md) · [Native compatibility profiles](docs/native-compatibility.md) · [Compatibility & rollback](docs/compatibility.md)
- [Verification records](docs/verification.md) · [Changelog](CHANGELOG.md)
- [Build, test, and contributing](CONTRIBUTING.md) · [Report an issue](https://github.com/Burns1028/moa-plus/issues/new?template=project-mode-trial.yml)

MoA+ is an unofficial plugin for DeepSeek Harness (package name `dsh-plugin-project-mode`).

MIT License · See [LICENSE](LICENSE) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
