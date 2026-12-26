import type { SessionEvent, SessionId } from "@deepseek-ai/dsh-session";
import type { WorkerHistoryPage } from "../shared/index.ts";
import type { HostAccess } from "./host-access.ts";
import { messageContent } from "./message-content.ts";
import { backgroundResultOf } from "./moa/background.ts";
import { observeForTurn } from "./native.ts";

/** The caller has selected direct children. Only materialize evidence at the end of a wait. */
export async function toolHistory(
  host: HostAccess,
  workerId: SessionId,
  signal: AbortSignal,
  seqs?: number[],
) {
  try {
    using observed = await observeForTurn(host.ctx, workerId, signal);
    const { events, inheritedEventCount: inherited } = observed;
    const records = recordedTools(events, inherited, workerId, seqs);
    if (seqs) {
      const results = [...new Set(seqs)].map(seq => {
        const record = records.find(r => r.seq === seq || r.placeholder === seq);
        if (!record) throw new Error("moa/tool-result-not-found");
        return detail(seq, record);
      });
      return { results };
    }
    const tools = records.slice(-20).map(({ seq, call, message, meta, background }) => {
      const path = meta && typeof meta === "object" && !Array.isArray(meta) && meta.path;
      return {
        seq,
        name: call.name,
        ...(background === "pending" ? { pending: true } : { isError: !!message.isError }),
        ...(typeof path === "string" ? { path } : {}),
        ...shellDescription(call),
      };
    });
    return tools.length ? { tools } : {};
  } catch (error) {
    signal.throwIfAborted();
    if (seqs || (error instanceof Error && error.name === "AbortError")) throw error;
    // An optional index can disappear after the status read. Keep the other members visible.
    return { evidenceUnavailable: true as const };
  }
}

type ToolRecord = {
  seq: number;
  call: SessionEvent<"tool/call">["data"];
  message: Pick<SessionEvent<"tool/result">["data"]["message"], "content" | "isError">;
  meta?: SessionEvent<"tool/result">["data"]["meta"];
  background?: "pending" | "completed";
  placeholder?: number;
};

function recordedTools(events: readonly SessionEvent[], inherited: number, workerId: SessionId, seqs?: number[]) {
  // A background result may be committed just before it wakes a new turn.
  const anchor = seqs ? Math.min(...seqs) : events.findLastIndex(e => e.type === "turn/start");
  const start = Math.max(inherited, events.findLastIndex((e, i) => i < anchor && e.type === "turn/end") + 1);
  const calls = new Map<string, SessionEvent<"tool/call">>();
  const records = new Map<number, ToolRecord>();
  for (let i = start; i < events.length; i++) {
    const event = events[i]!;
    if (event.type === "tool/call") {
      calls.set(event.data.callId, event);
      continue;
    }
    if (event.type === "tool/result") {
      const { message, meta, turn, step } = event.data;
      const call = calls.get(message.toolCallId);
      if (!call || call.data.turn !== turn || call.data.step !== step) continue;
      const background = meta && typeof meta === "object" && !Array.isArray(meta) && meta.moaBackground
        ? "pending" : undefined;
      records.set(call.seq, { seq: event.seq, call: call.data, message, meta, background });
      continue;
    }
    const background = backgroundResultOf(event);
    if (!background) continue;
    const { receipt, result } = background;
    if (receipt.owner !== workerId || receipt.callSeq < inherited || receipt.callSeq >= event.seq) continue;
    const call = events[receipt.callSeq];
    if (call?.type !== "tool/call" || call.data.callId !== receipt.callId ||
        call.data.turn !== receipt.turn || call.data.step !== receipt.step) continue;
    // Provider IDs can repeat. Replace only this native call's transfer and retain its old lookup key.
    const prior = records.get(call.seq);
    if (prior && prior.background !== "pending") continue;
    records.delete(call.seq);
    records.set(call.seq, {
      seq: event.seq, call: call.data, message: result, meta: result.meta,
      background: "completed", placeholder: prior?.seq,
    });
  }
  return [...records.values()];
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

function detail(seq: number, record: ToolRecord) {
  const { message, meta, call } = record;
  const text = message.content.filter(block => block.type === "text").map(block => block.text).join("\n");
  const result = {
    seq, text,
    ...(record.background === "pending" ? { pending: true } : {}),
    ...(record.background === "completed" ? { isError: !!message.isError, resultSeq: record.seq } : {}),
  };
  if (message.isError || !meta || typeof meta !== "object" || Array.isArray(meta) ||
      !Array.isArray(meta.diffs)) return result;
  if (meta.diffs.length) return { ...result, diffs: meta.diffs };
  // DSH stores an empty hunk list on creation. Pair that receipt with the submitted write.
  if (meta.operation === "create" && typeof meta.path === "string" && call.name === "write") {
    let content: unknown;
    try { content = JSON.parse(call.arguments)?.content; }
    catch { return result; }
    if (typeof content === "string")
      return { ...result, diffs: [{ path: meta.path, oldText: null, newText: content }] };
  }
  return result;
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
