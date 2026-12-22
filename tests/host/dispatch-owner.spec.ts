import { expect, it, onTestFinished, vi } from "vitest";
import { dirname, join } from "node:path";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { AttachmentId } from "@deepseek-ai/dsh-attachment";
import { createUserMessage, type StreamChunk } from "@deepseek-ai/dsh-llm";
import { SessionId } from "@deepseek-ai/dsh-session";
import { defineTool } from "@deepseek-ai/dsh-tools";
import { fixture, response } from "./fixture.ts";

const user = (text: string) => createUserMessage({ source: { kind: "user" }, content: [{ type: "text", text }] });

function call(args: object, name = "moa_spawn"): StreamChunk[] {
  const block = { type: "tool-call" as const, id: name, name, arguments: JSON.stringify(args) };
  return [
    { type: "block-start", index: 0, blockType: "tool-call" },
    { type: "tool-call-delta", index: 0, id: name, name, argumentsDelta: block.arguments },
    { type: "block-end", index: 0, block },
    { type: "finish", reason: { kind: "tool-calls" } },
  ];
}

function spawnCalls(jobs: object[]): StreamChunk[] {
  return [
    ...jobs.flatMap((args, index): StreamChunk[] => [
      { type: "block-start", index, blockType: "tool-call" },
      { type: "block-end", index, block: {
        type: "tool-call", id: `call-${index}`, name: "moa_spawn", arguments: JSON.stringify(args),
      } },
    ]),
    { type: "finish", reason: { kind: "tool-calls" } },
  ];
}

async function start(options?: Parameters<typeof fixture>[1]) {
  const f = await fixture(undefined, options);
  onTestFinished(() => f.dispose());
  const { agent } = await f.ctx.agents.create({
    sessionId: SessionId("dispatch"), meta: { cwd: f.root },
    agentOptions: { provider: "test", model: "test" },
  });
  const mode = await f.ctx.projectMode.setEnabled(agent.id, true, 0, "enable");
  return { ...f, agent, notes: join(f.root, ".moa", "sessions", mode.projectId!, "notes.md") };
}

it.each([
  ["all", "stop"],
  ["selected", "stop"],
  ["all", "max-tokens"],
] as const)("wait=%s groups successful reports and wakes on incomplete results (%s)", async (wait, reason) => {
  const { ctx, agent, adapter } = await start();
  const first = Promise.withResolvers<void>();
  const last = Promise.withResolvers<void>();
  const dispatched = Promise.withResolvers<void>();
  let steps = 0;
  adapter.handler = async request => {
    if (request.sessionId !== agent.id) {
      const trace = JSON.stringify(request.messages).includes("Trace the payment");
      await (trace ? first : last).promise;
      if (!trace) return response("No duplicate charge");
      const chunks = response("Payment settled");
      chunks[chunks.length - 1] = { type: "finish", reason: { kind: reason } };
      return chunks;
    }
    if (++steps === 1) return spawnCalls([
      { name: "trace", task: "Trace the payment" },
      { name: "check", task: "Check for duplicates" },
    ]);
    if (steps === 2) {
      dispatched.resolve();
      const ids = request.messages.flatMap(m => m.role === "tool" && m.content[0]?.type === "text"
        ? [JSON.parse(m.content[0].text).workerId] : []);
      expect(ids).toHaveLength(2);
      return call({ ...(wait === "selected" ? { ids } : {}), timeout_ms: 5000 }, "moa_wait");
    }
    return response("One payment.");
  };
  agent.followup(user("Check the payment."));
  try {
    // The observation starts after both admissions, which can involve native filesystem setup.
    await Promise.race([dispatched.promise, agent.whenIdle()]);
    await vi.waitFor(() => expect((ctx.projectMode as any).moa.lifecycle(agent)).toBe("Waiting"));
    first.resolve();
    await vi.waitFor(() => {
      if (reason === "max-tokens") expect(steps).toBeGreaterThan(2);
      else expect(agent.inbox.nextStep.some(m => m.source.kind === "project-mode-result")).toBe(true);
    });
  } finally {
    first.resolve();
    last.resolve();
    await agent.whenIdle();
  }
  const parent = adapter.requests.filter(r => r.sessionId === agent.id);
  const answer = JSON.stringify(parent[2]!.messages);
  expect(answer).toContain("Payment settled");
  if (reason === "stop") {
    expect(answer).toContain("No duplicate charge");
    const observed = parent[2]!.messages.find(m => m.role === "tool" && m.toolCallId === "moa_wait");
    expect(observed).toBeDefined();
    expect(JSON.stringify(observed)).not.toMatch(/Zombie|Payment settled|No duplicate charge|progressText/);
    expect(answer.match(/Payment settled/g)).toHaveLength(1);
    expect(answer.match(/No duplicate charge/g)).toHaveLength(1);
    expect(parent).toHaveLength(3);
  } else {
    expect(answer).not.toContain("No duplicate charge");
    expect(JSON.stringify(parent.at(-1)!.messages)).toContain("No duplicate charge");
  }
});

it("continues the existing owner's work with the original report and no extra session", async () => {
  const { ctx, agent, adapter } = await start();
  const reports = () => agent.session.snapshotEvents().filter(e =>
    e.type === "user/message" && e.data.source.kind === "project-mode-result");
  let owner = "", assigned = false, continued = false;
  adapter.handler = request => {
    if (request.sessionId !== agent.id) {
      owner = request.sessionId;
      return response(JSON.stringify(request.messages).includes("Resolve the missing row") ? "Resolved." : "Found row 42.");
    }
    if (!assigned) {
      assigned = true;
      return call({ name: "Invoice total", task: "Find the missing invoice." });
    }
    if (reports().length < (continued ? 2 : 1)) return call({}, "moa_wait");
    if (continued) return response("Done.");
    continued = true;
    return call({ target: owner, message: "Resolve the missing row using its invoice.", delivery: "steer" }, "moa_message");
  };
  agent.followup(user("Reconcile the invoice."));
  await agent.whenIdle();
  expect(await ctx.subagents.listChildren(agent.id)).toHaveLength(1);
  const worker = adapter.requests.filter(r => r.sessionId === owner);
  expect(worker).toHaveLength(2);
  expect(JSON.stringify(worker[1]!.messages)).toContain("Found row 42.");
  expect(reports()).toHaveLength(2);
  expect(agent.session.snapshotEvents().filter(e => e.type === "turn/start")).toHaveLength(1);
});

it("rejects a deleted owner without starting a replacement", async () => {
  const { ctx, agent, adapter } = await start();
  const host = ctx.projectMode as any;
  const signal = new AbortController().signal;
  adapter.handler = () => response("Done.");
  const first = await host.moa.spawn(agent, { name: "Old work", role: "Reader", task: "Read the ledger." }, "initial", signal);
  const id = SessionId(first.workerId);
  await ctx.agents.get(id)?.whenIdle();
  await agent.whenIdle();
  await host.moa.stopWork(agent, id, signal, { destroy: true });
  const before = host.access.record(agent.id).workers.length;
  let called = false;
  adapter.handler = request => {
    if (called || request.sessionId !== agent.id) return response("Done.");
    called = true;
    return call({ target: id, message: "Continue the previous work." }, "moa_message");
  };
  agent.followup(user("Reconcile the invoice."));
  await agent.whenIdle();
  const last = agent.session.snapshotEvents().findLast(e => e.type === "tool/result");
  expect(last?.data.message).toMatchObject({ isError: true });
  expect(host.access.record(agent.id).workers).toHaveLength(before);
});

it("starts independent native dispatch calls in the same step before either worker reports", async () => {
  const { agent, adapter } = await start();
  const ready = new Set<string>();
  const release = Promise.withResolvers<void>();
  const jobs = [
    { name: "receipts", task: "Summarize payments." },
    { name: "inventory", task: "Locate stock gaps." },
  ];
  let assigned = false;
  adapter.handler = async request => {
    if (request.sessionId !== agent.id) {
      ready.add(request.sessionId!);
      await release.promise;
      return response("Done.");
    }
    if (assigned) return response("Delivered.");
    assigned = true;
    return spawnCalls(jobs);
  };
  agent.followup(user("Summarize payments and identify stock gaps."));
  try {
    await vi.waitFor(() => expect(ready.size).toBe(2), { timeout: 5000 });
  } finally {
    release.resolve();
  }
  await agent.whenIdle();
  const events = agent.session.snapshotEvents();
  expect(events.filter(e => e.type === "tool/result" && e.data.message.isError)).toHaveLength(0);
  expect(events.filter(e => e.type === "user/message" && e.data.source.kind === "project-mode-result")).toHaveLength(2);
  expect(events.filter(e => e.type === "turn/start")).toHaveLength(1);
});

it("offers parallel assignments for one answer and consumes both specialists' reports", async () => {
  const { ctx, agent, adapter } = await start();
  for (const name of ["pwsh", "working_directory", "apply_patch", "glob", "read", "web_search", "job_output", "get_goal", "create_goal", "update_goal", "todo_write", "skill"]) ctx.tools.register(defineTool({
    name, description: "Test tool", parameters: {},
    output: { schema: { type: "string" }, render: (_, text: string) => [{ type: "text", text }] },
    execute: async () => "ok",
  }));
  for (const name of ["pwsh", "working_directory", "apply_patch", "glob", "read", "web_search", "jobs", "goal"])
    ctx.systemPrompt.section({ name: `tool:${name}`, order: 1200, text: `GUIDE(${name})` });
  const tasks = [
    { name: "trace", task: "Trace the payment status in the ledger." },
    { name: "check", task: "Check the duplicate charge claim against the ledger." },
  ];
  let dispatched = false;
  adapter.handler = request => {
    if (request.sessionId !== agent.id) {
      const input = JSON.stringify(request.messages);
      return response(input.includes(tasks[0]!.task) ? "settled once" : "same transaction ID");
    }
    if (dispatched) return response("One payment was settled.");
    dispatched = true;
    return spawnCalls(tasks);
  };
  agent.followup(user("Explain the disputed payment in one answer."));
  await agent.whenIdle();
  const events = agent.session.snapshotEvents();
  expect(events.filter(e => e.type === "tool/result" && e.data.message.isError)).toEqual([]);
  expect(events.filter(e => e.type === "turn/start")).toHaveLength(1);
  expect(events.filter(e => e.type === "user/message" && e.data.source.kind === "project-mode-result")).toHaveLength(2);

  const parent = adapter.requests.filter(r => r.sessionId === agent.id);
  for (const request of parent) {
    for (const tool of ["pwsh", "working_directory", "apply_patch"])
      expect(request.tools?.map(t => t.name)).not.toContain(tool);
    expect(JSON.stringify(request.messages)).not.toMatch(/GUIDE\((pwsh|working_directory|apply_patch|glob|read|web_search)\)/);
    expect(request.tools?.map(t => t.name)).not.toContain("job_output");
    expect(JSON.stringify(request.messages)).not.toContain("GUIDE(jobs)");
    expect(JSON.stringify(request.messages)).not.toContain("GUIDE(goal)");
    expect(request.tools?.map(t => t.name).filter(name => !name.startsWith("moa_"))).toEqual([]);
    expect(request.tools).toEqual(parent[0]!.tools);
  }
  const roster = await ctx.projectMode.controlForAgent(agent, { action: "list" }, "list", new AbortController().signal);
  expect(roster).toHaveLength(2);
  for (const { name, task } of tasks) {
    const worker = adapter.requests.find(r => r.sessionId !== agent.id && JSON.stringify(r.messages).includes(task));
    expect(worker).toBeDefined();
    const input = JSON.stringify(worker!.messages);
    for (const tool of ["pwsh", "web_search", "read", "glob"]) {
      expect(worker!.tools!.some(t => t.name === tool)).toBe(true);
      expect(input).toContain("GUIDE(" + tool + ")");
    }
    for (const peer of tasks) if (name !== peer.name) expect(input).not.toContain(peer.task);
    expect(roster).toContainEqual(expect.objectContaining({ name, role: "Executor", workerId: worker!.sessionId }));
  }
  const received = JSON.stringify(parent.slice(1).map(r => r.messages));
  expect(received).toContain("settled once");
  expect(received).toContain("same transaction ID");
});

it("gives the worker native tools to save and report a new file in the same turn", async () => {
  const { ctx, agent, adapter, root } = await start();
  await ctx.plugin(await import("@deepseek-ai/dsh-tool-fs"));
  const execution = ["pwsh", "job_list", "job_output", "job_kill"];
  const extra = ["skill", "get_goal", "web_search", "todo_write"];
  for (const name of [...execution, ...extra]) ctx.tools.register(defineTool({
    name, description: name, parameters: {},
    output: { schema: { type: "string" }, render: (_, text: string) => [{ type: "text", text }] },
    execute: async () => "ok",
  }));
  ctx.systemPrompt.section({ name: "tool:jobs", order: 1200, text: "GUIDE(jobs)" });
  const file = join(root, "reports", "result.txt");
  let assigned = false, wrote = false;
  adapter.handler = request => {
    if (request.sessionId === agent.id) {
      if (assigned) return response("Delivered.");
      assigned = true;
      return call({ name: "author", task: "Save the report." });
    }
    if (wrote) return response("Saved reports/result.txt");
    wrote = true;
    return call({ file_path: file, content: "complete" }, "write");
  };
  agent.followup(user("Save a report."));
  await agent.whenIdle();
  const parent = adapter.requests.filter(r => r.sessionId === agent.id);
  const worker = adapter.requests.filter(r => r.sessionId !== agent.id);
  const results = agent.session.snapshotEvents().filter(e => e.type === "tool/result");
  expect(results.map(e => e.data.message).filter(m => m.isError)).toEqual([]);
  expect(worker).toHaveLength(2);
  expect(worker[1]!.messages.findLast(m => m.role === "tool")).toMatchObject({ isError: false });
  expect(await readFile(file, "utf8")).toBe("complete");
  for (const request of [...parent, ...worker]) {
    const names = request.tools!.map(t => t.name);
    const isWorker = request.sessionId !== agent.id;
    for (const group of [extra, execution]) {
      expect(names.filter(n => group.includes(n)).sort()).toEqual(isWorker ? [...group].sort() : []);
    }
    expect(JSON.stringify(request.messages).includes("GUIDE(jobs)")).toBe(isWorker);
    if (isWorker) expect(names).toEqual(expect.arrayContaining(["read", "edit", "write", "moa_message"]));
  }
  expect(JSON.stringify(parent.at(-1)!.messages)).toContain("Saved reports/result.txt");
  expect(agent.session.snapshotEvents().filter(e => e.type === "turn/start")).toHaveLength(1);
});

it("branches from the named worker's evidence without a second read or extra native turn", async () => {
  const { ctx, agent, adapter, root } = await start({ backgroundStrategy: "new-message", backgroundAfterSeconds: 0 });
  await ctx.plugin(await import("@deepseek-ai/dsh-tool-fs"));
  const input = join(root, "input.txt"), output = join(root, "output.txt");
  await writeFile(input, "reference=Q-427");
  const goal = "Save the reference in output.txt and verify it.";
  let sent = false, branched = false;
  adapter.handler = request => {
    if (request.sessionId === agent.id) {
      if (!sent) {
        sent = true;
        return call({ name: "source", task: "Read the reference." });
      }
      const report = request.messages.find(m => m.source.kind === "project-mode-result")?.source;
      if (report?.kind !== "project-mode-result") return call({}, "moa_wait");
      if (!branched) {
        branched = true;
        return call({
          source: report.workerId,
          name: "writer", task: "Save the reference to output.txt.",
        });
      }
      if (!request.messages.some(m => m.source.kind === "project-mode-result" && m.source.workerId !== report.workerId))
        return call({}, "moa_wait");
      return response("Complete.");
    }
    const tools = request.messages.filter(m => m.role === "tool");
    if (!tools.some(m => m.toolCallId === "read")) return call({ file_path: input }, "read");
    if (!JSON.stringify(request.messages).includes("Save the reference to output.txt.")) return response("Reference found.");
    if (!tools.some(m => m.toolCallId === "write")) {
      const id = JSON.stringify(tools).match(/reference=(Q-\d+)/)?.[1];
      return call({ file_path: output, content: id }, "write");
    }
    return response("Saved Q-427.");
  };
  agent.followup(user(goal));
  await agent.whenIdle();
  const workers = adapter.requests.filter(r => r.sessionId !== agent.id);
  expect(new Set(workers.map(r => r.sessionId)).size).toBe(2);
  const child = workers.filter(r => r.sessionId !== workers[0]!.sessionId);
  expect(workers).toHaveLength(4);
  expect(child).toHaveLength(2);
  const first = child[0]!.messages;
  expect(JSON.stringify(first)).toContain("reference=Q-427");
  expect(JSON.stringify(first)).not.toContain(goal);
  const identity = first.flatMap(m => m.content).findLast(b => b.type === "text" && b.text.startsWith("Agent ID:"));
  expect(identity).toMatchObject({ type: "text", text: expect.stringMatching(/Role: Executor\n[\s\S]+Report to: dispatch/) });
  expect(await readFile(output, "utf8")).toBe("Q-427");
  const controller = new AbortController();
  const timeline = ctx.projectMode.timeline(agent.id, child[0]!.sessionId!, 10, controller.signal)[Symbol.asyncIterator]();
  try {
    const { value } = await timeline.next();
    expect(value.turns[0].inputs).toMatchObject([{
      actor: "coordinator", displayText: "Save the reference to output.txt.",
    }]);
  } finally {
    controller.abort();
    await timeline.return?.();
  }
  const parent = adapter.requests.filter(r => r.sessionId === agent.id);
  expect(agent.session.snapshotEvents().filter(e => e.type === "turn/start")).toHaveLength(1);
  const messages = JSON.stringify(parent.at(-1)!.messages);
  expect(messages.match(/Saved Q-427\./g)).toHaveLength(1);
  const result = parent.at(-1)!.messages.findLast(m => m.role === "tool" && m.toolCallId === "moa_spawn");
  const block = result?.content[0];
  expect(block?.type === "text" && JSON.parse(block.text)).toMatchObject({ workerId: child[0]!.sessionId });
  expect(messages).not.toContain("reference=Q-427");
});

it.each([
  { name: "review", task: "Review it.", source: "" },
  { name: "review", task: "Review it.", source: "missing" },
  { name: "review", task: "Review it.", source: "dispatch" },
])("requires an existing direct worker for a branch before launching any session (%j)", async scope => {
  const { ctx, agent, adapter } = await start();
  let sent = false;
  adapter.handler = request => {
    if (sent || request.sessionId !== agent.id) return response("Done.");
    sent = true;
    return call(scope);
  };
  agent.followup(user("Update and verify the files."));
  await agent.whenIdle();
  const result = agent.session.snapshotEvents().find(e => e.type === "tool/result");
  expect(result?.data.message).toMatchObject({ toolCallId: "moa_spawn", isError: true });
  expect(await ctx.subagents.listChildren(agent.id, new AbortController().signal)).toHaveLength(0);
  expect(adapter.requests.every(r => r.sessionId === agent.id)).toBe(true);
});

it.each([{ history_offset: 0, history_limit: 1 }, { result_seqs: [1] }])(
  "keeps the worker transcript out of waits (%j)", async args => {
    const { agent, adapter } = await start();
    let sent = false;
    adapter.handler = () => {
      if (sent) return response("Done.");
      sent = true;
      return call(args, "moa_wait");
    };
    agent.followup(user("Wait for the team."));
    await agent.whenIdle();
    const result = agent.session.snapshotEvents().find(e => e.type === "tool/result");
    expect(result?.data.message).toMatchObject({ toolCallId: "moa_wait", isError: true });
  },
);

it("sends only the assigned text to a single specialist and returns one native result", async () => {
  const { ctx, agent, adapter, notes } = await start();
  agent.followup(user("旧指令：导出历史记录"));
  await agent.whenIdle();
  await mkdir(dirname(notes), { recursive: true });
  await writeFile(notes, "私有笔记标记");
  const task = { name: "分析员", task: "核对 inputs/报表.csv 的金额。\n只读检查。" };
  let invoked = false;
  adapter.handler = request => {
    if (request.sessionId !== agent.id) return response("报表核对完成");
    if (invoked) return response("已收到");
    invoked = true;
    return call(task);
  };
  agent.followup(createUserMessage({
    source: { kind: "user" }, content: [
      { type: "text", text: "只读核对报表，另附的内部说明仅供主助手参考。" },
      { type: "file", attachment: { attachmentId: AttachmentId("f".repeat(64)), name: "内部说明.txt", bytes: 17 } },
    ],
  }));
  const results = () => agent.session.snapshotEvents().filter(e =>
    e.type === "user/message" && e.data.source.kind === "project-mode-result");
  await agent.whenIdle();
  expect(results()).toHaveLength(1);
  expect(results()).toMatchObject([{ data: { source: { senderName: task.name } } }]);
  expect(JSON.stringify(results())).toContain("报表核对完成");
  expect(await ctx.subagents.listChildren(agent.id)).toHaveLength(1);
  const workers = adapter.requests.filter(r => r.sessionId !== agent.id);
  expect(workers).toHaveLength(1);
  const worker = workers[0]!;
  const roster = await ctx.projectMode.controlForAgent(agent, { action: "list" }, "list", new AbortController().signal);
  expect(roster).toMatchObject([{ workerId: worker.sessionId, name: task.name, role: "Executor" }]);
  const assignment = worker.messages.flatMap(m => m.content).find(b => b.type === "text" && b.text.startsWith("Agent ID:"));
  expect(assignment?.type === "text" && assignment.text).toContain("Role: Executor\n");
  expect(assignment?.type === "text" && assignment.text).not.toContain("Reporting instructions:");
  expect(assignment?.type === "text" && assignment.text.slice(assignment.text.indexOf("\n\n") + 2)).toBe(task.task);
  expect(JSON.stringify(adapter.requests.filter(r => r.sessionId === agent.id))).not.toContain("私有笔记标记");
  expect(JSON.stringify(worker.messages)).not.toMatch(/旧指令|私有笔记标记|内部说明/);
  agent.followup(user("继续使用这个助手。"));
  await agent.whenIdle();
  const context = adapter.requests.at(-1)!.messages.findLast(m => m.source.kind === "runtime-context");
  expect(JSON.stringify(context)).toContain("Worker state sampled for this user input");
  expect(JSON.stringify(context)).toContain(worker.sessionId);
  expect(JSON.stringify(context)).not.toContain("报表核对完成");
});

it.each([
  ["missing name", { task: "Read the report." }],
  ["missing task", { name: "reader" }],
  ["empty assignment", { name: "reader", task: " " }],
  ["a legacy batch", { tasks: [{ name: "reader", task: "Read the report." }] }],
  ["unrecognized constraints", { name: "author", task: "Check the patch", constraints: "Read only" }],
] as const)("rejects %s before native admission", async (_, args) => {
  const { ctx, agent, adapter } = await start();
  adapter.handler = request => {
    if (request.sessionId !== agent.id) return response("unexpected worker");
    if (request.messages.some(m => m.role === "tool" && m.toolCallId === "moa_spawn")) return response("retry later");
    return call(args);
  };
  agent.followup(user("处理报表"));
  await agent.whenIdle();
  const result = adapter.requests.at(-1)?.messages.findLast(m => m.role === "tool");
  expect(result).toMatchObject({ toolCallId: "moa_spawn", isError: true });
  expect(await ctx.subagents.listChildren(agent.id)).toEqual([]);
});

it("passes the corrected assignment after clarification without forwarding the superseded request", async () => {
  const { ctx, agent, adapter } = await start();
  const name = "ask_user_question";
  const clarification = "改为只读检查，保留原文件。";
  ctx.tools.register(defineTool({
    name,
    description: "Ask for clarification",
    parameters: { question: { type: "string", required: true } },
    output: {
      schema: { type: "string" as const },
      render: (_, value: string) => [{ type: "text" as const, text: value }],
    },
    execute: async () => clarification,
  }));
  let step = 0;
  adapter.handler = request => {
    if (request.sessionId !== agent.id) return response("只读检查完成");
    if (++step === 1) return call({ question: "允许覆盖原文件吗？" }, name);
    if (step === 2) return call({ name: "reader", task: clarification });
    return response("已收到");
  };
  agent.followup(user("更新报表并写入原文件。"));
  await agent.whenIdle();
  const results = adapter.requests.at(-1)?.messages.filter(m => m.role === "tool");
  expect(results).toMatchObject([
    { toolCallId: name, content: [{ type: "text", text: clarification }] },
    { toolCallId: "moa_spawn", isError: false },
  ]);
  expect(await ctx.subagents.listChildren(agent.id)).toHaveLength(1);
  const worker = adapter.requests.find(r => r.sessionId !== agent.id)!;
  expect(JSON.stringify(worker.messages)).toContain(clarification);
  expect(JSON.stringify(worker.messages)).not.toContain("更新报表并写入原文件");
});
