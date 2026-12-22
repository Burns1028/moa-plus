import type { SessionEvent } from "@deepseek-ai/dsh-session";
import type { UserMessage } from "@deepseek-ai/dsh-llm";
import type {
  WorkerActivity,
  WorkerInputView,
  WorkerView,
} from "../shared/index.ts";
import type { HostAccess } from "./host-access.ts";
import { SessionId } from "@deepseek-ai/dsh-session";
import { observeForTurn } from "./native.ts";
import { messageSchema } from "./state.ts";
import { messageContent } from "./message-content.ts";

/** The coordinator already has its assignments and delivered reports in history. */
export function workerInputContext(worker: WorkerView) {
  const {
    workerId,
    name,
    role,
    phase,
    availability,
    workspaceBranch,
    activity,
  } = worker;
  const inputs = new Map<string, WorkerInputView>();
  if (activity) {
    const { latestInput, lastUserInput, pendingUserInputs } = activity;
    for (const input of [latestInput, lastUserInput, ...pendingUserInputs]) {
      if (input && input.actor !== "coordinator")
        inputs.set(input.messageId, input);
    }
  }
  return {
    workerId,
    name,
    role,
    phase,
    availability,
    workspaceBranch,
    progressText: phase === "idle" ? undefined : worker.progressText,
    queueLength: worker.queueLength === 0 ? undefined : worker.queueLength,
    pendingSteerCount:
      worker.pendingSteerCount === 0 ? undefined : worker.pendingSteerCount,
    pendingUserInputCount: activity?.pendingUserInputCount || undefined,
    inputs: activity ? [...inputs.values()] : null,
  };
}

/** Read native committed messages and the native Inbox; no shadow task queue. */
export async function readWorkerActivity(
  host: HostAccess,
  workerId: SessionId,
  signal?: AbortSignal,
  previewChars = host.config.progressTextMaxChars,
): Promise<WorkerActivity> {
  signal?.throwIfAborted();
  const coordinatorInputs = new Set(
    host
      .owner(workerId)
      ?.assignments.filter((a) => a.workerId === workerId)
      .flatMap((a) => (a.messageId ? [a.messageId] : [])),
  );
  const agent = host.ctx.agents.get(workerId);
  if (agent)
    return summarize(
      host,
      agent.session.snapshotEvents(),
      agent.session.inheritedEventCount,
      agent.inbox.nextStep,
      agent.inbox.nextTurn,
      coordinatorInputs,
      previewChars,
    );
  using observed = await observeForTurn(host.ctx, workerId, signal);
  const inbox = observed.projections?.values.inbox;
  if (!inbox) throw new Error("project-mode/worker-inbox-unavailable");
  return summarize(
    host,
    observed.events,
    observed.inheritedEventCount,
    inbox["next-step"].map((value) => messageSchema.parse(value)),
    inbox["next-turn"].map((value) => messageSchema.parse(value)),
    coordinatorInputs,
    previewChars,
  );
}

function summarize(
  host: HostAccess,
  events: readonly SessionEvent[],
  inherited: number,
  nextStep: readonly UserMessage[],
  nextTurn: readonly UserMessage[],
  coordinatorInputs: ReadonlySet<string>,
  previewChars: number,
): WorkerActivity {
  const admissions = new Map<string, { seq: number; time: number }>();
  const committed: WorkerInputView[] = [];
  const actor = (
    message: UserMessage,
  ): WorkerInputView["actor"] | undefined => {
    if (
      coordinatorInputs.has(message.id) ||
      message.source.kind === "project-mode-assignment"
    )
      return "coordinator";
    // Native spawn uses a user-kind message too; its accepted message ID
    // proves coordinator ownership before falling back to human input.
    if (message.source.kind === "user") return "user";
    if ("form" in message.source && message.source.form === "relay")
      return "other";
  };
  const input = (
    message: UserMessage,
    state: WorkerInputView["state"],
    position: { seq: number; time: number },
  ): WorkerInputView | undefined => {
    const by = actor(message);
    if (!by) return;
    const { text, attachments } = messageContent(
      host.ctx,
      message.content,
      "\n",
    );
    return {
      messageId: message.id,
      actor: by,
      text: text.slice(0, previewChars),
      ...(attachments ? { attachments } : {}),
      truncated: text.length > previewChars,
      state,
      ...position,
    };
  };
  const tools: NonNullable<WorkerActivity["tools"]> = [];
  const calls = new Map<string, SessionEvent<"tool/call">["data"]>();
  for (const event of events) {
    if (event.seq < inherited) continue;
    if (event.type === "turn/start") {
      calls.clear();
      tools.length = 0;
    }
    if (event.type === "tool/call") calls.set(event.data.callId, event.data);
    if (event.type === "tool/result") {
      const { message, meta } = event.data;
      const call = calls.get(message.toolCallId);
      if (call) {
        const path = meta && typeof meta === "object" && !Array.isArray(meta) && meta.path;
        tools.push({
          seq: event.seq,
          name: call.name,
          isError: !!message.isError,
          ...(typeof path === "string" ? { path } : {}),
          ...shellDescription(call),
        });
      }
    }
    if (event.type === "agent/inbox/spliced")
      for (const message of event.data.inserted)
        admissions.set(message.id, { seq: event.seq, time: event.time });
    if (event.type === "user/message") {
      const value = input(
        event.data,
        "committed",
        admissions.get(event.data.id) ?? { seq: event.seq, time: event.time },
      );
      if (value) committed.push(value);
    }
  }
  const pending: WorkerInputView[] = [];
  for (const [messages, state] of [
    [nextStep, "pending-steer"],
    [nextTurn, "pending-queue"],
  ] as const)
    for (const message of messages) {
      const position = admissions.get(message.id);
      if (!position)
        throw new Error("project-mode/worker-admission-unavailable");
      const value = input(message, state, position);
      if (value?.actor === "user") pending.push(value);
    }
  pending.sort((a, b) => a.seq - b.seq);
  const users = [
    ...committed.filter((m) => m.actor === "user"),
    ...pending,
  ].sort((a, b) => a.seq - b.seq);
  return {
    ...(tools.length ? { tools: tools.slice(-20) } : {}),
    observedThroughSeq: events.at(-1)?.seq ?? -1,
    ...(committed.length ? { latestInput: committed.at(-1)! } : {}),
    ...(users.length ? { lastUserInput: users.at(-1)! } : {}),
    pendingUserInputs: pending.slice(-3),
    pendingUserInputCount: pending.length,
  };
}

// Only the user-facing label is suitable for a receipt. Commands can contain credentials.
function shellDescription(call: SessionEvent<"tool/call">["data"]) {
  if (call.name !== "pwsh" && call.name !== "bash") return;
  try {
    const description = JSON.parse(call.arguments)?.description;
    if (typeof description === "string") return { description: description.slice(0, 120) };
  } catch {
    // Invalid tool arguments may themselves have a recorded error result.
  }
}
