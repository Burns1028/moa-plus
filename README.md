![MoA+ — Intelligence, multiplied. A Coordinator connects specialist Workers through isolated contexts, direct messaging, and shared knowledge in DeepSeek Harness.](docs/media/moa-plus-banner.png)

# MoA+

**Multi-agent collaboration for DeepSeek Harness — scaling a single base model's effective intelligence through structured parallelism and independent blind verification.**

[简体中文](README.zh.md) | English

[Architecture](#architecture) · [Quick start](#quick-start) · [Native experience](#native-experience) · [Documentation](#documentation)

[![MoA+ real multi-agent collaboration walkthrough](docs/media/moa-plus-workflow.gif)](docs/media/moa-plus-workflow.mp4)

> Live collaboration walkthrough: two Workers build a CLI together, exchange messages directly, and fold a human instruction from a child session back into the Coordinator. [Watch full MP4](docs/media/moa-plus-workflow.mp4) · [Reproduce this task](docs/demo-moa-plus.md)

---

## Architecture

![Coordinator directs persistent Workers; peers exchange messages and share indexed knowledge on the same native DSH runtime.](docs/media/moa-collaboration.svg)

Single-threaded agents hit three structural ceilings on deep debugging, large codebase exploration, and high-stakes edits: **context rot**, **serial latency**, and **self-confirmation bias**. MoA+ separates work into a clean control plane, execution plane, and independent verification plane on top of DSH's native runtime:

- **Thin Coordinator (Control Plane)**: owns user intent, decomposition, evidence arbitration, and final delivery. High-entropy execution tools (`pwsh`, `bash`, `edit`, `write`, `grep`, `read_image`, `web_search`, `web_fetch`) live exclusively on Workers so raw shell logs and failed trials never pollute the main context. Pure Q&A and lightweight `read`/`glob` lookups still finish directly in 1 step with zero overhead.
- **Four Orthogonal Specialists (Execution Plane)**: `moa_dispatch` runs up to 20 isolated persistent Workers in parallel — `Investigator` (read-only evidence gathering and diagnosis), `Executor` (edits, builds, and tests), `Critic` (independent review and reproducible checks), and `Researcher` (web and documentation lookup). `moa_branch` forks committed history for counterfactual comparisons.
- **Adaptive Workspaces & Compute Routing**: `workspace` defaults to `auto` — read-only roles, non-Git directories, and single-writer tasks run directly in `shared` mode, while >= 2 concurrent write workers automatically isolate edits in Git worktrees (explicit `isolated` stays strict) with Coordinator-level `moa_workspace` (`diff` / `land`) inspection and 3-way merge landing. Each assignment accepts per-worker `effort` (`low` / `medium` / `high` via native `agent.model.select()`), optional `model`, `evidence_required`, and `constraints`.
- **Direct Messaging & Clean Pivoting**: `moa_message` supports asynchronous `notify` (`steer`/`queue`) and deadlock-checked blocking `request`/`reply_to`; `moa_observe` inspects status or waits natively; `moa_stop(destroy=true)` cleanly discards stale or polluted branches before redirecting. Slow tools promote to native background jobs automatically.
- **Session-Isolated Memory & Pointer over Payload**: each session stores its own `notes.md`, `archived.md`, `rubrics.md`, and offloaded reports under `<workspace>/.moa/sessions/<projectId>/` via Coordinator-only `moa_notes`, eliminating cross-session contamination, while `context/index.md` (`moa_context`) preserves workspace-shared verified facts. Oversized worker reports (> 6,000 chars) automatically offload to disk and return a bounded preview plus file pointer.
- **Risk-Triggered Blind Verification**: direct chat and single clean read-only lookups close with zero verification overhead. Whenever a task runs an `Executor`, mutates workspace files, synthesizes multiple workers, recovers from errors, or invokes `moa_review`, MoA+ automatically triggers a hidden Rubric Builder and an independent blind Outcome Verifier (isolated from the Coordinator's reasoning chain) to verify primary artifacts against the original human request.

Typing `@` in an enabled MoA+ Coordinator also exposes five built-in orchestration packs (**并行攻坚**, **多方会审**, **协同探索**, **迭代精修**, **统筹推进**) that expand into editable prompts. See the [orchestration guide](docs/orchestration.md).

---

## Quick start

Current stable release: **[MoA+ v0.3.4](https://github.com/Burns1028/moa-plus/releases/tag/v0.3.4)**. Requires **Node 24.9+**, npm, and Git.

Clone the repository and launch an isolated Web runtime (prepared with the matching DSH `0.2.1-rc.3` compatibility profile without touching your personal Desktop app or `~/.dsh`):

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
- **Workers timeline & working notes**. Open *Views → Workers* for each Worker’s inputs, outputs, and files by turn. The same menu opens the session’s working notes.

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
