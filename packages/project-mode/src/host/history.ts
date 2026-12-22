import type { SessionEvent, SessionId } from "@deepseek-ai/dsh-session";
import type { WorkerHistoryPage } from "../shared/index.ts";
import type { HostAccess } from "./host-access.ts";
import { messageContent } from "./message-content.ts";
import { observeForTurn } from "./native.ts";

/** The caller has selected direct children. Only materialize evidence at the end of a wait. */
export async function toolHistory(
  host: HostAccess,
  workerId: SessionId,
  signal: AbortSignal,
  seqs?: number[],
) {
  using observed = await observeForTurn(host.ctx, workerId, signal);
  const { events, inheritedEventCount: inherited } = observed;
  if (seqs) return { results: recordedResults(events, inherited, seqs) };

  const start = Math.max(inherited, events.findLastIndex(e => e.type === "turn/start"));
  const calls = new Map<string, SessionEvent<"tool/call">["data"]>();
  const tools = [];
  for (let i = start; i < events.length; i++) {
    const event = events[i]!;
    if (event.type === "tool/call") calls.set(event.data.callId, event.data);
    if (event.type !== "tool/result") continue;
    const { message, meta } = event.data;
    const call = calls.get(message.toolCallId);
    if (!call) continue;
    const path = meta && typeof meta === "object" && !Array.isArray(meta) && meta.path;
    tools.push({
      seq: event.seq,
      name: call.name,
      isError: !!message.isError,
      ...(typeof path === "string" ? { path } : {}),
      ...shellDescription(call),
    });
  }
  return tools.length ? { tools: tools.slice(-20) } : {};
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

function recordedResults(events: readonly SessionEvent[], inherited: number, seqs: number[]) {
  return [...new Set(seqs)].map(seq => {
    const event = events[seq];
    if (seq < inherited || event?.seq !== seq || event.type !== "tool/result")
      throw new Error("moa/tool-result-not-found");
    const { message } = event.data;
    const text = message.content.filter(block => block.type === "text").map(block => block.text).join("\n");
    return { seq, text };
  });
}

/** A relative window over committed dialogue, indexed from its newest message. */
export async function readHistory(
  host: HostAccess,
  parentId: SessionId,
  workerId: SessionId,
  offset: number,
  limit: number,
  signal: AbortSignal,
): Promise<WorkerHistoryPage> {
  const r = host.record(parentId);
  if (!r) throw new Error("project-mode/not-found");
  const worker = host.worker(r, workerId);
  if (worker.lifecycle === "deleted")
    throw new Error("project-mode/worker-inactive");
  using observed = await host.ctx.sessionQuery.observeSession(workerId, {
    signal,
  });
  let turn = 0;
  const messages: Omit<WorkerHistoryPage["messages"][number], "index">[] = [];
  for (const event of observed.events) {
    if (event.type === "turn/start") turn = event.data.turn;
    if (event.seq < observed.inheritedEventCount) continue;
    const message =
      event.type === "assistant/message"
        ? event.data.message
        : event.type === "user/message" &&
            (event.data.source.kind === "user" ||
              event.data.source.kind === "project-mode-assignment" ||
              event.data.source.kind === "moa-message")
          ? event.data
          : undefined;
    if (!message) continue;
    const content = messageContent(host.ctx, message.content);
    // Reasoning-only/tool-only assistant steps are not visible AI replies.
    if (
      message.role === "assistant" &&
      !content.text &&
      !content.attachments?.length
    )
      continue;
    messages.push({
      id: message.id,
      seq: event.seq,
      turn,
      role: message.role === "assistant" ? "assistant" : "user",
      ...content,
    });
  }
  return {
    workerId,
    status: (await host.view(worker, signal)).status,
    offset,
    limit,
    total: messages.length,
    messages: messages
      .reverse()
      .slice(offset, offset + limit)
      .map((message, i) => ({ ...message, index: offset + i })),
    observedThroughSeq: observed.cursor,
  };
}
