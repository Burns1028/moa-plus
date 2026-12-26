import { expect, it } from "vitest";
import { SessionId } from "@deepseek-ai/dsh-session";
import { createUserMessage, type StreamChunk } from "@deepseek-ai/dsh-llm";
import { fixture, response } from "./fixture.ts";

function batch(...calls: [string, object?][]): StreamChunk[] {
  return [
    ...calls.flatMap(([name, args = {}], index): StreamChunk[] => [
      { type: "block-start", index, blockType: "tool-call" },
      {
        type: "block-end",
        index,
        block: {
          type: "tool-call",
          id: `call-${index}`,
          name,
          arguments: JSON.stringify(args),
        },
      },
    ]),
    { type: "finish", reason: { kind: "tool-calls" } },
  ];
}

it("recovers from an orphaned accepted assignment on a crashed/idle worker instead of bricking future turns", async () => {
  const f = await fixture();
  const signal = new AbortController().signal;
  try {
    const { agent: root } = await f.ctx.agents.create({
      sessionId: SessionId("orphan-assignment-root"),
      meta: { cwd: f.root },
      agentOptions: { provider: "test", model: "test" },
    });
    await f.ctx.projectMode.setEnabled(root.id, true, 0, "enable");
    // Spawn a real worker once so it exists in the native subagent catalog,
    // then simulate a crash/restart state where a second accepted assignment
    // exists with no completion while the worker is completely idle.
    let workerId: SessionId | undefined;
    let rootTurn = 0;
    let sawOrphanNotice = false;
    f.adapter.handler = async (options) => {
      if (options.sessionId !== root.id) return response("first turn done");
      rootTurn++;
      if (rootTurn === 1) {
        const receipt = (await f.ctx.projectMode.controlForAgent(
          root,
          { action: "spawn", name: "CrashedWorker", task: "initial work" },
          "spawn-1",
          signal,
        )) as { workerId: SessionId };
        workerId = receipt.workerId;
        return response("spawned");
      }
      const serialized = JSON.stringify(options.messages);
      if (serialized.includes("unfinished assignments") && serialized.includes("moa_message")) {
        sawOrphanNotice = true;
        return response("acknowledged interrupted earlier assignment; closing cleanly");
      }
      return response("normal reply");
    };
    root.followup(
      createUserMessage({
        source: { kind: "user" },
        content: [{ type: "text", text: "start task" }],
      }),
    );
    await root.whenIdle();
    expect(workerId).toBeDefined();

    // Inject an orphaned accepted assignment simulating a host crash mid-turn.
    const hostAccess = (f.ctx.projectMode as any).access;
    await hostAccess.update(root.id, (r: any) => ({
      ...r,
      assignments: [
        ...r.assignments,
        {
          id: "orphaned-assignment-from-crash",
          operationId: "op-crash",
          workerId: workerId!,
          coordinatorTurn: 1,
          delivery: "steer",
          messageId: "msg-crash-never-finished",
          admission: "accepted",
        },
      ],
    }));

    // Next user turn must NOT hang forever.
    root.followup(
      createUserMessage({
        source: { kind: "user" },
        content: [{ type: "text", text: "continue after restart" }],
      }),
    );
    await root.whenIdle();
    expect(sawOrphanNotice).toBe(true);
    const ends = root.session
      .snapshotEvents()
      .filter((e) => e.type === "turn/end");
    expect(ends).toHaveLength(2);
    expect(ends.at(-1)?.type === "turn/end" && ends.at(-1)?.data.reason.kind).toBe(
      "completed",
    );
  } finally {
    await f.dispose();
  }
});

it("reuses the same Reader after a failed lookup and completes both human turns", async () => {
  const f = await fixture();
  try {
    const { agent } = await f.ctx.agents.create({
      sessionId: SessionId("reuse-investigator"),
      meta: { cwd: f.root },
      agentOptions: { provider: "test", model: "test" },
    });
    await f.ctx.projectMode.setEnabled(agent.id, true, 0, "enable");
    let workerId: SessionId | undefined;
    let step = 0, lookups = 0;
    f.adapter.handler = async (request) => {
      const id = String(request.sessionId);
      if (request.sessionId !== agent.id) {
        workerId = SessionId(id);
        if (++lookups === 1) throw new Error("First lookup failed");
        return response("B found");
      }
      if (++step === 1) return batch(["moa_dispatch", { tasks: [{ name: "reader", task: "Read A", role: "Reader" }] }]);
      if (step === 2) return batch(["moa_observe", { wait: "all", timeout_ms: 5000 }]);
      if (step === 4) {
        await f.ctx.projectMode.controlForAgent(agent,
          { action: "send", worker_id: workerId!, message: "Read B", delivery: "queue" },
          "lookup-b", new AbortController().signal);
        return batch(["moa_observe", { wait: "all", timeout_ms: 5000 }]);
      }
      return response(step === 3 ? "A unavailable" : "B found");
    };
    for (const text of ["Look up A", "Look up B"]) {
      agent.followup(createUserMessage({ source: { kind: "user" }, content: [{ type: "text", text }] }));
      await agent.whenIdle();
      const events = agent.session.snapshotEvents();
      expect(events.findLast(e => e.type === "turn/end")?.data.reason.kind).toBe("completed");
      expect(events.findLast(e => e.type === "assistant/message")?.data.message.content)
        .toMatchObject([{ type: "text", text: text === "Look up A" ? "A unavailable" : "B found" }]);
    }
    expect(lookups).toBe(2);
    expect(new Set(f.adapter.requests.map(r => r.sessionId))).toEqual(new Set([agent.id, workerId]));
  } finally {
    await f.dispose();
  }
});

function startDaemonFixture(f: Awaited<ReturnType<typeof fixture>>, neverExits: PromiseWithResolvers<void>) {
  Object.assign((f.ctx.projectMode as any).config, {
    backgroundStrategy: "after-seconds",
    backgroundAfterSeconds: 0,
    idleBackgroundGraceMs: 30,
  });
  f.ctx.tools.register({
    name: "persistent_daemon",
    description: "Starts a persistent daemon",
    parameters: { type: "object", properties: {} },
    output: {
      schema: { type: "string" },
      render: (_args, value) => [{ type: "text", text: String(value) }],
    },
    execute: async (_args, exec) => {
      await new Promise<void>((resolve) => {
        const done = () => resolve();
        exec.signal.addEventListener("abort", done, { once: true });
        void neverExits.promise.then(done);
      });
      return "exited";
    },
  });
}

it("returns the branch report while its native background job remains live", async () => {
  const f = await fixture();
  const daemon = Promise.withResolvers<void>();
  try {
    const { agent: root } = await f.ctx.agents.create({
      sessionId: SessionId("branch-daemon-root"), meta: { cwd: f.root },
      agentOptions: { provider: "test", model: "test" },
    });
    const host = f.ctx.projectMode;
    await host.setEnabled(root.id, true, 0, "enable");
    const controls: import("../../packages/project-mode/src/host/moa/agents.ts").MoAAgents = (host as any).moa;
    const [source] = await controls.dispatch(root, [
      { name: "source", role: "Reader", task: "Provide the source." },
    ], "prepare", new AbortController().signal);
    await f.ctx.agents.get(source!.workerId)?.whenIdle();
    await host.snapshot(root.id);
    await root.whenIdle();
    startDaemonFixture(f, daemon);
    let requested = false, started = false;
    f.adapter.handler = request => {
      if (request.sessionId === root.id) {
        if (requested) return response("Report received.");
        requested = true;
        return batch(["moa_branch", {
          name: "server", task: "Start the service.", source: source!.workerId, access: "native_tools",
        }]);
      }
      if (started) return response("Service is listening.");
      started = true;
      return batch(["persistent_daemon"]);
    };
    root.followup(createUserMessage({source: {kind: "user"}, content: [{ type: "text", text: "Launch" }]}));
    await expect.poll(() => {
      const messages = f.adapter.requests.filter(r => r.sessionId === root.id).at(-1)?.messages ?? [];
      const receipt = messages.find(m => m.role === "tool" && m.toolCallId === "call-0");
      const text = receipt?.content.find(b => b.type === "text")?.text;
      return text && { ...JSON.parse(text), reports: JSON.stringify(messages).match(/Service is listening/g)?.length };
    }).toMatchObject({ reason: "done", hasPendingBackground: true, reports: 1 });
  } finally {
    daemon.resolve();
    await f.dispose();
  }
});

it("does not spin moa_observe(wait=all) on an already-acknowledged idle background daemon and exposes backgroundJobs", async () => {
  const f = await fixture();
  const neverExits = Promise.withResolvers<void>();
  const signal = new AbortController().signal;
  try {
    startDaemonFixture(f, neverExits);
    const { agent: root } = await f.ctx.agents.create({
      sessionId: SessionId("observe-daemon-root"),
      meta: { cwd: f.root },
      agentOptions: { provider: "test", model: "test" },
    });
    await f.ctx.projectMode.setEnabled(root.id, true, 0, "enable");
    let childCalls = 0;
    let rootCalls = 0;
    f.adapter.handler = async (options) => {
      if (options.sessionId === root.id) {
        rootCalls++;
        if (rootCalls === 1) {
          await f.ctx.projectMode.controlForAgent(
            root,
            { action: "spawn", name: "DaemonWorker", task: "start daemon" },
            "spawn-daemon-2",
            signal,
          );
          return response("dispatched");
        }
        return response("daemon acknowledged and running");
      }
      childCalls++;
      if (childCalls === 1) return batch(["persistent_daemon"]);
      return response("daemon started");
    };
    root.followup(
      createUserMessage({
        source: { kind: "user" },
        content: [{ type: "text", text: "launch daemon" }],
      }),
    );
    await root.whenIdle();

    // Now simulate a subsequent moa_observe({ wait: "all", timeout_ms: 10000 }):
    // must return immediately with reason "done" and expose hasPendingBackground.
    const moa = (f.ctx.projectMode as any).moa;
    const t0 = Date.now();
    const observed = await moa.observe(
      root,
      { wait: "all", timeoutMs: 10_000 },
      signal,
    );
    expect(Date.now() - t0).toBeLessThan(1000);
    expect(observed.reason).toBe("done");
    expect(observed.children).toHaveLength(1);
    expect(observed.children[0].hasPendingBackground).toBe(true);

    // A different Worker's old assignment survived a crash. The acknowledged
    // daemon stays running while that idle Worker's recovery notice is handled.
    const { workerId } = await f.ctx.projectMode.controlForAgent(
      root, { action: "spawn", name: "OtherWorker", task: "review" }, "other", signal,
    ) as { workerId: SessionId };
    await f.ctx.agents.get(workerId)?.whenIdle();
    const host = f.ctx.projectMode as any;
    await expect.poll(() => host.record(root.id).completions.some(
      (c: { workerId: string }) => c.workerId === workerId,
    )).toBe(true);
    await root.whenIdle();
    await host.update(root.id, (r: any) => ({
      ...r,
      assignments: [...r.assignments, {
        id: "orphan", operationId: "old-op", coordinatorTurn: 1, workerId,
        delivery: "steer", messageId: "lost-turn", admission: "accepted",
      }],
    }));
    root.followup(createUserMessage({
      source: { kind: "user" }, content: [{ type: "text", text: "recover" }],
    }));
    await root.whenIdle();
    expect(root.session.snapshotEvents().filter(e =>
      e.type === "user/message" && e.data.source.kind === "project-mode-notice" &&
      e.data.source.summary === "orphaned worker assignment",
    )).toHaveLength(1);
    expect(f.ctx.agents.get(observed.children[0].workerId)?.moaHasPendingBackground).toBe(true);
  } finally {
    neverExits.resolve();
    await f.dispose();
  }
});
