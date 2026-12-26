import { moaToolNames } from "../../shared/tool-names.ts";
import type { Context } from "@deepseek-ai/cordis";
import { appendPluginRecord, pluginRecordOf, type SessionEvent, SessionSeq } from "@deepseek-ai/dsh-session";
import type { Agent, BackgroundReceipt, ToolActivityStarted } from "@deepseek-ai/dsh-agent";
import { createUserMessage, type UserMessage } from "@deepseek-ai/dsh-llm";
import type { ToolExecutionResult } from "@deepseek-ai/dsh-tools";
import type { JobId } from "@deepseek-ai/dsh-jobs";
import type { Config } from "../config.ts";
import { contentSchema, messageSchema } from "../state.ts";
import { z } from "zod";
import { judgeInterrupt } from "./judge.ts";
import { requireNativeBackground } from "../native.ts";

export interface BackgroundResultData {
  readonly receipt: BackgroundReceipt;
  readonly result: Pick<ToolExecutionResult, "content" | "isError" | "error" | "meta">;
  readonly additionalContexts: readonly UserMessage[];
  readonly delivery: UserMessage;
}
declare module "@deepseek-ai/dsh-session/types" {
  interface PluginRecordMap { "plugin:moa/background-result": BackgroundResultData; }
}
declare module "@deepseek-ai/dsh-llm" {
  interface MessageSourceMap {
    "moa-background-result": {
      kind: "moa-background-result";
      tool_call_id: string;
      form?: "notice";
      summary?: string;
    };
  }
}
declare module "@deepseek-ai/dsh-jobs/view" {
  interface JobKindMap { "moa-tool": "moa-tool"; }
}
const backgroundHandle = (receipt: Pick<BackgroundReceipt, "owner" | "callSeq">) =>
  JSON.stringify([receipt.owner, receipt.callSeq]);

const backgroundRecordType = "plugin:moa/background-result";
const backgroundRecordSchema = z.object({
  receipt: z.object({
    owner: z.string().min(1),
    turn: z.number().int().nonnegative(),
    step: z.number().int().nonnegative(),
    callSeq: z.number().int().nonnegative(),
    callId: z.string().min(1),
    rootCallId: z.string().min(1),
    jobId: z.string().min(1),
    cause: z.discriminatedUnion("kind", [
      z.object({ kind: z.enum(["after-seconds", "producer-promotion"]) }),
      z.object({ kind: z.enum(["new-message", "llm-judge"]), messageIds: z.array(z.string().min(1)) }),
    ]),
  }).passthrough(),
  result: z.object({ content: contentSchema, isError: z.boolean() }).passthrough(),
  additionalContexts: z.array(messageSchema),
  delivery: messageSchema,
}).passthrough();

export function backgroundResultOf(event: SessionEvent) {
  const record = pluginRecordOf(event);
  if (record?.type !== backgroundRecordType) return;
  // Validate restored records, but keep the immutable original payload.
  backgroundRecordSchema.parse(record.data);
  return record.data as BackgroundResultData;
}

/** Fold the native append-only log once per binding. Forks never inherit jobs. */
function backgroundHistory(agent: Agent) {
  const receipts = new Map<string, BackgroundReceipt>();
  const results = new Map<string, BackgroundResultData>();
  const committed = new Set<string>();
  let cursor = agent.session.inheritedEventCount;
  return () => {
    const end = agent.session.seq;
    if (end !== cursor) {
      for (const event of agent.session.snapshotEvents(cursor, end)) {
        if (event.type === "user/message") committed.add(event.data.id);
        if (event.type === "tool/result") {
          const meta = event.data.meta;
          if (!meta || typeof meta !== "object" || Array.isArray(meta)) continue;
          const receipt = meta.moaBackground as unknown as BackgroundReceipt | undefined;
          if (receipt?.owner === agent.id) receipts.set(backgroundHandle(receipt), receipt);
        }
        const data = backgroundResultOf(event);
        if (data?.receipt.owner === agent.id) results.set(backgroundHandle(data.receipt), data);
      }
      cursor = end;
    }
    return { receipts, results, committed };
  };
}

/** Install policy and receipts on one native owner; the loop retains all execution ownership. */
export async function bindBackground(
  ctx: Context,
  agent: Agent,
  config: Pick<Config, "backgroundStrategy" | "backgroundAfterSeconds"> &
    Partial<Pick<Config, "slowToolBackgroundAfterSeconds">>,
): Promise<() => Promise<void>> {
  const jobs = requireNativeBackground(ctx, agent);
  if (!Number.isFinite(config.backgroundAfterSeconds) || config.backgroundAfterSeconds < 0) throw new Error("backgroundAfterSeconds must be finite and nonnegative");
  const slowSeconds = config.slowToolBackgroundAfterSeconds ?? 180;
  if (!Number.isFinite(slowSeconds) || slowSeconds < 0) throw new Error("slowToolBackgroundAfterSeconds must be finite and nonnegative");
  const detachController = jobs.attachController("moa-background");
  const disposers: (() => void)[] = [];
  const history = backgroundHistory(agent);
  const watchers = new Set<() => void>();
  const pending = new Map<string, { receipt: BackgroundReceipt; result: BackgroundResultData["result"]; additionalContexts: readonly UserMessage[] }>();
  const disable = agent.enableToolBackground({ hasPendingResult: () => {
    if (pending.size) return true;
    // A successful Kill may park a fully persisted result for deliberate resume.
    if (agent.moaStopped) return false;
    const { receipts, results, committed } = history();
    for (const key of receipts.keys()) {
      const result = results.get(key);
      if (!result || !committed.has(result.delivery.id)) return true;
    }
    return false;
  } });
  let disposing = false;
  let admission = Promise.resolve();
  async function deliver(record: BackgroundResultData): Promise<void> {
    const { committed } = history();
    if (disposing || agent.moaStopped || committed.has(record.delivery.id)) return;
    const messages = [record.delivery, ...record.additionalContexts];
    const pending = new Set([...agent.inbox.nextStep, ...agent.inbox.nextTurn].map(m => m.id));
    const missing = messages.filter(m => !pending.has(m.id) && !committed.has(m.id));
    const checkpoint = Promise.withResolvers<void>();
    admission = checkpoint.promise;
    admission.catch(() => {});
    try {
      for (const message of missing) agent.send(message, "next-step", true);
      await ctx.sessions.flush(agent.session);
      checkpoint.resolve();
    } catch (error) { checkpoint.reject(error); throw error; }
  }
  async function recordResult(receipt: BackgroundReceipt, result: BackgroundResultData["result"], additionalContexts: readonly UserMessage[] = []): Promise<void> {
    const handle = backgroundHandle(receipt);
    let record = history().results.get(handle);
    if (!record) {
      const call = agent.session.eventAt(SessionSeq(receipt.callSeq));
      const toolName = call?.type === "tool/call" ? call.data.name : undefined;
      // Native producers can report their exit reason separately from tool output.
      let detail: string | undefined;
      try { detail = jobs.get(receipt.jobId, agent.id).detail; }
      catch { /* Process-local jobs may no longer exist during recovery. */ }
      const delivery = createUserMessage({
        source: {
          kind: "moa-background-result",
          form: "notice",
          summary: toolName ? `后台工具 ${toolName} 执行完成` : "后台工具执行完成",
          tool_call_id: handle,
        },
        content: [
          {
            type: "text",
            text: `[系统消息] 后台工具 ${toolName ?? receipt.callId}（${receipt.jobId}）已结束。\n${JSON.stringify({ isError: result.isError, detail, error: result.error, meta: result.meta })}`,
          },
          ...result.content,
        ],
      });
      record = { receipt, result, additionalContexts, delivery };
      appendPluginRecord(agent.session, backgroundRecordType, record);
    }
    await ctx.sessions.flush(agent.session);
    await deliver(record);
  }
  disposers.push(agent.ctx.on("agent/tool-background-result", async ({ receipt, result }) => {
    const { content, isError, error, meta } = result;
    const key = backgroundHandle(receipt);
    const value = { receipt, result: { content, isError, ...(error ? { error } : {}), ...(meta !== undefined ? { meta } : {}) }, additionalContexts: result.additionalContexts ?? [] };
    pending.set(key, value);
    await recordResult(value.receipt, value.result, value.additionalContexts);
    pending.delete(key);
  }));
  disposers.push(agent.ctx.on("agent/tool-activity-started", (activity) => {
    const stop = watchActivity(ctx, agent, activity, config);
    watchers.add(stop);
    const cleanup = () => { stop(); watchers.delete(stop); };
    void activity.finished.then(cleanup, cleanup);
  }));
  // A Stop-cleared or transiently claimed message is still owed until user/message commits.
  disposers.push(agent.ctx.on("agent/pre-step", async (_payload, next) => {
    // Claims are already removed here. Only recover on a distinct explicit wake, not by
    // re-admitting messages currently in this pre-step's claimed batch.
    const claimed = new Set(_payload.messages.map(m => m.id));
    for (const [key, value] of pending) {
      const logged = history().results.get(key);
      if (logged && claimed.has(logged.delivery.id)) continue;
      await recordResult(value.receipt, value.result, value.additionalContexts);
      pending.delete(key);
    }
    const { results, committed } = history();
    for (const record of [...results.values()]) {
      if (!claimed.has(record.delivery.id) && !committed.has(record.delivery.id)) await deliver(record);
    }
    // A failed flush prevents inference. A later explicit wake retries the same
    // canonical result and stable message identity before entering the model.
    await admission;
    return next();
  }));
  try {
    const { receipts, results } = history();
    const recovered = [...results.values()];
    for (const [key, receipt] of receipts) {
      if (results.has(key)) continue;
      try { jobs.get(receipt.jobId as JobId, agent.id); }
      catch { await recordResult(receipt, { isError: true, content: [{ type: "text", text: "Background execution interrupted: native job is unavailable after recovery." }], error: { message: "Background execution interrupted", info: { name: "BackgroundInterrupted", code: "MOA_BACKGROUND_UNAVAILABLE" } } }); }
    }
    // Newly synthesized interrupted outcomes were already admitted above. The
    // loop may have claimed them before user/message commits; do not send twice.
    for (const record of recovered) await deliver(record);
  } catch (error) { disable(); detachController(); for (const off of disposers) off(); throw error; }
  let disposal: Promise<void> | undefined;
  return () => disposal ??= (async () => {
    disposing = true;
    disable();
    // Draft mode changes run inside native maintenance. With no admitted work
    // there is nothing to join; joining that maintenance would await itself.
    try {
      if (watchers.size || agent.moaAborting || agent.status === "running") await agent.cancelAndJoin({ kind: "disposed" });
      for (const [key, value] of pending) {
        await recordResult(value.receipt, value.result, value.additionalContexts);
        pending.delete(key);
      }
    } finally {
      for (const stop of watchers) stop();
      for (const off of disposers.splice(0)) off();
      detachController();
    }
  })();
}

function watchActivity(
  ctx: Context,
  agent: Agent,
  activity: ToolActivityStarted,
  config: Pick<Config, "backgroundStrategy" | "backgroundAfterSeconds"> &
    Partial<Pick<Config, "slowToolBackgroundAfterSeconds">>,
): () => void {
  // Protocol waits own their timeout, inbox interruption and final Tool Result.
  const args = activity.execution.arguments as { mode?: unknown; wait?: unknown } | undefined;
  if (activity.execution.name === moaToolNames.branch ||
      (activity.execution.name === moaToolNames.message && args?.mode === "request") ||
      (activity.execution.name === moaToolNames.observe && args?.wait)) return () => {};
  const started = Date.now();
  const abort = new AbortController();
  const signal = AbortSignal.any([activity.execution.signal, abort.signal]);
  let threshold = config.backgroundAfterSeconds <= 0;
  const slowSeconds = config.slowToolBackgroundAfterSeconds ?? 180;
  let slowExceeded = false;
  let revision = 0, examined = -1;
  let judging = false, transferred = false;
  const eligible = () => agent.inbox.nextStep.filter(m => m.source.kind !== "moa-background-result");
  const inspect = async () => {
    if (judging || transferred || signal.aborted) return;
    if (slowExceeded) {
      transferred = (await activity.requestBackground({ kind: "after-seconds" })).kind === "background";
      return;
    }
    if (!threshold && !activity.execution.backgroundOnMessage) return;
    if (!threshold && eligible().length === 0) return;
    if (threshold && config.backgroundStrategy === "after-seconds") {
      transferred = (await activity.requestBackground({ kind: "after-seconds" })).kind === "background";
      return;
    }
    judging = true;
    try {
      while (!transferred && !signal.aborted && examined !== revision) {
        examined = revision;
        const unread = eligible();
        if (!unread.length) return;
        const judge = threshold && config.backgroundStrategy === "llm-judge" && !activity.execution.backgroundOnMessage;
        const decision = !judge || await judgeInterrupt(ctx, agent, unread, { kind: "background", description: "A foreground tool is still running.", elapsedSeconds: (Date.now() - started) / 1000, tool: { name: activity.execution.name, arguments: activity.execution.arguments } }, signal);
        const pending = new Set(eligible().map(m => m.id));
        const messageIds = unread.map(m => m.id).filter(id => pending.has(id));
        if (decision && messageIds.length && !signal.aborted)
          transferred = (await activity.requestBackground({ kind: judge ? "llm-judge" : "new-message", messageIds })).kind === "background";
      }
    } finally { judging = false; }
    if (slowExceeded && !transferred && !signal.aborted) {
      transferred = (await activity.requestBackground({ kind: "after-seconds" })).kind === "background";
    }
  };
  const run = () => { void inspect().catch(error => { if (!signal.aborted) ctx.logger.warn(`MOA background policy: ${String(error)}`); }); };
  const off = agent.ctx.on("agent/inbox/inserted", ({message}) => {
    if (!eligible().some(m => m.id === message.id)) return;
    revision++; run();
  });
  const timer = threshold ? undefined : setTimeout(() => { threshold = true; examined = -1; run(); }, Math.max(0, config.backgroundAfterSeconds * 1000));
  const slowTimer = slowSeconds > 0 ? setTimeout(() => { slowExceeded = true; run(); }, slowSeconds * 1000) : undefined;
  run();
  return () => { clearTimeout(timer); clearTimeout(slowTimer); abort.abort(); off(); };
}
