# Verification

The entries below describe earlier releases and development runs. For v0.4.0, see the [release notes](https://github.com/Burns1028/moa-plus/releases/tag/v0.4.0), [six-tool API](tool-api.md) and [manual checks](manual-verification.md). Historical model results and test counts apply only to their recorded builds.

## MoA+ 0.2.8: prompt cleanup and release checks — 2026-11-15

Role and acceptance prompts now state responsibilities, evidence requirements and delivery directly. Fixed Worker guidance lives in its role prompt; identity messages carry actual IDs, reporting targets, paths and ownership facts. Chinese collaboration prompts retain their workflows while removing repeated reporting warnings and unrelated implementation explanations. Original-source chronology, independent evidence, native permissions and joined Stop retain their existing contracts.

The final source passed the production build, both typechecks, and **519 Host/Client/integration/native-contract checks**, with **37 tests and one file explicitly skipped**. Launcher, offline-evaluation and native job-output checks passed **37**, with **five explicit platform/profile skips**. The [v0.2.8 release notes](https://github.com/Burns1028/moa-plus/releases/tag/v0.2.8) record the final package-consumer checks and fresh real-model acceptance results for ordinary chat, independent review, concurrent result delivery and Stop.

## 0.2.8 development: execution observations and review protocol repair — 2026-11-14

`moa_observe` now retains its requested native history window for completion, timeout and input-interruption returns. Native `job_output` adds actual job age, wait duration/outcome and output observations, preserving the existing consuming cursor, permissions, Stop and complete-output byte cap. Both audited compatibility profiles accept stock and previous patched bytes through exact upgrade paths; package/path counts are unchanged. The separate [native observation contract](native-job-output-observation-contract.md) was independently reviewed.

The Verifier sees attempt-local Host prerequisites through required read-only context. The same collector serves the final gate. A native completion hook repairs missing verdicts, empty issue reports and missing protocol evidence within that same Verifier/candidate; concrete deliverable gaps still return to the author. Invalidated rubrics retain parent re-verification. This neither proves semantic correctness nor creates an automatic Pass, scheduler or model-call quota. Main and Verifier keep the selected effort.

Build and both typechecks passed. Host, Client, integration and native-contract checks passed **516 tests**, with **37 tests and one file skipped**. Launcher/offline-evaluator checks passed **30**, with three explicit skips. The matching Desktop Electron run passed **29 native checks**, with two rc.3-specific branches skipped; these include **13/13** Desktop completion checks and both profiles' job observation fixtures. Counterexamples cover native batch ordering, same-turn protocol correction, stale evidence, malformed/empty verdicts, superseded/unavailable rubrics, missing or console-only execution, Stop and role isolation. These scripted checks establish the tested boundaries; natural model acceptance is separate and does not imply a general capability or latency gain.

## 0.2.8 development: task text after native compaction — 2026-11-14

In default on-demand mode, an active native checkpoint restores the unfinished task's captured human text and explicit text-source snapshots to required runtime context. It does not request acceptance, create helpers, reread implementation-modified specifications, or restore a finished task. Rich attachments and binary content retain native compaction semantics. The plugin does not change production compaction thresholds.

Build and both typechecks passed. Host, Client, integration and native-contract checks passed **500 tests**, with **37 tests and one file skipped**. Three new native-loop cases cover chronological and legacy source snapshots, completed-task isolation, a later independent task, no helper creation, unchanged audit events and balanced tool pairs. Launcher checks passed **17**, with three explicit skips. Under the matching Desktop Electron / DSH 0.2.2-rc.1 runtime, **17 scripted native checks** passed, including four real compaction-engine cases for early pressure, notes refresh, summary failure and cancellation. These scripted checks do not establish real-model performance or every permission mode; the rc.3 backend was not installed for the compaction-engine fixture.

## MoA+ 0.2.7 Agent-selected acceptance — 2026-11-12

Default configuration is now `on-demand`: the Coordinator's normal inference chooses whether to request acceptance through `set_completion_criteria`. No separate task classifier or acceptance Agent runs before that request. Explicit `true` preserves automatic verification and `false` preserves complete disabling. The existing task binding owns activation; no additional registry or scheduler is introduced. Original human/spec snapshots are retained before implementation, including when activation happens later.

Build and Host/Client typechecks passed. The final Host, Client, integration and native-contract run passed **491 tests across 72 files**, with **21 tests and one file skipped**. Focused on-demand/default/guidance checks passed **16/16**. They cover actual model-shaped native tool calls before helper creation, independent tool-backed Pass, no inheritance to later tasks, original specifications despite implementation edits, Stop/restart, native background handoff cleanup, refusal of stale internal-only activation, and Worker promise binding without recursive helpers. Existing automatic verification evidence/required-test/Stop regressions remain enabled. Launcher checks passed **17**, with three explicit Windows/fixture skips.

The candidate does not change Client code, native compatibility patches or the background tool policy. The v0.2.6 desktop presentation evidence below keeps its original scope. Scripted integration and fresh real-model acceptance are separate evidence.

## MoA+ 0.2.6 visible inputs and opt-in acceptance — 2026-11-12

The Worker opening task had been incorrectly grouped with internal process traffic. An explicit Coordinator task at native step one now remains visible in the input position, using the native control boundary; later updates and Worker reports still fold after completion. Native anchors, human interleaving and capsule ownership are retained. The Workers panel is simplified to chronological input/output/artifact sections, with all inputs together and no separate communication log or folded task cards.

The production build and Host/Client typechecks passed. The final Host, Client, integration and native-contract suite passed **485 tests across 71 files**, with **21 tests and one file skipped**. Focused rendering checks passed **42/42**, including actual rc.2 and rc.3 conversation factories/seats and the complete AgentMessage component: opening tasks, step-nine updates, same-step updates after execution, completed process folding, full content and manual disclosure choices. Timeline/nested-address checks passed **17/17**. Launcher checks passed **17**, with three explicit Windows/fixture skips.

Automatic completion verification now defaults to off. A native AgentLoop regression remounts the production plugin with empty configuration, rather than inheriting the test fixture's override. Its `123` input creates only the Coordinator, makes one scripted model request and one step, and naturally completes without Builder/Verifier Agents, criteria tools, completion notices or rubrics. Explicit opt-in verification retains its existing regression coverage. This is native integration evidence with a scripted adapter, not a claim about every model's choices. No native compatibility patch or background execution strategy changes in this revision.

## MoA+ 0.2.5 Worker task cards — 2026-11-11

The read-only Workers panel now presents task/result previews and native file chips, with communication details folded. The latest card opens by default, previous default cards fold when new work arrives, and manually chosen disclosures survive stream frames. Full Markdown stays outside the summary control. Transport and initial identity prefixes are omitted only after exact source/birth-message verification; original text and attachments remain available.

The production build and Host/Client typechecks passed. The final Host, Client, integration and native-contract run passed **473 tests across 70 files**, with **21 tests and one file skipped**. Panel/nested-address checks passed **16/16**, covering Markdown, attachments, native file opening, older cards, all inputs, original messages, streaming/manual disclosure choices and stream disposal. Host timeline checks passed **3/3**, including a real native Task birth message and refusal to trim unrelated or mismatched text. Launcher checks passed **17 tests**, with three explicit Windows/fixture skips.

An installed Desktop Next candidate hot-reloaded successfully; its native accessibility tree showed the new task/result/file sections, folded communication records and the earlier card folded. The current full-screen application prevented target-window activation, so that observation does not establish desktop pixel appearance or mouse interaction. Screenshot/control resources were released. Native compatibility patches, execution and result delivery remain unchanged; the v0.2.3 execution evidence below retains its original scope.

## MoA+ 0.2.4 communication presentation — 2026-11-11

Internal MoA correspondence now uses the native process group-tree position, allowing the native completion disclosure to fold it while retaining the final answer. Compact sender/type cards replace user-style bubbles, visible answer text supplies the preview, Markdown stays outside the summary control, and reasoning has a separate disclosure. Completed/handoff cards outside the native process range settle to a heading and remain manually readable. Explicit native Turn-only placement is retained; unowned Session messages are never assigned to a guessed Turn.

The build and both typechecks passed. The final Host, Client, integration and native-contract run passed **468 tests across 70 files**, with **21 tests and one file skipped**. Real browser-factory tests passed **10/10 for rc.3 and 10/10 for rc.2**, covering live display, completion folding, native reopening, true human interleaving, failed/stopped work, history boundaries and Turn-only placement. Card tests additionally cover reasoning-plus-final results, Markdown/link interaction, completion/handoff settlement and manual reopening. A SlotRegistry fixture's old empty end marker was replaced with an actual native-shaped `turn/end` record; its full ownership/unload assertions remain enabled. Launcher checks passed **17 tests**, with three explicit Windows/fixture skips.

Windows Desktop acceptance inspected the retained real collaboration in DSH Next using the installed 0.2.4 candidate. The default completed view retained its final answer while internal communication was folded. The handoff-range ENV report appeared as one heading; expanding it showed the complete Markdown with thinking separately collapsed, and closing it restored that heading. Opening the native process restored twelve visible process rows; closing it removed those rows again. The view was returned to the final answer with no active generation, and screenshot/control resources were released. These are actual UI observations of retained history, distinct from the native renderer tests and the earlier real-model execution evidence below.

This change leaves the Host implementation and native compatibility patches unchanged from v0.2.3. That release's Windows process/security evidence retains its original scope.

## MoA+ 0.2.3 Windows Worker repair — 2026-11-11

The reported Desktop failure was reproduced on DSH Next 2.0.22-next / DSH 0.2.2-rc.1: isolated workspace creation rejected native partial enforcement, and protected Workers could not start PowerShell. The previous v0.2.2 release was marked as a prerelease while preserving its tag and assets. This candidate repairs those paths through the existing native owners; its Windows sandbox remains classified as `partial`.

The build and Host/Client typechecks passed. Host, Client, integration and native-contract checks passed **442 tests across 69 files**, with **23 tests and one file skipped**. The prepared rc.2 suite passed **70/70 with zero skips**. This includes actual Task and Fork creation, two isolated General-purpose Workers executing native job-backed PowerShell, written artifacts, complete result/capsule delivery, natural parent completion and owned worktree cleanup. The native range/cleanup and Windows filesystem/ACL regressions also passed **35/35 under the actual Desktop Electron runtime**. Launcher checks passed **17 tests**, with three explicit skips for the unavailable stock-runtime fixture, Windows file-symlink privileges and console-Ctrl+C simulation.

A separate real-model acceptance used the actual Desktop Electron runtime, the native base profile and DeepSeek-V4.1-Flash / High, in a newly owned home and workspace. Two Workers ran actual PowerShell in shared and isolated workspaces, producing sums **110** and **20** from separate inputs. Both attempted writes to the owned Coordinator records and received actual access denials. Their complete final messages reached the parent, which read both JSON artifacts, wrote the combined result **130**, passed one independent verification and naturally completed after **124.294 seconds**. The observer's final no-argument flush call was invalid; the preserved native histories, outcomes and artifacts were independently checked without repeating the model run. A later ambient-Git removal fix has its own passing real native subprocess regression.

This establishes the tested native nonpersistent command path and collaboration flow. Persistent PTY, PTC and unadapted experimental protected process owners remain explicit refusals; neither all presets nor every historical/future DSH version is claimed. Private credentials, conversations, screenshots and local acceptance artifacts are excluded from the repository.

## MoA+ 0.2.2 documentation follow-up — 2026-11-11

The final README check found the default coordination policy's former English heading in the English README. Both READMEs and the current orchestration guide now use Chinese mode names, including **自适应协调**. Version 0.2.2 keeps the Host and Client runtime bundles byte-identical to the fully validated 0.2.1 tree below; only documentation and release metadata change. The previously pushed tag is preserved. Package installation and CI are checked again for the new committed version before its stable tag is published.

## MoA+ 0.2.1 validation — 2026-11-11

The release candidate combines the completion repair merged in `f0fd485` with five Chinese orchestration shortcuts: **并行攻坚**, **多方会审**, **协同探索**, **迭代精修**, and **统筹推进**. Candidate names, descriptions, search, lexicon and expanded instructions use the Chinese names. Native tool names, role presets, reporting ownership and execution boundaries retain their existing contracts.

The production build and both Host/Client typechecks passed. The final combined Host, Client, integration and native-contract regression passed **434 tests across 68 files**, with **21 tests and one file skipped**. The native composer contract passed all seven cases, including click/Enter/Tab selection, file references, attachment receipts and queue/steer delivery. An initial run exposed three test inputs still using the retired English shortcuts; those inputs were updated while preserving their full assertions, and the final full run passed.

The prepared DSH 0.2.2-rc.1 compatibility suite passed **34/34**. Its complete completion flow passed **12/12** under both Node and the installed Electron runtime. Launcher checks passed **17 tests**, with three explicit skips for an unavailable stock-runtime fixture, Windows symlink privileges and unsupported console-Ctrl+C simulation. No skipped case is counted as a pass.

Real Windows Desktop acceptance used DSH Next 2.0.22-next / DSH 0.2.2-rc.1. All five Chinese shortcuts were searched and expanded in a new owned draft through the native composer, including mouse, Enter and Tab selection. Expanded text contained no former English pattern names. No template was sent to the model during this UI check. Screenshot/control resources were released afterwards.

The release Host bundle is byte-identical to the completion repair accepted in a separate fresh real-model conversation with DeepSeek-V4.1-Flash / High. Sending only `123` ended naturally after **13.765 seconds**: the Coordinator, Builder and Verifier all recorded completed turns; the Verifier read the rubric, candidate and files and submitted Pass. There was no shell, blocking question, approval, rework or manual Stop. This establishes that observed completion path, not every model workflow or pattern's performance.

The supported baselines and Windows protected Worker shell limitation remain explicit in [native compatibility](native-compatibility.md). Earlier revision-specific evidence below is retained at its original scope. Private profiles, transcripts, screenshots and local artifact paths are excluded from the release.

## Current branch: orchestration prompts — 2026-11-11

This branch adds the default Adaptive policy and five optional local prompt packs, using DSH's native input-trigger source and existing Agent tools. These changes are unreleased. The native compatibility manifest remains **21 packages / 49 paths**.

The final build, both typechecks, **401 tests across 65 files**, and **20 launcher checks with zero skips** passed. Fresh npm, forwarding-package and committed-Git consumers, including clean-checkout npm ci, passed. [macOS and Ubuntu CI](https://github.com/Burns1028/moa-plus/actions/runs/42908101320) includes the completion-submission regressions. The input regressions exercise the published rc.3 controller and composer shell, including references, attachment receipts, queue/steer, quoted file paths and candidate-query cancellation. These are scripted checks, separate from the model runs below.

Separate real Ego-browser acceptance used an isolated DSH 0.2.1-rc.3 runtime with DeepSeek-V4.1-Flash / High:

- All five packs expanded in the native composer. MoA+ off and Worker conversations offered no pack candidates. A native `spec.md` reference chip survived template expansion, and a normal TXT upload reached the model with its original receipt and exact check code.
- A real fan-out task created two independent ledger Workers and a fresh Verifier. The sources were unchanged; counts were 3 and 2 rows, sums 20 and 24, and integrated total 44. All three complete final AI messages returned exactly once and the Coordinator turn closed naturally.
- The next simple question returned `42` with no Coordinator tool calls or new execution Workers; automatic completion helpers are accounted for separately. Old capsules retained their original turn and human-message segment; passive inspection created no new participation.
- A real panel created its Lead before three Panelists, each reporting to that actual Lead ID. Panelist results reached the Lead once each, with no peer-to-peer messaging. The Lead's synthesis retained conditional recommendations and real tradeoffs; its full final message reached the Coordinator and the main turn closed naturally.

These observations establish native input and two real collaboration flows, rather than all five patterns' model performance. The Blackboard Builder retains native wait-and-delivery closure; immediate-idle behavior remains an open lifecycle item. Private transcripts, screenshots and runtime profiles are excluded from the package.

### Complex tasks and completion repair — 2026-11-11

Six real-model runs compared ordinary DSH, Adaptive and auto-orchestration on two multi-file tasks: exact-cents ledger reconciliation and a multi-tenant incident repair with evidence-backed triage. Each case used the same initial tree, task, mid-task requirement update, official Flash/High selection and native permissions. The first six runs used `aa8f814`; their acceptance criteria were frozen before execution. All completed naturally before their delivered trees were copied for external grading. The operator supplied no grader feedback, solution edits, forced Worker count or experiment call/token quota.

| Task | Mode | First delivered acceptance | Elapsed | Model streams |
| --- | --- | --- | ---: | ---: |
| Ledger | Ordinary | 75/75, 100/100 | 575.645 s | 32 |
| Ledger | Adaptive | 75/75, 100/100 | 1456.355 s | 168 |
| Ledger | Auto | 75/75, 100/100 | 2018.090 s | 239 |
| Incident | Ordinary | 24/24, 100/100 | 274.664 s | 36 |
| Incident | Auto | 23/24, 95/100 | 1513.176 s | 147 |
| Incident | Adaptive | 24/24, 100/100; scorer-exposed | 1557.439 s | 202 |

The Auto incident miss concerns whether a selected wrong endpoint counts as misrouting when deduplication prevented sending; the visible contract did not define that reporting category precisely. The frozen 23/24 result remains unchanged. During the last Adaptive run, the model itself found and read the private scorer and other runs, then ran the scorer before delivery. Its raw score is retained but excluded from unseen-scorer claims. Trace review found no such access in the first five runs; filesystem isolation against an adversarial model was not established. These exploratory samples show no quality or speed improvement over ordinary mode. Ledger Adaptive also has three transport attempts without usage, so its reported token total is a lower bound.

The runs exposed a real closure defect: four Verifier answers mixed prose with a bare JSON Pass, failed the actual format contract, and sent the Coordinator into protocol debugging. The fix adds a private, per-candidate `submit_verdict` tool that concludes the native review turn. Legacy valid JSON remains supported; rubric reads, actual inspection, successful required tests, Stop and stale-attempt rejection remain enforced. Coordinator facts now describe automatic verification according to the actual configuration. QueryAgent's existing paired history parameters are explicit in the model-visible schema. No task-specific delegation gate, UI redesign or native patch was added.

A fresh Incident Adaptive run on `50711b6` used the same frozen task/update/tree and normal native sandbox backend. Known local graders and prior answer artifacts were unavailable while its model host ran. It completed naturally in **1073.089 s**, with **126 streams**, one execution reviewer and an automatic Verifier that actually ran **38 passing task tests**, inspected evidence and replayed the incident. The private verdict was accepted once; the parent ended **24 ms** after submission, without another model call or completion-format notice. The complete Worker result returned once in the same parent turn, and the final user answer contained the task report rather than verification-protocol instructions. After real UI inspection, host exit and restoration of the private grading materials, the unchanged external scorer returned **24/24, 100/100**. Trace review found no grader, prior-answer or controller-material read in this run; this remains a single observed run, not an adversarial isolation or general performance guarantee.

Real Ego-browser inspection confirmed live sidebar spinners, compact single-status capsules, Worker navigation/Back, original Markdown expansion and native closable tabs. At natural closure, Stop disappeared, Send returned, the capsule read completed and sidebar animation stopped. The native checklist still showed unfinished items: the model had not reconciled its bookkeeping with its final report. An earlier focused attempt was stopped after an outer acceptance sandbox prevented native nested shell enforcement; its submitted Pass was correctly rejected for missing successful Bash evidence. That attempt has no final quality score and is retained as an environment failure.

The fresh run reported 10,407,017 total tokens, including 10,021,888 cache-read tokens; all 126 streams supplied usage. Totals include the Coordinator, execution Worker and automatic helpers and are not a dollar-cost estimate. This repair establishes the tested execution and closure path; it does not establish that enabling MoA+ always improves results or latency. All owned evaluation hosts exited, temporary grading custody was restored with matching file/permission/symlink inventory, and private artifacts remain outside Git. This scope retains the disclosed Blackboard lifecycle limitation; no release or personal DSH replacement is included.

### Completion bookkeeping cleanup — 2026-11-11

A Stop That Shit review found two Agent-keyed side tables retaining disposed Agent objects until plugin unload. Generation identity and rubric-write ordering now use WeakMaps; unload replaces the generation table to preserve invalidation. Existing completion tests passed before and after this ownership-only change; the full **401 tests / 65 files**, both typechecks, build and **20 launcher checks with zero skips** passed afterwards. Client code, prompts, tool contracts and the native compatibility manifest are unchanged. The real-model/UI results above remain attributed to `50711b6`; this cleanup did not start another model or UI run.

## Current checkout: Worker attachments — 2026-11-10

The current checkout implements the six-chapter MoA architecture and the [reviewed Worker attachment contract](native-worker-attachments-contract.md). Its matching compatibility manifest covers **21 native packages / 49 file paths**. The published **v0.2.0** release remains associated with its historical **19 packages / 43 paths** runtime and validation below; these revisions must not be mixed.

Worker uploads use native attachment storage and exact-Session authorization. Native admission receipts and recovery deduplication retain input identity. Coordinator activity/history and the existing Workers timeline preserve durable file/image references and available read paths without rewriting the original text or embedding attachment contents.

The final combined regression run passed **372 tests across 62 files**. The production build, both typechecks and all **20 launcher checks with zero skips** passed. These are automated results, separate from the real-model acceptance below.

Real Ego-browser acceptance used an isolated native DSH 0.2.1-rc.3 runtime with DeepSeek-V4.1-Flash / High:

- A file-only TXT input was uploaded through the Worker conversation. The Worker used the native read tool and returned the exact code stored in that file.
- Its complete final AI message returned to the Coordinator. The Coordinator queried the Worker and read the referenced upload through native tools.
- After an actual server restart, a history window with offset **0** and limit **4** retained the attachment ID, filename and read path; native file reading still succeeded.
- A cold reopened Worker accepted another TXT upload and read its contents successfully.

Additional browser smoke checks admitted a valid 2×2 PNG through the native Worker clipboard intake; the actual model replied `IMAGE_RECEIVED`. This establishes image intake and continuation, not vision quality. Clicking an uploaded filename in the existing work axis opened the native right-panel file preview with the exact uploaded content. A fresh ordinary root conversation with MoA+ off also accepted a file upload, and the model's native read returned the same file checksum.

All four Worker turns and all four Coordinator turns ended normally. Each Worker turn produced one canonical result whose full AI content matched the committed final message, including across the restart. Completion verification retried a verdict-format/answer-marker failure before natural closure; no verdict was overridden.

These observations cover TXT and image intake, native preview, result return, Coordinator inspection, ordinary-mode file input and restart/cold continuation. Private transcripts, screenshots and local test logs are not packaged.

## Published MoA+ v0.2.0

The released v0.2.0 runtime implements the six-chapter MoA architecture: native Agent primitives, shared knowledge, Request/ReplyTo, background execution, joined cancellation, and independent completion gates. Its matching compatibility manifest covers **19 native packages / 43 file paths**. SendMessage is a direct native tool beside run_code in PTC, absent from program SDKs and nested dispatch. See the [architecture](architecture.md) and [reviewed native contracts](compatibility.md).

### Release validation: 2026-11-10

The final v0.2.0 runtime passed **345 tests across 59 files**: 284 Host/Client/integration cases and 61 native-contract cases. The production build, both typechecks and all **19 launcher checks with zero skips** passed. The current-release walkthrough is linked near the top of both READMEs; it combines sampled native UI clips with key frames, and its capture method and revision-specific acceptance are documented in [the demo record](demo-moa-plus.md).

### Verifier verdict format: 2026-11-10

The current-release recording exposed a real completion failure: the Verifier had read its rubric and candidate, inspected artifacts and run the actual tests, then returned an explanatory answer followed by one fenced JSON Pass verdict. The old parser rejected that complete answer and incorrectly diagnosed missing tool work.

Completion retains plain JSON and whole-answer fenced JSON, including literal code markers inside issue strings, and also accepts exactly one fenced JSON object with surrounding explanation. It does not guess brace ranges or choose among multiple verdict blocks. Malformed or ambiguous output reports a JSON-format problem; the existing rubric, native inspection and required Bash-success checks remain unchanged. A native promoted-Bash regression reproduced the extra parent iteration before the fix. Together with malformed/ambiguous diagnostic cases and missing-tool rejection, the focused completion suite passes **30 tests** after the fix.

After the initial parser fix was installed into the same isolated real-model conversation, a follow-up reused both existing Workers and their context without new assignments. It rechecked the outputs and 10 passing task tests. The Verifier read the rubric, candidate and artifacts, ran 20 native Bash calls, and returned a plain JSON Pass; the parent completed normally 30 ms later. That real-model continuation validates the deployed completion path, while the explanatory fenced-JSON form is covered by the native regression above. The final whole-answer compatibility adjustment is an additional scripted regression, not a claim of another model run.

### Structure and tool cleanup: 2026-11-10

Role, completion, identity and interrupt-judge instructions now live in `host/prompts/` as ordinary constants or text constructors. Eight representative pre/post outputs are byte-identical. Serialization, attachments, native admission and gate state remain with their original services. The Client bundle is byte-identical too, so the earlier browser evidence retains its UI scope.

Public collaboration tool definitions are together in `host/moa/tools.ts`; routing/recovery remains in `messages.ts`, and shared Context I/O belongs to `project-memory.ts`. Context membership, selected-preset policy, path containment and conditional-version writes are preserved. Fork uses its durable seed loader directly and still clears the saved seed only after confirmed native admission. Interrupt/delete no longer compute unrelated assignment placement.

A native recovery regression first reproduced duplicate insertion when a later unrelated input's text equaled the operation ID and the broker receipt was missing. Recovery now matches inserted messages by their native source/root/operation fields instead of searching serialized JSON. The fixed test verifies one actual native admission, not only a stable returned ID.

The complete run passed **340 tests across 59 files**, both typechecks, the production build and all **19 launcher checks**. An independent read-only review found no actionable issues. This cleanup adds no orchestration strategy or execution framework.

### Rubric configuration and collaboration contracts: 2026-11-10

At `424dc09`, only the Builder selects the model's lowest supported reasoning effort after native model selection. The Coordinator and Verifier retain their selected effort. Work ownership, specialist execution tools, selective Context contributions and explicit Notify replies are described in the actual native model inputs and schemas; execution permissions and lifecycle controls are unchanged.

- **339 tests across 59 files** passed: 278 Host/Client/integration tests and 61 native-contract tests. Production build, both typechecks and all 19 launcher checks passed. New regressions first reproduced the inherited Builder setting and missing guidance.
- Fresh npm, forwarding-package and committed-Git consumers passed installation, explicit compatibility, declarations, Loader discovery, Client roundtrip and disposal; clean-checkout `npm ci` passed. [CI run 42657808589](https://github.com/Burns1028/moa-plus/actions/runs/42657808589) passed the launcher and native record-ownership checks on macOS and Ubuntu.
- One fresh native CLI task used the official DeepSeek Flash High route with independent completion verification enabled. The Builder's actual request used `off`, submitted its rubric through the real tool, and completed. Two execution Workers returned their complete final AI messages exactly once. The Verifier retained High, inspected the rubric and candidate, performed native file/command checks, and returned Pass. The Coordinator completed normally 23 ms later. No experiment call, token or task-time cap interrupted that task.
- Real Ego browser inspection confirmed compact Worker capsules, sidebar children and activity, navigation into a Worker, Back to the Coordinator, native closable tabs, and expansion of the original Markdown result.

These are implementation and integration checks. Orchestration-pattern effectiveness is a separate evaluation; this evidence does not establish a performance improvement over ordinary mode.

### Independent whitepaper review corrections

The follow-up corrects final-chat-answer inspection, chronological same-path source revisions, explicit QueryAgent waits, and native notes/archive ownership, and removes duplicate active Coordinator policy injection. Ownership applies to managed Workers and the hidden execution-capable Verifier; it retains ordinary output/Context writes and joined cleanup. Its [separately reviewed contract](native-memory-ownership-contract.md) documents backend requirements and unsupported states.

Fresh local evidence including the final bubble styling: **59 files / 333 tests passed**, including Host, Client, integration and native-contract suites; production build, both typechecks, and **19 launcher tests with zero skips** passed. The readonly suite uses stock filesystem/Bash tools and actual macOS Seatbelt. At `0a13e0d`, [CI run 42626076340](https://github.com/Burns1028/moa-plus/actions/runs/42626076340) passed on Ubuntu and macOS, including all 11 readonly cases and actual bubblewrap on Linux. Fresh npm, forwarding-package and committed-Git consumers passed compatibility refusal/application, declarations, Host/browser loading, nine Loader endpoints, Client roundtrip and disposal; clean-checkout npm ci passed too.

Real-model and native UI acceptance used an isolated DSH runtime with DeepSeek-V4.1-Flash / High and completion verification enabled:

- A chat-only answer was inspected verbatim by `read_candidate`, without Bash; the Verifier returned Pass before the parent completed normally. The actual request contained one fixed Coordinator policy, dynamic paths and notes, with legacy delegation schemas absent.
- During one open triage task, a human revised the same specification path. The update entered the current task in **193 ms**; both source versions remained anchored to that task. The original persistent Worker was reused and produced the new priority order and final marker.
- Explicit QueryAgent waits lasted **27.248 s** and **18.450 s** under a one-second AfterSeconds policy. Both returned normally without a background placeholder or premature parent inference.
- A human-operated Worker attempted one native record write and one Bash append. Both operations were denied; independent Coordinator reads confirmed the records unchanged by those attempts. Ordinary report/Context writes and subsequent Coordinator audit edits succeeded.
- All three Worker final AI bodies returned completely and exactly once. The final Verifier Pass preceded normal parent closure by **20 ms**. Capsule participation retained its original turn and human-segment anchors.

The final UI-only bundle (`49e4b42345bf352265b89795f4b006022121c1d2d3d8d9e4bfa85fe28723858a`) was installed into that owned isolated runtime with backup and doctor verification. After restart, Worker results in the Coordinator and Coordinator messages in the Worker displayed right-aligned native-style bubbles with sender, two-line preview and original Markdown expansion. Sidebar children, capsules, Back and native closable tabs were retained. Private transcripts/screenshots are not packaged. The task explicitly requested delegation and included an acceptance delay; it does not establish universal model quality or natural delegation reliability. Earlier runtime evidence below remains attached to its original revisions.

The evidence below predates the v0.2.0 release and is a **2026-11-09 snapshot**. Fresh Timer3 independent verification, normal Coordinator closure, final restart and native UI inspection passed on real-app bundle `e982a59`. Fresh npm, forwarding-package, and committed-Git consumers passed at `231663c`. The subsequent message-display follow-up uses source `8546b3a` / bundle `ada2e01`. The latest focused cleanup and timeline-readiness correction use runtime bundle `9036551`; its fresh automated and product acceptance are recorded separately below.

### Current automated evidence

| Check | Verified revision and result |
| --- | --- |
| Combined Host, Client, integration, and native-contract regression | Runtime code in `9036551`: **55 files / 302 tests passed**, including the new readiness recovery and persistent-error regressions. This total includes native-contract tests. Earlier message-display and completion-role totals remain associated with their revisions below. |
| Production build and generated artifacts | Production build passed; the reviewed Host cleanup and Client readiness correction are committed in bundle `9036551`. Later package metadata and static README media do not alter execution code. |
| Host and Client typechecks | Both passed for the latest runtime code. Host also passes no-unused-locals/parameters checking after removing stale wiring. |
| Isolated runtime launcher | **19 passed, zero skipped**, including unsupported-byte refusal, setup recovery, and child signal forwarding. |
| Exact native compatibility | Fresh npm, published legacy-tool-isolation, and runtime-only variants passed application, target-hash, idempotence, unknown-byte refusal, and backup rollback probes for the current manifest. |
| Fresh package consumers | At `1d24865`, npm, forwarding-package, and committed-Git consumers passed stock-runtime refusal, explicit compatibility installation, declarations, Host/browser loading, nine native Loader endpoints, Client Gateway roundtrip, and disposal. Git clean-checkout `npm ci` also passed. Completed disposable consumer fixtures are released between stages; check assertions are unchanged. |

The closure regression holds a real final Worker ingestion while the guard awaits Worker state. It proves the Coordinator stays in the original turn until that canonical result is admitted and consumed. Background-query coverage checks current native job status instead of repeating a historical running/stopping snapshot. The [detached PTC log correction](native-moa-detached-ptc-log-contract.md) preserves late subcall lineage and canonical payloads through native ignorable records; regressions cover cold persistence and transfer during asynchronous log shaping while keeping ordinary foreground events unchanged. These are scripted native regressions, distinct from the observed real-model tasks below.

### Requirement → code, tests and evidence

Plugin source paths below are relative to `packages/project-mode/src/`; test paths are relative to the repository root. These are the delivered module boundaries, including the consolidation recorded in the [implementation plan](superpowers/plans/2026-11-08-moa-whitepaper.md). Automated coverage is included in the 302-test total above; observed real-model evidence is summarized below. Design goals are not a claim of measured intelligence or guaranteed delegation quality.

| Whitepaper chapter and requirement | Actual code | Tests and evidence |
| --- | --- | --- |
| 1. Design goals: separate execution/review, reduce repeated context, share reusable knowledge and allow parallel approaches | `host/moa/agents.ts`, `host/moa/workspaces.ts`, `host/project-memory.ts`, `host/moa/completion.ts` | `tests/host/coordinator-guidance.spec.ts`, `tests/host/moa-controls-integration.spec.ts`, `tests/host/moa-completion.spec.ts`; observed independent Worker/reviewer tasks and Verifier rework/Pass. |
| 2. Homogeneous native runtime, role responsibilities, five primitives, creator/source/reportTo distinction and scoped nested authority | `host/index.ts`, `host/moa/agents.ts`, `host/moa/tools.ts`, `host/moa/roles.ts`, `host/worker-operations.ts` | `tests/host/moa-agents.spec.ts`, `tests/host/moa-role-presets.spec.ts`, `tests/native-contract/standard-tool-isolation.spec.ts`; real Task/Fork, specialist tools and nested reports. |
| 3. Five derived states, retained Zombie identity, isolated/shared workspace ownership and cold residency | `host/moa/agents.ts`, `host/moa/workspaces.ts`, `host/moa/residency.ts` | `tests/host/moa-workspaces.spec.ts`, `tests/host/moa-workspace-integration.spec.ts`, `tests/host/moa-parent-retention.spec.ts`, `tests/host/moa-residency.spec.ts`; actual sleeping-worker reuse, hard continuation, deletion and family archive/restore. |
| 4. Coordinator notes/archive ownership, full notes per inference, 8K soft reminder, progressive Context and legacy-path preservation | `host/project-memory.ts`, `host/project-lifecycle.ts`, `host/moa/agents.ts` (`context`) | `tests/host/moa-memory.spec.ts`, `tests/host/project-memory.spec.ts`; actual shared index/knowledge use and Coordinator work records. |
| 5. Notify/Request, explicit ReplyTo, batch drain, interruptible original Tool Result, timeout/late answer, cycle downgrade and canonical result return | `host/moa/messages.ts`, `host/moa/judge.ts`, `host/agent-events.ts`, `host/completion-outbox.ts`; native-only PTC protocol seam | `tests/host/moa-messages.spec.ts`, `tests/host/nested-result-claim.spec.ts`, `tests/host/native-receipt-recovery.spec.ts`, `tests/native-contract/moa-protocol-presentation.spec.ts`; actual native/PTC Request answers, urgent input and single late reply. |
| 6. Interruptible coordination, soft input, background transfer, hard interruption, completion gates and native concurrency/end races | `host/turn-coordination.ts`, `host/native.ts`, `host/moa/background.ts`, `host/moa/completion.ts`, reviewed `compat/rc3/` patches | The six flows below map their distinct evidence; fresh Timer3 normal closure and final restart passed. |

| Chapter 6 control flow | Actual owner and path | Tests and evidence |
| --- | --- | --- |
| 6.1 Interruptible waiting for children | `MoAAgents.query` in `host/moa/agents.ts`; `host/native.ts` wait helpers; existing `host/turn-coordination.ts` closure guard | `tests/host/moa-controls-integration.spec.ts`, `tests/host/final-fixes.spec.ts`, `tests/host/native.spec.ts` cover input, completion, timeout and Stop; real QueryAgent state/history calls observed. |
| 6.2 Soft insertion and pre-inference batch drain | `host/moa/messages.ts` admits through native inboxes; native loop owns claiming; `host/agent-events.ts` reconciles canonical inputs | `tests/host/moa-messages.spec.ts`, `tests/host/worker-sync.spec.ts`, `tests/host/final-fixes.spec.ts`; actual direct human Worker input, queue delivery and same-turn Request interruption. |
| 6.3 Slow-tool transfer and result control | `host/moa/background.ts`; reviewed native tools/loop/jobs/shell patches, including [detached PTC traces](native-moa-detached-ptc-log-contract.md) | `tests/native-contract/moa-background.spec.ts` covers all policies, canonical output, live job queries, cancellation and durable cold reads. Real message handoff, producer promotion and Timer3 AfterSeconds/automatic result/cold observation/normal closure passed. |
| 6.4 Hard interrupt and steer after resource exit | `MoAAgents.kill` in `host/moa/agents.ts` uses native `cancelAndJoin`; `host/worker-operations.ts` retains backend controls | `tests/host/moa-agents.spec.ts`, `tests/host/native-tool-continuation.spec.ts`, `tests/native-contract/moa-background.spec.ts`; actual killed process, paired abort Tool Result and fresh continuation after cleanup. |
| 6.5 Ralph and independent outcome gates | `host/moa/completion.ts` owns criteria/source records, native Builder with `submit_rubric`, authoritative rubric and Verifier | `tests/host/moa-completion.spec.ts`; actual same-turn promise correction, validated Builder submission and independent tool-backed Pass. Timer2 Partials are retained; fresh Timer3 passed with review before the normal Coordinator end. |
| 6.6 Segmented parallel tools and candidate-end races | Native batch scheduler owns foreground barriers; `host/agent-events.ts`, `host/completion-outbox.ts` and `host/turn-coordination.ts` own claim/receipt/queued-ingestion facts | `tests/native-contract/moa-background.spec.ts`, `tests/host/moa-residency.spec.ts`, `tests/host/nested-result-claim.spec.ts`, `tests/host/final-fixes.spec.ts` cover sibling drains, end input, Stop and one-turn closure through a held final ingestion; actual canonical relays were checked before and after restart. |

Most model requests in these tests use scripted adapters over the actual native loop. Some cases execute the locked native Bash/subprocess/jobs implementation. Those executions prove the corresponding tool/resource behavior; they do not constitute real-model task ownership or visible application acceptance.

### Observed real-model and native-interface evidence

The isolated DSH Web runtime on macOS arm64 with Node 24.19.0 has exercised real configured model tasks through the native interface:

- A collaboration task exercised Task/Fork, specialist roles, nested reporting, queue input, direct human intervention, full final-message return, Request/ReplyTo, and late replies. An urgent human input returned `interrupted` on the original Request Tool Call and continued the same native turn; a later explicit answer was admitted once after that turn had ended.
- The Builder successfully called its sole `submit_rubric` tool. The independent Verifier inspected the rubric, artifacts, and actual native tool evidence, returned Pass after recorded rework, and the Coordinator closed normally after that verdict.
- A PTC task exposed exactly SendMessage and run_code as native schemas, with SendMessage absent from the program SDK. Its direct Request received the explicit answer on its original Tool Result in the same Worker turn; ordinary PTC tools continued to execute.
- A real foreground Bash probe transferred on incoming messages and delivered its complete output. Separate PTC cancellation and hard KillAgent/continuation tasks verified native killed/SIGTERM settlement, paired abort Tool Results, actual process exit, and fresh continuation after cleanup. The observed timer promotion came from the Bash producer; it is not evidence of the configured AfterSeconds policy.
- A PTC Worker first omitted its bound completion promise. Ralph returned a reminder in the same turn, and only the corrected final reply produced the single canonical completion and delivery.
- An earlier 20-second Bash probe transferred after the configured two-second AfterSeconds threshold, completed with exit 0, and woke its Worker with the full automatic result. Its Coordinator closure failed because a late required PTC trace made the cold history unreadable. That failed run is retained; `ec9b011` corrects the writer.
- Two subsequent Timer2 attempts completed their actual timer/late-call/cold-observation paths, but received independent Partial verdicts. Operator clarification did not erase the earlier attempts. Reassessment exposed chronological-scope errors and a circular requirement for parent closure at its own pre-end gate. `e617f0f` clarifies those roles while retaining native closure checks and explicit artifact/test requirements.
- A fresh Timer3 task on `e982a59` ran a foreground 20-second Bash followed by working_directory in the same PTC program. AfterSeconds promoted the outer program at approximately two seconds; the complete automatic result reached the still-open Worker turn. One final completion and one full relay were consumed once. Cold QueryAgent observation reported the completed Worker as idle/Zombie with healthy native activity. A JSON artifact matched actual stdout and the directory result. The independent Verifier returned Pass, then the Coordinator committed a normal completed end. Failed malformed-handle queries remain in the trace; the timer was not rerun or cancelled.
- A disposable Worker completed, was explicitly destroyed, and disappeared from active lists and capsules. Native family archival included the Coordinator and surviving Worker; restoration preserved the deleted Worker's hidden state.
- After the final runtime restart, the Timer3 Worker end was unchanged and the Coordinator retained its completed end with shutdown metadata only. No model turn reopened, the single consumed relay remained at one attempt, no background notice was duplicated, and the artifact hash was unchanged. Native UI inspection opened the cold Worker with Back and inherited permissions, returned to the idle MoA+ Coordinator, and confirmed the original compact capsule position, closable tabs and two-line Markdown previews.

All implementation, automated, and real-runtime acceptance checks above have passed for the stated revisions. Timer3 and restart acceptance do not erase Timer2's Partial/rework history.

### Message-display follow-up: bundle `ada2e01`

The follow-up keeps the existing native conversation, Worker capsules, sidebar branches, and tabs. `tests/client/agent-messages.spec.tsx` uses the real native conversation assembler and DOM rendering to check one row per MoA input, unchanged ordinary native sources, stable earlier message anchors, result-only capsule seats, partial history, sender labels, Markdown, and compact expansion. Host regressions check actual sender metadata, full final-message bodies, and admission/recovery deduplication. The combined run passed **55 files / 300 tests**, with Host/Client typechecks and the production build also passing. Fresh npm, forwarding-package and committed-Git consumers at `b2b7737` passed native installation, declarations, all nine Remote endpoints, Client roundtrips and disposal; clean-checkout `npm ci` also passed.

A fresh real-model Writer/Reviewer task ran in the isolated native runtime on `ada2e01`. The Coordinator created exactly those two Workers, then sent their current peer IDs. Writer sent its Markdown draft directly to Reviewer. Reviewer sent a blocking Request to the Coordinator, whose explicit ReplyTo returned `answered` on the original Reviewer Tool Result within the same Worker turn. Reviewer then notified Writer directly. Receiving native records contain the actual sender Session ID and name; no additional answer inbox message was manufactured.

Both committed final AI messages returned in full to the Coordinator. All five ended Worker turns, including legitimate standby/intermediate turns, had exactly one consumed delivery with one attempt and matching final content. The Coordinator completed normally at **2026-11-09 02:38:35 (+08:00)**. The model initially copied an old Coordinator ID from shared notes; the Coordinator corrected it before peer communication, and no Request was sent to the old ID.

Real UI inspection opened the Coordinator and both Worker conversations. The Coordinator shows named Worker messages, Writer shows Coordinator and Reviewer messages, and Reviewer shows Coordinator and Writer messages. Original-message previews default to two lines; clicking the draft expands native Markdown with its bold text intact. The native Request tool card shows its original answered Tool Result without a second reply bubble. Back returns to the idle Coordinator, whose two compact capsules match the same two child sessions in the existing sidebar branch. No additional page or dashboard was introduced. This fixture sets `completionVerification=false` to focus on messaging and display; it is not a new independent completion-gate acceptance. The earlier Timer3 Pass and restart evidence above retain their own revision and scope.

Use [manual verification](manual-verification.md) to repeat the scenarios on a new runtime. Credentials, profiles, private conversations, raw trajectories, and screenshots stay outside Git. Historical preview evidence below remains associated with its tagged version.

### Fresh browser-driven product acceptance: 2026-11-09

A new empty runtime was prepared through the documented launcher, using a fresh Git copy of the public Note Bundle starter and the real DeepSeek-V4.1-Flash 1017 High route. Independent completion verification stayed enabled. The first task used the message-display build; after its successful closure, the runtime loaded the final reviewed execution/UI bundle `9036551`, passed doctor, and restarted before the follow-up task.

- The Coordinator created Exporter and Docs in shared execution. The baseline was three passing tests and one intentional missing-feature failure. A human changed title order directly in the busy Exporter conversation, then used Enter in the waiting Coordinator. The input was admitted promptly; the Coordinator inspected real Worker state and human/AI history and steered both existing Workers.
- Docs asked Exporter directly for the contract. Incoming clarification interrupted the first Request. A revised Request received an explicit ReplyTo on its original Tool Result; the older reply arrived later through the inbox. Model mistakes in reportTo, history-window arguments and message mode/delivery were rejected and corrected during the actual run, not removed from its evidence.
- Both Workers returned complete final AI content once. The independent Verifier ran tools, returned Pass, and only then did the Coordinator commit its normal completed end. Earlier message-driven handoff ends were retained as handoffs, not counted as final delivery.
- Restart did not reopen a model turn, repeat either accepted result or duplicate a background notice. The next browser-submitted task reused Exporter and saved knowledge. It generated `Pears`, `Cherries`, `Bananas`, `apples` without creating another Worker. Independent checks ran eight tests successfully and confirmed the generated file exactly matched the CLI output.
- The second Verifier first returned Partial: the generated output contained four notes, but the guide still described three. The Coordinator kept the same turn open, sent the correction to the original Docs Worker, and obtained a fresh tool-backed Pass before normal completion. No operator changed the deliverables, rubric or verdict to make it pass.
- All four legitimate Worker turns across both tasks had one consumed final-result delivery, one attempt and exact full-AI content equality. Both accepted project tasks ended normally after their independent Pass.

Ego browser inspection opened the Coordinator and both native Worker chats, saw named incoming peer/Coordinator messages, expanded original Markdown, and used Back with inherited permissions. The final build showed newest-first work-axis inputs, outputs and artifacts; default previews were two lines (approximately 43 px), with click-to-expand original content. Native Workers/notes tabs switched, closed and reopened through the existing menu. The started mode had no editable checkbox. Earlier capsule groups remained in place; the later task initially showed Exporter only and included Docs after its actual rework assignment/result. Each capsule retained one icon and one status, matching the same two sidebar children.

The creation-time timeline failure is covered by a red/green component regression: an actual not-ready-to-ready transition reopens the failed subscription once; normal activity does not reopen healthy streams, and a ready-state history error still requires explicit Retry. This browser run observed successful fresh creation and cold reopening, rather than forcing that timing failure. Stop That Shit review removed unused Host wiring and unreachable UI branches while preserving the native inbox, result receipts, workspace ownership and completion controls that have concrete responsibilities.

Both public READMEs and the GitHub About/topics were updated. The overview distinguishes the pending runtime from the historical tag/media, links to the correct branch, and uses a self-contained static collaboration diagram. Raw profiles, trajectories, screenshots and local acceptance reports remain outside Git. These tasks establish the recorded collaboration and correctness paths; they are not an intelligence or speed benchmark.

## Published preview evidence

The sections below concern the earlier tagged releases. They used DSH 0.2.1-rc.3 with the original three extensions, not the current branch's expanded runtime. The v0.1.23 change added isolated onboarding and public task evidence; its coordination behavior was unchanged from v0.1.22.

## 0.1.23 isolated runtime and real workflow

A fresh isolated Web runtime was prepared on macOS arm64 with Node 24.19.0. Setup installed the locked native dependency tree, installed the repository-built 0.1.23 archive, applied exactly the existing three extensions with backups, and passed `doctor`. Its DSH home, Agent configuration and default workspace documents live inside the new directory. No existing Desktop application or personal DSH profile was used.

Fresh verification passed the production build, Host/Client typechecks, 142 Host/Client/integration tests, 8 native contracts and 19 launcher tests. The launcher checks include ownership/path refusal, retry after partial preparation, dependency and native-hash mismatch, fresh artifact paths, and starting an already prepared runtime without npm or Git. macOS and Linux launcher checks are also configured in CI. A full Windows setup has not been verified.

The [Note Bundle workflow](demo-workflow.md) ran against a real configured model and the native UI. The Coordinator dispatched Exporter and Docs. A human changed the accepted ordering directly in Exporter while it was busy; native input queued the instruction for its next turn. The Coordinator received the ended-turn result, checked Worker state, aligned Docs, reviewed the result and closed. A later task reused the same Workers and accepted context to add Cherries without restating the sort order. The final output is Pears, Cherries, Bananas, apples; all 9 tests were independently rerun against the [published result files](demo-result).

After the runtime restarted, both Workers remained idle and the completed Coordinator turn stayed closed. The [60-second edit](media/project-workflow.mp4) uses normal-speed excerpts with waits omitted and labeled; it is not a completion-time benchmark. The prompts explicitly request delegation and reuse, so this demonstrates the coordination chain rather than unrestricted model judgment. The historical timeline Retry limitation below has not been fixed or declared resolved by this onboarding change.

## Maintenance fixes

- A real native regression reproduces a one-time Project A recovery read failure, then verifies Project B and Project A can finish later turns normally. A second regression verifies current Worker work still holds closure until its canonical result is consumed after a background warning.
- Native capacity rejection leaves an internal failed-provisioning record, but Coordinator list and public snapshots now omit it. A real Worker whose model execution fails remains an active, visible member.
- Host event bindings, mode lifecycle and pure snapshot assembly are separated; native mode locking, permissions, dispatch, Stop, result recovery and capsule anchors are exercised by the existing integration regressions.

The earlier audit confirmed both defects in 0.1.21; those findings are now covered by the above fix regressions. Fresh production build and **35 files / 142 tests**, Host/Client typechecks, and **2 files / 8 native contracts** passed. Fresh npm, Git-forwarder and Git consumers passed native loading, Remote roundtrips, declarations and disposal; clean-checkout npm ci also passed. An independent source review found no actionable issues and confirmed generated Remote descriptors were unchanged apart from source-location metadata.

## Desktop 0.1.22 real-model smoke

A separately installed 0.1.22 bundle ran in a new temporary workspace under Desktop 0.2.1-rc.3. The Coordinator called list then spawn; one Worker wrote two reusable facts and updated the shared index. The full final committed Worker AI payload matched the canonical received result exactly. There was one Worker turn, one Coordinator turn, one canonical result and a completed native Coordinator closure after 50 seconds, with result consumption before closure. The Coordinator independently read the index/facts and updated notes/archived. The visible capsule and collapsed Markdown timeline were inspected.

The initial timeline observation briefly returned a native session-not-found error for the newly created Worker; the existing Retry action recovered the timeline. That release required manual Retry. The readiness-triggered correction included in v0.2.0 is covered by the latest regression and product acceptance above; the historical capture is unchanged. The task explicitly requested delegation, so it does not establish general natural-delegation quality. No test prompt was sent to an existing user conversation.

## 0.1.21 historical verification

Baseline: DSH 0.2.1-rc.3 with the repository's three explicit compatibility extensions; Node 24.19.0. Version: 0.1.21.

- Production build and 34 Host/Client/integration files: 139 tests passed.
- Host and Client typechecks passed.
- 2 native-contract files: 8 tests passed, using real native loader/renderer and original workspace browser.
- New regressions cover missing legacy context indexes, permission-denied nonblocking backfill, scoped native filesystem usage, shared Worker index updates, idle sidebar spacing, collapsed Markdown and the single empty panel state.
- A real Desktop model task in an isolated Project dispatched a Worker, wrote two reusable facts and updated the shared index. The Coordinator received the canonical final reply, checked the index/facts and updated notes/archived. One native Coordinator turn closed after 58 seconds.

The real model task explicitly asked for Worker delegation. It proves the memory and completion chain, not reliable unrestricted natural delegation. Natural task ownership remains model-dependent. UI-only polish was checked separately after installation. Public package verification uses fresh npm and Git-forwarder consumers; raw private acceptance logs and screenshots are intentionally not distributed.

See manual-verification.md for checks to repeat on a new runtime. Stock rc.3 refusal and successful explicit compatibility installation are both expected package-consumer checks.
