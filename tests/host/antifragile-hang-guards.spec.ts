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
      if (serialized.includes("uncompleted assignment(s) on idle worker(s)")) {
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

it("bounds repeated blind-verifier protocol-repair loops instead of burning tokens infinitely", async () => {
  const f = await fixture(undefined, {
    completionVerification: true,
  });
  try {
    Object.assign((f.ctx.projectMode as any).config, {
      maxVerificationReworks: 1,
    });
    const { agent: root } = await f.ctx.agents.create({
      sessionId: SessionId("protocol-cap-root"),
      meta: { cwd: f.root },
      agentOptions: { provider: "test", model: "test" },
    });
    await f.ctx.projectMode.setEnabled(root.id, true, 0, "enable");
    let verifierSteps = 0;
    f.adapter.handler = (request) => {
      const id = String(request.sessionId);
      if (id.startsWith("moa-builder-")) {
        return batch([
          "moa_publish_checklist",
          { rubric: "- Deliver answer [human 1]", tests_required: false },
        ]);
      }
      if (id.startsWith("moa-verifier-")) {
        verifierSteps++;
        // Stubbornly submit Pass without reading checklist or delivery.
        return batch(["moa_submit_review", { status: "Pass", issues: [] }]);
      }
      return response("candidate answer");
    };
    root.followup(
      createUserMessage({
        source: { kind: "user" },
        content: [{ type: "text", text: "produce a deliverable" }],
      }),
    );
    await root.whenIdle();
    // 1 initial attempt + 4 capped protocol repairs per candidate × 2 candidates (1 rework + halt) = <= 10 steps (never infinite).
    expect(verifierSteps).toBeGreaterThan(4);
    expect(verifierSteps).toBeLessThanOrEqual(12);
    const ends = root.session
      .snapshotEvents()
      .filter((e) => e.type === "turn/end");
    expect(ends).toHaveLength(1);
    expect(ends[0]!.type === "turn/end" && ends[0]!.data.reason.kind).toBe(
      "completed",
    );
    const snapshot = await f.ctx.projectMode.snapshot(root.id);
    expect(snapshot?.verification?.phase).toBe("halted");
  } finally {
    await f.dispose();
  }
});

it("shares one task's rework limit across missing promises, failed rubrics and malformed verdicts", async () => {
  const f = await fixture(undefined, { completionVerification: "risk-triggered" });
  try {
    const { agent } = await f.ctx.agents.create({
      sessionId: SessionId("mixed-review-failures"),
      meta: { cwd: f.root },
      agentOptions: { provider: "test", model: "test" },
    });
    await f.ctx.projectMode.setEnabled(agent.id, true, 0, "enable");
    let roots = 0, builders = 0, reviews = 0;
    f.adapter.handler = (request) => {
      const id = String(request.sessionId);
      if (id.startsWith("moa-builder-")) {
        if (++builders === 1) return response("No checklist submitted.");
        return batch(["moa_publish_checklist", { rubric: "Answer the question", tests_required: false }]);
      }
      if (id.startsWith("moa-verifier-")) {
        // Initial review plus all four in-candidate protocol repairs.
        if (++reviews <= 5) return response("Malformed verdict");
        return batch(["moa_submit_review", { status: "Partial", issues: ["Missing answer"] }]);
      }
      if (++roots === 1) return batch(["moa_review", { criteria: "Give the answer", promise: "Delivered" }]);
      if (roots === 2) return response("Missing promise");
      if (roots > 5) throw new Error("Exceeded the shared rework limit");
      return response("Delivered");
    };
    agent.followup(createUserMessage({ source: { kind: "user" }, content: [{ type: "text", text: "Answer my question" }] }));
    await agent.whenIdle();
    expect({ roots, builders, reviews }).toEqual({ roots: 5, builders: 2, reviews: 6 });
    expect((await f.ctx.projectMode.snapshot(agent.id))?.verification).toMatchObject({
      phase: "halted", issues: ["Missing answer"],
    });
    expect(agent.session.snapshotEvents().filter(e => e.type === "turn/end")).toMatchObject([
      { data: { reason: { kind: "completed" } } },
    ]);
  } finally {
    await f.dispose();
  }
});

it("limits risk-triggered review to failures from the current task when reusing an Investigator", async () => {
  const f = await fixture(undefined, { completionVerification: "risk-triggered" });
  try {
    const { agent } = await f.ctx.agents.create({
      sessionId: SessionId("reuse-investigator"),
      meta: { cwd: f.root },
      agentOptions: { provider: "test", model: "test" },
    });
    await f.ctx.projectMode.setEnabled(agent.id, true, 0, "enable");
    let workerId: SessionId | undefined;
    let step = 0, lookups = 0, builders = 0;
    f.adapter.handler = async (request) => {
      const id = String(request.sessionId);
      if (id.startsWith("moa-builder-")) {
        builders++;
        return batch(["moa_publish_checklist", { rubric: "Report lookup result", tests_required: false }]);
      }
      if (id.startsWith("moa-verifier-")) {
        return batch(["moa_read_checklist"], ["moa_read_delivery"], ["moa_submit_review", { status: "Pass", issues: [] }]);
      }
      if (request.sessionId !== agent.id) {
        workerId = SessionId(id);
        if (++lookups === 1) throw new Error("First lookup failed");
        return response("B found");
      }
      if (++step === 1) return batch(["moa_dispatch", { tasks: [{ name: "reader", task: "Read A", role: "Investigator" }] }]);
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
      expect(builders).toBe(1);
    }
    expect(lookups).toBe(2);
    expect((await f.ctx.projectMode.snapshot(agent.id))?.verification).toBeUndefined();
  } finally {
    await f.dispose();
  }
});

it("halts cleanly and releases coordinator turn closure when hidden blind verification hangs past verificationTimeoutMs", async () => {
  const f = await fixture(undefined, { completionVerification: true });
  const neverResolves = Promise.withResolvers<void>();
  try {
    Object.assign((f.ctx.projectMode as any).config, {
      verificationTimeoutMs: 60,
    });
    const { agent: root } = await f.ctx.agents.create({
      sessionId: SessionId("hung-verifier-root"),
      meta: { cwd: f.root },
      agentOptions: { provider: "test", model: "test" },
    });
    await f.ctx.projectMode.setEnabled(root.id, true, 0, "enable");
    f.adapter.handler = async (request) => {
      const id = String(request.sessionId);
      if (id.startsWith("moa-builder-")) {
        return batch([
          "moa_publish_checklist",
          { rubric: "- Deliver answer [human 1]", tests_required: false },
        ]);
      }
      if (id.startsWith("moa-verifier-")) {
        await new Promise<void>((resolve) => {
          const done = () => resolve();
          request.signal?.addEventListener("abort", done, { once: true });
          void neverResolves.promise.then(done);
        });
        return response("unreachable");
      }
      return response("complete user answer");
    };
    const started = Date.now();
    root.followup(
      createUserMessage({
        source: { kind: "user" },
        content: [{ type: "text", text: "do important work" }],
      }),
    );
    await root.whenIdle();
    expect(Date.now() - started).toBeLessThan(5000);
    const ends = root.session
      .snapshotEvents()
      .filter((e) => e.type === "turn/end");
    expect(ends).toHaveLength(1);
    expect(ends[0]!.type === "turn/end" && ends[0]!.data.reason.kind).toBe(
      "completed",
    );
    const snapshot = await f.ctx.projectMode.snapshot(root.id);
    expect(snapshot?.verification?.phase).toBe("halted");
    expect(snapshot?.verification?.issues?.[0]).toContain("自动中止核验");
  } finally {
    neverResolves.resolve();
    await f.dispose();
  }
});

it("does not spin moa_observe(wait=all) on an already-acknowledged idle background daemon and exposes backgroundJobs", async () => {
  const f = await fixture();
  const neverExits = Promise.withResolvers<void>();
  const signal = new AbortController().signal;
  try {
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
