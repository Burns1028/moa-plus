# MoA tool API

This describes the MoA+ runtime in this checkout. DSH owns execution, permissions, inboxes and session history. Historical records can still contain the v0.1.23 preview name `control_workers`.

The Coordinator receives `moa_dispatch`, `moa_branch`, `moa_message`, `moa_observe`, `moa_stop`, and `moa_notes`. Every managed participant receives `moa_message` and `moa_context`. A Worker gets the creation/query/kill controls only when its creator explicitly enabled `nested`. Alternative native delegation entries are suppressed in the participating scope. Ordinary conversations are unaffected.

Fresh model schemas use only the `moa_*` names. Existing Session call names remain unchanged for history. Native interrupted-turn closers complete an old pending call during recovery without dispatching it again; historical message receipts recognize both generations. A second alias tool set is not mounted.

## moa_dispatch

With the default `thinCoordinator: true`, the Coordinator can list paths with `glob` to scope assignments. Workers inspect contents and execute commands. `coordinatorHeavyTools` reserves `pwsh`, `bash`, `edit`, `write`, `read`, `grep`, `read_image`, `web_search` and `web_fetch` for Workers. Assigning more Workers or receiving reports leaves the Coordinator’s tool list unchanged. Use `moa_observe` to retrieve full reports and `moa_fit_text` for local character counts.

Start one to twenty native Workers with independent histories. The result contains admission receipts. Each Worker reports when it finishes.

For a standalone execution request, the Coordinator can name one Executor to receive the user's text directly.

```json
{"owner":"implementation"}
```

This form requires one visible, text-only human message in a new task. Resumed tasks and turns with interactive answers require explicit assignments. It forwards the message without copying earlier turns, notes or internal messages. The Executor uses the same permissions, workspace selection and result delivery as an explicit assignment. Use `tasks` for a task that depends on prior discussion, attachments, corrections, or a particular role. Sending both forms fails before creating a Worker.

```json
{
  "tasks": [
    {
      "name": "implementation",
      "task": "Implement the requested feature, run its checks, and report the evidence.",
      "role": "Executor",
      "workspace": "auto",
      "evidence_required": "Modified file paths and test exit code 0",
      "effort": "high"
    },
    {
      "name": "investigation",
      "task": "Inspect existing specs and verify edge cases without modifying files.",
      "role": "Investigator",
      "workspace": "auto",
      "effort": "medium"
    }
  ]
}
```

| moa_dispatch item | Meaning |
| --- | --- |
| `name`, `task`, `role` | Required label, complete assignment, and role. |
| `workspace` | `auto` shares the workspace for read-only roles, a single writer and non-Git directories. Concurrent writers in Git repositories get isolated worktrees. Explicit `isolated` stays strict. `shared` uses the creator's cwd. |
| `evidence_required` | Optional concrete proof the worker must return (paths, commands, exit codes, raw records). |
| `constraints` | Optional explicit prohibitions and scope boundaries. |
| `effort` | Optional per-worker reasoning effort routing (`low`, `medium`, `high`), applied via native `agent.model.select()`. |
| `model` | Optional model ID override when heterogeneous models are configured. |
| `reportTo` | Optional actual Coordinator or active Worker session ID; omit it to report to the creator. Role labels such as `creator` are not IDs. |
| `nested` | Defaults to `false`; explicitly permits this child to create/manage a further team. |

`Investigator` inspects files and web sources. `Critic` checks local files independently. `Researcher` searches documentation and reads files. Choose `Executor` for commands, edits, builds or tests. Each role retains communication and shared-context tools within native DSH permissions. The legacy labels `Explorer`, `Planner`, `Deep Research` and `General-purpose` remain supported.

An invalid `reportTo` returns `moa/invalid-report-to`, identifies the item field, and explains how to omit the field or supply an actual session ID. Recipient membership is checked for the entire batch before reserving identities, workspaces, or admitting children; this parameter error leaves no partially admitted batch. A caller outside the enabled MoA family still receives the separate `moa/not-member` error.

The twenty-item limit is a tool batch limit. Native runtime capacity is a separate limit and can reject additional resident Agents. Isolated execution needs a Git worktree-capable source and permitted Git resources. It snapshots staged, unstaged, and untracked current content without changing the source index. Shared execution is the explicit alternative when isolation is unsuitable.

Identity is injected into conversation history before the moa_dispatch assignment. It states the child's real ID, cwd/isolation, reporting target, and reporting/shared-memory instructions. It is not a per-child System Prompt rewrite.

## moa_branch

moa_branch a selected member's committed native history into a fresh child identity. The source, native creator, and reporting target are separate facts.

```json
{
  "source": "<source-session-id>",
  "name": "alternative-approach",
  "task": "Try the alternate implementation and compare its evidence.",
  "role": "General-purpose",
  "workspace": "isolated",
  "reportTo": "<review-leader-id>"
}
```

moa_branch accepts the same item fields as moa_dispatch, plus required `source`. Its single result is an accepted receipt. Native fork-seed preparation repairs open history tails; the new identity follows the inherited history and precedes the new assignment. Pending native admission retains the seed for recovery; confirmed admission leaves the copied history in the child Session and removes that temporary duplicate.

## moa_message

Point-to-point communication within the enabled MoA family:

`moa_message` is always a direct native tool call, including with a PTC Agent preset. Its schema appears beside `run_code`; it is absent from the program SDK. This keeps a Request's original result and turn intact through waiting, interruption, and persistence. Ordinary program tools retain PTC and background execution.

```json
{"target":"<worker-id>","message":"Prioritize the error state.","delivery":"steer"}
```

```json
{"target":"<worker-id>","message":"After this turn, check keyboard navigation.","delivery":"queue"}
```

| Argument | Contract |
| --- | --- |
| `target`, `message` | Required receiving member ID and nonempty message. |
| `mode` | `notify` by default, or `request`. |
| `delivery` | `steer` by default, or `queue`. Steer targets the next safe step; queue remains a later native turn. |
| `timeout_ms` | Required for Request; positive integer milliseconds, at most 86,400,000. |
| `reply_to` | Explicit Request ID to answer. A reply uses Notify, not Request. |

Notify returns after native acceptance. It can wake a retained Agent. Steer is a soft insertion and does not cancel the tool currently executing. The native pre-step consumes the full eligible next-step batch; it does not spend five model rounds consuming five messages one at a time. Explicit next-turn input stays queued.

A Request waits **inside its current Tool Call**. That is still `Running`, not task completion or Zombie:

```json
{"target":"<coordinator-id>","message":"Which migration is approved?","mode":"request","timeout_ms":30000}
```

The receiving message contains its Request ID. Answer explicitly:

```json
{"target":"<requester-id>","message":"Use migration B.","mode":"notify","reply_to":"<request-id>"}
```

The waiting Tool Result is one of:

- `answered`: includes `requestId` and the full `answer`.
- `interrupted`: another eligible message returned control before the answer.
- `timeout`: the wait deadline passed.
- `downgraded`: a wait cycle was detected; the message was admitted as nonblocking Notify.

The broker persists routing and operation receipts. A late explicit reply becomes an ordinary inbox message and can wake the sender; it is not discarded or guessed from sender identity. Repeated tool operation identities do not repeat accepted input. New unread input is reconsidered during a pending wait; the lightweight native judge does not consume that inbox. The Request ID correlates communication; it is distinct from the native Tool Call ID.

Cold targets are restored through the actual durable parent chain. Intermediate cold parents receive no invented prompt or false completed task. Cross-family target IDs do not grant access.

## moa_send_user_message

The Coordinator can post a short update in its current conversation and continue working in the same turn.

```json
{ "text": "The export contains the missing rows. I’m checking which reports need to be regenerated." }
```

Use an update when a finding changes what the user should expect. The native tool result records the message. Use the native question control when progress needs a decision, and deliver the outcome in the final answer. Workers report to their recipient through `moa_message`.

## moa_fit_text

The Coordinator can prepare a length-limited draft locally. Supply a self-contained `core`, a positive character `limit` and optional `additions` in priority order. Each addition includes its own punctuation and spacing. The tool stops at the first addition that would exceed the limit. It counts Unicode code points, including spaces and line breaks.

For example, `{"limit":8,"core":"All OK.","additions":[" More details."]}` returns `{"fits":true,"text":"All OK.","length":7}`. If the core exceeds the limit, the tool returns `fits: false`, its length and `shortenCoreBy` for revision. The Coordinator decides what to send. The Verifier receives the frozen answer's length with its checklist and reads the original text with `moa_read_delivery`.

## moa_observe

Inspect direct managed children without running a model:

```json
{}
```

```json
{"ids":["<worker-id>"],"history_offset":10,"history_limit":20}
```

```json
{"ids":["<worker-id>"],"wait":"selected","timeout_ms":30000}
```

`ids` defaults to all visible direct children. `wait` is `all` or `selected`; omitted means an immediate query. A waiting query returns on selected completion, eligible incoming next-step input, native cancellation, or timeout. Its default timeout is 30,000 ms. The waiting caller derives `Waiting`; Request remains `Running`. Explicit next-turn queue input does not interrupt this wait. Protocol waits own their exit conditions and are not transferred by the generic slow-tool background policy.

Results contain `children`, optionally `history`, and a wait `reason` of `done`, `interrupted`, or `timeout`. Each child's view includes native activity, availability, display phase, and derived `lifecycleState`: `Idle`, `Running`, `Waiting`, `Aborting`, or `Zombie`. A cold retained Session can be resumed; cold is not an unavailable/offline permission state.

`history_offset` and `history_limit` must be supplied together as nonnegative integers. They index committed visible dialogue from newest to oldest: offset zero is the latest message; offset ten and length twenty reads positions 10–29. Zero length or an offset past the available messages returns an empty window. There is no default hundred-message read or byte clipping.

Each history page contains `workerId`, current `status`, `offset`, `limit`, `total`, `messages`, and `observedThroughSeq`. Message entries include relative `index`, native `id`, `seq`, `turn`, `role` (`user` or `assistant`), and full visible `text`. The view includes committed human input, managed assignments, MoA messages, and intermediate/final visible AI replies. It excludes inherited moa_branch history, system/runtime instructions, reasoning, internal notices, and tool calls/results. Incoming messages can shift later relative indices. Pending inputs remain available in activity views until committed.

Messages with files or images also include `attachments`: entries contain `type`, the original native `attachment` reference (ID, name, byte count and image metadata), and a native readable `path` when available. Text stays verbatim, including an empty string for an attachment-only message; attachment-only AI replies remain visible. No file contents, image bytes or base64 are copied into a query. Recent human-input activity and the Workers timeline retain the same references. Reading a returned path uses the calling Agent's ordinary native tool permissions.

In a matching runtime, a user can open a retained Worker, select/paste/drop files in its native composer, and send them with text or alone. File uploads are staged for that exact receiving Session; sibling or parent receipts cannot be reused. The visible Worker uses the existing native residency borrow while the view is open. Native steer/queue and images retain their behavior. These additions require this checkout's [attachment compatibility contract](native-worker-attachments-contract.md); the published v0.2.0 runtime retains the earlier child-file restriction.

Reads do not wake Workers or create capsule participation. Deleted members and failed-creation placeholders are omitted. An existing Worker whose execution failed remains visible.

## moa_stop

Stop a direct child and await actual native execution cleanup:

```json
{"id":"<worker-id>"}
```

By default, history and workspace are retained. The Agent is `Aborting` during cleanup and can become Zombie only after cleanup completes. Later moa_message can continue it.

```json
{"id":"<worker-id>","continue_with":"Stop the old approach and implement the smaller migration."}
```

`continue_with` admits the replacement only after the old driver/resources exit, history receives any missing Tool Results, and the abort signal is cleared. It does not race the new wake against old cleanup.

```json
{"id":"<worker-id>","destroy":true}
```

`destroy` explicitly removes membership and cleans its owned isolated worktree. It never removes a shared source directory. `destroy` and `continue_with` cannot be combined. Deleted Workers disappear from active queries, timelines, and all capsule seats; native Session history and recovery facts remain.

## moa_context

Read or replace a file relative to the project's actual shared context directory, including from an isolated Worker:

```json
{"action":"read","path":"decisions.md"}
```

```json
{"action":"write","path":"decisions.md","content":"# Decisions\n\nUse the accepted API contract.\n","version":"<version-from-read>"}
```

A read returns content and its current version; a missing/non-file path returns `moa/context-file-not-found`. Replacement requires that version; omit it only for creation. A concurrent modification rejects the stale replacement so the Agent can reread and merge. Keep `index.md` current. Paths cannot escape the context directory, and this tool does not write `notes.md` or `archived.md`. The acting Agent's native filesystem mode remains authoritative.

## Background tools

`moa_job_status` and `moa_job_stop` are scoped to managed participants:

```json
{"tool_call_id":"<opaque-handle>","wait_timeout":10}
```

Query uses the opaque handle returned in a background placeholder, not a guessed bare model call ID. `wait_timeout` is seconds, defaults to zero, and is bounded to 300 seconds. Query returns repeatable full canonical results after completion, or actual native job status/progress and output. The same handle cannot be used by another owner.

```json
{"tool_call_id":"<opaque-handle>"}
```

Cancel requests cancellation of that owned native job. `stopping` remains visible until its resource actually exits. It is not permission to cancel arbitrary jobs. Completion is durably recorded and automatically returned to the Agent; a placeholder is a Tool Message indicating transfer, not forged success under the original tool's output schema.

## Completion criteria

`completionVerification` defaults to `risk-triggered`. Direct calls to `pwsh`, `bash`, `edit` and `write` trigger independent acceptance even without a workspace change event. Execution assignments, workspace changes, Worker failures and explicit review requests also trigger acceptance. Successful read-only assignments can finish without automatic review, including parallel work. In `on-demand` mode, the Coordinator requests it with `moa_review`. The tool applies to the unfinished human task. Original requirements and explicitly referenced source versions are captured before implementation. Set `true` to check every human task or `false` to disable the capability.

For tasks with accepted assignments, `moa_read_checklist` includes anonymous receipts captured with the candidate. These identify the Worker number, role, dispatch batch, completion and delivery status where known. They establish participation only. The verifier still checks the actual answer, sources, files and required tests.

With verification available, participants have:

```json
{"criteria":"All required tests pass and the documented CLI works.","promise":"The requested CLI change is implemented and verified."}
```

This is `moa_review`. For the Coordinator, it requests independent acceptance for this task. Ralph also checks for the exact promise in the final AI reply; use a natural completion statement rather than a machine marker. Successful delivery clears the binding, while interruption/restart retains it for the unfinished task. A Worker's call binds only that Worker's promise and cannot recursively start independent helpers.

Once requested, the Coordinator gets independent native Rubric Builder and Outcome Verifier helpers. Builder sees original human requirements and source snapshots, not the Coordinator's tool criteria or implementation. Explicit human references to a revised specification capture another version of that path, anchored to the corresponding requirement; previous versions remain available. Unreferenced edits and internal notices do not update the requirements. Its sole tool is `moa_publish_checklist(rubric, tests_required)`, which submits source-anchored Markdown for the Host to write to `rubrics.md`; it has no file, shell, or delegation tools. Plain text is not a submission.

Verifier reads the validated rubric and the current task's original human text in chronological order with `moa_read_checklist` and the complete frozen final-answer text for the current attempt with `moa_read_delivery`. With the default `thinCoordinator: true`, the Verifier gets shell tools only for a checklist with `tests_required: true`. An empty candidate remains empty. This lets it inspect a deliverable supplied directly in chat without inventing a file or running Bash just to read text. File artifacts and required builds/tests still need actual native inspection or completed execution; the author's claims are not evidence. Candidate snapshots are scoped to one review attempt and released on exit or interruption. Concrete `Partial` and `Block` issues return to the author for rework. Missing verdicts, `Partial`/`Block` reports without concrete issues, and missing Host evidence prerequisites are corrected by the same Verifier in the current native turn, without replacing the candidate or asking the author to repair its deliverable. A superseded or unavailable authoritative rubric retains the existing parent re-verification path. New eligible input and Stop can interrupt verification; queued later tasks cannot skip the current gate.

The hidden Verifier submits its verdict with its private `moa_submit_review(status, issues)` tool. `status` is `Pass`, `Partial`, or `Block`; `issues` is an array of strings. Submission requests native completion. Once its protocol and Host prerequisites are satisfied, the review ends without another model response; incomplete submission receives precise feedback in that same review. The gate checks the completed tool batch, so submission does not race sibling reads or execution. It belongs to the current candidate only, and does not count as inspection or replace a required successful Bash execution. The existing plain/fenced JSON verdict forms remain compatible. This tool is absent from Coordinator and Worker inventories.

Only the active Verifier receives required runtime facts for the current candidate: rubric-read success, another successful tool operation, whether execution is required, native successful-exit evidence and unavailable capability state. These are the Host's necessary prerequisites, not an assertion that artifacts, tests or all rubric properties are correct. The final gate and this read-only context use the same attempt-local collector; facts do not carry into a new candidate or survive cancellation.

Its optional `runtime_blocked` boolean defaults to false; together with an observed native capability failure, true reports that the remaining tools cannot independently verify the task, while ordinary `Partial` and `Block` issues remain eligible for rework.

Coordinator facts state whether automatic outcome verification is configured. When enabled, they identify the host-managed rubric and final verification flow; when disabled, they explicitly say so. A leftover rubric file or a retained helper does not determine the current setting.

## UI and backend compatibility

A real Worker turn returns its complete final committed AI message to `reportTo`, including an empty body when none exists. A message-driven background handoff is not a completed Worker task. Receipt identity and native committed message evidence prevent recovery from delivering the same result twice.

The UI-only `projectMode/timeline(sessionId, workerId, limit, signal)` stream shows newest native turns with original input, final AI reply, and recorded artifacts. Its initial ten-turn UI window is independent of moa_observe's explicit history indices. It renders a two-line preview expandable to original Markdown, and does not call a model. Artifacts come from native deliverables and successful persisted file mutations, not guessed shell side effects.

The UI-only `projectMode/followWorkerParent(sessionId, workerId, signal)` stream keeps the selected nested Worker's native residency and true parent chain available while its conversation is visible. It checks the owning project's Remote access and current membership, adds no model input, and ends when the view closes or membership changes. Closing the view releases this hold; it does not cancel actual work. Top-level Workers retain the existing native Coordinator-reference path. A visible nested conversation uses native capacity for its target and cold ancestors.

The Remote service/storage/package identifiers retain their historical `projectMode`/`project-mode` names for existing consumers. Legacy backend request schemas are not a second model-visible delegation path.

## Configuration

| Setting | Default | Meaning |
| --- | --- | --- |
| `backgroundStrategy` | `llm-judge` | `after-seconds`, `new-message`, or `llm-judge`. |
| `backgroundAfterSeconds` | `10` | Nonnegative threshold before applying the chosen slow-tool policy; declared backgroundOnMessage bypasses it for eligible input. |
| `completionVerification` | `risk-triggered` | Automatic acceptance for risky work. Also supports `on-demand`, `true` and `false`. |
| `thinCoordinator` | `true` | Set to `false` to let the Coordinator use native inspection and execution tools allowed by DSH. |
| `dataDirectory` | `.` | New workspace-root memory layout. Explicit private layouts and already saved paths remain supported. |
| `coordinatorHiddenTools` | Native delegation/workflow entries | Scoped replaced tool names; global preferences are not rewritten. |
| `progressTextMaxChars` | `100` | UI/activity preview length; does not clip explicit history or automatic final results. |
| `retryInitialDelayMs`, `retryMaxDelayMs`, `retryMaxAttempts` | `1000`, `30000`, `5` | Existing result-admission retry policy, not task execution retries. |

The short native judge uses the current model route, requests no-thinking output, and does not create a separate Agent. Route availability and real response latency belong in model acceptance evidence.
