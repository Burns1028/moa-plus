import type { SessionId } from "@deepseek-ai/dsh-session";
import type { WorkerHistoryPage } from "../shared/index.ts";
import type { HostAccess } from "./host-access.ts";
import { messageContent } from "./message-content.ts";
import { observeForTurn } from "./native.ts";

/** The caller has checked direct membership. Return only committed visible tool output. */
export async function readToolResults(
  host: HostAccess,
  workerId: SessionId,
  seqs: number[],
  signal: AbortSignal,
) {
  using observed = await observeForTurn(host.ctx, workerId, signal);
  return [...new Set(seqs)].map(seq => {
    const event = observed.events[seq];
    if (seq < observed.inheritedEventCount || event?.seq !== seq || event.type !== "tool/result")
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
