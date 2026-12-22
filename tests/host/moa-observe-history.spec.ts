import { expect, it, vi } from "vitest";
import { getEventListeners } from "node:events";
import { SessionId } from "@deepseek-ai/dsh-session";
import { createUserMessage } from "@deepseek-ai/dsh-llm";
import { defineTool } from "@deepseek-ai/dsh-tools";
import type { HostAccess } from "../../packages/project-mode/src/host/host-access.ts";
import type { MoAAgents } from "../../packages/project-mode/src/host/moa/agents.ts";
import { fixture, response } from "./fixture.ts";

async function heldWorker(reportTo: "keeper" | "root" = "keeper") {
  const f = await fixture();
  const keeperRelease = Promise.withResolvers<void>();
  const workerRelease = Promise.withResolvers<void>();
  const keeperStarted = Promise.withResolvers<void>();
  const workStarted = Promise.withResolvers<void>();
  try {
    const { agent: root } = await f.ctx.agents.create({
      sessionId: SessionId("observe-history-root"),
      meta: { cwd: f.root },
      agentOptions: { provider: "test", model: "test" },
    });
    await f.ctx.projectMode.setEnabled(root.id, true, 0, "enable");
    const controls: MoAAgents = (f.ctx.projectMode as any).moa;
    const host: HostAccess = (controls as any).host;
    f.ctx.tools.register(defineTool({
      name: "held_history_work",
      description: "Hold a native tool while its visible progress is observable",
      parameters: {},
      output: { schema: { type: "string" }, render: (_args, value: string) => [{ type: "text", text: value }] },
      async execute() {
        workStarted.resolve();
        await workerRelease.promise;
        return "Native work released.";
      },
    }));
    let keeperId: string | undefined, workerSteps = 0;
    f.adapter.handler = async request => {
      if (request.sessionId === root.id) return response("Coordinator received the result.");
      if (!keeperId || request.sessionId === keeperId) {
        keeperId = request.sessionId;
        keeperStarted.resolve();
        await keeperRelease.promise;
        return response("Keeper received the result.");
      }
      if (++workerSteps > 1) return response("Fresh worker reply.");
      return [
        ...response("Progress before waiting.").slice(0, -1),
        { type: "block-start", index: 1, blockType: "tool-call" },
        { type: "block-end", index: 1, block: { type: "tool-call", id: "held-work", name: "held_history_work", arguments: "{}" } },
        { type: "finish", reason: { kind: "tool-calls" } },
      ];
    };
    // By default keep reports off the waiting parent's inbox, so a native
    // completion can exercise "done" independently of next-step interruption.
    const keeper = await controls.spawn(root, {
    name: "keeper", task: "Receive the worker's result.", role: "General-purpose", workspace: "shared",
  }, "keeper", new AbortController().signal);
    await keeperStarted.promise;
    const worker = await controls.spawn(root, {
    name: "worker", task: "Produce a report after the held work.", role: "General-purpose", workspace: "shared",
    reportTo: reportTo === "keeper" ? keeper.workerId : root.id,
  }, "worker", new AbortController().signal);
    await workStarted.promise;
    return {
      f, root, controls, host, workerId: SessionId(worker.workerId), release: () => workerRelease.resolve(),
      async dispose() {
        workerRelease.resolve();
        keeperRelease.resolve();
        await f.dispose();
      },
    };
  } catch (error) {
    workerRelease.resolve();
    keeperRelease.resolve();
    await f.dispose();
    throw error;
  }
}

it.each(["root", "keeper"] as const)(
  "only waits for the selected idle worker's unrecorded report when addressed to the observer (recipient %s)",
  async recipient => {
    const h = await heldWorker(recipient);
    const gate = Promise.withResolvers<void>();
    const unrelated = Promise.withResolvers<void>();
    const signal = new AbortController().signal;
    const ids = [h.workerId];
    try {
      // Hold the real turn/end ingestion behind an earlier project job.
      h.host.enqueue(h.root.id, () => gate.promise);
      h.release();
      await vi.waitFor(async () => {
        const snapshot = await h.controls.wait(h.root, { ids, timeoutMs: 0 }, signal);
        expect(snapshot.children[0].status).toBe("idle");
      });
      const reports = () => h.host.record(h.root.id)!.completions.filter(c => c.workerId === h.workerId);
      expect(reports()).toHaveLength(0);
      const result = await h.controls.wait(h.root, { ids, timeoutMs: 0 }, signal);
      expect(result.reason).toBe(recipient === "root" ? "timeout" : "done");
      gate.resolve();
      await h.host.settledJobs(h.root.id);
      expect(reports()).toHaveLength(1);
      h.host.enqueue(h.root.id, () => unrelated.promise);
      const after = await h.controls.wait(h.root, { ids, timeoutMs: 0 }, signal);
      expect(after.reason).toBe("done");
    } finally {
      gate.resolve();
      unrelated.resolve();
      await h.dispose();
    }
  },
);

it.each(["done", "timeout", "interrupted"] as const)(
  "keeps native history available separately when moa_wait ends with %s",
  async reason => {
    const h = await heldWorker();
    const read = vi.spyOn(h.host, "readHistory");
    const controller = new AbortController();
    let waiting: ReturnType<typeof h.controls.wait> | undefined;
    try {
      const initialWindow = await h.host.readHistory(h.root.id, h.workerId, 0, 2, controller.signal);
      expect(initialWindow.messages[0]).toMatchObject({ role: "assistant", text: "Progress before waiting." });
      const window = reason === "done" ? { offset: 0, limit: 2 } :
        reason === "timeout" ? { offset: 1, limit: 1 } : { offset: 0, limit: 0 };
      read.mockClear();
      waiting = h.controls.wait(h.root, {
        ids: [h.workerId], timeoutMs: reason === "timeout" ? 1 : 5000,
      }, controller.signal);
      void waiting.catch(() => {});
      if (reason !== "timeout") {
        await vi.waitFor(() => expect(getEventListeners(controller.signal, "abort").length).toBeGreaterThan(0));
        expect(h.controls.lifecycle(h.root)).toBe("Waiting");
      }
      if (reason === "done") h.release();
      if (reason === "interrupted") h.root.send(createUserMessage({
        source: { kind: "user" }, content: [{ type: "text", text: "A real next-step update." }],
      }), "next-step", false);
      const result = await waiting;
      expect(result.reason).toBe(reason);
      expect(read).not.toHaveBeenCalled();
      expect(Object.keys(result).sort()).toEqual(["children", "reason"]);
      expect(result.children[0]).not.toHaveProperty("tools");
      const page = await h.host.readHistory(h.root.id, h.workerId, window.offset, window.limit, controller.signal);
      expect(page).toMatchObject({ workerId: h.workerId, offset: window.offset, limit: window.limit });
      expect(result.children).toHaveLength(1);
      if (reason === "done") {
        expect(result.children[0].status).toBe("idle");
        expect(page.status).toBe("idle");
        expect(page.messages.map(message => message.text)).toEqual(["Fresh worker reply.", "Progress before waiting."]);
        expect(page.observedThroughSeq).toBeGreaterThan(initialWindow.observedThroughSeq);
      } else {
        expect(result.children[0].status).toBe("busy");
        expect(page.status).toBe("busy");
        if (reason === "timeout") expect(page.messages.map(message => message.id)).toEqual([initialWindow.messages[1].id]);
        else {
          expect(page.total).toBeGreaterThan(0);
          expect(page.messages).toEqual([]);
          expect(h.root.inbox.nextStep).toHaveLength(1);
        }
      }
      expect(read).toHaveBeenCalledTimes(1);
      expect(h.controls.lifecycle(h.root)).not.toBe("Waiting");
    } finally {
      controller.abort();
      await waiting?.catch(() => {});
      read.mockRestore();
      await h.dispose();
    }
  },
);

it("cleans the native listener and waiting state when Abort interrupts moa_wait", async () => {
  const h = await heldWorker();
  const read = vi.spyOn(h.host, "readHistory");
  const controller = new AbortController();
  const listenersBefore = new Set(h.host.listeners);
  const abortListenersBefore = getEventListeners(controller.signal, "abort").length;
  try {
    const waiting = h.controls.wait(h.root, {
      ids: [h.workerId], timeoutMs: 30000,
    }, controller.signal);
    void waiting.catch(() => {});
    expect(h.controls.lifecycle(h.root)).toBe("Waiting");
    expect([...h.host.listeners].some(listener => !listenersBefore.has(listener))).toBe(true);
    await vi.waitFor(() => expect(getEventListeners(controller.signal, "abort").length).toBeGreaterThan(abortListenersBefore));
    const reason = new Error("Cancel this native observation.");
    const rejected = expect(waiting).rejects.toBe(reason);
    controller.abort(reason);
    await rejected;
    expect(h.controls.lifecycle(h.root)).not.toBe("Waiting");
    expect(new Set(h.host.listeners)).toEqual(listenersBefore);
    expect(getEventListeners(controller.signal, "abort")).toHaveLength(abortListenersBefore);
    expect((await h.controls.wait(h.root, { timeoutMs: 0 }, new AbortController().signal))).not.toHaveProperty("history");
    expect(read).not.toHaveBeenCalled();
  } finally {
    controller.abort();
    read.mockRestore();
    await h.dispose();
  }
});
