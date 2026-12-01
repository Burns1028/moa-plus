![MoA+ — Intelligence, multiplied. A Coordinator connects four Workers through direct communication and shared context in DeepSeek Harness.](docs/media/moa-plus-banner.png)

# MoA+

DeepSeek Harness 的多智能体协作插件，支持智能体持续工作、共享知识、直接通信和独立审查。

Multi-agent collaboration for DeepSeek Harness: persistent agents, shared knowledge, direct communication, and independent review.

[简体中文](README.zh.md) | English

**Advancing intelligence through agent collaboration.**

Watch two Workers build a CLI together, exchange messages directly, and bring a human change back to the Coordinator.

[![MoA+: the wordmark control and a real collaboration task](docs/media/moa-plus-workflow.gif)](docs/media/moa-plus-workflow.mp4)

[Watch the MP4](docs/media/moa-plus-workflow.mp4) · [Reproduce this task](docs/demo-moa-plus.md). Newly recorded in the native DSH interface, revisiting a completed real team task. [Recording details](docs/demo-moa-plus.md#what-the-walkthrough-shows).

MoA+ is a **Mixture of Agents collaboration plugin for DeepSeek Harness**. It connects persistent agents through independent contexts, direct communication, and shared knowledge, with the goal of expanding what the whole system can accomplish together.

A Coordinator keeps the goal and overall direction in view. Workers investigate, build, challenge, and review in their own conversations, remaining available for the next assignment. The team can explore different approaches, work in parallel, and carry its findings into later tasks.

[Why MoA+](#why-moa) · [Quick start](#quick-start) · [How it works](#how-it-works) · [Demo](#see-it-in-action) · [Documentation][roles]

## Why MoA+

Single-threaded agents hit three structural ceilings on deep debugging, multi-module exploration, and high-stakes changes that prompt tweaks alone cannot fix:

1. **Context rot (Entropy Isolation)**: raw shell logs, failed trials, and sprawling search output accumulate permanently in the main thread, degrading attention and compounding token cost. MoA+ isolates noisy execution inside clean-context Workers and offloads oversized reports to disk via file pointers (**Pointer over Payload**), keeping the Coordinator's signal-to-noise ratio high.
2. **Self-confirmation bias (Independent Blind Verification)**: writing, rationalizing, and grading inside the same context hides subtle misses. Whenever a task writes files, synthesizes multiple workers, or recovers from errors, MoA+ triggers a hidden Rubric Builder and a blind Outcome Verifier isolated from the Coordinator's reasoning chain to check primary artifacts against the original human request.
3. **Serial latency & uniform compute (True Parallelism + Compute Allocation)**: competing hypotheses and independent slices run concurrently across up to 20 specialist workers, with per-worker reasoning `effort` (`low` / `medium` / `high`) and optional `model` routing.

By design, MoA+ avoids turning simple or interactive work into heavy ceremony:

- **No quality regression on simple tasks**: pure Q&A, conceptual questions, and lightweight `read`/`glob` lookups finish directly in 1 step with zero worker overhead; single clean read-only investigations skip verification. Independent verification activates only when actual risk is present.
- **Native human-in-the-loop steering**: while Workers execute, the Coordinator stays clean and responsive to native `steer`/`queue` redirections or clean branch cancellation; every Worker capsule is also a live child conversation you can open and instruct directly, with changes observed back by the Coordinator.

> **Observed 3-arm benchmarks (DeepSeek-V4.1-Flash High)**: simple direct turn `acknowledge` scored 100/100 (1s, 0 workers, 5.8k tokens); multi-cause incident analysis `analysis-incident` scored 100/100 with parallel workers + blind verification (**42% faster and 28% fewer total tokens** than single-threaded 0.2.12); high-constraint `hard-journal-ledger` scored 100/100 using fewer total tokens than a single agent.

## Quick start

This page documents **[MoA+ v0.3.0](https://github.com/Burns1028/moa-plus/releases/tag/v0.3.0)**.

The release uses the audited **DSH 0.2.1-rc.3** and
**DSH 0.2.2-rc.1 / DSH Next 2.0.22-next** compatibility profiles. The rc.3
profile extends **22 native packages across 50 file paths**. Keep the plugin
and its matching profile from the same release; a stock or differently prepared
runtime cannot substitute for it. See [native compatibility profiles](docs/native-compatibility.md)
for Desktop preparation and the exact supported artifacts.

Requires **Node 24.9+**, npm, and Git. The isolated Web launcher below prepares the pinned rc.3 runtime; Desktop Next uses the separate matching profile.

The updated rc.2 Desktop Next profile supports protected Workers through native nonpersistent PowerShell, and Bash where installed, on Windows. It preserves existing records across Coordinator atomic updates and requires native Windows Job containment. Persistent terminals and unadapted process providers still refuse protected use. The rc.3 profile retains its macOS Seatbelt/Linux bubblewrap requirement; it does not include this Windows extension. See [backend requirements][compatibility] for the supported policy and filesystem scope.

The commands below install the `v0.3.0` release with its matching compatibility profile.

Clone the project and prepare a separate Web runtime:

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

The compatibility command backs up the changed files before extending this checkout's dependencies. Setup prepares an isolated runtime with its own home, configuration, documents, and native backups; it leaves your personal Desktop app and `~/.dsh` profile untouched. Use an empty directory outside the checkout and reuse the same `--dir` for subsequent commands.

Configure the model in native settings, create a conversation, and select **MoA+** before its first message. The first-run hint points to the MoA+ button and offers an editable example after you enable the mode. Mode identity stays fixed after starting. Workspaces default to `auto`: read-only roles and non-Git directories run directly in `shared` mode, while `Executor` workers in Git repositories isolate edits in Git worktrees automatically (explicit `isolated` stays strict). The [first-run guide][quickstart] covers model setup, `doctor`, and recovery; [compatibility][compatibility] covers manual setup and rollback.

For the earlier published Project Mode, follow the [v0.1.23 installation instructions](https://github.com/Burns1028/moa-plus/tree/v0.1.23#quick-start). That tag uses the Project label and the earlier three-extension runtime.

## How it works

![Coordinator directs persistent Workers; peers exchange messages and share indexed knowledge on the same native DSH runtime.](docs/media/moa-collaboration.svg)

### Thin Coordinator, cognitive-execution separation

MoA+ separates cognition from noisy execution at the capability level rather than relying on fragile prompt nudges:

- **Thin Coordinator (Control Plane)**: owns user intent, decomposition, evidence arbitration, risk control, and final delivery. When MoA+ is enabled, heavy and high-entropy execution tools (`pwsh`, `bash`, `edit`, `write`, `grep`, `read_image`, `web_search`, `web_fetch`) are intentionally withheld from the Coordinator so its context never rots under raw command logs or failed trials. Pure chat and conceptual questions still complete directly in 1 step with zero overhead.
- **Four Orthogonal Specialist Roles (Execution Plane)**: `moa_dispatch` launches up to 20 clean-context workers in parallel using four clear roles — `Investigator` (read/inspect/web/shell evidence gathering, no file writes), `Executor` (full native tools for edits, builds, and tests), `Critic` (independent blind review and reproducible checks, no file writes), and `Researcher` (web and document lookup). `moa_branch` forks committed history for counterfactual alternatives.
- **Zero-Friction Workspaces & Heterogeneous Compute**: `workspace` defaults to `auto` — read-only roles and non-Git directories run directly in `shared` mode, while `Executor` workers in Git repositories automatically isolate parallel edits in Git worktrees (explicit `isolated` stays strict). Assignments accept `evidence_required`, `constraints`, per-worker reasoning `effort` (`low` / `medium` / `high` via native `agent.model.select()`), and optional `model` overrides.
- **Direct Communication & Antifragile Pivoting**: `moa_message` supports `notify` (steer/queue) and blocking `request`/`reply_to` with deadlock cycle detection; `moa_observe` inspects status/history or waits natively; `moa_stop(destroy=true)` discards polluted or obsolete branches cleanly before redirecting. Slow tools move to native background jobs and return automatically.

When a Worker turn finishes, its final report returns automatically to `reportTo`. Reports exceeding the inline threshold (default 6,000 chars) are automatically offloaded to the session's private `reports/` directory and delivered to the Coordinator as a bounded preview plus file pointer (**Pointer over Payload**), protecting main-context signal-to-noise ratio.

### Antifragile coordination & optional `@` packs

Default Coordinator guidance trades compute for intelligence cleanly: parallel `Investigator` workers test competing hypotheses on unknown problems; verified findings feed single-owner `Executor` streams; conflicting results trigger targeted factual checks instead of averaging over disagreement; user corrections immediately invalidate stale premises.

An enabled MoA+ Coordinator also offers five bundled `@` prompts: **并行攻坚** for independent slices, **多方会审** for a disputed decision, **协同探索** for tangled exploration, **迭代精修** for iterative artifact review, and **统筹推进** for a task with several collaboration phases. Type `@` and select the Chinese-named candidate by click, Enter, or Tab. The prompt expands into editable composer text; add the task and send normally. Workers and ordinary conversations do not offer these packs.

These are local prompt texts using the existing tools and roles. Native sending, file references, uploads, queue, and steer retain their usual behavior. See the [orchestration guide][orchestration] for pattern boundaries and examples.

### Session-isolated memory, shared knowledge, and risk-triggered blind review

- **Per-session working memory (`moa_notes`)**: each MoA+ session isolates its own `notes.md`, `archived.md`, `rubrics.md`, and offloaded `reports/` under `<workspace>/.moa/sessions/<projectId>/`, preventing unrelated sessions in the same workspace from contaminating one another. The Coordinator manages its own notes exclusively through `moa_notes`, receiving one current full snapshot per inference while superseded copies retire from model input.
- **Workspace-shared verified knowledge (`moa_context`)**: Coordinator and Workers share `context/index.md` for confirmed, cross-task reusable workspace facts with optimistic versioned writes, accessible from both shared and isolated worktrees.
- **Risk-triggered blind verification (Epistemic Gate)**: default `completionVerification: "risk-triggered"` keeps direct chat and single clean read-only lookups at zero helper overhead. Whenever a task invokes an `Executor`, mutates workspace files, coordinates multiple workers, recovers from worker errors, or explicitly calls `moa_review`, MoA+ automatically runs a hidden Rubric Builder and an independent blind Outcome Verifier (isolated from the Coordinator's internal reasoning) against original human requirements and primary artifacts before closure. See [roles and common flows][roles], the [code architecture][architecture], and the [Tool API][tools] for the full contracts.

## See it in action

Select the compact **MoA+ wordmark** before the first message: gray is off and green is on. A started MoA+ conversation keeps it as its fixed identity. The transparent control follows light and dark themes, including while hovered.

MoA+ keeps collaboration in the native DSH interface. **Capsules are child conversations**: click one to open its Worker, or find the same Worker beneath the Coordinator in the sidebar. You can give the Worker instructions directly and use Back to return to the Coordinator. Capsules stay with the turn or message segment where the Worker participated.

An opening Coordinator task remains visible as input in its Worker conversation. Later internal communication appears in compact cards during execution and folds after completion. Cards retain full Markdown and a separate thinking disclosure. New user input remains responsive while the team works.

The closable Workers tab shows a chronological timeline. Each turn contains just input, output, and artifacts. All inputs for that turn stay together; expand a text preview to read the complete Markdown. File links open native attachments and artifacts. The read-only panel uses no model summaries; the notes.md tab keeps current work records nearby.

The demo starts with the wordmark's off/on states and theme adaptation, then opens the retained Note Bundle task to show capsules, Worker conversations, original Agent messages, the Workers timeline, notes, and results. In that real run, Exporter implemented title sorting, Docs wrote the guide, a human added instructions inside Docs, and the Coordinator checked the Worker history before verifying the result. The recording revisits that execution without starting a new model task. See the [task and actual checks](docs/demo-moa-plus.md) or [runtime verification][verification]. The earlier Project Mode recording remains in the [v0.1.23 demo archive](docs/demo-workflow.md).

## Documentation and contribution

- [Roles, lifecycle, and common flows][roles]
- [Adaptive coordination and optional `@` packs][orchestration]
- [Code architecture][architecture] and [Tool API][tools]
- [First-run guide][quickstart] and [compatibility / rollback][compatibility]
- [Verification records][verification]
- [Build, tests, and contribution guide][contributing]
- [Report a trial or installation problem](https://github.com/Burns1028/moa-plus/issues/new?template=project-mode-trial.yml)

MoA+ is an unofficial DSH plugin. The package name `dsh-plugin-project-mode` and saved protocol identifiers remain compatible with existing data.

MIT. See [LICENSE](LICENSE) and [third-party notices](THIRD_PARTY_NOTICES.md).

[roles]: https://github.com/Burns1028/moa-plus/blob/main/docs/moa-architecture.md
[orchestration]: docs/orchestration.md
[architecture]: https://github.com/Burns1028/moa-plus/blob/main/docs/architecture.md
[tools]: https://github.com/Burns1028/moa-plus/blob/main/docs/tool-api.md
[verification]: https://github.com/Burns1028/moa-plus/blob/main/docs/verification.md
[compatibility]: https://github.com/Burns1028/moa-plus/blob/main/docs/compatibility.md
[quickstart]: https://github.com/Burns1028/moa-plus/blob/main/docs/quickstart.md
[contributing]: https://github.com/Burns1028/moa-plus/blob/main/CONTRIBUTING.md
