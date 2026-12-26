# Changelog

## 0.4.1 — 2026-12-26

- Clarify how to continue with a Worker, start a fresh assignment or branch from existing evidence. Describe the available tools and skills for each access level.
- Keep healthy Workers visible when another member’s history is unavailable. Distinguish pending transfers from final background results.
- Align the published tool parameters with required inputs and validate branch sources consistently.
- Count each Worker session once per evaluation run, including resumed sessions.
- Inspect a direct Worker's recent tool receipts and retrieve selected output text through `moa_observe`. No extra command or new Worker is needed to review an existing result.
- Match a Worker's final report to the request it processed. The sender gets a `reported` receipt and one copy of the report through the native inbox.
- Reserve DSH todo, goal and skill tools for execution sessions by default. Set `thinCoordinator: false` to manage a native goal in the main session.
- Scope `read_write_and_run` to file tools, commands and native job controls. Use `native_tools` for work that requires enabled integrations. Existing Executor sessions retain their original tools.
- Assign one new deliverable per `moa_dispatch` call. Independent calls can run in parallel. Use `moa_message` for follow-ups with the original Worker.
- Let the Coordinator select an Editor for work that only needs local file reads and writes. Executors retain native commands and tests. The six coordination tools stay the same.
- Start a branch from a direct Worker or from the Coordinator’s own session. The assigned Worker’s report ends the wait even when a background service is still running. `moa_observe` returns `callerId` and each direct Worker’s `workerId`.
- Preserve v0.4.0 role-based dispatch batches and named branches with an explicit member `source`. Legacy branch calls still return an admission receipt without waiting.
- Keep shell job controls and their instructions with the executing session. The default thin Coordinator observes its Workers through `moa_observe`.

## 0.4.0 — 2026-12-21

- Keep six coordination tools for dispatch, branching, messaging, user updates, observation and stopping. The Coordinator can answer from available evidence and assign independent work to specialists. File and shell work defaults to Workers. Set `thinCoordinator: false` to allow direct execution under native permissions.
- Remove automatic Builder and Verifier rounds, retired tool aliases and task-specific execution helpers. Keep existing project records readable and protected. Update the plugin and the matching native profile together to clear obsolete background tool instructions.
- Keep internal Worker traffic in the timeline. The Coordinator can send progress to the main conversation. Restore one-time guidance at the MoA+ control and first task completion.
- Move eligible slow operations to the background after 180 seconds by default. Set `slowToolBackgroundAfterSeconds: 0` to disable this fallback.
- Preserve evaluation launch errors, exclude failed starts from quality comparisons, and report tool errors. Isolate Git settings in evaluation subprocesses. Stop timed-out evaluations without letting late reports restart inference.

## 0.3.4 — 2026-12-09

- Guard against orphaned accepted assignments left by crashed or restarted Workers in `TurnCoordination.guardTurn` (excluding `provision-failed` workers from `pending`, performing a final `ingest` check, steering the Coordinator once with an actionable notice, and releasing turn closure cleanly once acknowledged instead of bricking future turns).
- Bound blind-verifier protocol-repair steers per frozen candidate (`MAX_VERIFIER_PROTOCOL_REPAIRS = 4`) so stubborn protocol mismatches converge through the outer rework guard instead of looping infinitely.
- Add `verificationTimeoutMs` (default `300000` ms, `0` disables) to halt hung hidden Rubric Builder / Blind Verifier helpers cleanly and release Coordinator turn closure, and ensure `active.builder.agent` is also cancelled on abort.
- Surface `hasPendingBackground` and `backgroundJobs` in `moa_observe` and skip already-acknowledged idle background daemons in `moa_observe({ wait: "all" })` instead of spinning until timeout.
- Move the 14px running loading spinner inline to the left of Worker icons (`[Loading] [Icon] [Name]`) across the left sidebar (`branch.tsx`), inline conversation capsules (`components.tsx`), and right `子智能体` panel (`worker-timeline.tsx`), and preserve running indicators on continued handoff capsules.

## 0.3.3 — 2026-12-03

- Prevent infinite Coordinator turn-closure deadlock when an idle Worker finishes its turn while leaving a long-lived background process/handle open (`idleBackgroundGraceMs` default `90000` ms): after the grace window, `TurnCoordination.guardTurn` steers the Coordinator once with exact Worker and running job details and releases turn closure cleanly if the Coordinator deliberately concludes without killing the daemon; `interrupt` now also invokes `cancelAndJoin` when `moaHasPendingBackground` is true so UI Stop cleans up orphaned background handles.
- Simplify inline Worker capsules to minimal `[icon (+ active ring)] [full Worker name]` without inline stop buttons, role pills, progress snippets, or timers (full details remain in hover tooltips and the right `子智能体` panel), and expand `ProjectBranch` by default in the left sidebar so spawned Workers appear immediately under their Coordinator.
- Fix Windows `danger-full-access` Worker `pwsh` execution by skipping incompatible Windows ACL `restrictReadOnly` when the resolved sandbox policy is `danger-full-access` or includes `additionalWritableRoots` while preserving strict protection in `workspace-write` and non-shell paths.
- Harden blind completion verification convergence: capture `ask_user_question` human answers into `requirements`, resolve bare filenames against absolute directories mentioned in prompts, cap consecutive rework loops via `maxVerificationReworks` (default `3`, halting cleanly instead of looping), stop mid-word truncation of `issues`, and instruct the Verifier to write issues in the user's language.
- Preserve already-completed Worker outcomes as `"completed"` when a Coordinator turn is later interrupted, replace the raw workspace path tooltip on the enabled `MoA+` toggle, and strip Markdown table formatting noise from plain-text summaries.

## 0.3.2 — 2026-12-01

- Upgrade `workspace: "auto"` to isolate Git worktrees only when >= 2 write workers run concurrently (single write workers now operate directly in `shared` with zero merge friction; explicit `isolated` remains strict).
- Add Coordinator-only `moa_workspace` (`action: "diff" | "land"`) so Thin Coordinator can inspect an isolated worktree's net changes relative to its snapshot base and land winning work cleanly into the main workspace via 3-way `git apply` without shell tools.
- Enrich `VerificationStatusView` with bounded `issues` and `rubric` previews and make `VerificationStrip` expandable so blind-review gaps and verified checklists are inspectable directly in the conversation.
- Verify and surface mid-conversation escalation from idle ordinary sessions to MoA+ with a clear toggle tooltip.
- Add a team summary bar, live elapsed timers, worktree branch badges, and one-click `Stop all` in `WorkersPanel`.
- Deduplicate client `<style>` injection via ref-counted `useStylesheet`, remove the unused `react-dom` peerDependency and `moa-wordmark.png`, and sync `package-lock.json` and `installed-smoke.mjs`.

## 0.3.1 — 2026-12-01

- Surface Worker `role`, `workspaceMode`, `effort`, and `model` metadata in `WorkerView`, capsules, and `WorkersPanel`, along with live running indicators (`StateDot`) on active capsules.
- Add real-time `VerificationStrip` status (`building-rubric`, `verifying`, `rework`, `passed`) fed by `ProjectSnapshot.verification` so risk-triggered blind verification is transparent instead of a silent wait.
- Upgrade capsules and `WorkersPanel` with direct single-worker `Stop` controls via the existing native `control` (`interrupt`) RPC, and surface Pointer-over-Payload offloaded reports as native clickable file artifacts in the Worker timeline.
- Switch `Workers` panel auto-open to progressive disclosure (opens once only after a visible Worker exists, keeping blank and direct-reply sessions uncluttered).
- Remove the 242-line `first-run-guide.tsx` typewriter onboarding popover, remove 45+ unused legacy sidebar locale keys, unify Chinese terminology (`主协调器` / `子智能体` / `返回主会话`), and replace the PNG wordmark `clip-path` hack with an inline vector SVG — cutting `lib/client.js` gzip size from 95.8 kB to 48.7 kB and dropping the `react-dom` client dependency.
- Rewrite `README.md` and `README.zh.md` cleanly from first principles.

## 0.3.0 — 2026-12-01

- Separate cognition from high-entropy execution via a **Thin Coordinator** capability boundary (`thinCoordinator: true` by default): withhold `pwsh`, `bash`, `edit`, `write`, `grep`, `read_image`, `web_search`, and `web_fetch` from the Coordinator while preserving 1-step zero-overhead direct chat and lightweight `read`/`glob`.
- Introduce four orthogonal model-facing specialist roles (`Investigator`, `Executor`, `Critic`, `Researcher`) across `moa_dispatch`, `moa_branch`, and the five Chinese `@` orchestration packs, while keeping runtime acceptance of legacy role labels.
- Default `workspace` to `auto`: read-only roles and non-Git directories run cleanly in `shared` mode without failing, while `Executor` workers in Git repositories isolate parallel edits in Git worktrees (explicit `isolated` stays strict).
- Add per-worker `evidence_required`, `constraints`, `effort` (`low`/`medium`/`high`, routed via native `agent.model.select()` on DSH 0.2.2-rc.1+ with legacy fallback), and optional `model` overrides.
- Isolate per-session working memory (`notes.md`, `archived.md`, `rubrics.md`, and offloaded `reports/`) under `<workspace>/.moa/sessions/<projectId>/` with a dedicated Coordinator-only `moa_notes` tool, eliminating cross-session contamination while keeping `workspace/context/index.md` shared for verified knowledge.
- Add **Pointer-over-Payload** automatic offloading for oversized Worker final reports (default > 6,000 chars) to protect Coordinator context purity.
- Upgrade default `completionVerification` to `"risk-triggered"`: zero overhead for direct chat and single clean read-only lookups; automatically triggers independent Rubric Builder + blind Outcome Verifier for `Executor` work, workspace mutations, multi-worker synthesis, error recovery, or explicit `moa_review`.
- Add `--suite antifragile` and behavioral telemetry (`delegationRate`, `meanWorkers`, `verificationRate`) to `evals/moa-vs-single`.

## 0.2.12 — 2026-11-24

- Prevent a Worker’s final answer from reaching the Coordinator twice when a new step starts before the delivery receipt finishes saving.
- Add `node scripts/moa.mjs` as a second entry point for the isolated Web launcher. Both `moa.mjs` and `project-mode.mjs` accept the same `setup`, `doctor` and `start` commands.
- List all 22 packages in the rc.3 compatibility table, including the `dsh-subprocess` type declaration for managed process ranges.
- Add two optional fields to trial feedback so contributors can name the model and provider and record the checks they ran or where they needed to intervene.

## 0.2.11 — 2026-11-22

- Add a dismissible first-run hint above the MoA+ button in a blank conversation. After enabling the mode, users can fill in an editable sample task and see a completion notice after their first successful turn, with a Worker count when participation is recorded.
- Remember the first appearance in the browser profile so refreshing the page keeps the guide dismissed. Users can reopen the guide from the sidebar menu in a blank conversation. The guide leaves sending the draft to the user.

## 0.2.10 — 2026-11-17

- Pin the isolated rc.3 Web runtime’s direct `@deepseek-ai/dsh-client-ui-input-trigger` dependency to `0.2.1-rc.3`, so a fresh Linux install keeps the audited package instead of drifting through peer resolution.
- Add a regression covering the direct runtime pin and its lockfile entry. Plugin behavior, prompts and native compatibility profiles are unchanged.
- Split the compound workspace regression into independent behavior cases while preserving its assertions and 15-second per-case limit, and run it in Linux/macOS CI; production workspace logic is unchanged.

## 0.2.9 — 2026-11-15

- Consolidate Coordinator responsibilities, evidence review and completion guidance from 4,344 to 3,412 characters (21.5% shorter); keep tool arguments in their schemas and retain direct chat, on-demand acceptance and native cleanup semantics.
- Align first-run instructions with the stable tag and document the existing read-only doctor check before startup. Include the Desktop Next installation route in trial feedback.
- Distinguish the historical recorded task from current-version reproduction, update the example to current tool names, and state expected tests and output.

## 0.2.8 — 2026-11-15

- Streamline role, acceptance and Chinese collaboration prompts around responsibilities, evidence and delivery. Keep shared Worker policy in its role instructions and actual identity/path facts in its identity message.
- Keep automatic Worker results pending after native joined Stop and deliver them once when the recipient explicitly resumes.
- Return requested Worker history when moa_observe finishes, times out or yields to a new message.
- Expose native job wait outcome, elapsed time, output size and cursor progress within the existing output limit.
- Repair incomplete review submissions in the current Verifier attempt while preserving independent evidence, rubric ownership and cancellation.

- Report artifact scores separately from budget completion, and retain native ending and candidate-text metadata without changing evaluation limits or grading.
- Identify an invalid dispatch `reportTo` field and explain the default recipient, without admitting a partial batch or accepting role labels as session IDs.
- Remove conflicting manual Worker result reporting instructions, keep task-local bookkeeping optional, and use source-backed review findings before changing artifacts or checks.
- Serialize captured source bodies once in acceptance input while preserving chronological versions and legacy recovery. Make review registration explicit: hidden acceptance runs on a final candidate, rather than being a Worker to wait for.
- Keep one current notes snapshot in each model request through native logged surface replacements. Preserve immutable audit history, clean repeated snapshots from saved sessions, and retain Stop, Worker and failed-read behavior.
- Rename model-facing collaboration, background and review tools into the `moa_*` namespace, together with their factories and host methods. Preserve native interrupted-call recovery and historical message receipts without mounting a second alias set.
- Let the main Agent complete whole tasks directly, delegate useful independent work and stop redundant branches. Reuse successful checks, focus review on unresolved requirements, and avoid adding process obligations to the acceptance checklist.
- Capture explicitly referenced inputs across Chinese punctuation, CSV/JSONL references and unambiguous sibling filenames before implementation, while excluding declared output paths.
- Add reproducible single-Agent/MoA comparisons and separate concurrency/recovery tasks with deterministic outcome scoring. Runtime improvements and quality gains must be judged from actual runs, not tool activation alone.

## 0.2.7 — 2026-11-12

- Let the Coordinator request independent acceptance for the current task through the existing completion-criteria tool. Default to `on-demand`, preserving explicit `true` automatic and `false` disabled configurations.
- Keep ordinary replies free of acceptance helpers and extra classification requests. Preserve original requirements/source snapshots before delayed activation, unfinished bindings across Stop/restart, and independent evidence requirements.
- Clear task ownership after background handoff completion so later tasks start unbound. Reject activation without an unfinished human task.

## 0.2.6 — 2026-11-12

- Simplify the Workers panel to a chronological timeline with input, output and artifacts for every turn. Keep all inputs together and remove the separate communication log and folded task cards.
- Keep the Coordinator's opening task visible as input in the native Worker conversation. Fold later internal correspondence with the process after completion while retaining its original native placement.
- Preserve text expansion, attachments, native artifact opening and timeline subscription ownership.
- Disable automatic completion verification by default. Builder/Verifier helpers run only when `completionVerification` is explicitly enabled; the opt-in verification flow remains available.

## 0.2.5 — 2026-11-11

- Group the Workers panel into compact task cards, with the latest open and earlier turns folded by default. Show two-line task and four-line final-result previews, expandable original Markdown, and attachment/artifact file chips.
- Fold communication records behind a message count, keeping every input, sender/time details, and original messages accessible. Keep Markdown links and copy controls outside disclosure summaries.
- Hide only exactly verified MoA-authored transport and initial identity prefixes in presentation text, while preserving raw dialogue, attachments, and native execution. The panel remains read-only and makes no model summary calls.

## 0.2.4 — 2026-11-11

- Fold internal Agent communication into the native work process after completion, keeping the final answer visible. Preserve live progress, human interleaving, failed/stopped turns and capsule ownership.
- Replace large user-style Agent bubbles with compact sender/type cards and answer previews. Keep Markdown outside the disclosure control and reasoning in a separate disclosure, preserving the complete original content.

## 0.2.3 — 2026-11-11

- Restore isolated Task/Fork preparation on Windows by accepting the audited native provider's partial enforcement while preserving Session policy and owned-resource checks.
- Support protected Worker commands through the rc.2 native nonpersistent PowerShell/Bash executors. Preserve record protection during Coordinator atomic updates, overlapping Session contributions and isolated-worktree access; keep Windows enforcement classified as partial.
- Retain protection until native Windows Job exit, including late preparation, background execution and provider teardown. Refuse weaker containment and unsupported process owners before target admission; preserve cleanup failures.
- Use native subprocess ownership for workspace commands, explicitly unset ambient Git routing, and audit runtime package metadata alongside code. Ship matching original/previous-release upgrade patches and service declarations.
- Keep user-facing collaboration mode names in Chinese. Windows persistent terminals, PTC and other unadapted protected process owners remain explicit limitations.

## 0.2.2 — 2026-11-11

- Use Chinese orchestration mode names throughout the README and current guides, including 自适应协调. This release changes documentation and version metadata only; runtime bytes remain unchanged from v0.2.1.

## 0.2.1 — 2026-11-11

- Add an audited DSH 0.2.2-rc.1 / DSH Next 2.0.22-next compatibility profile while retaining the rc.3 profile with 21 packages / 49 file paths. Select profiles by reviewed runtime bytes and package contracts, preserve original backups, and support explicit upgrades from prior patched bytes.
- Fix Desktop Next completion-helper startup by selecting the scoped native tool executor through the available native API. Honor the parent's selected model and effort, and select the Builder's lightest supported effort through the native model-selection boundary.
- Keep the Coordinator and completion helpers aligned on active task requirements and native context, including complete preset prompts and later human clarifications, while retaining unfinished requirements.
- Write lossless versioned projection checkpoints and replay older cached shapes instead of failing native Session cache persistence at the start of a turn.
- Preserve original native PowerShell preparation failures through the default job-backed foreground path, including structured error identity and settled-job cleanup. Native cancellation, permissions, and producer ownership remain intact.
- Stop failed completion helpers without directing the Coordinator into infrastructure self-repair. When commands are optional, remove an unavailable shell for that review and continue with actual native file or candidate inspection; required execution and confirmed runtime blocks remain explicit failures. Ordinary Partial/Block findings, Stop, incoming human direction, and real evidence requirements retain their behavior. Windows protected Worker shell execution remains limited by the backend.
- Treat a brief acknowledgement or ordinary chat clarification as a complete deliverable when no actionable goal or unfinished concrete requirement exists. Keep tools, memory work, and structured questions relevant to an actual task.
- Use platform-independent isolated-workspace cleanup through the existing native sandbox, preserving permission refusals and cleanup-failure recovery.
- Avoid retaining disposed Agent contexts through completion generation and rubric-write bookkeeping; keep native write ordering and unload invalidation.
- Add Adaptive Coordinator guidance for retained Worker reuse, useful-history forks, clean-context tasks, ready parallel branches, and native interruptible waits, while preserving direct handling of simple work.
- Bundle five optional orchestration prompts with Chinese display names: 并行攻坚, 多方会审, 协同探索, 迭代精修, and 统筹推进. Enabled MoA Coordinators can expand them through native `@` candidate selection by click, Enter, or Tab; native Send, file references, uploads, queue, and steer retain their behavior. These are prompt texts over the existing tools and roles.
- Let continuable Workers upload ordinary files through the native composer, streamed storage, receiving-Session receipts, and child admission. Retain native permissions, cancellation, and exact-request retry behavior.
- Preserve file/image references and readable paths in Coordinator queries, recent human inputs, and Worker timeline previews, including attachment-only messages.
- Replace the draft MoA+ checkbox with a compact cover-style wordmark button. The off state is gray; the on state is electric lime in the dark theme and a darker green in the light theme. Started conversations retain a fixed mode identity.

## 0.2.0 — 2026-11-10

- Release validation passed 345 tests across 59 files, Host/Client typechecks, the production build, and all 19 launcher checks with zero skips. Earlier revision-specific evidence remains identified below.

### Review corrections

- Accept a Verifier's plain JSON verdict or one fenced JSON verdict with surrounding explanation. Malformed or ambiguous output reports a JSON-format problem; native inspection and required-test evidence remain mandatory.
- Organize role, review, identity and interrupt-judge prompts under `host/prompts/`, centralize collaboration tool definitions, and move shared Context I/O to the memory module without changing prompt output or native execution contracts.
- Match accepted messages by their native source identity during recovery; unrelated message text can no longer hide a prior admission and cause duplicate insertion.
- Use the model's lowest supported reasoning effort for rubric extraction, without changing the Coordinator or evidence-gathering Verifier's selected effort.
- Clarify workstream ownership, reuse of completed checks, specialist execution capabilities, explicit Notify replies, and selective shared-knowledge contributions.
- Let independent verification inspect the complete final chat answer through an attempt-scoped candidate tool, while retaining real artifact and required test evidence.
- Capture chronological specification versions when a human explicitly refers to an updated source, retaining earlier snapshots for ongoing tasks.
- Keep explicit QueryAgent waits under their own completion, input, cancellation and timeout rules instead of transferring them through the generic slow-tool policy.
- Inject fixed Coordinator guidance once in the active prompt assembly, preserving dynamic paths and complete-system-prompt fallback.
- Enforce Worker read-only access to the Coordinator's actual notes/archive through native session policy, filesystem and Bash providers, while retaining ordinary writes and shared Context. Unsupported restriction backends fail explicitly; Linux restricted Bash requires bubblewrap.
- Display received Agent messages in right-aligned native-style bubbles in Coordinator and Worker chats, retaining sender identity, expandable original Markdown, and existing capsule navigation.

### MoA runtime

- Implement Task, Fork, SendMessage, QueryAgent, and KillAgent over the native Agent Loop, with specialist tool scopes, explicit nested delegation, reporting targets, shared workspaces, and owned isolated worktrees.
- Preserve current Git state when preparing isolated worktrees, hydrate the true cold parent chain for delivery, and retain existing memory paths, turn/message capsule ownership, and native UI controls.
- Add explicit Request/ReplyTo matching, same-turn interruption, late-answer recovery, and native slow-tool transfer. SendMessage remains a direct native tool beside run_code under PTC; it is excluded from program SDKs and nested dispatch.
- Persist full background outcomes through native ignorable plugin records and expose current native job state. Cancellation remains stopping until resource exit; hard continuation waits for the old execution's cleanup.
- Preserve detached PTC dispatch starts and settlements as ignorable records with their original lineage and canonical payloads, keeping native cold history readable after the foreground turn closes. See the [detached PTC log contract](docs/native-moa-detached-ptc-log-contract.md).
- Refresh full Coordinator notes before inference and retain progressive shared context. Add exact completion promises, Builder rubric submission from original requirements, and independent verification with retained native execution tools.
- Interpret later clarifications chronologically and clarify pre-end Builder/Verifier ownership, avoiding a circular requirement for their own future completion or the parent's subsequent turn end. Native closure, resource checks, and explicit artifact/test requirements remain enforced.
- Keep canonical results unique across inbox claims/recovery and hold Coordinator closure while its final Worker result is queued for ingestion.
- Show incoming Agent messages with their real sender and expandable two-line original Markdown inside existing Coordinator/Worker conversations. Preserve native ordinary messages, capsule seats, and synchronous Request Tool Results without adding a page or duplicate message.
- Recover a creation-time timeline observation once the same Worker becomes natively ready, without periodic retries or reopening healthy streams on busy/idle changes; genuine ready-state errors retain explicit Retry. Remove unreachable empty states and unused Host closure wiring.
- Align Git-install metadata with the publishable package and use one self-contained collaboration diagram in both READMEs.
- Use the reviewed rc.3 compatibility manifest covering 19 native packages and 43 file paths. Keep this release and its native compatibility runtime together.
- Earlier implementation evidence: 55 regression files / 302 passing tests, Host/Client typechecks, a production build, and 19 passing launcher checks with no skips. Fresh npm, forwarding-package, and Git consumers plus clean-checkout npm ci passed at `1d24865`. The fresh Timer3 task passed independent artifact verification, normal Coordinator closure, and restart without replay; exact revisions and native UI evidence are recorded in [verification](docs/verification.md).

## 0.1.23 — 2026-11-02

- Add an explicit isolated Web setup, start and read-only doctor CLI with a pinned native runtime lock, audited compatibility backup and recoverable owned setup.
- Keep the new runtime's DSH home, Agent configuration and default workspace separate from the normal Desktop installation.
- Add a dependency-free project task, trial feedback form, and first-run documentation for community testing.
- Publish a 60-second edited real-task recording, independently verified result files and the shared context used by the follow-up task.
- Project coordination and native execution behavior are unchanged from 0.1.22.

## 0.1.22 — 2026-11-02

- Remove sticky global error bookkeeping that could poison unrelated Project turns after a recovered background failure. Current Project assignments, native activity and canonical result delivery still govern closure.
- Use one membership predicate for Coordinator list, public snapshots and Client lists. Failed creation placeholders remain internal; existing Workers with failed execution stay visible.
- Separate native Agent event bindings, Project mode lifecycle and snapshot assembly from the Host entry point. Split Worker dispatch into lifecycle actions, durable intent preparation and native admission; preserve public/storage shapes.
- Clarify data ownership and contributor guidance; align bilingual READMEs with a capability table, quick start, usage guide and project structure.

## 0.1.21 — Initial public developer preview

- Persistent Coordinator and continuable Workers controlled through native DSH sessions.
- Shared progressive context index, Coordinator work records, full final-message return and native recovery deduplication.
- Turn and message-segment capsule ownership, Worker icons, native sidebar branches and Project family archival.
- Native right-side Worker timeline and notes preview; original Markdown inputs and final outputs are collapsed by default.
- Compact idle sidebar spacing, transparent Back control and no independent Worker permission picker.
- Explicit, hash-verified rc.3 compatibility patches and a generated installable Cordis bundle.

This public snapshot starts from a clean initial commit. Private development history and acceptance materials are not included.
