import { expect, it, onTestFinished, vi } from "vitest";
import { dirname, join } from "node:path";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { AttachmentId } from "@deepseek-ai/dsh-attachment";
import { createUserMessage, ToolCallId, type StreamChunk } from "@deepseek-ai/dsh-llm";
import { SessionId } from "@deepseek-ai/dsh-session";
import { defineTool } from "@deepseek-ai/dsh-tools";
import type { MoAAgents } from "../../packages/project-mode/src/host/moa/agents.ts";
import { fixture, response } from "./fixture.ts";

const user = (text: string) => createUserMessage({ source: { kind: "user" }, content: [{ type: "text", text }] });

function call(args: object, name = "moa_dispatch"): StreamChunk[] {
  const block = { type: "tool-call" as const, id: name, name, arguments: JSON.stringify(args) };
  return [
    { type: "block-start", index: 0, blockType: "tool-call" },
    { type: "tool-call-delta", index: 0, id: name, name, argumentsDelta: block.arguments },
    { type: "block-end", index: 0, block },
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
] as const)("wait=%s without IDs groups successful reports and wakes on incomplete results (%s)", async (wait, reason) => {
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
    if (++steps === 1) return call({ tasks: [
      { name: "trace", role: "Reader", task: "Trace the payment" },
      { name: "check", role: "Reader", task: "Check for duplicates" },
    ] });
    if (steps === 2) {
      dispatched.resolve();
      return call({ wait, timeout_ms: 5000 }, "moa_observe");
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
    const observed = parent[2]!.messages.find(m => m.role === "tool" && m.toolCallId === "moa_observe");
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
      return call({ name: "Invoice total", access: "read_only", task: "Find the missing invoice." });
    }
    if (reports().length < (continued ? 2 : 1)) return call({ wait: "all" }, "moa_observe");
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

it("lets a later reviewer reach the idle author and get a fix underway before review ends", async () => {
  const { ctx, agent, adapter, root } = await start();
  await ctx.plugin(await import("@deepseek-ai/dsh-tool-fs"));
  const file = join(root, "receipt.txt");
  const finishReview = Promise.withResolvers<void>();
  const reviewing = Promise.withResolvers<void>();
  let author = "", reviewer = "", target: string | undefined;
  let assigned = false, checking = false, wrote = false;
  adapter.handler = async request => {
    if (request.sessionId === agent.id) {
      if (!assigned) {
        assigned = true;
        return call({ name: "receipts", task: "Generate the receipt.", access: "read_write" });
      }
      if (!checking && request.messages.some(m => m.source.kind === "project-mode-result")) {
        checking = true;
        return call({ name: "audit", task: "Check the receipt.", access: "read_only" });
      }
      if (!checking || !request.messages.some(m =>
        m.source.kind === "project-mode-result" && m.source.workerId === reviewer))
        return call({ wait: "all" }, "moa_observe");
      return response("Delivered.");
    }
    if (!author) {
      author = request.sessionId!;
      return response("Receipt prepared.");
    }
    if (request.sessionId === author) {
      if (wrote) return response("Saved the missing receipt.");
      const finding = request.messages.find(m => m.source.kind === "moa-message" && m.source.senderId === reviewer);
      const invoice = JSON.stringify(finding ?? "").match(/invoice \d+/)?.[0];
      if (!invoice) return response("No invoice number in the review.");
      wrote = true;
      return call({ file_path: file, content: invoice }, "write");
    }
    if (!reviewer) {
      reviewer = request.sessionId!;
      const input = request.messages.flatMap(m => m.content)
        .find(b => b.type === "text" && b.text.startsWith("Agent ID:"));
      const roster = input?.type === "text" && input.text.match(/Shared assignments by agent ID: (\{.*\})/);
      if (roster) target = Object.entries(JSON.parse(roster[1]!)).find(([, name]) => name === "receipts")?.[0];
      if (!target) return response("Cannot locate the author.");
      return call({ target, message: "Missing receipt for invoice 42." }, "moa_message");
    }
    reviewing.resolve();
    await finishReview.promise;
    return response("Review complete.");
  };
  agent.followup(user("Generate and verify a receipt."));
  try {
    await Promise.race([reviewing.promise, agent.whenIdle()]);
    expect(target).toBe(author);
    await vi.waitFor(async () => expect(await readFile(file, "utf8")).toBe("invoice 42"));
  } finally {
    finishReview.resolve();
    await agent.whenIdle();
  }
  const children = await ctx.subagents.listChildren(agent.id);
  expect(children.map(child => child.id).sort()).toEqual([author, reviewer].sort());
  using session = await ctx.sessionQuery.observeSession(SessionId(author));
  expect(session.events.filter(e => e.type === "user/message" && e.data.source.kind === "moa-message"))
    .toMatchObject([{ data: { source: { senderId: reviewer } } }]);
  const reports = agent.session.snapshotEvents().filter(e => e.type === "user/message" &&
    e.data.source.kind === "project-mode-result" && e.data.source.workerId === author);
  expect(reports).toHaveLength(2);
  expect(JSON.stringify(reports[1])).toContain("Saved the missing receipt.");
  const final = adapter.requests.findLast(r => r.sessionId === agent.id);
  expect(JSON.stringify(final?.messages)).toContain("Saved the missing receipt.");
  expect(agent.session.snapshotEvents().filter(e => e.type === "turn/end"))
    .toMatchObject([{ data: { reason: { kind: "completed" } } }]);
});

it("keeps a previous turn’s contacts out of an unrelated new assignment", async () => {
  const { agent, adapter } = await start();
  const workers: string[] = [];
  for (const name of ["receipts", "travel"]) {
    let sent = false;
    adapter.handler = request => {
      if (request.sessionId !== agent.id) {
        workers.push(request.sessionId!);
        return response("Checked.");
      }
      if (sent) return response("Done.");
      sent = true;
      return call({ name, task: "Review " + name, access: "read_only" });
    };
    agent.followup(user("Check " + name));
    await agent.whenIdle();
  }
  expect(workers).toHaveLength(2);
  const later = adapter.requests.find(req => req.sessionId === workers[1]);
  expect(JSON.stringify(later!.messages)).not.toContain(workers[0]);
});

it("rejects a deleted owner without starting a replacement", async () => {
  const { ctx, agent, adapter } = await start();
  const host = ctx.projectMode as any;
  const signal = new AbortController().signal;
  adapter.handler = () => response("Done.");
  const [first] = await host.moa.dispatch(agent, [
    { name: "Old work", role: "Reader", task: "Read the ledger." },
  ], "initial", signal);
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
    { name: "receipts", task: "Summarize payments.", access: "read_only" },
    { name: "inventory", task: "Locate stock gaps.", access: "read_only" },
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
    return [
      ...jobs.flatMap((args, index): StreamChunk[] => [
        { type: "block-start", index, blockType: "tool-call" },
        { type: "block-end", index, block: {
          type: "tool-call", id: `call-${index}`, name: "moa_dispatch", arguments: JSON.stringify(args),
        } },
      ]),
      { type: "finish", reason: { kind: "tool-calls" } },
    ];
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
  const receipts = events.flatMap(e => e.type === "tool/result" ? [e.data.message.content[0]] : []);
  expect(new Set(receipts.map(b => b?.type === "text" && JSON.parse(b.text).workerId))).toEqual(ready);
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
    {
      name: "trace", role: "Researcher", task: "Trace the payment status in the ledger.",
      model: "", reportTo: "",
    },
    { name: "check", role: "Reader", task: "Check the duplicate charge claim against the ledger." },
  ];
  let dispatched = false;
  adapter.handler = request => {
    if (request.sessionId !== agent.id) {
      const input = JSON.stringify(request.messages);
      return response(input.includes(tasks[0]!.task) ? "settled once" : "same transaction ID");
    }
    if (dispatched) return response("One payment was settled.");
    dispatched = true;
    return call({ tasks: tasks.map(({ role, ...task }) => ({
      ...task, access: role === "Researcher" ? "read_and_search_web" : "read_only",
    })) });
  };
  agent.followup(user("Explain the disputed payment in one answer."));
  await agent.whenIdle();
  const events = agent.session.snapshotEvents();
  expect(events.filter(e => e.type === "tool/result" && e.data.message.isError)).toEqual([]);
  expect(events.filter(e => e.type === "turn/start")).toHaveLength(1);
  expect(events.filter(e => e.type === "user/message" && e.data.source.kind === "project-mode-result")).toHaveLength(2);

  const parent = adapter.requests.filter(r => r.sessionId === agent.id);
  const dispatch = parent[0]!.tools!.find(t => t.name === "moa_dispatch")!;
  expect(dispatch.parameters.properties).not.toHaveProperty("workerId");
  expect(dispatch.parameters.properties).not.toHaveProperty("source");
  expect(dispatch.parameters.properties).toHaveProperty("task");
  expect(dispatch.parameters.properties).not.toHaveProperty("tasks");
  expect(dispatch.parameters).not.toHaveProperty("properties.owner");
  expect(dispatch.description).toContain("Independent assignments run in parallel");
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
  for (const { name, role, task } of tasks) {
    const worker = adapter.requests.find(r => r.sessionId !== agent.id && JSON.stringify(r.messages).includes(task));
    expect(worker).toBeDefined();
    expect(worker!.tools!.some(t => t.name === "pwsh")).toBe(false);
    const input = JSON.stringify(worker!.messages);
    expect(input).not.toMatch(/GUIDE\((pwsh|working_directory|apply_patch|jobs|goal)\)/);
    expect(input).toContain("GUIDE(read)");
    expect(input).toContain("GUIDE(glob)");
    expect(input.includes("GUIDE(web_search)")).toBe(role === "Researcher");
    expect(worker!.tools!.some(t => t.name === "web_search")).toBe(role === "Researcher");
    const identity = worker!.messages.flatMap(m => m.content).find(b => b.type === "text" && b.text.startsWith("Agent ID:"));
    expect(identity?.type === "text" && identity.text.split("\n\n")[0]).toContain(`Role: ${role}\n`);
    for (const peer of tasks) {
      expect(identity?.type === "text" && identity.text).toContain(JSON.stringify(peer.name));
      if (name !== peer.name) expect(input).not.toContain(peer.task);
    }
    expect(roster).toContainEqual(expect.objectContaining({ name, role, workerId: worker!.sessionId }));
  }
  const received = JSON.stringify(parent.slice(1).map(r => r.messages));
  expect(received).toContain("settled once");
  expect(received).toContain("same transaction ID");
});

it.each([
  ["Editor", { access: "read_write" }],
  ["LocalExecutor", { access: "read_write_and_run" }],
  ["Executor", { access: "native_tools" }],
  ["Editor", { role: "Editor" }],
  ["Executor", { role: "Executor" }],
] as const)("%s writes a new nested file and reports in the same turn (%j)", async (role, permissions) => {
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
      return call({ tasks: [{ name: "author", ...permissions, task: "Save the report." }] });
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
    const runsCommands = isWorker && role !== "Editor";
    expect(names.filter(n => extra.includes(n)).sort()).toEqual(isWorker && role === "Executor" ? [...extra].sort() : []);
    expect(names.filter(n => execution.includes(n)).sort()).toEqual(runsCommands ? [...execution].sort() : []);
    expect(JSON.stringify(request.messages).includes("GUIDE(jobs)")).toBe(runsCommands);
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
        return call({ access: "read_only", name: "source", task: "Read the reference." });
      }
      const report = request.messages.find(m => m.source.kind === "project-mode-result")?.source;
      if (report?.kind !== "project-mode-result") return call({ wait: "all" }, "moa_observe");
      if (!branched) {
        branched = true;
        return call({
          source: report.workerId, access: "read_write_and_run",
          name: "writer", task: "Save the reference to output.txt.",
        }, "moa_branch");
      }
      return response("Complete.");
    }
    const tools = request.messages.filter(m => m.role === "tool");
    if (!tools.some(m => m.toolCallId === "read")) return call({ file_path: input }, "read");
    if (!request.tools?.some(t => t.name === "write")) return response("Reference found.");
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
  const child = workers.filter(r => r.tools?.some(t => t.name === "write"));
  expect(child).toHaveLength(2);
  const first = child[0]!.messages;
  expect(JSON.stringify(first)).toContain("reference=Q-427");
  expect(JSON.stringify(first)).not.toContain(goal);
  const identity = first.flatMap(m => m.content).findLast(b => b.type === "text" && b.text.startsWith("Agent ID:"));
  expect(identity).toMatchObject({ type: "text", text: expect.stringMatching(/Role: LocalExecutor\n[\s\S]+Report to: dispatch/) });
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
  const result = parent.at(-1)!.messages.find(m => m.role === "tool" && m.toolCallId === "moa_branch");
  const block = result?.content[0];
  expect(block?.type === "text" && JSON.parse(block.text)).toMatchObject({
    reason: "done", workerId: child[0]!.sessionId, tools: [{ name: "write" }],
  });
});

it("publishes the required fields of new dispatch and branch calls", async () => {
  const { agent, adapter } = await start();
  agent.followup(user("Which tools can you use?"));
  await agent.whenIdle();
  const tools = adapter.requests[0]!.tools!;
  for (const name of ["moa_dispatch", "moa_branch"]) {
    const parameters = tools.find(t => t.name === name)!.parameters;
    const required = ["name", "task", "access"];
    if (name === "moa_branch") required.push("source");
    expect(parameters.required).toEqual(expect.arrayContaining(required));
    expect(parameters.required).toHaveLength(required.length);
    expect(parameters.properties).not.toHaveProperty("role");
    expect(parameters.properties).not.toHaveProperty("tasks");
  }
});

it.each(["first request", "observation"])("branches from the coordinator ID visible in the %s", async mode => {
  const { agent, adapter } = await start();
  let step = 0;
  adapter.handler = request => {
    if (request.sessionId !== agent.id) return response("Verified invoice.");
    if (++step === 1 && mode === "first request") {
      const schema = request.tools!.find(t => t.name === "moa_branch")!.parameters;
      const source = JSON.parse(schema.properties.source.description.match(/"[^"]+"/)?.[0] ?? "null");
      expect(source).toBe(agent.id);
      return call({ source, name: "audit", access: "read_only", task: "Check the invoice." }, "moa_branch");
    }
    if (step === 1) return call({}, "moa_observe");
    if (step === 2 && mode === "observation") {
      const observation = request.messages.findLast(m => m.role === "tool")?.content[0];
      const team = observation?.type === "text" && JSON.parse(observation.text);
      expect(team).toEqual({ callerId: agent.id, children: [] });
      return call({ source: team.callerId, name: "audit", access: "read_only", task: "Check the invoice." }, "moa_branch");
    }
    return response("Done.");
  };
  agent.followup(user("Invoice A-732 is due today."));
  await agent.whenIdle();
  const worker = adapter.requests.filter(r => r.sessionId !== agent.id);
  expect(worker).toHaveLength(1);
  expect(JSON.stringify(worker[0]!.messages)).toContain("Invoice A-732 is due today.");
  const last = adapter.requests.filter(r => r.sessionId === agent.id).at(-1)!;
  const receipt = last.messages.find(m => m.role === "tool" && m.toolCallId === "moa_branch")?.content[0];
  expect(receipt?.type === "text" && JSON.parse(receipt.text)).toMatchObject({
    workerId: worker[0]!.sessionId, reason: "done",
  });
  expect(JSON.stringify(last.messages).match(/Verified invoice\./g)).toHaveLength(1);
});

it.each([
  { access: "read_write_and_run" },
  { access: "read_write_and_run", task: "Only inspect the files." },
  { access: "read_write_and_run", name: "review", task: "Independently repeat the checks." },
  { access: "read_write_and_run", name: "review", task: "Review it.", source: "outside-project" },
  { name: "review", task: "Review it.", source: "dispatch" },
  { name: "review", task: "Review it.", source: "dispatch", role: "Editor" },
  { name: "review", task: "Review it.", source: "dispatch", role: "LocalExecutor" },
])("rejects invalid branches and unpublished legacy roles before launching a session (%j)", async scope => {
  const { ctx, agent, adapter } = await start();
  let sent = false;
  adapter.handler = request => {
    if (sent || request.sessionId !== agent.id) return response("Done.");
    sent = true;
    return call(scope, "moa_branch");
  };
  agent.followup(user("Update and verify the files."));
  await agent.whenIdle();
  const result = agent.session.snapshotEvents().find(e => e.type === "tool/result");
  expect(result?.data.message).toMatchObject({ toolCallId: "moa_branch", isError: true });
  expect(await ctx.subagents.listChildren(agent.id, new AbortController().signal)).toHaveLength(0);
  expect(adapter.requests.every(r => r.sessionId === agent.id)).toBe(true);
});

it("admits a first-step nested dispatch once when the leader starts before its activation receipt", async () => {
  const { ctx, agent, adapter } = await start();
  const host = ctx.projectMode as any;
  const controls: MoAAgents = host.moa;
  const entered = Promise.withResolvers<void>();
  const activate = ctx.subagents.startActivation.bind(ctx.subagents);
  const dispatch = controls.dispatch.bind(controls);
  let lifecycle: string | undefined;
  // DSH can start the child loop before returning the parent's admission receipt.
  const admission = vi.spyOn(ctx.subagents, "startActivation").mockImplementationOnce(async spec => {
    const activation = await activate(spec);
    await entered.promise;
    return activation;
  });
  const assignments = vi.spyOn(controls, "dispatch").mockImplementation((caller, ...args) => {
    if (caller.id !== agent.id) {
      lifecycle = host.access.record(agent.id).workers.find((w: { id: string }) => w.id === caller.id)?.lifecycle;
      entered.resolve();
    }
    return dispatch(caller, ...args);
  });
  let assigned = false, leader = "";
  adapter.handler = request => {
    if (request.sessionId === agent.id) {
      if (assigned) return response("Delivered.");
      assigned = true;
      return call({ name: "leader", task: "Coordinate the audit.", access: "native_tools", nested: true });
    }
    if (!leader) {
      leader = request.sessionId!;
      return call({ name: "reader", task: "Check the ledger.", access: "read_only" });
    }
    if (request.sessionId !== leader) return response("Ledger verified.");
    if (request.messages.some(m => m.role === "tool" && m.isError)) return response("Dispatch failed.");
    if (request.messages.some(m => m.source.kind === "project-mode-result")) return response("Audit complete.");
    return call({ wait: "all" }, "moa_observe");
  };
  try {
    agent.followup(user("Audit the ledger."));
    await agent.whenIdle();
    expect(admission.mock.calls[0]?.[0].childId).toBe(leader);
    await ctx.agents.get(SessionId(leader))?.whenIdle();
    await ctx.projectMode.snapshot(agent.id);
    await agent.whenIdle();
  } finally {
    entered.resolve();
    assignments.mockRestore();
    admission.mockRestore();
  }
  expect(lifecycle).toBe("provisioning");
  using session = await ctx.sessionQuery.observeSession(SessionId(leader));
  const receipts = session.events.flatMap(e =>
    e.type === "tool/result" && e.data.message.toolCallId === "moa_dispatch" ? [e.data.message] : []);
  expect(receipts, JSON.stringify(receipts[0]?.content)).toMatchObject([{ isError: false }]);
  const children = await ctx.subagents.listChildren(SessionId(leader));
  expect(children).toHaveLength(1);
  const reader = adapter.requests.filter(r => r.sessionId === children[0]!.id);
  expect(reader).toHaveLength(1);
  expect(reader[0]!.tools?.map(t => t.name)).not.toContain("moa_dispatch");
  const reports = session.events.filter(e => e.type === "user/message" && e.data.source.kind === "project-mode-result");
  expect(reports).toMatchObject([{ data: { source: { workerId: children[0]!.id } } }]);
  expect(JSON.stringify(reports)).toContain("Ledger verified.");
  const delivered = agent.session.snapshotEvents().filter(e =>
    e.type === "user/message" && e.data.source.kind === "project-mode-result");
  expect(delivered).toMatchObject([{ data: { source: { workerId: leader } } }]);
  expect(JSON.stringify(delivered)).toContain("Audit complete.");
  expect(agent.session.snapshotEvents().filter(e => e.type === "turn/end"))
    .toMatchObject([{ data: { reason: { kind: "completed" } } }]);
});

it.each(["cancelled", "unauthorized"])("keeps a %s nested dispatch out of the team during admission", async mode => {
  const { ctx, agent, adapter } = await start();
  const controls: MoAAgents = (ctx.projectMode as any).moa;
  const release = Promise.withResolvers<void>();
  adapter.handler = async request => {
    if (request.sessionId !== agent.id) await release.promise;
    return response("Done.");
  };
  const activate = ctx.subagents.startActivation.bind(ctx.subagents);
  const cancel = new AbortController();
  let result: Promise<unknown> | undefined;
  const admission = vi.spyOn(ctx.subagents, "startActivation").mockImplementationOnce(async spec => {
    const receipt = await activate(spec);
    const leader = ctx.agents.get(receipt.childId)!;
    result = controls.dispatch(leader, [
      { name: "reader", task: "Check the ledger.", role: "Reader" },
    ], "nested", cancel.signal).catch(error => error);
    if (mode === "cancelled") {
      cancel.abort();
      await result;
    }
    return receipt;
  });
  try {
    const [leader] = await controls.dispatch(agent, [
      { name: "leader", task: "Audit the ledger.", role: "Executor", nested: mode === "cancelled" },
    ], "leader", new AbortController().signal);
    if (mode === "cancelled") expect(await result).toBe(cancel.signal.reason);
    else expect(await result).toMatchObject({ message: "moa/nested-disabled" });
    expect(admission).toHaveBeenCalledTimes(1);
    expect(await ctx.subagents.listChildren(SessionId(leader!.workerId))).toEqual([]);
  } finally {
    admission.mockRestore();
    release.resolve();
  }
});

it.each([
  ["moa_branch", "peer", "access"],
  ["moa_branch", "root", "access"],
  ["moa_dispatch", "peer", "access"],
  ["moa_dispatch", "root", "role"],
  ["moa_dispatch", "self", "access"],
] as const)("a nested caller cannot inherit %s history from %s via %s", async (name, from, field) => {
  const { agent, adapter, ctx } = await start();
  let assigned = false, leader = "";
  adapter.handler = async request => {
    if (request.sessionId === agent.id) {
      if (assigned) return response("Done.");
      assigned = true;
      return call({ tasks: [
        { name: "peer", task: "Check the ledger.", role: "Reader" },
        { name: "leader", task: "Coordinate the audit.", role: "Executor", nested: true },
      ] });
    }
    if (!request.tools?.some(t => t.name === "moa_dispatch")) return response("Read.");
    if (leader) return response("Finished.");
    leader = request.sessionId!;
    const sourceInfo = request.tools.find(t => t.name === "moa_branch")!.parameters.properties.source;
    expect(JSON.stringify(sourceInfo)).not.toContain(JSON.stringify(agent.id));
    const workers = (ctx.projectMode as any).access.record(agent.id).workers;
    const peer = workers.find((w: { name: string }) => w.name === "peer");
    const source = from === "peer" ? peer.id : from === "self" ? leader : agent.id;
    const task = { name: "audit", task: "Check evidence.", source, [field]: field === "role" ? "Reader" : "read_only" };
    return call(name === "moa_branch" ? task : { tasks: [
      { name: "first", task: "Separate work.", role: "Reader" }, task,
    ] }, name);
  };
  agent.followup(user("Audit the ledger."));
  await agent.whenIdle();
  expect((ctx.projectMode as any).access.record(agent.id).workers).toHaveLength(2);
  const error = adapter.requests.filter(r => r.sessionId === leader).flatMap(r => r.messages)
    .find(m => m.role === "tool" && m.toolCallId === name);
  expect(error).toMatchObject({ isError: true });
  expect(JSON.stringify(error)).toContain("moa/not-direct-child");
  expect(await ctx.subagents.listChildren(SessionId(leader))).toEqual([]);
});

it("hands a Reader's committed evidence only to the selected Executor in a mixed batch", async () => {
  const { ctx, agent, adapter, root } = await start();
  await ctx.plugin(await import("@deepseek-ai/dsh-tool-fs"));
  const input = join(root, "ledger.txt"), output = join(root, "receipt.txt");
  await writeFile(input, "transaction=T-492");
  const reads: string[] = [];
  ctx.on("tools/result", exec => {
    if (exec.name === "read") reads.push(exec.agent!.id);
  });
  let surveyed = false, handedOff = false;
  adapter.handler = request => {
    if (request.sessionId === agent.id) {
      if (!surveyed) {
        surveyed = true;
        return call({ tasks: [{ name: "survey", role: "Reader", task: "Inspect the ledger." }] });
      }
      const report = request.messages.find(m => m.source.kind === "project-mode-result")?.source;
      if (!handedOff && report?.kind === "project-mode-result") {
        handedOff = true;
        return call({ tasks: [
          { name: "author", role: "Executor", source: report.workerId, task: "Save the transaction ID." },
          { name: "independent", role: "Reader", task: "Independent question." },
        ] });
      }
      return response("Done.");
    }
    if (JSON.stringify(request.messages).includes("Independent question.")) return response("Separate answer.");
    const evidence = request.messages.find(m => m.role === "tool" && m.toolCallId === "read");
    if (!evidence) return call({ file_path: input }, "read");
    if (!request.tools?.some(t => t.name === "write")) return response("Located one transaction.");
    if (request.messages.some(m => m.role === "tool" && m.toolCallId === "write")) return response("Receipt saved.");
    const id = JSON.stringify(evidence.content).match(/transaction=(T-\d+)/)?.[1];
    return call({ file_path: output, content: id ?? "" }, "write");
  };
  agent.followup(user("Research and write a receipt."));
  await agent.whenIdle();

  const reports = agent.session.snapshotEvents().flatMap(e =>
    e.type === "user/message" && e.data.source.kind === "project-mode-result" ? [e.data.source] : []);
  expect(reports.map(r => r.senderName).sort()).toEqual(["author", "independent", "survey"]);
  const first = (name: string) => adapter.requests.find(r => r.sessionId === reports.find(s => s.senderName === name)!.workerId)!;
  expect(reads).toEqual([first("survey").sessionId]);
  expect(first("survey").tools?.map(t => t.name)).not.toContain("write");
  expect(first("author").tools?.map(t => t.name)).toContain("write");
  expect(JSON.stringify(first("author").messages)).toContain("Located one transaction.");
  expect(JSON.stringify(first("independent").messages)).not.toMatch(/T-492|Located one transaction/);
  expect(JSON.stringify(adapter.requests.filter(r => r.sessionId === agent.id))).not.toContain("T-492");
  expect(await readFile(output, "utf8")).toBe("T-492");
  const child = first("author").sessionId!;
  const surveyId = first("survey").sessionId!;
  const inspect = (id: string, args: object) => ctx.tools.execute({
    agent, name: "moa_observe", callId: ToolCallId(id), arguments: args,
    signal: new AbortController().signal,
  });
  const summary = await inspect("check-fork", { ids: [surveyId, child] });
  const members = JSON.parse(summary.content.find(b => b.type === "text")!.text).children;
  const source = members.find((m: { workerId: string }) => m.workerId === surveyId);
  const author = members.find((m: { workerId: string }) => m.workerId === child);
  expect(author.tools).toMatchObject([{ name: "write" }]);
  const inherited = await inspect("check-inherited", { ids: [child], result_seqs: [source.tools[0].seq] });
  expect(inherited.isError).toBe(true);
});

it("returns created text and committed edit hunks on explicit inspection without rereading the file", async () => {
  const { ctx, agent, adapter, root } = await start();
  await ctx.plugin(await import("@deepseek-ai/dsh-tool-fs"));
  const file = join(root, "receipt.txt");
  let assigned = false;
  adapter.handler = request => {
    if (request.sessionId === agent.id) {
      if (assigned) return response("Done.");
      assigned = true;
      return call({ name: "receipt", access: "read_write", task: "Create and revise the receipt." });
    }
    const count = request.messages.filter(m => m.role === "tool").length;
    if (count === 0) return call({ file_path: file, content: "invoice-472" }, "write");
    if (count === 1) return call({ file_path: file, old_string: "invoice-472", new_string: "invoice-963" }, "edit");
    return response("Revised.");
  };
  agent.followup(user("Prepare the receipt."));
  await agent.whenIdle();
  expect(await readFile(file, "utf8")).toBe("invoice-963");
  await writeFile(file, "unrelated-later-change");
  const observe = async (args: object, id: string) => {
    const result = await ctx.tools.execute({
      agent, name: "moa_observe", callId: ToolCallId(id), arguments: args,
      signal: new AbortController().signal,
    });
    return JSON.parse(result.content.find(b => b.type === "text")!.text).children[0];
  };
  const owner = await observe({}, "index");
  expect(JSON.stringify(owner)).not.toContain("invoice-");
  const seqs = owner.tools.map((tool: { seq: number }) => tool.seq);
  const { results } = await observe({ ids: [owner.workerId], result_seqs: seqs }, "changes");
  expect((await observe({ result_seqs: seqs }, "sole-owner")).results).toEqual(results);
  expect(results).toMatchObject([
    { diffs: [{ oldText: null, newText: "invoice-472" }] },
    { diffs: [{ oldText: "invoice-472", newText: "invoice-963" }] },
  ]);
  expect(JSON.stringify(results)).not.toContain("unrelated-later-change");
});

it("reveals a direct child's committed tool output only for an explicit result sequence", async () => {
  const { ctx, agent, adapter, root } = await start();
  await ctx.plugin(await import("@deepseek-ai/dsh-tool-fs"));
  const file = join(root, "ledger.txt");
  await writeFile(file, "original-amount=482");
  let sent = false;
  adapter.handler = request => {
    if (request.sessionId === agent.id) {
      if (sent) return response("Done.");
      sent = true;
      return call({ tasks: [
        { name: "ledger", role: "Reader", task: "Check the ledger." },
        { name: "other", role: "Reader", task: "Separate question." },
      ] });
    }
    if (JSON.stringify(request.messages).includes("Separate question.")) return response("Ready.");
    if (request.messages.some(m => m.role === "tool")) return response("Amount located.");
    return call({ file_path: file }, "read");
  };
  agent.followup(user("Check the ledger and answer a separate question."));
  await agent.whenIdle();
  const reports = agent.session.snapshotEvents().flatMap(e =>
    e.type === "user/message" && e.data.source.kind === "project-mode-result" ? [e.data.source] : []);
  const ids = [reports.find(r => r.senderName === "ledger")!.workerId];
  const both = reports.map(r => r.workerId);
  expect(both).toHaveLength(2);
  await writeFile(file, "revised-amount=999");

  let n = 0;
  const observe = (args: { ids?: string[]; result_seqs?: number[]; wait?: string }) => ctx.tools.execute({
    agent, name: "moa_observe", callId: ToolCallId(`observe-${++n}`), arguments: args,
    signal: new AbortController().signal,
  });
  const summary = await observe({ ids });
  expect(summary.isError).toBe(false);
  expect(JSON.stringify(summary.content)).not.toContain("original-amount");
  const child = JSON.parse(summary.content.find(b => b.type === "text")!.text).children[0];
  expect(child.tools).toMatchObject([{ name: "read", seq: expect.any(Number), isError: false }]);
  expect(child.tools[0]).not.toHaveProperty("text");
  // A group wait can resolve before delivery, or after the native inbox was consumed.
  expect(agent.inbox.nextStep).toHaveLength(0);
  const group = await observe({ wait: "selected" });
  const view = JSON.parse(group.content.find(b => b.type === "text")!.text);
  expect(view.reason).toBe("done");
  expect(view.children.find((c: { workerId: string }) => c.workerId === ids[0]).tools).toEqual(child.tools);
  expect(JSON.stringify(view)).not.toContain("original-amount");
  const { seq } = child.tools[0];
  const detail = await observe({ ids, result_seqs: [seq] });
  expect(detail.isError).toBe(false);
  const selected = JSON.parse(detail.content.find(b => b.type === "text")!.text).children[0];
  expect(selected).not.toHaveProperty("tools");
  const { results } = selected;
  expect(results).toEqual([{ seq, text: expect.stringContaining("original-amount=482") }]);
  expect(results[0].text).not.toContain("revised-amount");
  expect((await observe({ ids, result_seqs: [0] })).isError).toBe(true);
  for (const invalid of [{}, { ids: both }, { ids: [agent.id] }])
    expect((await observe({ ...invalid, result_seqs: [seq] })).isError).toBe(true);
});

it("sends only the assigned text to a single specialist and returns one native result", async () => {
  const { ctx, agent, adapter, notes } = await start();
  agent.followup(user("旧指令：导出历史记录"));
  await agent.whenIdle();
  await mkdir(dirname(notes), { recursive: true });
  await writeFile(notes, "私有笔记标记");
  const task = { name: "分析员", role: "Reader", task: "核对 inputs/报表.csv 的金额。\n只读检查。" };
  let invoked = false;
  adapter.handler = request => {
    if (request.sessionId !== agent.id) return response("报表核对完成");
    if (invoked) return response("已收到");
    invoked = true;
    return call({ tasks: [task] });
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
  const receipt = agent.session.snapshotEvents().find(e => e.type === "tool/result")?.data.message.content[0];
  expect(receipt?.type === "text" && JSON.parse(receipt.text)).toMatchObject([{ accepted: true, workerId: worker.sessionId }]);
  const roster = await ctx.projectMode.controlForAgent(agent, { action: "list" }, "list", new AbortController().signal);
  expect(roster).toMatchObject([{ workerId: worker.sessionId, name: task.name, role: task.role }]);
  const assignment = worker.messages.flatMap(m => m.content).find(b => b.type === "text" && b.text.startsWith("Agent ID:"));
  expect(assignment?.type === "text" && assignment.text).toContain("Role: Reader\n");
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
  ["missing tasks", {}],
  ["missing access", { name: "reader", task: "Read the report." }],
  ["legacy owner without tasks", { owner: "分析员" }],
  ["empty batch", { tasks: [] }],
  ["empty assignment", { tasks: [{ name: "reader", role: "Reader", task: "" }] }],
  ["missing role", { tasks: [{ name: "reader", task: "Read the report." }] }],
  ["conflicting access", { tasks: [{ name: "check", task: "Check the report.", access: "read_only", role: "Executor" }] }],
  ["unknown access", { tasks: [{ name: "check", task: "Check the report.", access: "all" }] }],
  ["a nonmember source later in a batch", { tasks: [
    { name: "first", role: "Reader", task: "Inspect the ledger." },
    { name: "second", role: "Executor", task: "Save the result.", source: "outside-project" },
  ] }],
  ["unrecognized assignment fields instead of silently dropping limits", {
    tasks: [{ name: "author", role: "Executor", task: "Check the patch", constraints: "Read only" }],
  }],
] as const)("rejects %s before native admission", async (_, args) => {
  const { ctx, agent, adapter } = await start();
  adapter.handler = request => {
    if (request.sessionId !== agent.id) return response("unexpected worker");
    if (request.messages.some(m => m.role === "tool" && m.toolCallId === "moa_dispatch")) return response("retry later");
    return call(args);
  };
  agent.followup(user("处理报表"));
  await agent.whenIdle();
  const result = adapter.requests.at(-1)?.messages.findLast(m => m.role === "tool");
  expect(result).toMatchObject({ toolCallId: "moa_dispatch", isError: true });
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
    if (step === 2) return call({ tasks: [{ name: "reader", role: "Reader", task: clarification }] });
    return response("已收到");
  };
  agent.followup(user("更新报表并写入原文件。"));
  await agent.whenIdle();
  const results = adapter.requests.at(-1)?.messages.filter(m => m.role === "tool");
  expect(results).toMatchObject([
    { toolCallId: name, content: [{ type: "text", text: clarification }] },
    { toolCallId: "moa_dispatch", isError: false },
  ]);
  expect(await ctx.subagents.listChildren(agent.id)).toHaveLength(1);
  const worker = adapter.requests.find(r => r.sessionId !== agent.id)!;
  expect(JSON.stringify(worker.messages)).toContain(clarification);
  expect(JSON.stringify(worker.messages)).not.toContain("更新报表并写入原文件");
});
