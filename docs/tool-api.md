# MoA tool API

MoA+ v0.4.1 exposes five tools to the Coordinator. Workers get `moa_message`. With `nested: true` a Worker also gets `moa_spawn`, `moa_wait` and `moa_stop` for its own children. Only the Coordinator sends updates to the user. DSH owns execution, permissions, inboxes and session history.

## Updating existing integrations

- Replace `moa_dispatch` and `moa_branch` with `moa_spawn`. Split old `tasks` arrays into individual calls. Omit `role`, `access`, `effort` and `reportTo`. Specify `source` only to copy a direct child’s committed history.
- Replace `moa_observe` waits with `moa_wait`. Reports arrive in the inbox. The Workers view shows individual turns and artifacts.
- To replace a stopped task, wait for `moa_stop` to finish, then send the new instructions through `moa_message`.

These changes apply to new calls. The runtime preserves prior call names in history and the original permissions of restored Workers. Retired tools have no model-visible aliases. See [upgrading](quickstart.md#upgrading) for settings.

## moa_spawn

One call creates one Worker and returns one admission receipt with its `workerId`. The Worker sends its report to its creator automatically when the turn finishes. Independent calls can run in parallel.

```json
{
  "name": "CLI fix",
  "task": "Fix the reported CLI issue, run its tests and report the changed paths and exit code."
}
```

| Argument | Contract |
| --- | --- |
| `name`, `task` | Required name and instructions for this Worker. |
| `source` | Optional `workerId` of a direct child whose committed conversation and tool results this new Worker needs. |
| `workspace` | `shared` by default. Request `isolated` for a separate Git worktree. |
| `nested` | Defaults to `false`. Set to `true` to let this Worker manage its own team. |

For a follow-up in the original conversation, use [moa_message](#moa_message). For a separate deliverable based on that work, the following call creates a new session. DSH checks file versions and permissions in the receiving session.

```json
{
  "source": "<cli-worker-id>",
  "name": "CLI documentation",
  "task": "Use the CLI changes and test output to document the new flags in docs/usage.md."
}
```

New Workers use DSH’s native Executor. DSH controls available tools, approvals and sandbox permissions. Native capacity limits still apply. With `thinCoordinator: true` the default `coordinatorHeavyTools` reserves these tools for execution sessions.

- Files and commands use `pwsh`, `bash`, `job_list`, `job_output`, `job_kill`, `working_directory`, `apply_patch`, `edit`, `write`, `glob`, `read`, `grep` and `read_image`.
- Web access uses `web_search` and `web_fetch`.
- Planning and skills use `todo_write`, `skill`, `create_goal`, `get_goal` and `update_goal`. Goals belong to the session that owns them. Set `thinCoordinator: false` for direct Coordinator access within DSH permissions.

## moa_message

To continue with the original Worker, set `target` to its `workerId` and send `message` with `delivery: "steer"`. The Worker retains its conversation, workspace, permissions and tool results. Use `mode: "request"` with `timeout_ms` when the sender needs to wait for a reply.

`moa_message` runs as a direct native tool call, including with a PTC Agent preset. Its schema appears beside `run_code`. A request waits inside its original tool call.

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
| `reply_to` | Explicit request ID to answer using `mode: "notify"`. |

Notify returns after native acceptance and can wake a retained Worker. Steer leaves a currently executing tool running. The following request waits for up to 30 seconds.

```json
{"target":"<coordinator-id>","message":"Which migration is approved?","mode":"request","timeout_ms":30000}
```

Use the request ID from the incoming message to send an explicit reply.

```json
{"target":"<requester-id>","message":"Use migration B.","mode":"notify","reply_to":"<request-id>"}
```

The result identifies the outcome of the request.

| Outcome | Meaning |
| --- | --- |
| `answered` | Includes the `requestId` and full `answer`. |
| `reported` | The target completed the turn that handled the request. Includes `requestId` and `completionId`. The report arrives once in the inbox. |
| `interrupted` | Another eligible message returned control before the answer. |
| `timeout` | The wait deadline passed. |
| `downgraded` | A wait cycle was detected. The message was admitted as nonblocking Notify. |

The broker persists routing and operation receipts. Late replies arrive in the inbox and can wake the sender. Recovery restores a retained target through its parent chain. Communication is limited to members of the same project family.

## moa_send_user_message

The Coordinator can post a short update in its current conversation and continue working in the same turn.

```json
{ "text": "The export contains the missing rows. I’m checking which reports need to be regenerated." }
```

Use an update when a finding changes what the user should expect. The native tool result records the message. Use the native question control when progress needs a decision, and deliver the outcome in the final answer. Workers can send updates through `moa_message`. Each completed turn also returns a report automatically.

## moa_wait

Pass `{}` to wait for all direct Workers without a deadline. Optional `ids` must be a nonempty list of direct `workerId` values. Optional `timeout_ms` must be a positive integer up to 86,400,000.

```json
{"ids":["<worker-id>"],"timeout_ms":30000}
```

The result contains `reason` (`done`, `interrupted` or `timeout`) and `children`. Each child includes `workerId`, `name`, `status` and `phase`. Busy Workers can include `progressText`. Idle Workers with unfinished background jobs can include `hasPendingBackground` and `backgroundJobs`.

Successful reports from the selected Workers stay in the native inbox for the next model step. Other eligible messages, including failed reports and reports outside the selection, can interrupt the wait. Native Stop cancels it. Explicit next-turn input stays queued.

## moa_stop

Stop a direct Worker and wait for native cleanup.

```json
{"id":"<worker-id>"}
```

The default keeps the conversation and workspace. Send new instructions with `moa_message` after cleanup. For permanent removal from the team, use the following call.

```json
{"id":"<worker-id>","destroy":true}
```

Destruction removes the Worker’s own isolated worktree. Bring back changes with Git first. The shared source directory and native session history remain intact.

## Background work and delivery

An eligible foreground tool can transfer to a native background job after 180 seconds even without a new message. The placeholder records the transfer. When the job ends, the owning Agent automatically receives a system notice with the actual result. `moa_message` requests and `moa_wait` waits stay in the foreground. DSH handles jobs and cancellation.

If an idle Worker still owns a background process, the Coordinator can ask it to inspect the process, use `moa_stop` for cleanup or explain why a long-running service should keep running.

## UI and backend compatibility

A completed Worker turn delivers the full last assistant message to its creator by default. The header identifies the Worker, turn and outcome. If there was no assistant message, the header says so and the report body is empty. A message-driven background handoff is not a completed Worker task. Receipt identity and native committed message evidence prevent recovery from delivering the same result twice.

To shorten reports sent to the Coordinator, explicitly set `workerReportInlineMaxChars` to an integer of at least 500. When the text exceeds that threshold and the archive write succeeds, the Coordinator receives the beginning and end of the text, the file path and any non-text blocks. If the archive cannot be written, the full report is delivered. Reports to another Worker always arrive in full.

The UI-only `projectMode/timeline(sessionId, workerId, limit, signal)` stream shows native turns with original input, final reply and recorded artifacts. It initially displays ten turns and expands previews to the original Markdown. Users can add instructions and attachments directly in a Worker conversation with the [matching runtime](native-worker-attachments-contract.md).

The UI-only `projectMode/followWorkerParent(sessionId, workerId, signal)` stream keeps the selected nested Worker's native residency and true parent chain available while its conversation is visible. It checks the owning project's Remote access and current membership, adds no model input, and ends when the view closes or membership changes. Closing the view releases this hold; it does not cancel actual work. Top-level Workers retain the existing native Coordinator-reference path. A visible nested conversation uses native capacity for its target and cold ancestors.

The Remote service/storage/package identifiers retain their historical `projectMode`/`project-mode` names for existing consumers. Legacy backend request schemas are not a second model-visible delegation path.

## Configuration

| Setting | Default | Meaning |
| --- | --- | --- |
| `backgroundStrategy` | `llm-judge` | `after-seconds`, `new-message`, or `llm-judge`. |
| `backgroundAfterSeconds` | `10` | Nonnegative threshold before applying the chosen slow-tool policy; declared backgroundOnMessage bypasses it for eligible input. |
| `slowToolBackgroundAfterSeconds` | `180` | Transfer eligible slow tools without waiting for input. Set to `0` to disable this timer only. |
| `idleBackgroundGraceMs` | `90000` | Delay before alerting the Coordinator when idle Workers' lingering jobs alone hold the turn open. |
| `coordinatorHeavyTools` | [Inspection and execution tools](#moa_spawn) | DSH tools reserved for Workers while `thinCoordinator` is enabled. |
| `thinCoordinator` | `true` | Set to `false` to let the Coordinator use native inspection and execution tools allowed by DSH. |
| `dataDirectory` | `.` | Base directory for stored reports. |
| `sessionScopedMemory` | `true` | With the default base, place optional report archives in `.moa/sessions/<projectId>/reports/`. |
| `workerReportInlineMaxChars` | Unset | Full reports by default. Set an integer ≥ 500 to archive longer text sent to the Coordinator and deliver a preview. |
| `coordinatorHiddenTools` | Native delegation/workflow entries | Scoped replaced tool names; global preferences are not rewritten. |
| `progressTextMaxChars` | `100` | Limits progress previews only. Report delivery is independent. |
| `retryInitialDelayMs`, `retryMaxDelayMs`, `retryMaxAttempts` | `1000`, `30000`, `5` | Existing result-admission retry policy, not task execution retries. |

The short native judge uses the current model route, requests no-thinking output, and does not create a separate Agent. Route availability and real response latency belong in model acceptance evidence.
