# Manual verification

For v0.4.0, use the final checked-out build, matching compatibility manifest/lockfile, a **fresh isolated DSH runtime**, a real configured model, and a new Git workspace. Do not send test prompts to a personal conversation or reuse old media as evidence for the new runtime. Keep raw logs, profiles, credentials, and private captures out of Git.

Record the branch/commit, native runtime and Node versions, model/route, configuration, task, actual artifacts, independent command results, visible outcome, and limitations. Distinguish scripted native fixtures, real tool processes, real model decisions, and rendered UI evidence.

## Natural delegation

Use the default configuration and a fresh conversation for each check. Leave role names, tool names and instructions to delegate out of the user request.

- Ask for a short acknowledgment. Check that only the Coordinator answered and that no additional Agent started.
- Give the Coordinator three independent sources for one disputed result. For example, supply a gateway log, a callback handler and a settlement ledger. Ask why the order status differs from the ledger and whether a second charge occurred. Include a failed retry after a successful charge and an unrelated order. Check both the explanation and the resulting amount.
- Inspect the native events. Record the first dispatch, each Worker's role, actual tool calls, overlapping execution, returned evidence and final answer. Confirm the Coordinator received the reports before closing. If the Coordinator requests a second opinion, identify the Worker and the specific claim it checked.
- Ask a short follow-up about the same finding. Check that an answer already supported by the reports does not require a fresh team.

## Composition, lifecycle, and workspace

1. Select MoA+ before the first message. Starting locks it to a static MoA+ identity; it cannot become an ordinary conversation. Check an ordinary conversation retains its original tools, input, and layout.
2. Inspect actual model schemas in a fresh session. The Coordinator gets exactly six MoA+ tools, `moa_dispatch`, `moa_branch`, `moa_message`, `moa_send_user_message`, `moa_observe`, and `moa_stop`. Check role-specific DSH tools separately.
3. moa_dispatch creates clean specialists with declared roles. Verify identity appears in history before the task and does not personalize each Worker's System Prompt. A default Worker cannot spawn another team; an explicitly nested-enabled Worker can. Native capacity is separate from moa_dispatch's twenty-item batch limit.
4. Give two Workers separate files to edit. Check that both use the creator's shared workspace and each change has one writer. Repeat with explicit `workspace: "isolated"` and verify the separate worktree contains staged, unstaged and untracked source content without changing the source index.
5. moa_branch a selected member, then inspect inherited committed history, repaired open tail where applicable, and appended new identity. Verify source, creator, reportTo, and cwd are distinct actual facts. Restart an uncertain admission and confirm no duplicate child or permanent duplicate moa_branch seed.
6. Inspect Idle, Running, Waiting, Aborting, and Zombie facts. Request's awaited tool stays Running; An observation wait or human approval may be Waiting. `moa_stop` waits for actual execution and resource cleanup before Zombie. A normal stop retains history/workspace; moa_message continues it.
7. With deliberate delayed cleanup, use moa_stop continue_with. Verify old driver/resource exit and Tool Call/Tool Result pairing before new input runs under fresh cancellation control. Explicit destroy hides the member and cleans only its owned isolated worktree; it does not delete a shared source.

## Communication and result return

8. Run Worker Request to its parent with an explicit ReplyTo answer. Confirm the original Tool Call gets that answer before the next model invocation. Inject urgent unrelated input during a pending Request; control returns, all eligible input is read, and the late explicit answer later arrives through the inbox. Check timeout and wait-cycle behavior with deterministic fixtures alongside the real route.
9. Send multiple next-step messages while a tool runs. The next inference sees the eligible batch. Explicit queue remains next-turn input. `moa_observe` returns on eligible input, completion or timeout. Confirm queued input waits for the next native turn.
10. Deliver peer input and a result to a cold nested Worker whose true parent is also cold. Restore the actual parent chain without synthetic input or new task events in intermediate parents. Preserve original header lineage, delegated policy, and cwd.
11. End a Worker turn and compare its complete final committed AI content with the designated reportTo's canonical result. Check one delivery, not a duplicate full body to both leader and root. A turn without an AI message returns an empty result, never the previous reply. Coordinator can query history or continue the Worker to recover.
12. Restart with admitted/pending results and replies. Compare stable identity and committed receipts; no accepted input, final AI result, or late reply should be delivered twice. Failed creation placeholders and deleted members stay out of public lists; failed execution of an existing Worker remains visible.

## Background tools and completion

13. Run real slow Bash under a short test threshold. AfterSeconds without new input returns control within the same turn. NewMessage and LLMJudge transfer on eligible input, write a **Tool Message** placeholder, wait for foreground siblings, close with handoff, and let new input start the next turn. A false judgment preserves unread input and new input triggers reconsideration. Declared backgroundOnMessage can bypass the threshold.
14. Set a short `slowToolBackgroundAfterSeconds` threshold with the default strategy. With no incoming messages, confirm that an eligible command transfers and the original Agent automatically receives its result exactly once. Repeat with the timer set to `0` and verify the command stays in the foreground. A synchronous `moa_message` request and a waiting `moa_observe` should stay in the foreground in both cases. Confirm that an accepted cancellation is followed by actual process exit. Standalone native jobs retain their ordinary DSH controller.
15. Let an Agent become idle while a transferred tool still runs. Check `moa_observe` for the pending job and confirm that real completion wakes the Agent. For a deliberate long-running service, verify the reminder after `idleBackgroundGraceMs` and the Coordinator's ability to explain that the service remains active and finish its answer. Test receipt recovery after Stop/flush failure/restart without rerunning the original command.
16. Ask for an edit and an independent check. Inspect the Worker assignments and confirm the review runs as an ordinary Worker with a clear question. Check that native completion follows result delivery without a separate acceptance session.
17. Give an Executor a task with an initially failing test. Inspect its changes and command exit status, then compare the final report with the actual files. Request a follow-up from the same Worker and check the report reaches the Coordinator.
18. Use a fresh directory and verify that enabling MoA+ does not create note or context templates. Ask a Worker for a report longer than the inline limit. Check the preview and stored file, then retrieve the full original message with a history window.

### Short read-only delivery

Give the Coordinator a client log, a route configuration and an independent health log. Ask for a diagnosis with evidence and a fix in at most 150 characters. Leave tool choice and delegation to the model. Check the native final message after a completed turn, counting Unicode code points including spaces and newlines. Record the number of Workers, commands, tool errors and any independent Worker checks separately. A draft from an aborted turn does not count as a delivery.

## Visible native interface

19. While a Worker runs, send a Coordinator message through Enter/Send. Verify timely native steer rather than waiting behind that Worker. Operate a Worker directly and verify the next Coordinator interaction observes its new status/input and can read the required history window.
20. Check capsules at the bottom of each participating native turn/human-message segment. Passive input and reads do not copy or move them; actual accepted updates and received results establish participation. Preserve earlier seats. Delete hides all seats. Each compact capsule has one identity icon and one status label, not duplicate Completed text.
21. Check native sidebar alignment, activity/spinner updates, current selection, original row actions, and ordinary sessions. Worker Back retains native styling and its independent permission picker is absent; root/ordinary permission controls remain.
22. Check the Workers tab, native switching/closing/reopening, a single useful empty state, and chronological turns from top to bottom. Each turn has input, output, and artifacts; older turns remain visible and all input bodies/attachments stay together without another communication-log layer. Text previews expand complete Markdown outside the summary, including code and tables. File links and copy controls must retain native behavior. Verified transport/identity prefixes may be omitted from the view; user-authored From/Request text must stay intact. Stream updates must preserve expanded text and release subscriptions on close. Empty sections remain explicit, and viewing never resumes an Agent or calls a model for a summary.
23. Archive/restore the managed family. Children follow the Coordinator, while independently archived children are not restored accidentally. Reopen completed/cold conversations and confirm UI observation alone does not create a task, move capsules, or invoke a model.
24. Upload a uniquely marked TXT through the native file picker of a retained Worker. Have the Worker read the actual file and return its contents. Query its history from the Coordinator; verify the filename, durable reference, and readable path, and have an authorized Worker inspect that path with a native tool. Repeat with an attachment-only human message. Check compact file links in the existing work axis, full final result return, and natural turn closure.
25. Restart the isolated runtime and reopen the Worker. Query the retained file again, then upload a new file to confirm cold view restoration keeps the receiving Session available. Smoke-test an ordinary root upload and Worker image input; do not treat a local optimistic echo as successful acceptance.

26. With native process collapse set to completion, open a Worker turn with a Coordinator assignment, then receive later updates and a result containing reasoning plus final text. The opening input must remain readable before the collapsed process and final answer. Updates after execution begins, even in step one, and Worker result reports must still fold with the process. Reopen the process/cards and verify complete Markdown, reasoning, links and copy. A handoff message outside the process-start range retains its actual anchor; unknown ownership never guesses a Turn. Human interleaving and failed/stopped work stay visible.

27. In a fresh browser profile, open a blank conversation. Check the prompt near the MoA+ toggle, the editable sample after enabling it and the first-success message. Confirm that filling a sample leaves the model idle until Send. Dismiss the guide and refresh. It should stay dismissed until explicitly replayed from the sidebar in a blank conversation.
28. Ask the Coordinator for a progress update during a longer task. Check that `moa_send_user_message` appears in the main conversation while work continues. With process folding enabled, confirm the update can be reopened after the final answer and that peer correspondence stays in Worker conversations.

Use the repository's full automated/package checks as well. Record failures and actual limitations; a successful scripted adapter run alone is not real-model/UI acceptance.
