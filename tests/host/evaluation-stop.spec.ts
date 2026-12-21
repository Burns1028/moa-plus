import { expect, it, vi } from "vitest";
import { createUserMessage } from "@deepseek-ai/dsh-llm";
import { SessionId } from "@deepseek-ai/dsh-session";
import { stopEvaluation } from "../../evals/moa-vs-single/outcome-observation.mjs";
import { fixture, response } from "./fixture.ts";

const input = (text: string) => createUserMessage({
  source: { kind: "user" }, content: [{ type: "text", text }],
});

it("keeps a late Worker report pending after evaluation stop until explicit resume", async () => {
  const f = await fixture();
  try {
    const { agent: root } = await f.ctx.agents.create({
      sessionId: SessionId("eval-stop"), meta: { cwd: f.root },
      agentOptions: { provider: "test", model: "test" },
    });
    const host = f.ctx.projectMode;
    await host.setEnabled(root.id, true, 0, "enable");
    const rootReady = Promise.withResolvers<void>();
    const workerReady = Promise.withResolvers<void>();
    let rootCalls = 0;
    f.adapter.handler = async options => {
      if (options.sessionId === root.id) {
        if (++rootCalls > 1) return response("Resumed.");
        rootReady.resolve();
      } else workerReady.resolve();
      const signal = options.signal!;
      signal.throwIfAborted();
      return new Promise<never>((_, reject) => {
        signal.addEventListener("abort", () => reject(signal.reason), { once: true });
      });
    };
    root.followup(input("Start the task."));
    await rootReady.promise;
    const receipt = await host.controlForAgent(root,
      { action: "spawn", name: "Worker", task: "Read the fixture" },
      "dispatch", new AbortController().signal,
    );
    if (!("accepted" in receipt)) throw new Error("Worker was not admitted");
    const worker = f.ctx.agents.get(receipt.workerId)!;
    const reports = () => root.session.snapshotEvents().filter(e =>
      e.type === "user/message" && e.data.source.kind === "project-mode-result" &&
      e.data.source.workerId === worker.id,
    );
    await workerReady.promise;
    await stopEvaluation(root, f.ctx.subagents);

    // Worker completion reaches the outbox asynchronously, even after root.whenIdle().
    await worker.whenIdle();
    await host.snapshot(root.id);
    await root.whenIdle();
    expect(worker.session.snapshotEvents().findLast(e => e.type === "turn/end"))
      .toMatchObject({ data: { reason: { kind: "aborted" } } });
    expect(root.moaStopped).toBe(true);
    expect(reports()).toHaveLength(0);
    expect(rootCalls).toBe(1);
    expect(root.session.snapshotEvents().filter(e => e.type === "turn/start")).toHaveLength(1);

    root.followup(input("Resume the task."));
    await root.whenIdle();
    await host.snapshot(root.id);
    expect(rootCalls).toBe(2);
    expect(reports()).toHaveLength(1);
  } finally {
    await f.dispose();
  }
});

it("cancels a single agent without the MoA runtime extension", async () => {
  const root = { cancel: vi.fn(), whenIdle: vi.fn() };
  await stopEvaluation(root);
  expect(root.cancel).toHaveBeenCalledWith({ kind: "user" });
  expect(root.whenIdle).toHaveBeenCalledOnce();
});

it("waits for descendant cleanup even when the parent join fails", async () => {
  const drained = Promise.withResolvers<void>();
  const failure = new Error("join failed");
  const root = { cancelAndJoin: vi.fn(async () => { throw failure; }) };
  const subagents = { drainDescendants: vi.fn(() => drained.promise) };
  const settled = vi.fn();
  const stopped = stopEvaluation(root, subagents).finally(settled);
  expect(root.cancelAndJoin).toHaveBeenCalledBefore(subagents.drainDescendants);
  expect(subagents.drainDescendants).toHaveBeenCalledWith([root]);
  await new Promise(resolve => setImmediate(resolve));
  expect(settled).not.toHaveBeenCalled();
  drained.resolve();
  await expect(stopped).rejects.toBe(failure);
});
