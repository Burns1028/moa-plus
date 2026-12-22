import { expect, it, onTestFinished, vi } from "vitest";
import { SubagentError } from "@deepseek-ai/dsh-subagent";
import { MoAWorkspaceManager } from "../../packages/project-mode/src/host/moa/workspaces.ts";
import { SessionId } from "@deepseek-ai/dsh-session";
import { createUserMessage, ToolCallId, type StreamChunk } from "@deepseek-ai/dsh-llm";
import { fixture, response } from "./fixture.ts";

function invoke(name: string, id: string, args: object): StreamChunk[] {
  const block = { type: "tool-call" as const, id, name, arguments: JSON.stringify(args) };
  return [
    { type: "block-start", index: 0, blockType: "tool-call" },
    { type: "tool-call-delta", index: 0, id, name, argumentsDelta: block.arguments },
    { type: "block-end", index: 0, block },
    { type: "finish", reason: { kind: "tool-calls" } },
  ];
}

it("rejects an invalid recipient and a legacy task array before admitting one native spawn for its creator", async () => {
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
    const item = { name: "worker", task: "Return REPORT_TO_CREATOR_OK", workspace: "shared" };
    await expect((f.ctx.projectMode as any).moa.spawn(agent, {
      ...item, role: "Reader", reportTo: "creator",
    }, "invalid-recipient", new AbortController().signal)).rejects.toThrow("moa/invalid-report-to");
    let main = 0;
    f.adapter.handler = async options => {
      if (options.sessionId !== agent.id) return response("REPORT_TO_CREATOR_OK");
      if (++main === 1) return invoke("moa_spawn", "legacy-batch", { tasks: [item] });
      if (main === 2) {
        const failure = options.messages.findLast(message => message.role === "tool");
        expect(failure).toMatchObject({ role: "tool", isError: true });
        expect(children).toEqual([]);
        expect(await f.ctx.subagents.listChildren(agent.id)).toEqual([]);
        const record = access.record(agent.id);
        expect(record.workers).toEqual([]);
        expect(Object.keys(record.operations).filter(key => key.startsWith("moa:task:") || key.startsWith("moa:agent:"))).toEqual([]);
        return invoke("moa_spawn", "default-recipient", item);
      }
      if (main === 3) return invoke("moa_wait", "wait", {});
      return response("Worker result reviewed");
    };
    agent.followup(createUserMessage({ source: { kind: "user" }, content: [{ type: "text", text: "Delegate one task and report the result." }] }));
    await agent.whenIdle();
    expect(children).toHaveLength(1);
    const report = f.adapter.requests.at(-1)?.messages.find(m => m.source.kind === "project-mode-result");
    expect(JSON.stringify(report?.content)).toContain("REPORT_TO_CREATOR_OK");
    const record = access.record(agent.id);
    const descriptor = record.operations[`moa:agent:${children[0]}`];
    expect(descriptor).toMatchObject({ creatorId: agent.id, reportTo: agent.id, role: "Executor" });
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
    const initial = await controls.wait(
      agent,
      { timeoutMs: 0 },
      new AbortController().signal,
    );
    expect(initial.children[0].workerId).toBe(child);
    const stopping = new AbortController();
    const handoff = controls.wait(
      agent, { ids: [child] }, stopping.signal,
    );
    expect(controls.lifecycle(agent)).toBe("Waiting");
    stopping.abort(new Error("stop handoff"));
    await expect(handoff).rejects.toThrow("stop handoff");
    expect(controls.lifecycle(agent)).not.toBe("Waiting");
    const pending = controls.wait(
      agent,
      { timeoutMs: 5000 },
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
      (await controls.wait(agent, { timeoutMs: 0 }, new AbortController().signal))
        .children[0].workerId,
    ).toBe(child);
  } finally {
    release.resolve();
    await f.dispose();
  }
});

it("runs moa_wait as a native model tool", async () => {
  const f = await fixture();
  try {
    const { agent } = await f.ctx.agents.create({
      sessionId: SessionId("parent"),
      meta: { cwd: f.root },
      agentOptions: { provider: "test", model: "test" },
    });
    await f.ctx.projectMode.setEnabled(agent.id, true, 0, "enable");
    let count = 0;
    f.adapter.handler = () => ++count === 1 ? invoke("moa_wait", "wait", {}) : response("done");
    agent.followup(
      createUserMessage({
        source: { kind: "user" },
        content: [{ type: "text", text: "query" }],
      }),
    );
    await agent.whenIdle();
    expect(count).toBe(2);
    const result = f.adapter.requests[1].messages.find(m => m.role === "tool");
    expect(result).toMatchObject({ isError: false });
    const value = result!.content.find(b => b.type === "text")!;
    expect(JSON.parse(value.text)).toEqual({ reason: "done", children: [] });
  } finally {
    await f.dispose();
  }
});

it("creates a shared worker with durable identity and workspace facts before native execution", async () => {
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
    const receipt = await controls.spawn(
      agent,
      { name: "worker", task: "inspect", role: "Investigator", workspace: "shared" },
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

it("spawns an isolated current-content workspace alongside a shared peer", async () => {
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
    const signal = new AbortController().signal;
    const [receipt, peer] = await Promise.all([
      controls.spawn(agent, { name: "worker", task: "work", role: "Executor", workspace: "isolated" }, "isolated-task", signal),
      controls.spawn(agent, { name: "peer", task: "work peer", role: "Executor" }, "shared-peer", signal),
    ]);
    expect(controls.descriptor(peer.workerId)?.workspace?.mode).toBe("shared");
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

it("runs moa_spawn as a native model tool and admits a child", async () => {
  const f = await fixture();
  const release = Promise.withResolvers<void>();
  try {
    const { agent } = await f.ctx.agents.create({
      sessionId: SessionId("parent"),
      meta: { cwd: f.root },
      agentOptions: { provider: "test", model: "test" },
    });
    await f.ctx.projectMode.setEnabled(agent.id, true, 0, "enable");
    const called = Promise.withResolvers<void>();
    let count = 0;
    f.adapter.handler = async (options) => {
      if (options.sessionId !== agent.id) {
        await release.promise;
        return response("worker done");
      }
      if (++count === 1) return invoke("moa_spawn", "task", { name: "worker", task: "inspect" });
      called.resolve();
      return response("done");
    };
    agent.followup(
      createUserMessage({
        source: { kind: "user" },
        content: [{ type: "text", text: "delegate" }],
      }),
    );
    await called.promise;
    expect(count).toBe(2);
    const result = f.adapter.requests.filter(r => r.sessionId === agent.id)[1].messages.find(m => m.role === "tool")!;
    const value = result.content.find(b => b.type === "text")!;
    expect(JSON.parse(value.text)).toMatchObject({ accepted: true, workerId: expect.any(String) });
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
    await expect(controls.spawn(
      agent,
      { source: agent.id, name: "rejected", task: "inspect", role: "Reader", reportTo: "not-a-member" },
      "invalid-recipient", new AbortController().signal,
    )).rejects.toThrow("moa/invalid-report-to");
    const rejected = (f.ctx.projectMode as any).access.record(agent.id);
    expect(rejected.operations).not.toHaveProperty("moa:fork:invalid-recipient");
    expect(rejected.workers).toHaveLength(0);
    const receipt = await controls.spawn(
      agent,
      {
        source: agent.id,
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
  const spawn = () => host.moa.spawn(agent, {
    name: "reader", task: "Inspect", source: agent.id, role: "Reader", workspace: "shared",
  }, "handoff", signal);
  return { ctx: f.ctx, host, agent, signal, spawn, record: () => host.record(agent.id) };
}

it.each(["rejected", "unknown"])("retains fork history only for uncertain admission (%s)", async status => {
  const { ctx, spawn, record } = await forkReplayFixture();
  const error = status === "rejected"
    ? new SubagentError("Capacity exhausted", "ACTIVATION_LIMIT_REACHED")
    : new Error("Lost native receipt");
  const native = ctx.subagents.startActivation;
  const start = vi.fn(async () => { throw error; });
  ctx.subagents.startActivation = start;
  try {
    await expect(spawn()).rejects.toThrow(error.message);
    expect(record().assignments[0].admission).toBe(status);
    const fork = () => record().operations["moa:fork:handoff"];
    if (status === "unknown") {
      expect(JSON.stringify(fork().seed)).toContain("Source fact");
      return;
    }
    expect(fork()).not.toHaveProperty("seed");
    await expect(spawn()).rejects.toMatchObject({ code: "ACTIVATION_LIMIT_REACHED", message: error.message });
    expect(start).toHaveBeenCalledTimes(1);
    expect(fork()).not.toHaveProperty("seed");
  } finally {
    ctx.subagents.startActivation = native;
  }
});

it("replays an admitted fork receipt without preparing a removed workspace again", async () => {
  const { ctx, host, agent, signal, spawn, record } = await forkReplayFixture();
  const receipt = await spawn();
  const id = SessionId(receipt.workerId);
  await ctx.agents.get(id)?.whenIdle();
  await host.moa.stopWork(agent, id, signal, { destroy: true });
  expect(record().operations[`moa:agent:${id}`]).not.toHaveProperty("workspace");
  const prepare = vi.spyOn(MoAWorkspaceManager.prototype, "prepare");
  try {
    await expect(spawn()).resolves.toEqual(receipt);
    expect(prepare).not.toHaveBeenCalled();
  } finally {
    prepare.mockRestore();
  }
});

it("inherits committed history only from a direct child using the same native spawn tool", async () => {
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
      agent, name: "moa_wait", arguments: {}, callId: ToolCallId("empty-team"),
      signal: new AbortController().signal,
    });
    expect(observation.isError).toBe(false);
    const text = observation.content.find(b => b.type === "text");
    expect(JSON.parse(text!.text)).toEqual({ reason: "done", children: [] });
    await send("Earlier source fact");
    const tools = f.adapter.requests[0]!.tools!;
    expect(tools.some(t => t.name === "moa_branch")).toBe(false);
    const tool = tools.find(t => t.name === "moa_spawn")!;
    expect(tool.parameters.required).toEqual(["name", "task"]);
    expect(Object.keys(tool.parameters.properties!).sort()).toEqual(["name", "nested", "source", "task", "workspace"]);

    const spawn = async (name: string, task: string, source?: string) => {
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
        return invoke("moa_spawn", id, { source, name, task, workspace: "shared" });
      };
      await send(`Original request for ${name}`);
      return agent.session.snapshotEvents()
        .filter(e => e.type === "tool/result")
        .find(e => e.data.message.toolCallId === id)!.data.message;
    };
    const roster = () => f.ctx.projectMode.controlForAgent(
      agent, { action: "list" }, "list", new AbortController().signal,
    );
    const pending = spawn("original", "source fact for child");
    await accepted.promise;
    expect(await roster()).toHaveLength(1);
    release.resolve();
    expect((await pending).isError).not.toBe(true);
    const first = f.adapter.requests.find(r => r.sessionId !== agent.id)!;
    expect(JSON.stringify(first.messages)).not.toContain("Earlier source fact");
    expect(JSON.stringify(first.messages)).not.toContain("Original request for original");
    expect(first.messages.flatMap(m => m.content)).toContainEqual(
      expect.objectContaining({ type: "text", text: expect.stringMatching(/\n\nsource fact for child$/) }),
    );
    expect(await roster()).toHaveLength(1);

    expect((await spawn("from-member", "inspect", first.sessionId)).isError).not.toBe(true);
    const second = f.adapter.requests.find(r => r.sessionId !== agent.id && r.sessionId !== first.sessionId)!;
    expect(JSON.stringify(second.messages)).toContain(`Agent ID: ${first.sessionId}`);
    expect(JSON.stringify(second.messages)).toContain("source fact for child");
    expect(JSON.stringify(second.messages)).toContain("worker done");
    expect(second.messages.flatMap(m => m.content)).toContainEqual(
      expect.objectContaining({ type: "text", text: expect.stringMatching(/\n\ninspect$/) }),
    );
    expect(await roster()).toHaveLength(2);

    expect((await spawn("from-parent", "inspect", agent.id)).isError).toBe(true);
    const invalid = await spawn("from-nonmember", "inspect", "self");
    expect(invalid.isError).toBe(true);
    expect(JSON.stringify(invalid.content)).toContain("moa/not-direct-child");
    expect(await roster()).toHaveLength(2);
    expect((await spawn("blank-source", "inspect", "   ")).isError).toBe(true);
    expect(await roster()).toHaveLength(2);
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

it("deduplicates concurrent spawn retries before workspace and activation", async () => {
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
    const input = { name: "worker", task: "work", role: "Explorer", workspace: "shared" } as const;
    const signal = new AbortController().signal;
    const [a, b] = await Promise.all([
      controls.spawn(agent, input, "same", signal),
      controls.spawn(agent, input, "same", signal),
    ]);
    expect(a).toEqual(b);
    expect(await f.ctx.subagents.listChildren(agent.id)).toHaveLength(1);
    const fork = (name: string) => controls.spawn(agent, { ...input, source: agent.id, name }, name, signal);
    const receipts = await Promise.all([fork("first"), fork("second")]);
    expect(await Promise.all([fork("first"), fork("second")])).toEqual(receipts);
    expect(await f.ctx.subagents.listChildren(agent.id)).toHaveLength(3);
    const { operations } = (f.ctx.projectMode as any).access.record(agent.id);
    const forks = receipts.map(({ workerId }) => operations[`moa:agent:${workerId}`].forkOperation);
    expect(new Set(forks).size).toBe(2);
    for (const fork of forks) {
      expect(operations[fork].sourceId).toBe(agent.id);
      expect(operations[fork]).not.toHaveProperty("seed");
    }
    for (const source of [undefined, a.workerId]) {
      await expect(controls.spawn(
        agent, { ...input, name: "first", source }, "first", signal,
      )).rejects.toThrow("moa/fork-replay-mismatch");
    }
    expect(await f.ctx.subagents.listChildren(agent.id)).toHaveLength(3);
  } finally {
    release.resolve();
    await f.dispose();
  }
});
