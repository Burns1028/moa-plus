# Code architecture and reading guide

MoA+ organizes persistent Agents into a collaborating team inside DeepSeek Harness. Separate execution contexts preserve room for local exploration; direct communication coordinates the work; indexed shared knowledge carries useful findings forward. Optional independent review checks the delivered result against its original requirements.

The implementation is a Cordis Host/Client plugin over DSH's native Agent Loop, Sessions, inboxes, subagent manager, filesystem, jobs, and workspace registry. Coordinator and Worker use the same runtime. The plugin supplies role composition, collaboration tools, shared knowledge, durable delivery facts, and completion hooks.

This guide describes MoA+ v0.3.4, including Worker attachments, 自适应协调, Chinese orchestration prompts, and the audited Desktop Next profile. The v0.2.0 tag has the earlier runtime; v0.1.23 and its media document the Project Mode preview. Read [compatibility](compatibility.md) for the matching native runtime and [verification](verification.md) for evidence status.

## Three layers

```mermaid
flowchart TB
    P["Collaboration patterns: delegate, branch, compare, review, continue"]
    C["Coordinator: goal, direction, notes/archive, review, delivery"]
    W["Workers/specialists: execution, findings, reporting"]
    M["Shared knowledge: context/index.md + topic files"]
    K["Native DSH: Agent Loop, registry, inbox, sessions, tools, jobs, permissions"]
    P --> C
    C <-->|"moa_dispatch / moa_branch / moa_message / moa_observe / moa_stop"| W
    C <--> M
    W <--> M
    C --> K
    W --> K
```

Patterns are decisions made through these tools and role prompts: create a clean specialist, branch useful history, ask a peer, compare results, or continue an existing Worker. The Coordinator retains ordinary execution tools and decides task ownership. Native DSH owns execution ordering, inbox admission, resource cleanup, and permissions; the plugin composes the collaboration around those guarantees.

The Coordinator reuses suitable context through moa_message, forks useful committed history through moa_branch, and starts fresh specialists through moa_dispatch. Its default instructions group ready, independent questions into one parallel batch, even when they share inputs or contribute to a single answer. Each change has one writer. The Coordinator can handle simple or tightly coupled work directly. moa_observe supplies the native interruptible wait. The five optional [orchestration prompts](orchestration.md) add task-specific collaboration instructions as editable user text, while the native runtime continues to own execution.

## Reading order

| File | Responsibility and main entry points |
| --- | --- |
| [host/index.ts](../packages/project-mode/src/host/index.ts) | `ProjectMode[Service.init]`, `prepareAgent`, `attach`, `recover`, and authorized Remote methods compose the plugin. |
| [host/prompts/](../packages/project-mode/src/host/prompts/) | Coordinator/Worker policies, Builder/Verifier instructions, identity/reporting text, and interrupt-judge instructions. Constants and pure text constructors live here; native message admission, source serialization, attachments and runtime state stay with their services. |
| [shared/orchestration.ts](../packages/project-mode/src/shared/orchestration.ts) | Bundled titles, descriptions, and prompt text for 并行攻坚, 多方会审, 协同探索, 迭代精修, and 统筹推进. This catalog owns text, with no persisted workflow state, remote service, or Skill loader. |
| [host/moa/tools.ts](../packages/project-mode/src/host/moa/tools.ts) | Model-facing definitions for moa_dispatch, moa_branch, moa_message, moa_observe, moa_stop, and moa_context; validate arguments and call the responsible service. |
| [host/moa/agents.ts](../packages/project-mode/src/host/moa/agents.ts) | `MoAAgents.dispatch`, `branch`, `observe`, `stopWork`, `sharedContext`, `recover`, and `lifecycle` implement controls through existing native capabilities. |
| [host/moa/roles.ts](../packages/project-mode/src/host/moa/roles.ts) | `applyRoleRestrictions` mounts each specialist's execution-tool boundary. |
| [host/moa/workspaces.ts](../packages/project-mode/src/host/moa/workspaces.ts) | `MoAWorkspaceManager.prepare`, `discoverOwned`, and `destroy` own dirty-state snapshots and cleanup of owned worktrees. |
| [host/moa/messages.ts](../packages/project-mode/src/host/moa/messages.ts) | `MoAMessageBroker` matches explicit replies, waits interruptibly, detects wait cycles, and persists routing/receipts through `createNativeMessageBroker`. |
| [host/moa/residency.ts](../packages/project-mode/src/host/moa/residency.ts) | `withManagedAgent` borrows the actual native parent chain for cold message/result delivery without invented input. |
| [host/moa/judge.ts](../packages/project-mode/src/host/moa/judge.ts) | `judgeInterrupt` makes a short native no-thinking decision about pending input without consuming it or creating an Agent. |
| [host/moa/background.ts](../packages/project-mode/src/host/moa/background.ts) | `bindBackground` binds policy, job queries/cancellation, canonical result receipts, recovery, and teardown to one native Agent. |
| [host/moa/completion.ts](../packages/project-mode/src/host/moa/completion.ts) | `bindDeliveryReview` installs Ralph and the Coordinator's owned independent Builder/Verifier helpers. |
| [host/project-memory.ts](../packages/project-mode/src/host/project-memory.ts) | `memoryPaths`, `accessProjectContext`, `ensureContextIndex`, and `bindProjectMemory` own paths, shared Context I/O, progressive index creation, and full notes admission. Shared writes retain membership, native policy, path containment and conditional-version checks. |
| [host/moa/worker-memory-policy.ts](../packages/project-mode/src/host/moa/worker-memory-policy.ts) | `bindWorkerMemoryPolicy` attaches the project's actual notes/archive paths to the Worker's native session policy and retains protection through joined teardown. |
| [host/worker-operations.ts](../packages/project-mode/src/host/worker-operations.ts) | `spawnMoA` and the existing prepare/admit/accept/reconcile path persist input acceptance and capsule provenance. Legacy backend controls use the same path. |
| [host/completion-outbox.ts](../packages/project-mode/src/host/completion-outbox.ts) | `ingest`, `deliver`, and `consume` persist full ended-turn results and route them once to the designated recipient. |
| [host/agent-events.ts](../packages/project-mode/src/host/agent-events.ts) | `bindAgentEvents` retains native registration order; pre-step normalization reconciles native settlement notices with canonical MoA delivery. |
| [host/turn-coordination.ts](../packages/project-mode/src/host/turn-coordination.ts) | `guardTurn` waits on current project obligations while yielding to input/Stop; `freezeTurn` records historical capsule outcomes. |
| [host/project-lifecycle.ts](../packages/project-mode/src/host/project-lifecycle.ts) | `ProjectLifecycle` owns permanent mode identity and draft enable/disable through native maintenance. |
| [host/project-views.ts](../packages/project-mode/src/host/project-views.ts) | `buildProjectSnapshot` assembles transport views from observed native/durable facts. |
| [host/capsule-participation.ts](../packages/project-mode/src/host/capsule-participation.ts) | `participatingMemberships` and `repairCapsuleOwnership` retain native turn/human-segment anchors. |
| [host/history.ts](../packages/project-mode/src/host/history.ts), [worker-activity.ts](../packages/project-mode/src/host/worker-activity.ts), [worker-timeline.ts](../packages/project-mode/src/host/worker-timeline.ts) | Explicit dialogue windows, current input provenance, and read-only work-axis projections. |
| [host/project-archive.ts](../packages/project-mode/src/host/project-archive.ts) | Family archival through the native workspace registry. |
| [client/runtime.ts](../packages/project-mode/src/client/runtime.ts), [store.ts](../packages/project-mode/src/client/store.ts) | Remote subscriptions/reconnect and derived complete-snapshot/capsule caches. |
| [client/index.tsx](../packages/project-mode/src/client/index.tsx), [branch.tsx](../packages/project-mode/src/client/branch.tsx), [components.tsx](../packages/project-mode/src/client/components.tsx) | Native slot contributions: original sidebar rows, capsules, MoA+/Back controls. |
| [client/orchestration-input.ts](../packages/project-mode/src/client/orchestration-input.ts) | `bindOrchestrationInput` registers a native `@` input-trigger source for enabled Coordinators, returns catalog candidates, and expands a picked candidate into composer text. Native Send remains the composer owner's operation. |
| [client/tail.ts](../packages/project-mode/src/client/tail.ts), [agent-message.tsx](../packages/project-mode/src/client/agent-message.tsx) | The Worker session renderer displays incoming MoA messages with their actual sender and expandable original Markdown, retaining the same capsule seats. |
| [client/panels.tsx](../packages/project-mode/src/client/panels.tsx), [worker-timeline.tsx](../packages/project-mode/src/client/worker-timeline.tsx) | Default closable native tabs and expandable original Markdown input/output. |

`host/native.ts` is the version-sensitive adapter boundary. `HostAccess` supplies native capabilities and the Host callbacks used by extracted components. It is not a parallel execution engine. `host/control.ts` retains legacy backend request schemas; it no longer defines a model-visible `control_workers` tool.

## Durable facts and derived views

[host/state.ts](../packages/project-mode/src/host/state.ts) owns persisted schemas; [shared/index.ts](../packages/project-mode/src/shared/index.ts) owns transport views.

| Structure | Owner and lifetime |
| --- | --- |
| `ProjectRecord` / `projectSchema` | Root Session identity, workspace/memory paths, permanent mode lock, revision. Historical name retained. |
| `Worker` / `workerSchema` | Managed membership (`provisioning`, `active`, `deleting`, `deleted`, `provision-failed`), not execution state. |
| `AgentDescriptor` | Actual creator, `reportTo`, role, nested permission, workspace mode/ownership, and moa_branch source facts. Stored in existing project operations. |
| `MoAWorkspaceRecord` | Shared source reference or owned isolated worktree, branch, Git common directory, and owner identity. |
| `assignmentSchema` | One prepared input operation and its native acceptance ID, delivery mode, turn, and human-message segment. |
| `Completion` | One real ended Worker turn, keyed by Worker and native turn-end sequence, containing its complete last committed AI payload. |
| `deliverySchema` | Canonical result, recipient, admission/consumption state, attempts, and diagnostics. Legacy missing recipient means Coordinator. |
| `RequestRoute` | Request ID, sender/receiver, waiting/ended/answered route, and explicit answer; retained for late replies/recovery. |
| `BackgroundResultData` | Full canonical native result and stable identified delivery persisted in the owning Session. |
| Completion input/criteria records | moa_dispatch identity, original human/spec snapshots, exact promise, and current task state; stored in existing operations. |
| `RecordState` | Persisted aggregate of plugin-owned relationships, admissions, results, and recovery facts. |
| `Projection` | Fold of native events: turn boundaries, committed inputs/finals, handoff carry-over, and capsule anchors. |
| `WorkerView` / `ProjectSnapshot` | Derived native activity, membership, availability, progress, and UI state. |
| `WorkerHistoryPage` / `WorkerTimelinePage` | Explicit human/AI message windows versus UI native turns and artifacts. |

Native Session events are authoritative for execution and accepted/committed messages. Project storage records collaboration and delivery facts. `notes.md`, `archived.md`, and context files are Agent-maintained knowledge/work records, not a result-dedup database. Client caches derive from complete Host snapshots.

Five-state lifecycle is derived from native activity, approval/query waits, cancellation cleanup, and history. Request's awaited Tool Call remains **Running**; Query/human approval can be **Waiting**. **Aborting** lasts through actual cleanup. **Zombie** retains conversation/workspace without active model execution; moa_message resumes it. A newly created Agent with no run is **Idle**. Membership, native busy/idle, cold residency, and display phase remain distinct facts.

## Composition and admission

`ProjectLifecycle.setEnabled → native maintenance → memory files/project record → prepareAgent → scoped tools/background/completion bindings`.

The first owned turn locks mode identity. Creation and mode enable await bindings before native tool-schema assembly. Role identity is dialogue: moa_dispatch first; moa_branch after inherited history. The five controls replace alternative native delegation in managed scopes; nested control tools default off. Draft disable/unload reverses scoped contributions and drains owned work without editing global preferences.

Orchestration expansion is a Client input contribution, not a Host scheduling path. Click, Enter, or Tab selection produces editable text before sending. The source is scoped to enabled MoA Coordinators; Workers and ordinary conversations keep their native input behavior. Ordinary file references, uploads, queue/steer, and native Send are unchanged. The selected text instructs the Coordinator to pass each member its own responsibility through `tasks[].task` (or moa_branch's `task`), using existing role presets. A Lead or Keeper is created first so later members can use its actual ID as `reportTo`; that reporting edge does not transfer direct-child management authority. The catalog does not enforce communication topology or add runtime state.

moa_dispatch/moa_branch reserve stable identities and persist descriptor/workspace facts before native activation. `WorkerOperations` prepares an assignment before accepting input, records its native receipt, and establishes capsule participation. Per-Worker mutation ordering ends after admission; it is not held for the whole model task. moa_branch's temporary recovery seed is removed only after confirmed native acceptance. Uncertain acceptance is reconciled against persisted native evidence before retrying.

Isolated preparation snapshots the source's current tracked/staged/untracked state using an independent Git index. Git commands use the acting native sandbox policy. Owned markers identify cleanup resources; destruction never removes a shared source. For explicitly permitted nested creation, management is scoped to the project's Git resources while ordinary execution keeps the child's own cwd policy. Read-only mode remains read-only; foreign Git resources outside the permitted project boundary are rejected.

Workspace management follows the native worktree permission contract: a provider may declare full or partial enforcement, and the manager retains that level without requesting broader permissions. Missing or unknown enforcement is refused. Windows ACL remains partial; fixed Git/Node operations still pass through native confinement, including its protected-path refusals, before they run.

## Messages and result return

Notify admits an identified message and returns. Request persists its route, admits input, and waits inside the native Tool Call. Explicit `reply_to` resolves that call; unrelated input can interrupt the wait, and a late answer is delivered through the inbox. Request owns this wait: its interrupted Tool Result continues the current turn. In PTC mode, `moa_message` remains a direct native tool beside `run_code`, with no script binding. This preserves the whole Request call across script startup and persistence, without a second wait tracker. A wait-cycle check downgrades the new cyclic wait to Notify. The native pre-step drains all eligible next-step input; explicit next-turn queue input remains separate.

`withManagedAgent` reads durable headers and borrows the true parent chain, including cold intermediate parents. The reviewed Host-only native callback preserves reconstruction, delegated policy, capacity, and cleanup. It does not create synthetic user prompts or task events for intermediate hydration.

```mermaid
sequenceDiagram
    participant W as Native Worker
    participant O as CompletionOutbox
    participant S as Project storage
    participant R as reportTo Agent
    W->>O: Real turn/end + final committed AI
    O->>S: Unique completion + pending delivery
    O->>R: Identified native input, live or cold
    R->>O: Result commits as user/message
    O->>S: Mark consumed; preserve original capsule anchor
    R->>R: Review evidence and choose next action
```

An empty final AI result is delivered as empty; an earlier turn's reply is never substituted. The designated `reportTo` receives the result once, without a duplicate full-body copy to the root. The root can still observe team state. A message-driven background handoff is not a Worker completion; projection carries its consumed assignment IDs until a real ending accounts for them.

Normal Coordinator closure considers its own project queue, remaining assignments, actual Worker/background activity, and unconsumed results. Incoming next-step input and native Stop interrupt the wait. Historical errors on consumed/suppressed results do not block another project or later closure. Recovery reconciles durable acceptance, receipts, deletion, worktree ownership, and capsule anchors.

Automatic Worker results respect the receiving Agent's native joined Stop. The outbox retains the full pending result without waking that Agent; an explicit resume permits normal delivery and consumption of the same identified result.

## Six control flows

| Flow | Implementation boundary |
| --- | --- |
| Interruptible waiting | moa_observe waits on native changes, relevant completion, input, timeout, or Stop. It never starts a second driver. |
| Soft insertion | moa_message uses native next-step/next-turn admission symmetrically for main and child Agents. |
| Slow-tool transfer | Native activity detaches into an owned job; `bindBackground` applies AfterSeconds/NewMessage/LLMJudge, records full results, and exposes query/cancel. |
| Hard interrupt/steer | Native `cancelAndJoin` awaits old driver/resource exit, repairs missing Tool Results, flushes, then admits optional replacement with fresh control. |
| Completion gates (opt-in) | With `completionVerification: true`, Ralph checks a bound exact promise; independent Builder/Verifier derive source-anchored criteria and inspect real artifacts/tools. |
| Parallel/end races | Native batch ordering retains foreground sibling barriers and pairing; eligible final inbox input withdraws candidate completion. |

AfterSeconds without new input returns control within the current turn. A message-driven transfer writes a Tool Message placeholder, ends that turn with handoff, and lets incoming input open the next turn. Actual original-tool output validation/render/finalization runs once; a placeholder is not original-schema success. Pending jobs/results remain owned until real completion/delivery, and idle Agents can wake for their results. See the [reviewed native contract](native-moa-contract.md) for the exact resource and handoff contract.

Completion verification defaults to `on-demand`. The Coordinator receives `moa_review` and decides whether independent acceptance adds value for the current task. Its ordinary model inference makes that decision; there is no separate classification request, keyword router, or second execution loop. Original human requirements and explicit source versions are captured at native pre-step before implementation, while helpers remain uncreated. The tool's existing persisted binding requests the full independent workflow only for its current task ID; model-authored criteria do not replace the Builder's original inputs. Stop/restart preserves an unfinished binding, and final completion clears it. A native handoff advances the saved task's turn without inventing another human input. Explicit `true` retains automatic acceptance for every human task; `false` disables this capability.

In on-demand mode, an active native `compact-checkpoint` on the Session surface also makes the unfinished task's captured human text and text source snapshots available in required runtime context, without requesting review, creating helpers or calling a model. Checkpoint detection reads surface event metadata rather than materializing message bodies. Source versions retain their chronological requirement positions and are not reread from implementation-modified files. Finished tasks are omitted; the next task uses its own capture. With no active checkpoint and no requested review, the default request stays unchanged. Explicit `false` still installs neither capture nor this restoration. This text context does not reattach rich file/image blocks or recover binary content; those continue to follow native compaction semantics.

When enabled, completion helpers are native owned Agents, hidden from the managed Worker catalog. Builder sees original human inputs and captured source references, not implementation output. Explicit human re-references capture chronological source versions while retaining earlier snapshots; implementation edits alone do not revise requirements. Its only tool, `moa_publish_checklist`, submits validated criteria; it cannot read files, run Bash, or delegate. The Host writes that submission to `rubrics.md`, without parsing free-text tool markup. Verifier inherits the native preset's actual execution tools, reads the authoritative rubric, and checks deliverables. Its `moa_read_delivery` tool reads the complete frozen final-answer text for this attempt, so a chat answer is inspectable without pretending that a file exists. Artifact and build/test requirements still need actual native evidence. Promise/source records survive interrupted work and restart; candidate snapshots end with their review attempt. Internal gate notices have a separate source kind so they cannot become new human requirements or capsule segments. Helpers are retired/drained through native ownership; new human input is not held behind an obsolete verifier.

The Builder uses the selected model's lowest supported reasoning effort for structured extraction. This scoped request adjustment runs after native model selection, so a later session selection cannot restore the parent's higher effort on the Builder. Models without reasoning metadata retain their native configuration. The Coordinator and evidence-gathering Verifier keep the user's selected effort; no model-call or token quota is added.

The Verifier submits its decision through a private `moa_submit_review` tool and requests native turn conclusion. The existing frozen-candidate object holds that attempt's structured decision; it is replaced for the next attempt and released on exit or cancellation. Legacy plain/fenced JSON remains a fallback. Submission itself is excluded from inspection evidence, and the rubric-read, artifact inspection and required successful Bash checks still apply. Coordinator facts explain this automatic workflow using the same `completionVerification` setting that installs the gate; Workers do not receive the Coordinator-only guarantee.

The current Verifier receives required, read-only runtime context with the Host prerequisites recorded for this candidate: rubric read, another successful inspection tool, whether execution is required, confirmed native execution and capability availability. One collector supplies both this context and the final parent gate. These facts do not establish semantic rubric satisfaction: another successful tool is not proof of artifact correctness, and exit zero alone does not prove that the right tests passed. The facts disappear when the candidate ends or is cancelled and do not carry into another attempt. At native `agent/turn-stopping`, after the entire tool batch is recorded, a missing valid verdict or a Pass missing Host prerequisites steers precise protocol feedback to the same Verifier in the same attempt. Partial/Block with no nonblank issue also needs protocol repair, without inventing defects to fill the array. A rejected decision is cleared and requires a fresh decision; protocol omissions do not send sound deliverables back to the author for rework. Before protocol repair, the authoritative rubric is validated; an unavailable or superseded rubric retains the existing parent re-verification/republish path. Partial/Block deliverable gaps still return to the Coordinator, capability failures retain the infrastructure path, and the parent gate remains the final check. This uses native completion admission without another scheduler, persistence, automatic Pass, effort reduction or step quota.

Generation and rubric-write sequencing are weakly keyed by the native Agent object, so these side tables do not retain disposed conversations. Unload replaces the generation table to invalidate earlier callbacks; live-Agent write ordering is unchanged.

With verification enabled, both helpers run before the parent turn can close normally. A passing verdict permits native closure; the Host owns the actual inbox, resource-exit and turn-end checks. The rubric therefore evaluates task deliverables without requiring its own finished review or a later parent `turn/end` to exist already. Original human inputs retain chronological scope: later clarifications supersede conflicting earlier instructions, while commands about future work apply from their arrival unless explicitly retroactive. Explicit artifact, build and test requirements remain independently verified within this enabled workflow.

`moa_review` registers acceptance for a final candidate; it does not return a managed Worker ID. The tool result directs the Coordinator to finish its candidate, after which the native gate runs hidden acceptance and returns concrete gaps. `moa_observe` remains a direct-child operation and does not wait for those helpers. Model-facing original inputs carry each versioned source body once in `sourceVersions`, plus unmatched legacy or attachment bodies in `sources`; durable storage retains the full latest-source map and chronological versions for recovery.

## Memory and UI boundaries

New projects use root `notes.md`, `archived.md`, `rubrics.md`, and `context/index.md`. Existing paths remain unchanged. `bindProjectMemory` keeps one current full notes snapshot on the native request surface. Changes use logged user replacements; superseded legacy copies retire as empty developer replacements inside the open native step. Original events remain immutable audit history, and unchanged snapshots are reused. Above 8,000 characters an organization reminder leaves archival to the Coordinator. Context remains progressively loaded. `moa_context` applies native conditional writes in the actual shared context directory, so isolated Workers can contribute without overwriting another Agent's latest version.

Workers and Coordinator share a knowledge base, while the Coordinator maintains notes/archive. Workers receive a native readonly policy for those two actual project paths, even in full-access mode; other native writes and Context contributions retain their normal permissions. The binding uses the selected preset's enforcing services and remains installed through joined background cleanup. Unsupported providers or Bash restriction backends fail explicitly; see the [ownership contract](native-memory-ownership-contract.md). Same-cwd conversations share these files and `rubrics.md`; independent projects should use separate workspaces. Rubric task/generation/content checks prevent another task's overwritten file from silently passing verification.

The Client contributes native slots and tabs; it does not replace the workspace browser, composer, permission engine, or file preview. The work-axis subscription can retry a failed creation-time observation when that same Worker gains native readiness. Healthy streams stay attached across activity changes; an actual ready-state history failure remains visible until explicit Retry. Capsule keys remain `(Coordinator Session, native turn, human-message segment, Worker)`. Dispatch, accepted updates, and received results establish participation; reads and passive input do not. Deletion hides all seats and public membership while native history remains. Workers use Back and inherited permissions.

In a Worker session, incoming `moa-message`, `project-mode-result`, and `project-mode-assignment` records render inside the existing Worker-tail slot. The Coordinator still receives those records in its native inbox. Its chat shows Worker capsules and omits the individual correspondence cards. Host metadata identifies the sender; full Markdown stays outside the disclosure summary and reasoning has a separate disclosure. Persisted/model content and native anchors stay unchanged. An explicit Coordinator assignment at the opening of native step one uses the native input position and starts readable, including after completion. The native control boundary distinguishes that opening task from later correspondence, including updates received after execution begins in the same step. Worker reports and other internal correspondence retain the native process position and can fold after completion. Human interleaving, failed/stopped work, capsule ownership and ordinary native sources retain their behavior. A synchronous Request answer stays its original Tool Result. No extra history or scheduler is introduced.

A message-driven handoff closes a native turn without completing its work. Its historical capsule seats persist as continued outcomes, stay in their original segment, and show Worker progress until their original assignments really end. The outbox then freezes their actual result. Recovery follows the same rule, so reconnecting cannot lose a capsule or move it to a passive later reply.

Worker addresses carry the actual native direct parent. For a visible nested Worker, the UI subscribes to `followWorkerParent`; its Host callback borrows that Worker and the true parent chain through the reviewed native residency seam. Native capacity, permissions and teardown still own those handles. Releasing the view does not stop ongoing work; ordinary top-level parent references remain unchanged.

The same subscription now holds visible direct Workers as well, preserving the exact receiving Session for native file uploads. Existing streamed storage and staged receipts remain native-owned; child prompt admission validates lineage and request identity before resolving a receipt, under the native child admission lock. Accepted native inbox insertion/history facts deduplicate retries, including the claim-before-commit interval. Query/activity/timeline projections retain durable file/image references and readable native paths without copying content or changing permissions. See the [reviewed attachment contract](native-worker-attachments-contract.md).

A successful `moa_send_user_message` stores the Coordinator’s text in native tool-result presentation metadata. The client uses the native occurrence to show the update during work and to replay it in the turn’s process after completion. The model continues from the tool acknowledgment in the same turn.

In a Worker conversation, incoming messages with a native Turn but no Step retain that exact Turn and use step zero; unowned Session messages never acquire a guessed Turn. Native process ranges can begin after an incoming message, especially in a handoff turn with no final answer. Those messages keep their original anchors and collapse to their own heading when that native Turn completes or hands off. A user can reopen them; another render does not close a manually reopened card. Unknown history and aborted/error turns remain readable.

The Workers tab is a read-only native-event projection in chronological order. Each turn has exactly three sections: input, output, and artifacts. All input bodies and attachments remain together in the input section; there is no extra communication log or folded turn card. Text previews expand complete Markdown outside the summary control, and file links retain native opening. Optional `WorkerTimelineMessage.displayText` removes only exactly verified MoA transport and birth identity prefixes; persisted `text` remains unchanged. Reading the panel does not resume an Agent or request a model summary. Workers/notes use native closable tabs. Native execution, capsule ownership, and sidebar controls remain unchanged.

The draft mode control is a compact accessible wordmark toggle button, gray when off and green when on. The active letters use electric lime in the dark application theme and a darker green for contrast in the light theme; the selected raster artwork is embedded in the browser bundle. Starting the conversation replaces the button with the same fixed identity, preserving the permanent mode lock.

The historical `ProjectMode`, `ProjectClient`, storage, package, and Remote names remain compatibility identifiers. They are not separate product modes or a reason to migrate user data. See [contributing](../CONTRIBUTING.md) for checks and [verification](verification.md) for evidence still required before release.
