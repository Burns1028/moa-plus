# MoA tool API

This describes MoA+ v0.4.1. DSH owns execution, permissions, inboxes and session history. Historical records can still contain the v0.1.23 preview name `control_workers`.

MoA+ adds six tools for the Coordinator. Workers can communicate through `moa_message`. A Worker with `nested` enabled also gets `moa_dispatch`, `moa_branch`, `moa_observe` and `moa_stop` for its own team. Only the Coordinator can use `moa_send_user_message` to update the user. DSH continues to supply native tools within each role's permissions. Ordinary conversations are unaffected.

Fresh model schemas use only the `moa_*` names. Existing Session call names remain unchanged for history. Native interrupted-turn closers complete an old pending call during recovery without dispatching it again; historical message receipts recognize both generations. A second alias tool set is not mounted.

### Updating existing integrations

Use the six tools above in new requests. Remove references to the retired notes, context, workspace, review and job-control tools from saved prompts. Keep durable project information in ordinary files and review isolated changes with Git. DSH continues to own background jobs and deliver results automatically. The [upgrade guide](quickstart.md#upgrade-from-v03x) covers changed settings.

## moa_dispatch

With the default `thinCoordinator: true`, the Coordinator delegates execution. The default `coordinatorHeavyTools` list reserves the following native tools for Workers with the corresponding permissions.

- Local files and commands use `pwsh`, `bash`, `job_list`, `job_output`, `job_kill`, `working_directory`, `apply_patch`, `edit`, `write`, `glob`, `read`, `grep` and `read_image`.
- Web access uses `web_search` and `web_fetch`.
- Planning and skills use `todo_write`, `skill`, `create_goal`, `get_goal` and `update_goal`. Goals belong to the session that owns them. Use `thinCoordinator: false` when the Coordinator needs to manage a native goal directly.

Each `moa_dispatch` call starts one new Worker for a single deliverable and returns one admission receipt. Independent calls can run in parallel. Full reports arrive automatically when each Worker finishes. Use `moa_observe` to inspect progress and `moa_message` to continue with the same Worker.

Supply `name`, `task` and `access`.

```json
{
  "name": "CLI fix",
  "access": "read_write_and_run",
  "task": "Fix the reported CLI issue, run its tests and report the changed paths and exit code."
}
```

| New assignment | Meaning |
| --- | --- |
| `name` | Required short name of the deliverable. |
| `access` | Required tool access for the work and its verification. |
| `task` | Required goal, scope and expected evidence. |
| `workspace` | `shared` by default. Request `isolated` for a separate Git worktree. |
| `reportTo` | Optional Coordinator or active Worker session ID. Omit to report to the creator. |
| `nested` | Defaults to `false`. Set to `true` to let this Worker manage its own team. |

Saved v0.4.0 calls with a `tasks` array of role-based assignments still return an array of receipts.

### Choose a role by the tools needed

Choose `access` when creating a Worker through `moa_dispatch` or `moa_branch`. DSH still controls tool availability, approval and sandbox permissions.

| `access` | Recorded `role` | Tool access within DSH permissions |
| --- | --- | --- |
| `read_write_and_run` | `LocalExecutor` | Local file tools, working directory, shell commands, builds, tests and native job controls. |
| `native_tools` | `Executor` | DSH tools including enabled skills, goals and integrations. |
| `read_only` | `Reader` | Local files and images via `glob`, `grep`, `read` and `read_image`. |
| `read_write` | `Editor` | Local reads plus `write`, `edit` and `apply_patch`. No shell. |
| `read_and_search_web` | `Researcher` | Read-only web and file lookup via `web_search`, `web_fetch`, `glob`, `grep` and `read`. |

Use `read_only` to compare a local trace with a screenshot. If the same Worker will reproduce a failure, edit the code and run tests, select `read_write_and_run` at dispatch.

Restored Workers keep their original restrictions. For example, a legacy `Critic` keeps local file and image access, while an `Investigator` can also look up web sources.

An invalid `reportTo` returns `moa/invalid-report-to` before the Host reserves a Worker ID. A caller outside the enabled MoA family receives `moa/not-member`.

Native capacity can limit the number of resident Agents. Workers share the workspace by default. Assign one writer to each change and order dependent edits explicitly.

Each new Worker receives its actual ID, role, working directory and reporting target in its conversation history.

## moa_branch

`moa_branch` creates a new Worker for a specific follow-up that depends on previously gathered evidence. Supply `source`, `name`, `task` and `access`. `workspace` is optional. New Workers inherit the calling Agent’s native model and reasoning effort. A branch takes its history from `source` and its initial model settings from the caller. Subsequent messages retain the Worker’s own selection. Explicit settings in existing saved calls remain supported.

```json
{
  "source": "<direct-worker-id>",
  "name": "Migration guide",
  "task": "Use the CLI changes and test output to document the new flags in docs/usage.md.",
  "access": "read_write"
}
```

Use a direct child’s `workerId` from `moa_observe` as `source`. The Coordinator’s `source` parameter shows the current session ID on the first request. The same ID is returned by `moa_observe` as `callerId`, including when `children` is empty. A Worker with nested delegation can select only its own direct children. The new Worker inherits the source session’s committed conversation and tool results. DSH still checks file versions and permissions in the receiving session.

The call waits for completion or an incoming message and returns the new Worker’s status with `reason` (`done` or `interrupted`). The report arrives through the native inbox. A report for this assignment ends the branch wait even if a service continues running. In that case `hasPendingBackground` is true and `backgroundJobs` lists the jobs. The Worker can still be busy. Native Stop cancels the wait. A pending admission retains its history snapshot for recovery. Acceptance or definitive rejection releases the temporary snapshot.

Saved v0.4.0 branches with `name`, `task`, `role` and an explicit `source` can still use any valid project member as the source. These calls return an admission receipt without waiting for the report.

## moa_message

Shared assignments identify teammates by session ID and task name within the same turn, creator and working directory. A reviewer can send a finding directly to the original author as soon as it is reproducible. The author can act on it while the review continues.

To continue with the original Worker, set `target` to its `workerId` and send `message` with `delivery: "steer"`. The Worker retains its conversation, workspace, permissions and tool results. Use `mode: "request"` with `timeout_ms` when the sender needs to wait for a reply.

`moa_message` is always a direct native tool call, including with a PTC Agent preset. Its schema appears beside `run_code`; it is absent from the program SDK. This keeps a Request's original result and turn intact through waiting, interruption, and persistence. Ordinary program tools retain PTC and background execution.

```json
{"target":"<worker-id>","message":"Use the failing case you found to add a regression test.","delivery":"steer"}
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
- `reported`: includes `requestId` and `completionId`. The target completed the turn that consumed this request. Its final report arrives once through the native inbox. This receipt leaves explicit replies separate.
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

Use an update when a finding changes what the user should expect. The native tool result records the message. Use the native question control when progress needs a decision, and deliver the outcome in the final answer. Workers can send updates through `moa_message`. Each completed turn also returns a report automatically.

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

`ids` defaults to all visible direct children. `wait` is `all` or `selected`. Omit it for an immediate query. Successful reports from the selected children stay in the native inbox until the group finishes. A user interruption, peer message, failed report or report outside the selection wakes the caller early. Native cancellation and timeout still apply. The default timeout is 30,000 ms. The waiting caller derives `Waiting` and Request remains `Running`. Explicit next-turn queue input stays queued. Protocol waits own their exit conditions and stay in the foreground.

Results include the calling session's `callerId` and its `children`, even when the team is empty. Request a history window to include `history`. Only a wait returns `reason`, one of `done`, `interrupted` or `timeout`.

Each observed Worker with recorded tool results includes `tools` for up to 20 recent results in its current or latest turn. Group waits and individual queries use the same committed history, independent of report delivery. Each entry includes the native sequence number and tool name. A transfer to the background has `pending: true`. The final receipt carries `isError` and its own sequence number. Querying the original transfer number also returns the final outcome with `resultSeq` once available. A file path or shell description may be available. The error flag alone does not establish whether tests passed.

If a member’s optional tool index is unavailable, that member carries `evidenceUnavailable: true`. A session whose activity is unknown retains `status: null`. Other members remain visible. Explicit requests for unavailable records return an error.

For a closer look, `{"ids":["<worker-id>"],"result_seqs":[21,33]}` retrieves the recorded output text in `results`. Successful file changes include available DSH `diffs`. For a new file created by `write`, the successful creation receipt identifies the submitted file content. Select up to 20 results from one direct child. With exactly one direct child, you can omit `ids`. A result or dialogue query omits the tool index. These historical observations reflect the time of the operation. The query does not execute commands or open the files again. A branch's inherited events belong to the source session.

| Field on each child | Meaning |
| --- | --- |
| `workerId`, `name` | Direct child's session ID and display name. |
| `status`, `phase` | Activity (`busy`, `idle` or `null` when unknown) and display phase, such as `working`, `waiting-user`, `failed` or `idle`. |
| `role`, `workspaceBranch` | Role when recorded and branch when the Worker has an isolated worktree. |
| `progressText` | Available only for a busy Worker with progress text. Completed reports arrive separately. |
| `hasPendingBackground`, `backgroundJobs` | Present when the foreground run is idle but background work is pending. Job entries contain `id` and `label` when available. |

Use `status` and `phase` to follow a Worker. This tool omits internal lifecycle and residency fields. A retained Session can resume with a new message.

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

`destroy` removes the Worker from the team and cleans up any isolated worktree that it owns. It leaves the shared source directory intact. `destroy` and `continue_with` cannot be combined. Deleted Workers disappear from active queries, timelines, and all capsule seats; native Session history and recovery facts remain.

## Background work and delivery

An eligible foreground tool can transfer to a native background job after 180 seconds even without a new message. The placeholder records the transfer. When the job ends, the owning Agent automatically receives a system notice with the actual result. `moa_message` requests and `moa_observe` waits stay in the foreground. DSH handles jobs and cancellation.

If an idle Worker still owns a background process, the Coordinator can ask it to inspect the process, use `moa_stop` for cleanup or explain why a long-running service should keep running.

If a result needs an independent check, the Coordinator can delegate the specific question and sources through `moa_dispatch`. The Worker reports through the usual delivery path. The Coordinator sends its final answer through the native conversation.

## UI and backend compatibility

A completed Worker turn delivers the full last assistant message to `reportTo` by default. The header identifies the Worker, turn and outcome. If there was no assistant message, the header says so and the report body is empty. A message-driven background handoff is not a completed Worker task. Receipt identity and native committed message evidence prevent recovery from delivering the same result twice.

To shorten reports sent to the Coordinator, explicitly set `workerReportInlineMaxChars` to an integer of at least 500. When the text exceeds that threshold and the archive write succeeds, the Coordinator receives the beginning and end of the text, the file path and any non-text blocks. If the archive cannot be written, the full report is delivered. Reports to another Worker always arrive in full. The direct parent can reread the original visible message through an explicit `moa_observe` history window.

The UI-only `projectMode/timeline(sessionId, workerId, limit, signal)` stream shows newest native turns with original input, final AI reply, and recorded artifacts. Its initial ten-turn UI window is independent of moa_observe's explicit history indices. It renders a two-line preview expandable to original Markdown, and does not call a model. Artifacts come from native deliverables and successful persisted file mutations, not guessed shell side effects.

The UI-only `projectMode/followWorkerParent(sessionId, workerId, signal)` stream keeps the selected nested Worker's native residency and true parent chain available while its conversation is visible. It checks the owning project's Remote access and current membership, adds no model input, and ends when the view closes or membership changes. Closing the view releases this hold; it does not cancel actual work. Top-level Workers retain the existing native Coordinator-reference path. A visible nested conversation uses native capacity for its target and cold ancestors.

The Remote service/storage/package identifiers retain their historical `projectMode`/`project-mode` names for existing consumers. Legacy backend request schemas are not a second model-visible delegation path.

## Configuration

| Setting | Default | Meaning |
| --- | --- | --- |
| `backgroundStrategy` | `llm-judge` | `after-seconds`, `new-message`, or `llm-judge`. |
| `backgroundAfterSeconds` | `10` | Nonnegative threshold before applying the chosen slow-tool policy; declared backgroundOnMessage bypasses it for eligible input. |
| `slowToolBackgroundAfterSeconds` | `180` | Transfer eligible slow tools without waiting for input. Set to `0` to disable this timer only. |
| `idleBackgroundGraceMs` | `90000` | Delay before alerting the Coordinator when idle Workers' lingering jobs alone hold the turn open. |
| `coordinatorHeavyTools` | [Inspection and execution tools](#moa_dispatch) | DSH tools reserved for Workers while `thinCoordinator` is enabled. |
| `thinCoordinator` | `true` | Set to `false` to let the Coordinator use native inspection and execution tools allowed by DSH. |
| `dataDirectory` | `.` | Base directory for stored reports. |
| `sessionScopedMemory` | `true` | With the default base, place optional report archives in `.moa/sessions/<projectId>/reports/`. |
| `workerReportInlineMaxChars` | Unset | Full reports by default. Set an integer ≥ 500 to archive longer text sent to the Coordinator and deliver a preview. |
| `coordinatorHiddenTools` | Native delegation/workflow entries | Scoped replaced tool names; global preferences are not rewritten. |
| `progressTextMaxChars` | `100` | Limits progress previews only. Explicit history and report delivery are independent. |
| `retryInitialDelayMs`, `retryMaxDelayMs`, `retryMaxAttempts` | `1000`, `30000`, `5` | Existing result-admission retry policy, not task execution retries. |

The short native judge uses the current model route, requests no-thinking output, and does not create a separate Agent. Route availability and real response latency belong in model acceptance evidence.
