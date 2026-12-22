# Code architecture and reading guide

MoA+ lets a Coordinator split a task across Workers in DeepSeek Harness. Each Worker has its own conversation and can report findings, ask a question, or respond to guidance from another participant.

The implementation is a Cordis Host/Client plugin over DSH's native Agent Loop, Sessions, inboxes, subagent manager, filesystem, jobs, and workspace registry. Coordinator and Worker use the same runtime. The plugin supplies five coordination tools and durable delivery records.

This guide describes MoA+ v0.4.1, including Worker attachments, Chinese collaboration prompts and the audited Desktop Next profile. The v0.2.0 tag has the earlier runtime. The v0.1.23 tag and its media document the Project Mode preview. Read [compatibility](compatibility.md) for the matching native runtime and [verification](verification.md) for evidence status.

## Three layers

```mermaid
flowchart TB
    P["Optional collaboration prompts"]
    C["Coordinator"]
    W["Workers with persistent conversations"]
    U["User"]
    K["Native DSH: Agent Loop, registry, inbox, sessions, tools, jobs, permissions"]
    P --> C
    C <-->|"moa_spawn / moa_message / moa_wait / moa_stop"| W
    C -->|"moa_send_user_message"| U
    C --> K
    W --> K
```

The Coordinator can answer from the conversation or divide work into independent assignments. Each `moa_spawn` call starts one Worker. For a new assignment that depends on existing evidence, set `source` to a direct child’s ID. To continue the same conversation, send `moa_message`. A finished turn sends its report to the creator through the native inbox. `moa_wait` lets the caller yield until completion, an interruption or an optional deadline.

By default the Coordinator delegates file discovery, inspection, editing and commands to Workers. With `thinCoordinator: false`, it can also use DSH’s permitted execution tools directly. The five optional [collaboration prompts](orchestration.md) insert editable user text. DSH owns execution ordering, inbox admission, resource cleanup and permissions.

## Reading order

| File | Responsibility and main entry points |
| --- | --- |
| [host/index.ts](../packages/project-mode/src/host/index.ts) | `ProjectMode[Service.init]`, `prepareAgent`, `attach`, `recover`, and authorized Remote methods compose the plugin. |
| [host/prompts/](../packages/project-mode/src/host/prompts/) | Coordinator/Worker policies, identity and reporting guidance, and interrupt-judge instructions. Constants and pure text constructors live here; native message admission, source serialization, attachments and runtime state stay with their services. |
| [shared/orchestration.ts](../packages/project-mode/src/shared/orchestration.ts) | Bundled titles, descriptions, and prompt text for 并行攻坚, 多方会审, 协同探索, 迭代精修, and 统筹推进. This catalog owns text, with no persisted workflow state, remote service, or Skill loader. |
| [host/moa/tools.ts](../packages/project-mode/src/host/moa/tools.ts) | Defines and validates `moa_spawn`, `moa_message`, `moa_send_user_message`, `moa_wait` and `moa_stop`. |
| [host/moa/agents.ts](../packages/project-mode/src/host/moa/agents.ts) | Manages child creation, history transfer, waiting, cancellation and recovery through native capabilities. |
| [host/moa/roles.ts](../packages/project-mode/src/host/moa/roles.ts) | `applyRoleRestrictions` preserves restrictions on restored Workers. New Workers use DSH’s native Executor. |
| [host/moa/workspaces.ts](../packages/project-mode/src/host/moa/workspaces.ts) | `MoAWorkspaceManager.prepare`, `discoverOwned`, and `destroy` own dirty-state snapshots and cleanup of owned worktrees. |
| [host/moa/messages.ts](../packages/project-mode/src/host/moa/messages.ts) | `MoAMessageBroker` matches explicit replies, waits interruptibly, detects wait cycles, and persists routing/receipts through `createNativeMessageBroker`. |
| [host/moa/residency.ts](../packages/project-mode/src/host/moa/residency.ts) | `withManagedAgent` borrows the actual native parent chain for cold message/result delivery without invented input. |
| [host/moa/judge.ts](../packages/project-mode/src/host/moa/judge.ts) | `judgeInterrupt` makes a short native no-thinking decision about pending input without consuming it or creating an Agent. |
| [host/moa/background.ts](../packages/project-mode/src/host/moa/background.ts) | `bindBackground` binds policy, automatic background result delivery, recovery and teardown to one native Agent. |
| [host/project-memory.ts](../packages/project-mode/src/host/project-memory.ts) | Writes an optional archive of long Worker reports when a threshold is configured. |
| [host/moa/worker-memory-policy.ts](../packages/project-mode/src/host/moa/worker-memory-policy.ts) | For legacy projects, `bindWorkerMemoryPolicy` binds existing notes/archive paths to a supported native session policy through joined teardown. See [Windows limits](native-compatibility.md#platform-and-version-limits). |
| [host/worker-operations.ts](../packages/project-mode/src/host/worker-operations.ts) | `spawnMoA` and the existing prepare/admit/accept/reconcile path persist input acceptance and capsule provenance. Legacy backend controls use the same path. |
| [host/completion-outbox.ts](../packages/project-mode/src/host/completion-outbox.ts) | `ingest`, `deliver`, and `consume` persist full ended-turn results and route them once to the designated recipient. |
| [host/agent-events.ts](../packages/project-mode/src/host/agent-events.ts) | `bindAgentEvents` retains native registration order; pre-step normalization reconciles native settlement notices with canonical MoA delivery. |
| [host/turn-coordination.ts](../packages/project-mode/src/host/turn-coordination.ts) | `guardTurn` waits on current project obligations while yielding to input/Stop; `freezeTurn` records historical capsule outcomes. |
| [host/project-lifecycle.ts](../packages/project-mode/src/host/project-lifecycle.ts) | `ProjectLifecycle` owns permanent mode identity and draft enable/disable through native maintenance. |
| [host/project-views.ts](../packages/project-mode/src/host/project-views.ts) | `buildProjectSnapshot` assembles transport views from observed native/durable facts. |
| [host/capsule-participation.ts](../packages/project-mode/src/host/capsule-participation.ts) | `participatingMemberships` and `repairCapsuleOwnership` retain native turn/human-segment anchors. |
| [host/worker-activity.ts](../packages/project-mode/src/host/worker-activity.ts), [worker-timeline.ts](../packages/project-mode/src/host/worker-timeline.ts) | Current input provenance and read-only views of Worker turns and artifacts. |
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
| `AgentDescriptor` | Actual creator, `reportTo`, role, nested permission, workspace mode/ownership and history source. Stored in existing project operations. |
| `MoAWorkspaceRecord` | Shared source reference or owned isolated worktree, branch, Git common directory, and owner identity. |
| `assignmentSchema` | One prepared input operation and its native acceptance ID, delivery mode, turn, and human-message segment. |
| `Completion` | One real ended Worker turn, keyed by Worker and native turn-end sequence, containing its complete last committed AI payload. |
| `deliverySchema` | Canonical result, recipient, admission/consumption state, attempts, and diagnostics. Legacy missing recipient means Coordinator. |
| `RequestRoute` | Request ID, sender/receiver, waiting/ended/answered route, and explicit answer; retained for late replies/recovery. |
| `BackgroundResultData` | Full canonical native result and stable identified delivery persisted in the owning Session. |
| `RecordState` | Persisted aggregate of plugin-owned relationships, admissions, results, and recovery facts. |
| `Projection` | Fold of native events: turn boundaries, committed inputs/finals, handoff carry-over, and capsule anchors. |
| `WorkerView` / `ProjectSnapshot` | Derived native activity, membership, availability, progress, and UI state. |
| `WorkerTimelinePage` | UI view of native turns and artifacts. |

Native Session events are authoritative for execution and accepted/committed messages. Project storage records collaboration and delivery facts. Client caches derive from complete Host snapshots.

The Host derives lifecycle from native activity and history. A new Agent starts **Idle**. A message request stays **Running** inside its tool call. A team wait or human approval can be **Waiting**. **Aborting** lasts through execution cleanup. A **Zombie** retains its conversation and workspace and can resume with `moa_message`. The [wait result](tool-api.md#moa_wait) reports `status` and `phase`. Only busy Workers can include a progress preview.

## Composition and admission

`ProjectLifecycle.setEnabled → native maintenance → project record → prepareAgent → scoped tools and background bindings`.

The first owned turn locks mode identity. Creation and mode enable await bindings before native tool-schema assembly. The Coordinator receives five coordination tools. Workers can message peers. Only Workers created with `nested: true` can manage their own direct children. Draft disable and unload reverse scoped contributions and drain owned work.

The Client expands a collaboration prompt into editable text on click, Enter or Tab in enabled Coordinator conversations. File references, uploads, queue, steer and native Send retain their usual behavior.

`moa_spawn` takes `name` and `task`, with optional `source`, `workspace` and `nested`. The Host reserves a stable identity and persists workspace facts before native activation. With a `source`, the Host appends the new identity and assignment after the direct child’s committed history. The call returns one admission receipt including `workerId`.

`moa_message` delivers follow-ups through the existing broker. The original Worker retains its workspace, conversation and permissions.

`WorkerOperations` prepares an assignment before accepting input, records its native receipt, and establishes capsule participation. Per-Worker mutation ordering ends after admission. The history snapshot is removed after confirmed native acceptance or definitive rejection. Uncertain acceptance is reconciled against persisted native evidence before retrying.

Workers share the creator’s directory by default, even across parallel assignments. The Coordinator can assign each change to one writer. An explicit `workspace: "isolated"` request snapshots the source's current tracked/staged/untracked state using an independent Git index. Git commands use the acting native sandbox policy. Owned markers identify cleanup resources. Destruction preserves shared sources. For explicitly permitted nested creation, management is scoped to the project's Git resources while ordinary execution keeps the child's own cwd policy. Read-only mode remains read-only. Foreign Git resources outside the permitted project boundary are rejected.

Workspace management follows the native worktree permission contract: a provider may declare full or partial enforcement, and the manager retains that level without requesting broader permissions. Missing or unknown enforcement is refused. Windows ACL remains partial; fixed Git/Node operations still pass through native confinement, including its protected-path refusals, before they run.

## Messages and result return

Notify admits an identified message and returns. Request persists its route, admits input, and waits inside the native Tool Call. Explicit `reply_to` resolves that call; unrelated input can interrupt the wait, and a late answer is delivered through the inbox. Request owns this wait: its interrupted Tool Result continues the current turn. In PTC mode, `moa_message` remains a direct native tool beside `run_code`, with no script binding. This preserves the whole Request call across script startup and persistence, without a second wait tracker. A wait-cycle check downgrades the new cyclic wait to Notify. The native pre-step drains all eligible next-step input; explicit next-turn queue input remains separate.

`withManagedAgent` reads durable headers and borrows the true parent chain, including cold intermediate parents. The reviewed Host-only native callback preserves reconstruction, delegated policy, capacity, and cleanup. It does not create synthetic user prompts or task events for intermediate hydration.

```mermaid
sequenceDiagram
    participant W as Native Worker
    participant O as CompletionOutbox
    participant S as Project storage
    participant R as Recipient
    W->>O: Real turn/end + final committed AI
    O->>S: Unique completion + pending delivery
    O->>R: Identified native input, live or cold
    R->>O: Result commits as user/message
    O->>S: Mark consumed; preserve original capsule anchor
    R->>R: Review evidence and choose next action
```

A Worker with no final AI message delivers an empty result. The creator receives the report once. Older sessions retain their recorded reporting target. A background handoff carries the consumed assignment IDs forward until a real turn ending accounts for them.

Normal Coordinator closure considers its own project queue, remaining assignments, actual Worker/background activity, and unconsumed results. Incoming next-step input and native Stop interrupt the wait. Historical errors on consumed/suppressed results do not block another project or later closure. Recovery reconciles durable acceptance, receipts, deletion, worktree ownership, and capsule anchors.

Automatic Worker results respect the receiving Agent's native joined Stop. The outbox retains the full pending result without waking that Agent; an explicit resume permits normal delivery and consumption of the same identified result.

## Control flows

| Flow | Implementation boundary |
| --- | --- |
| Interruptible waiting | `moa_wait` waits on native changes, relevant completion, input, an optional timeout or Stop. |
| Soft insertion | moa_message uses native next-step/next-turn admission symmetrically for main and child Agents. |
| Slow-tool transfer | Native activity detaches into an owned job. `bindBackground` applies the configured strategy and sends the result automatically. |
| Hard interrupt | Native `cancelAndJoin` awaits driver and resource exit, repairs missing Tool Results and flushes. A separate `moa_message` can continue the retained Worker. |
| Parallel/end races | Native batch ordering retains foreground sibling barriers and pairing; eligible final inbox input withdraws candidate completion. |

AfterSeconds without new input returns control within the current turn. A message-driven transfer writes a Tool Message placeholder, ends that turn with handoff, and lets incoming input open the next turn. Actual original-tool output validation/render/finalization runs once; a placeholder is not original-schema success. Pending jobs/results remain owned until real completion/delivery, and idle Agents can wake for their results. See the [reviewed native contract](native-moa-contract.md) for the exact resource and handoff contract.

The Coordinator uses the reports for its final answer. For a missing detail it can message the original Worker. An independent question can go to a new Worker. The Coordinator delivers the final result through the native conversation.

## Reports and UI boundaries

The Host delivers full reports by default. With an explicit `workerReportInlineMaxChars` threshold (minimum 500), the outbox can archive longer text addressed to the Coordinator. A successful write replaces that text in the delivery with a preview and file path, preserving non-text blocks. If archiving is unavailable, or the recipient is another Worker, the full report goes through. The completion record and native history retain the original message. Existing protected record paths keep their [native ownership rules](native-memory-ownership-contract.md).

The Client contributes native slots and tabs; it does not replace the workspace browser, composer, permission engine, or file preview. The work-axis subscription can retry a failed creation-time observation when that same Worker gains native readiness. Healthy streams stay attached across activity changes; an actual ready-state history failure remains visible until explicit Retry. Capsule keys remain `(Coordinator Session, native turn, human-message segment, Worker)`. Dispatch, accepted updates, and received results establish participation; reads and passive input do not. Deletion hides all seats and public membership while native history remains. Workers use Back and inherited permissions.

In a Worker session, incoming `moa-message`, `project-mode-result`, and `project-mode-assignment` records render inside the existing Worker-tail slot. The Coordinator still receives those records in its native inbox. Its chat shows Worker capsules and omits the individual correspondence cards. Host metadata identifies the sender; full Markdown stays outside the disclosure summary and reasoning has a separate disclosure. Persisted/model content and native anchors stay unchanged. An explicit Coordinator assignment at the opening of native step one uses the native input position and starts readable, including after completion. The native control boundary distinguishes that opening task from later correspondence, including updates received after execution begins in the same step. Worker reports and other internal correspondence retain the native process position and can fold after completion. Human interleaving, failed/stopped work, capsule ownership and ordinary native sources retain their behavior. A synchronous Request answer stays its original Tool Result. No extra history or scheduler is introduced.

A message-driven handoff closes a native turn without completing its work. Its historical capsule seats persist as continued outcomes, stay in their original segment, and show Worker progress until their original assignments really end. The outbox then freezes their actual result. Recovery follows the same rule, so reconnecting cannot lose a capsule or move it to a passive later reply.

Worker addresses carry the actual native direct parent. For a visible nested Worker, the UI subscribes to `followWorkerParent`; its Host callback borrows that Worker and the true parent chain through the reviewed native residency seam. Native capacity, permissions and teardown still own those handles. Releasing the view does not stop ongoing work; ordinary top-level parent references remain unchanged.

The same subscription now holds visible direct Workers as well, preserving the exact receiving Session for native file uploads. Existing streamed storage and staged receipts remain native-owned; child prompt admission validates lineage and request identity before resolving a receipt, under the native child admission lock. Accepted native inbox insertion/history facts deduplicate retries, including the claim-before-commit interval. Activity and timeline projections retain durable file/image references and readable native paths without copying content or changing permissions. See the [reviewed attachment contract](native-worker-attachments-contract.md).

A successful `moa_send_user_message` stores the Coordinator’s text in native tool-result presentation metadata. The client uses the native occurrence to show the update during work and to replay it in the turn’s process after completion. The model continues from the tool acknowledgment in the same turn.

In a Worker conversation, incoming messages with a native Turn but no Step retain that exact Turn and use step zero; unowned Session messages never acquire a guessed Turn. Native process ranges can begin after an incoming message, especially in a handoff turn with no final answer. Those messages keep their original anchors and collapse to their own heading when that native Turn completes or hands off. A user can reopen them; another render does not close a manually reopened card. Unknown history and aborted/error turns remain readable.

The Workers tab is a read-only native-event projection in chronological order. Each turn has exactly three sections: input, output, and artifacts. All input bodies and attachments remain together in the input section; there is no extra communication log or folded turn card. Text previews expand complete Markdown outside the summary control, and file links retain native opening. Optional `WorkerTimelineMessage.displayText` removes only exactly verified MoA transport and birth identity prefixes; persisted `text` remains unchanged. Reading the panel does not resume an Agent or request a model summary. The Workers view uses a native closable tab. Native execution, capsule ownership, and sidebar controls remain unchanged.

The draft mode control is a compact accessible wordmark toggle button, gray when off and green when on. The active letters use electric lime in the dark application theme and a darker green for contrast in the light theme; the selected raster artwork is embedded in the browser bundle. Starting the conversation replaces the button with the same fixed identity, preserving the permanent mode lock.

The historical `ProjectMode`, `ProjectClient`, storage, package, and Remote names remain compatibility identifiers. They are not separate product modes or a reason to migrate user data. See [contributing](../CONTRIBUTING.md) for checks and [manual verification](manual-verification.md) for release checks.
