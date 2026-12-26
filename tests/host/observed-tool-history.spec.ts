import { expect, it, onTestFinished, vi } from "vitest";
import { createUserMessage } from "@deepseek-ai/dsh-llm";
import { SessionId, pluginRecordOf } from "@deepseek-ai/dsh-session";
import { ToolNotFoundError } from "@deepseek-ai/dsh-tools";
import { toolHistory } from "../../packages/project-mode/src/host/history.ts";
import type { HostAccess } from "../../packages/project-mode/src/host/host-access.ts";
import { fixture, response } from "./fixture.ts";

it("distinguishes pending transfers from real native results across turns with reused call IDs", async () => {
  const f = await fixture(undefined, { backgroundStrategy: "after-seconds", backgroundAfterSeconds: 0.01 });
  onTestFinished(() => f.dispose());
  const { ctx, root, adapter } = f;
  const { agent } = await ctx.agents.create({
    sessionId: SessionId("background-history"), meta: { cwd: root },
    agentOptions: { provider: "test", model: "test" },
  });
  await ctx.projectMode.setEnabled(agent.id, true, 0, "enable");
  const host = (ctx.projectMode as unknown as { access: HostAccess }).access;
  const history = (seqs?: number[]) => toolHistory(host, agent.id, new AbortController().signal, seqs);
  const block = { type: "tool-call" as const, id: "same-id", name: "delayed", arguments: "{}" };
  let gate = Promise.withResolvers<void>();
  let calls = 0;
  ctx.tools.register({
    name: block.name, description: "Delayed result", parameters: { type: "object" },
    output: { schema: { type: "string" }, render: (_args, v) => [{ type: "text", text: String(v) }] },
    async execute() {
      calls++;
      await gate.promise;
      if (calls === 1) throw new ToolNotFoundError("missing-build-tool");
      return "second run succeeded";
    },
  });
  let invoke = false;
  adapter.handler = () => {
    if (!invoke) return response("OK");
    invoke = false;
    return [
      { type: "block-start", index: 0, blockType: "tool-call" },
      { type: "tool-call-delta", index: 0, id: block.id, name: block.name, argumentsDelta: block.arguments },
      { type: "block-end", index: 0, block },
      { type: "finish", reason: { kind: "tool-calls" } },
    ];
  };
  const placeholders: number[] = [];
  for (const failed of [true, false]) {
    gate = Promise.withResolvers<void>();
    try {
      invoke = true;
      agent.followup(createUserMessage({ source: { kind: "user" }, content: [{ type: "text", text: "run" }] }));
      await agent.whenIdle();
      const seq = agent.session.snapshotEvents().findLast(e => e.type === "tool/result")!.seq;
      placeholders.push(seq);
      expect(agent.moaHasPendingBackground).toBe(true);
      expect(await history()).toEqual({ tools: [{ seq, name: block.name, pending: true }] });
      expect(await history([seq])).toMatchObject({ results: [{ seq, pending: true }] });
    } finally {
      gate.resolve();
    }
    await expect.poll(() => agent.moaHasPendingBackground).toBe(false);
    await agent.whenIdle();
    const record = agent.session.snapshotEvents().findLast(e => pluginRecordOf(e)?.type === "plugin:moa/background-result")!;
    expect(await history()).toEqual({ tools: [{ seq: record.seq, name: block.name, isError: failed }] });
    expect(await history([record.seq])).toMatchObject({
      results: [{
        seq: record.seq, resultSeq: record.seq, isError: failed,
        text: expect.stringContaining(failed ? "missing-build-tool" : "second run succeeded"),
      }],
    });
  }
  expect(await history(placeholders)).toMatchObject({
    results: [
      { seq: placeholders[0], isError: true, text: expect.stringContaining("missing-build-tool") },
      { seq: placeholders[1], isError: false, text: "second run succeeded" },
    ],
  });
  expect(calls).toBe(2);
});

it("isolates unavailable auto-indexes while preserving targeted failures and native Stop", async () => {
  const f = await fixture();
  onTestFinished(() => f.dispose());
  const host = (f.ctx.projectMode as unknown as { access: HostAccess }).access;
  const stop = new AbortController();
  const failure = new Error("cold history offline");
  const history = (seqs?: number[]) => toolHistory(host, SessionId("cold"), stop.signal, seqs);
  const observe = vi.spyOn(f.ctx.sessionQuery, "observeSession").mockRejectedValue(failure);
  try {
    await expect(history()).resolves.toEqual({ evidenceUnavailable: true });
    await expect(history([3])).rejects.toBe(failure);
    const aborted = new DOMException("native cancellation", "AbortError");
    observe.mockRejectedValueOnce(aborted);
    await expect(history()).rejects.toBe(aborted);
    const pending = history();
    stop.abort(new Error("stop observer"));
    await expect(pending).rejects.toThrow("stop observer");
  } finally {
    observe.mockRestore();
  }
});
