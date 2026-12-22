import { expect, it, onTestFinished, vi } from "vitest";
import { SubagentError } from "@deepseek-ai/dsh-subagent";
import { MoAWorkspaceManager } from "../../packages/project-mode/src/host/moa/workspaces.ts";
import { SessionId } from "@deepseek-ai/dsh-session";
import { createUserMessage, ToolCallId, type StreamChunk } from "@deepseek-ai/dsh-llm";
import { fixture, response } from "./fixture.ts";

it("rejects an invalid reportTo batch before admission and guides a native retry to the creator", async () => {
  const f = await fixture();
  try {
    const { agent } = await f.ctx.agents.create({
      sessionId: SessionId("actual-creator-session"),
      meta: { cwd: f.root },
      agentOptions: { provider: "test", model: "test" },
    });
    await f.ctx.projectMode.setEnabled(agent.id, true, 0, "enable");
    const access = (f.ctx.projectMode as any).access;
    const children: string[] = [];
    f.ctx.on("agent/created", ({ agent: child }) => children.push(child.id));
    const returned = Promise.withResolvers<void>();
    const invoke = (id: string, tasks: object[]): StreamChunk[] => {
      const block = { type: "tool-call" as const, id, name: "moa_dispatch", arguments: JSON.stringify({ tasks }) };
      return [
        { type: "block-start", index: 0, blockType: "tool-call" },
        { type: "tool-call-delta", index: 0, id, name: block.name, argumentsDelta: block.arguments },
        { type: "block-end", index: 0, block },
        { type: "finish", reason: { kind: "tool-calls" } },
      ];
    };
    const item = { name: "worker", task: "Return REPORT_TO_CREATOR_OK", role: "Reader", workspace: "shared" };
    let main = 0;
    f.adapter.handler = async options => {
      if (options.sessionId !== agent.id) return response("REPORT_TO_CREATOR_OK");
      if (++main === 1) return invoke("invalid-recipient", [item, { ...item, name: "invalid", reportTo: "creator" }]);
      if (main === 2) {
        const failure = options.messages.findLast(message => message.role === "tool");
        expect(failure).toMatchObject({ role: "tool", isError: true });
        const feedback = JSON.stringify(failure!.content);
        expect(feedback).toContain("moa/invalid-report-to");
        expect(feedback).toContain("tasks[1].reportTo");
        expect(feedback).toContain("Omit reportTo");
        expect(feedback).toContain(agent.id);
        expect(feedback).not.toContain("moa/not-member");
        expect(children).toEqual([]);
        expect(await f.ctx.subagents.listChildren(agent.id)).toEqual([]);
        const record = access.record(agent.id);
        expect(record.workers).toEqual([]);
        expect(Object.keys(record.operations).filter(key => key.startsWith("moa:task:") || key.startsWith("moa:agent:"))).toEqual([]);
        return invoke("default-recipient", [item]);
      }
      if (options.messages.some(message => message.role === "user" && message.source.kind === "project-mode-result" && JSON.stringify(message.content).includes("REPORT_TO_CREATOR_OK"))) {
        returned.resolve();
        return response("Worker result reviewed");
      }
      return response("Awaiting the admitted Worker result");
    };
    agent.followup(createUserMessage({ source: { kind: "user" }, content: [{ type: "text", text: "Delegate one task and report the result." }] }));
    await returned.promise;
    await agent.whenIdle();
    expect(children).toHaveLength(1);
    const record = access.record(agent.id);
    const descriptor = record.operations[`moa:agent:${children[0]}`];
    expect(descriptor).toMatchObject({ creatorId: agent.id, reportTo: agent.id });
    expect(agent.session.snapshotEvents().filter(event => event.type === "user/message" && event.data.source.kind === "project-mode-result")).toHaveLength(1);
    expect(agent.session.snapshotEvents().findLast(event => event.type === "turn/end")).toMatchObject({ data: { reason: { kind: "completed" } } });
  } finally { await f.dispose(); }
});

it("admits a reserved MoA child through native activation with identity before its task", async () => {
  const f = await fixture();
  try {
    const { agent } = await f.ctx.agents.create({
      sessionId: SessionId("parent"),
      meta: { cwd: f.root },
      agentOptions: { provider: "test", model: "test" },
    });
    await f.ctx.projectMode.setEnabled(agent.id, true, 0, "enable");
    const childRequest = Promise.withResolvers<void>();
    f.adapter.handler = (options) => {
      if (options.sessionId === "moa-reserved") childRequest.resolve();
      return response("done");
    };
    const workers = (f.ctx.projectMode as any).workers;
    const child = SessionId("moa-reserved");
    const result = await workers.spawnMoA(
      agent,
      {
        name: "reader",
        task: "inspect",
        childId: child,
        cwd: f.root,
        identity: "Agent ID: moa-reserved",
        provider: "spawn",
      },
      "moa-spawn",
      new AbortController().signal,
    );
    expect(result.workerId).toBe(child);
    await childRequest.promise;
    const request = f.adapter.requests.find((r) => r.sessionId === child)!;
    const text = JSON.stringify(request.messages);
    expect(text.indexOf("Agent ID: moa-reserved")).toBeGreaterThanOrEqual(0);
    expect(text.indexOf("Agent ID: moa-reserved")).toBeLessThan(
      text.indexOf("inspect"),
    );
    expect(
      (
        await f.ctx.projectMode.controlForAgent(
          agent,
          { action: "list" },
          "list",
          new AbortController().signal,
        )
      ).some((w: any) => w.workerId === child),
    ).toBe(true);
  } finally {
    await f.dispose();
  }
});

it("forks a selected session through native activation with a fresh identity", async () => {
  const { createHistoryBranchProvider, prepareHistoryBranch } = await import(
    "../../packages/project-mode/src/host/moa/agents.ts"
  );
  const f = await fixture();
  try {
    const { agent } = await f.ctx.agents.create({
      sessionId: SessionId("parent"),
      meta: { cwd: f.root },
      agentOptions: { provider: "test", model: "test" },
    });
    await f.ctx.projectMode.setEnabled(agent.id, true, 0, "enable");
    (f.ctx.projectMode as any).moa.dispose();
    const child = SessionId("fork-child");
    let seed: ReturnType<typeof prepareHistoryBranch> | undefined;
    const unregister = f.ctx.subagents.registerProvider(
      createHistoryBranchProvider((id) => id === child ? seed : undefined),
    );
    const { agent: source } = await f.ctx.agents.create({
      sessionId: SessionId("selected-source"),
      meta: { cwd: f.root },
      agentOptions: { provider: "test", model: "test" },
    });
    source.followup(
      createUserMessage({
        source: { kind: "user" },
        content: [{ type: "text", text: "inherited source fact" }],
      }),
    );
    await source.whenIdle();
    const events = source.session.snapshotEvents();
    seed = prepareHistoryBranch(events, events.at(-1)!.seq);
    const received = Promise.withResolvers<void>();
    f.adapter.handler = (options) => {
      if (options.sessionId === child) received.resolve();
      return response("done");
    };
    const workers = (f.ctx.projectMode as any).workers;
    await workers.spawnMoA(
      agent,
      {
        name: "fork",
        task: "branch task",
        childId: child,
        cwd: f.root,
        identity: "Agent ID: fork-child",
        provider: "moa-fork",
      },
      "fork",
      new AbortController().signal,
    );
    await received.promise;
    const messages = JSON.stringify(
      f.adapter.requests.find((r) => r.sessionId === child)!.messages,
    );
    expect(messages).toContain("inherited source fact");
    expect(messages.indexOf("inherited source fact")).toBeLessThan(
      messages.indexOf("Agent ID: fork-child"),
    );
    unregister();
  } finally {
    await f.dispose();
  }
});

it("keeps a nested child's native parent distinct from the project owner", async () => {
  const f = await fixture();
  const release = Promise.withResolvers<void>();
  try {
    const { agent } = await f.ctx.agents.create({
      sessionId: SessionId("parent"),
      meta: { cwd: f.root },
      agentOptions: { provider: "test", model: "test" },
    });
    await f.ctx.projectMode.setEnabled(agent.id, true, 0, "enable");
    f.adapter.handler = async (options) => {
      if (options.sessionId !== agent.id) await release.promise;
      return response("done");
    };
    const workers = (f.ctx.projectMode as any).workers;
    const access = (f.ctx.projectMode as any).access;
    const creatorId = SessionId("creator");
    await access.update(agent.id, (r: any) => ({
      ...r,
      operations: {
        ...r.operations,
        [`moa:agent:${creatorId}`]: { nested: true },
      },
    }));
    await workers.spawnMoA(
      agent,
      {
        name: "creator",
        task: "start",
        childId: creatorId,
        cwd: f.root,
        identity: "creator",
        provider: "spawn",
      },
      "creator-op",
      new AbortController().signal,
    );
    const creator = f.ctx.agents.get(creatorId)!;
    const child = SessionId("nested");
    const receipt = await workers.spawnMoA(
      creator,
      {
        name: "nested",
        task: "task",
        childId: child,
        cwd: f.root,
        identity: "nested",
        provider: "spawn",
      },
      "nested-op",
      new AbortController().signal,
    );
    expect(receipt.workerId).toBe(child);
    expect(
      (await f.ctx.subagents.listChildren(creatorId)).some(
        (item) => item.id === child,
      ),
    ).toBe(true);
    expect(
      (
        await f.ctx.projectMode.controlForAgent(
          agent,
          { action: "list" },
          "list",
          new AbortController().signal,
        )
      ).some((w: any) => w.workerId === child),
    ).toBe(true);
  } finally {
    release.resolve();
    await f.dispose();
  }
});

it("queries actual direct children and waits for native completion", async () => {
  const { MoAAgents } = await import(
    "../../packages/project-mode/src/host/moa/agents.ts"
  );
  const f = await fixture();
  const release = Promise.withResolvers<void>();
  try {
    const { agent } = await f.ctx.agents.create({
      sessionId: SessionId("parent"),
      meta: { cwd: f.root },
      agentOptions: { provider: "test", model: "test" },
    });
    await f.ctx.projectMode.setEnabled(agent.id, true, 0, "enable");
    f.adapter.handler = async (options) => {
      if (options.sessionId !== agent.id) await release.promise;
      return response("done");
    };
    const workers = (f.ctx.projectMode as any).workers;
    const access = (f.ctx.projectMode as any).access;
    const child = SessionId("wait-child");
    await workers.spawnMoA(
      agent,
      {
        name: "worker",
        task: "work",
        childId: child,
        cwd: f.root,
        identity: "worker",
        provider: "spawn",
      },
      "wait-spawn",
      new AbortController().signal,
    );
    const controls = new MoAAgents(access, workers);
    const initial = await controls.observe(
      agent,
      {},
      new AbortController().signal,
    );
    expect(initial.children[0].workerId).toBe(child);
    const stopping = new AbortController();
    const handoff = controls.observe(
      agent, { ids: [child], wait: "all", timeoutMs: null }, stopping.signal,
    );
    expect(controls.lifecycle(agent)).toBe("Waiting");
    stopping.abort(new Error("stop handoff"));
    await expect(handoff).rejects.toThrow("stop handoff");
    expect(controls.lifecycle(agent)).not.toBe("Waiting");
    const pending = controls.observe(
      agent,
      { wait: "all", timeoutMs: 5000 },
      new AbortController().signal,
    );
    expect(controls.lifecycle(agent)).toBe("Waiting");
    release.resolve();
    expect((await pending).reason).toBe("done");
  } finally {
    release.resolve();
    await f.dispose();
  }
});

it("kills the native child without deleting its project membership", async () => {
  const { MoAAgents } = await import(
    "../../packages/project-mode/src/host/moa/agents.ts"
  );
  const f = await fixture();
  const release = Promise.withResolvers<void>();
  try {
    const { agent } = await f.ctx.agents.create({
      sessionId: SessionId("parent"),
      meta: { cwd: f.root },
      agentOptions: { provider: "test", model: "test" },
    });
    await f.ctx.projectMode.setEnabled(agent.id, true, 0, "enable");
    f.adapter.handler = async (options) => {
      if (options.sessionId !== agent.id) await release.promise;
      return response("done");
    };
    const workers = (f.ctx.projectMode as any).workers;
    const access = (f.ctx.projectMode as any).access;
    const child = SessionId("kill-child");
    await workers.spawnMoA(
      agent,
      {
        name: "worker",
        task: "work",
        childId: child,
        cwd: f.root,
        identity: "worker",
        provider: "spawn",
      },
      "kill-spawn",
      new AbortController().signal,
    );
    const controls = new MoAAgents(access, workers);
    const stopped = controls.stopWork(agent, child, new AbortController().signal);
    await new Promise((resolve) => setTimeout(resolve, 0));
    const live = f.ctx.agents.get(child);
    if (live) expect(controls.lifecycle(live)).toBe("Aborting");
    release.resolve();
    expect(await stopped).toMatchObject({
      workerId: child,
      accepted: true,
      lifecycle: "Zombie",
    });
    expect(
      (await controls.observe(agent, {}, new AbortController().signal))
        .children[0].workerId,
    ).toBe(child);
  } finally {
    release.resolve();
    await f.dispose();
  }
});

it("runs moa_observe as a native model tool", async () => {
  const { MoAAgents } = await import(
    "../../packages/project-mode/src/host/moa/agents.ts"
  );
  const { createTeamObserver } = await import(
    "../../packages/project-mode/src/host/moa/tools.ts"
  );
  const f = await fixture();
  try {
    const { agent } = await f.ctx.agents.create({
      sessionId: SessionId("parent"),
      meta: { cwd: f.root },
      agentOptions: { provider: "test", model: "test" },
    });
    await f.ctx.projectMode.setEnabled(agent.id, true, 0, "enable");
    const controls = new MoAAgents(
      (f.ctx.projectMode as any).access,
      (f.ctx.projectMode as any).workers,
    );
    let count = 0;
    f.adapter.handler = () =>
      ++count === 1
        ? [
            { type: "block-start", index: 0, blockType: "tool-call" },
            {
              type: "tool-call-delta",
              index: 0,
              id: "query",
              name: "moa_observe",
              argumentsDelta: "{}",
            },
            {
              type: "block-end",
              index: 0,
              block: {
                type: "tool-call",
                id: "query",
                name: "moa_observe",
                arguments: "{}",
              },
            },
            { type: "finish", reason: { kind: "tool-calls" } },
          ]
        : response("done");
    agent.followup(
      createUserMessage({
        source: { kind: "user" },
        content: [{ type: "text", text: "query" }],
      }),
    );
    await agent.whenIdle();
    expect(count).toBe(2);
    expect(
      f.adapter.requests[1].messages.some(
        (m) =>
          m.role === "tool" && JSON.stringify(m.content).includes("children"),
      ),
    ).toBe(true);
  } finally {
    await f.dispose();
  }
});

it("creates a shared moa_dispatch with durable identity and workspace facts before native execution", async () => {
  const { MoAAgents } = await import(
    "../../packages/project-mode/src/host/moa/agents.ts"
  );
  const f = await fixture();
  const release = Promise.withResolvers<void>();
  try {
    const { agent } = await f.ctx.agents.create({
      sessionId: SessionId("parent"),
      meta: { cwd: f.root },
      agentOptions: { provider: "test", model: "test" },
    });
    await f.ctx.projectMode.setEnabled(agent.id, true, 0, "enable");
    const seen = Promise.withResolvers<void>();
    f.adapter.handler = async (options) => {
      if (options.sessionId !== agent.id) {
        seen.resolve();
        await release.promise;
      }
      return response("done");
    };
    const access = (f.ctx.projectMode as any).access;
    const controls = new MoAAgents(access, (f.ctx.projectMode as any).workers);
    const [receipt] = await controls.dispatch(
      agent,
      [
        {
          name: "worker",
          task: "inspect",
          role: "Investigator",
          workspace: "shared",
        },
      ],
      "task-tool",
      new AbortController().signal,
    );
    await seen.promise;
    expect(
      access.record(agent.id).operations[`moa:agent:${receipt.workerId}`],
    ).toMatchObject({
      creatorId: agent.id,
      reportTo: agent.id,
      role: "Investigator",
      nested: false,
      workspace: { mode: "shared", ownerId: receipt.workerId },
    });
    const messages = JSON.stringify(
      f.adapter.requests.find((r) => r.sessionId === receipt.workerId)!
        .messages,
    );
    expect(messages).toContain(`Agent ID: ${receipt.workerId}`);
  } finally {
    release.resolve();
    await f.dispose();
  }
});

it("supports explicit dispatch to an isolated current-content workspace", async () => {
  const { MoAAgents } = await import(
    "../../packages/project-mode/src/host/moa/agents.ts"
  );
  const { execFileSync } = await import("node:child_process");
  const { writeFile, readFile } = await import("node:fs/promises");
  const { join } = await import("node:path");
  const f = await fixture();
  const release = Promise.withResolvers<void>();
  try {
    const git = (...args: string[]) =>
      execFileSync("git", args, { cwd: f.root });
    git("init");
    git("config", "user.name", "Test");
    git("config", "user.email", "test@example.com");
    await writeFile(join(f.root, "tracked.txt"), "committed");
    git("add", "tracked.txt");
    git("commit", "-m", "initial");
    await writeFile(join(f.root, "tracked.txt"), "dirty snapshot");
    const { agent } = await f.ctx.agents.create({
      sessionId: SessionId("parent"),
      meta: { cwd: f.root },
      agentOptions: { provider: "test", model: "test" },
    });
    await f.ctx.projectMode.setEnabled(agent.id, true, 0, "enable");
    f.adapter.handler = async (options) => {
      if (options.sessionId !== agent.id) await release.promise;
      return response("done");
    };
    const access = (f.ctx.projectMode as any).access;
    const controls = new MoAAgents(access, (f.ctx.projectMode as any).workers);
    const [receipt] = await controls.dispatch(
      agent,
      [
        { name: "worker", task: "work", role: "Executor", workspace: "isolated" },
        { name: "peer", task: "work peer", role: "Executor" },
      ],
      "isolated-task",
      new AbortController().signal,
    );
    const descriptor = access.record(agent.id).operations[
      `moa:agent:${receipt.workerId}`
    ];
    expect(descriptor.workspace.mode).toBe("isolated");
    expect(
      await readFile(
        join(descriptor.workspace.directory, "tracked.txt"),
        "utf8",
      ),
    ).toBe("dirty snapshot");
    expect(descriptor.workspace.directory).not.toBe(f.root);
  } finally {
    release.resolve();
    await f.dispose();
  }
});

it("runs moa_dispatch as a native model tool and admits a child", async () => {
  const { MoAAgents } = await import(
    "../../packages/project-mode/src/host/moa/agents.ts"
  );
  const { createWorkDispatcher } = await import(
    "../../packages/project-mode/src/host/moa/tools.ts"
  );
  const f = await fixture();
  const release = Promise.withResolvers<void>();
  try {
    const { agent } = await f.ctx.agents.create({
      sessionId: SessionId("parent"),
      meta: { cwd: f.root },
      agentOptions: { provider: "test", model: "test" },
    });
    await f.ctx.projectMode.setEnabled(agent.id, true, 0, "enable");
    const controls = new MoAAgents(
      (f.ctx.projectMode as any).access,
      (f.ctx.projectMode as any).workers,
    );
    const called = Promise.withResolvers<void>();
    let count = 0;
    const args = JSON.stringify({
      tasks: [
        {
          name: "worker",
          task: "inspect",
          role: "Reader",
          workspace: "shared",
        },
      ],
    });
    f.adapter.handler = async (options) => {
      if (options.sessionId !== agent.id) {
        await release.promise;
        return response("worker done");
      }
      if (count > 0) called.resolve();
      return ++count === 1
        ? [
            { type: "block-start", index: 0, blockType: "tool-call" },
            {
              type: "tool-call-delta",
              index: 0,
              id: "task",
              name: "moa_dispatch",
              argumentsDelta: args,
            },
            {
              type: "block-end",
              index: 0,
              block: {
                type: "tool-call",
                id: "task",
                name: "moa_dispatch",
                arguments: args,
              },
            },
            { type: "finish", reason: { kind: "tool-calls" } },
          ]
        : response("done");
    };
    agent.followup(
      createUserMessage({
        source: { kind: "user" },
        content: [{ type: "text", text: "delegate" }],
      }),
    );
    await called.promise;
    expect(count).toBe(2);
    expect(
      await f.ctx.projectMode.controlForAgent(
        agent,
        { action: "list" },
        "list",
        new AbortController().signal,
      ),
    ).toHaveLength(1);
    release.resolve();
  } finally {
    release.resolve();
    await f.dispose();
  }
});

it("Fork carries selected source history into a fresh child identity", async () => {
  const { MoAAgents } = await import(
    "../../packages/project-mode/src/host/moa/agents.ts"
  );
  const f = await fixture();
  const release = Promise.withResolvers<void>();
  try {
    const { agent } = await f.ctx.agents.create({
      sessionId: SessionId("parent"),
      meta: { cwd: f.root },
      agentOptions: { provider: "test", model: "test" },
    });
    await f.ctx.projectMode.setEnabled(agent.id, true, 0, "enable");
    agent.followup(
      createUserMessage({
        source: { kind: "user" },
        content: [{ type: "text", text: "remember this source fact" }],
      }),
    );
    await agent.whenIdle();
    const seen = Promise.withResolvers<void>();
    f.adapter.handler = async (options) => {
      if (options.sessionId !== agent.id) {
        seen.resolve();
        await release.promise;
      }
      return response("done");
    };
    const controls = new MoAAgents(
      (f.ctx.projectMode as any).access,
      (f.ctx.projectMode as any).workers,
    );
    await expect(controls.branch(
      agent, agent.id,
      { name: "rejected", task: "inspect", role: "Reader", reportTo: "not-a-member" },
      "invalid-recipient", new AbortController().signal,
    )).rejects.toThrow("moa/invalid-report-to");
    const rejected = (f.ctx.projectMode as any).access.record(agent.id);
    expect(rejected.operations).not.toHaveProperty("moa:fork:invalid-recipient");
    expect(rejected.workers).toHaveLength(0);
    const receipt = await controls.branch(
      agent,
      agent.id,
      {
        name: "fork",
        task: "branch task",
        role: "Planner",
        workspace: "shared",
      },
      "fork-tool",
      new AbortController().signal,
    );
    await seen.promise;
    const messages = JSON.stringify(
      f.adapter.requests.find((r) => r.sessionId === receipt.workerId)!
        .messages,
    );
    expect(
      messages.indexOf("remember this source fact"),
    ).toBeGreaterThanOrEqual(0);
    expect(messages.indexOf("remember this source fact")).toBeLessThan(
      messages.indexOf(`Agent ID: ${receipt.workerId}`),
    );
    const record = (f.ctx.projectMode as any).access.record(agent.id);
    expect(record.operations["moa:fork:fork-tool"]).toMatchObject({
      sourceId: agent.id,
      watermark: expect.any(Number),
    });
    expect(record.operations["moa:fork:fork-tool"]).not.toHaveProperty("seed");
    await f.ctx.projectMode.snapshot(agent.id);
    expect(
      (f.ctx.projectMode as any).access
        .record(agent.id)
        .completions.filter((c: any) => c.workerId === receipt.workerId),
    ).toHaveLength(0);
    expect(
      record.operations[`moa:agent:${receipt.workerId}`],
    ).not.toHaveProperty("forkSeed");
    controls.dispose();
  } finally {
    release.resolve();
    await f.dispose();
  }
});

async function forkReplayFixture() {
  const f = await fixture();
  onTestFinished(() => f.dispose());
  const { agent } = await f.ctx.agents.create({
    sessionId: SessionId("fork-replay"), meta: { cwd: f.root },
    agentOptions: { provider: "test", model: "test" },
  });
  await f.ctx.projectMode.setEnabled(agent.id, true, 0, "enable");
  agent.followup(createUserMessage({ source: { kind: "user" }, content: [{ type: "text", text: "Source fact" }] }));
  await agent.whenIdle();
  const host = f.ctx.projectMode as any;
  const signal = new AbortController().signal;
  const dispatch = () => host.moa.dispatch(agent, [
    { name: "reader", task: "Inspect", source: agent.id, role: "Reader", workspace: "shared" },
  ], "handoff", signal);
  return { ctx: f.ctx, host, agent, signal, dispatch, record: () => host.record(agent.id) };
}

it.each(["rejected", "unknown"])("retains fork history only for uncertain admission (%s)", async status => {
  const { ctx, dispatch, record } = await forkReplayFixture();
  const error = status === "rejected"
    ? new SubagentError("Capacity exhausted", "ACTIVATION_LIMIT_REACHED")
    : new Error("Lost native receipt");
  const native = ctx.subagents.startActivation;
  const start = vi.fn(async () => { throw error; });
  ctx.subagents.startActivation = start;
  try {
    await expect(dispatch()).rejects.toThrow(error.message);
    expect(record().assignments[0].admission).toBe(status);
    const fork = () => record().operations["moa:fork:handoff"];
    if (status === "unknown") {
      expect(JSON.stringify(fork().seed)).toContain("Source fact");
      return;
    }
    expect(fork()).not.toHaveProperty("seed");
    await expect(dispatch()).rejects.toMatchObject({ code: "ACTIVATION_LIMIT_REACHED", message: error.message });
    expect(start).toHaveBeenCalledTimes(1);
    expect(fork()).not.toHaveProperty("seed");
  } finally {
    ctx.subagents.startActivation = native;
  }
});

it("replays an admitted fork receipt without preparing a removed workspace again", async () => {
  const { ctx, host, agent, signal, dispatch, record } = await forkReplayFixture();
  const receipts = await dispatch();
  const id = SessionId(receipts[0].workerId);
  await ctx.agents.get(id)?.whenIdle();
  await host.moa.stopWork(agent, id, signal, { destroy: true });
  expect(record().operations[`moa:agent:${id}`]).not.toHaveProperty("workspace");
  const prepare = vi.spyOn(MoAWorkspaceManager.prototype, "prepare");
  try {
    await expect(dispatch()).resolves.toEqual(receipts);
    expect(prepare).not.toHaveBeenCalled();
  } finally {
    prepare.mockRestore();
  }
});

it("branches from the caller by default and honors only explicit member IDs", async () => {
  const f = await fixture();
  const release = Promise.withResolvers<void>();
  const accepted = Promise.withResolvers<void>();
  try {
    const { agent } = await f.ctx.agents.create({
      sessionId: SessionId("parent"),
      meta: { cwd: f.root },
      agentOptions: { provider: "test", model: "test" },
    });
    await f.ctx.projectMode.setEnabled(agent.id, true, 0, "enable");
    const send = async (text: string) => {
      agent.followup(createUserMessage({ source: { kind: "user" }, content: [{ type: "text", text }] }));
      await agent.whenIdle();
    };
    const observation = await f.ctx.tools.execute({
      agent, name: "moa_observe", arguments: {}, callId: ToolCallId("empty-team"),
      signal: new AbortController().signal,
    });
    expect(observation.isError).toBe(false);
    const text = observation.content.find(b => b.type === "text");
    expect(JSON.parse(text!.text)).toEqual({ callerId: agent.id, children: [] });
    await send("Earlier source fact");
    const tool = f.adapter.requests[0]!.tools!.find(t => t.name === "moa_branch")!;
    expect(tool.parameters.required ?? []).not.toContain("source");
    expect(tool.parameters.properties).not.toHaveProperty("task");
    expect(tool.parameters.properties).not.toHaveProperty("name");
    expect(tool.parameters.properties).toHaveProperty("access");
    expect(tool.parameters.properties).not.toHaveProperty("source");

    const branch = async (name: string, source?: string, task?: string) => {
      const id = ToolCallId(name);
      let called = false;
      f.adapter.handler = async options => {
        if (options.sessionId !== agent.id) {
          await release.promise;
          return response("worker done");
        }
        if (called) {
          accepted.resolve();
          return response("done");
        }
        called = true;
        const args = JSON.stringify({ source, name, task, access: "read_only", workspace: "shared" });
        const block = { type: "tool-call" as const, id, name: "moa_branch", arguments: args };
        return [
          { type: "block-start", index: 0, blockType: "tool-call" },
          { type: "tool-call-delta", index: 0, id, name: block.name, argumentsDelta: args },
          { type: "block-end", index: 0, block },
          { type: "finish", reason: { kind: "tool-calls" } },
        ];
      };
      await send(`Original request for ${name}`);
      return agent.session.snapshotEvents()
        .filter(e => e.type === "tool/result")
        .find(e => e.data.message.toolCallId === id)!.data.message;
    };
    const roster = () => f.ctx.projectMode.controlForAgent(
      agent, { action: "list" }, "list", new AbortController().signal,
    );
    const pending = branch("from-caller");
    await accepted.promise;
    expect(await roster()).toHaveLength(1);
    release.resolve();
    expect((await pending).isError).not.toBe(true);
    const first = f.adapter.requests.find(r => r.sessionId !== agent.id)!;
    expect(JSON.stringify(first.messages)).toContain("Earlier source fact");
    expect(JSON.stringify(first.messages).split("Original request for from-caller")).toHaveLength(2);
    expect(first.messages.flatMap(m => m.content)).toContainEqual(
      expect.objectContaining({ type: "text", text: expect.stringMatching(/\n\nfrom-caller$/) }),
    );
    expect(await roster()).toHaveLength(1);

    expect((await branch("from-member", first.sessionId, "inspect")).isError).not.toBe(true);
    const second = f.adapter.requests.find(r => r.sessionId !== agent.id && r.sessionId !== first.sessionId)!;
    expect(JSON.stringify(second.messages)).toContain(`Agent ID: ${first.sessionId}`);
    expect(second.messages.flatMap(m => m.content)).toContainEqual(
      expect.objectContaining({ type: "text", text: expect.stringMatching(/\n\ninspect$/) }),
    );
    expect(await roster()).toHaveLength(2);

    const invalid = await branch("from-nonmember", "self");
    expect(invalid.isError).toBe(true);
    expect(JSON.stringify(invalid.content)).toContain("moa/not-member");
    expect(await roster()).toHaveLength(2);
    expect((await branch("blank-source", "   ")).isError).not.toBe(true);
    const third = f.adapter.requests.find(r => ![agent.id, first.sessionId, second.sessionId].includes(r.sessionId!))!;
    expect(JSON.stringify(third.messages)).toContain("Original request for blank-source");
    expect(await roster()).toHaveLength(3);
  } finally {
    release.resolve();
    await f.dispose();
  }
});

it("restricts Explorer's native execution tools to read-only capabilities", async () => {
  const { applyRoleRestrictions } = await import(
    "../../packages/project-mode/src/host/moa/roles.ts"
  );
  const f = await fixture();
  try {
    for (const name of ["read", "grep", "glob", "write", "bash"])
      f.ctx.tools.register({
        name,
        description: name,
        parameters: { type: "object", properties: {} },
        output: {
          schema: { type: "string" },
          render: (_a, v) => [{ type: "text", text: String(v) }],
        },
        execute: async () => "ok",
      });
    const { agent } = await f.ctx.agents.create({
      sessionId: SessionId("reader"),
      meta: { cwd: f.root },
    });
    const { dispose } = applyRoleRestrictions(f.ctx, agent, "Explorer")!;
    expect(f.ctx.tools.get("read", agent)).toBeDefined();
    expect(f.ctx.tools.get("grep", agent)).toBeDefined();
    expect(f.ctx.tools.get("glob", agent)).toBeDefined();
    expect(f.ctx.tools.get("write", agent)).toBeUndefined();
    expect(f.ctx.tools.get("bash", agent)).toBeUndefined();
    dispose();
    expect(f.ctx.tools.get("write", agent)).toBeDefined();
  } finally {
    await f.dispose();
  }
});

it("deduplicates concurrent moa_dispatch retries before workspace and activation", async () => {
  const { MoAAgents } = await import(
    "../../packages/project-mode/src/host/moa/agents.ts"
  );
  const f = await fixture();
  const release = Promise.withResolvers<void>();
  try {
    const { agent } = await f.ctx.agents.create({
      sessionId: SessionId("parent"),
      meta: { cwd: f.root },
      agentOptions: { provider: "test", model: "test" },
    });
    await f.ctx.projectMode.setEnabled(agent.id, true, 0, "enable");
    f.adapter.handler = async (options) => {
      if (options.sessionId !== agent.id) await release.promise;
      return response("done");
    };
    const controls = new MoAAgents(
      (f.ctx.projectMode as any).access,
      (f.ctx.projectMode as any).workers,
    );
    const input = [
      {
        name: "worker",
        task: "work",
        role: "Explorer" as const,
        workspace: "shared" as const,
      },
    ];
    const [a, b] = await Promise.all([
      controls.dispatch(agent, input, "same", new AbortController().signal),
      controls.dispatch(agent, input, "same", new AbortController().signal),
    ]);
    expect(a).toEqual(b);
    expect(await f.ctx.subagents.listChildren(agent.id)).toHaveLength(1);
    const batch = [
      { ...input[0]!, source: agent.id, name: "first" },
      { ...input[0]!, source: agent.id, name: "second" },
    ];
    const signal = new AbortController().signal;
    const receipts = await controls.dispatch(agent, batch, "pair", signal);
    expect(await controls.dispatch(agent, batch, "pair", signal)).toEqual(receipts);
    expect(await f.ctx.subagents.listChildren(agent.id)).toHaveLength(3);
    const { operations } = (f.ctx.projectMode as any).access.record(agent.id);
    const forks = receipts.map(({ workerId }) => operations[`moa:agent:${workerId}`].forkOperation);
    expect(new Set(forks).size).toBe(2);
    for (const fork of forks) {
      expect(operations[fork].sourceId).toBe(agent.id);
      expect(operations[fork]).not.toHaveProperty("seed");
    }
    for (const source of [undefined, a[0]!.workerId]) {
      await expect(controls.dispatch(
        agent, [{ ...batch[0]!, source }, batch[1]!], "pair", signal,
      )).rejects.toThrow("moa/fork-replay-mismatch");
    }
    expect(await f.ctx.subagents.listChildren(agent.id)).toHaveLength(3);
  } finally {
    release.resolve();
    await f.dispose();
  }
});
