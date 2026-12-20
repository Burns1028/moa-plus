import { expect, it, onTestFinished } from "vitest";
import { dirname, join } from "node:path";
import { mkdir, writeFile } from "node:fs/promises";
import { AttachmentId } from "@deepseek-ai/dsh-attachment";
import { createUserMessage, type StreamChunk } from "@deepseek-ai/dsh-llm";
import { SessionId } from "@deepseek-ai/dsh-session";
import { defineTool } from "@deepseek-ai/dsh-tools";
import { fixture, response } from "./fixture.ts";

const user = (text: string) => createUserMessage({ source: { kind: "user" }, content: [{ type: "text", text }] });
const owner = { owner: "分析员" };

function call(args: object, name = "moa_dispatch"): StreamChunk[] {
  const block = { type: "tool-call" as const, id: name, name, arguments: JSON.stringify(args) };
  return [
    { type: "block-start", index: 0, blockType: "tool-call" },
    { type: "tool-call-delta", index: 0, id: name, name, argumentsDelta: block.arguments },
    { type: "block-end", index: 0, block },
    { type: "finish", reason: { kind: "tool-calls" } },
  ];
}

async function start() {
  const f = await fixture();
  onTestFinished(() => f.dispose());
  const { agent } = await f.ctx.agents.create({
    sessionId: SessionId("dispatch-owner"), meta: { cwd: f.root },
    agentOptions: { provider: "test", model: "test" },
  });
  const mode = await f.ctx.projectMode.setEnabled(agent.id, true, 0, "enable");
  return { ...f, agent, notes: join(f.root, ".moa", "sessions", mode.projectId!, "notes.md") };
}

it("offers parallel assignments for one answer and consumes both specialists' reports", async () => {
  const { ctx, agent, adapter } = await start();
  ctx.tools.register(defineTool({
    name: "pwsh", description: "Diagnostic command", parameters: {},
    output: { schema: { type: "string" }, render: (_, text: string) => [{ type: "text", text }] },
    execute: async () => "ok",
  }));
  const tasks = [
    { name: "trace", role: "Investigator", task: "Trace the payment status in the ledger." },
    { name: "check", role: "Critic", task: "Check the duplicate charge claim against the ledger." },
  ];
  let dispatched = false;
  adapter.handler = request => {
    if (request.sessionId !== agent.id) {
      const input = JSON.stringify(request.messages);
      return response(input.includes(tasks[0]!.task) ? "settled once" : "same transaction ID");
    }
    if (dispatched) return response("One payment was settled.");
    dispatched = true;
    return call({ tasks });
  };
  agent.followup(user("Explain the disputed payment in one answer."));
  await agent.whenIdle();
  const events = agent.session.snapshotEvents();
  expect(events.filter(e => e.type === "turn/start")).toHaveLength(1);
  expect(events.filter(e => e.type === "user/message" && e.data.source.kind === "project-mode-result")).toHaveLength(2);

  const parent = adapter.requests.filter(r => r.sessionId === agent.id);
  const dispatch = parent[0]!.tools!.find(t => t.name === "moa_dispatch")!;
  expect(dispatch.description).toContain("in parallel with tasks");
  expect(JSON.stringify(parent[0]!.messages)).toContain("independent question");
  for (const request of parent) {
    expect(request.tools?.map(t => t.name)).not.toContain("pwsh");
    expect(request.tools).toEqual(parent[0]!.tools);
  }
  const roster = await ctx.projectMode.controlForAgent(agent, { action: "list" }, "list", new AbortController().signal);
  expect(roster).toHaveLength(2);
  for (const { name, role, task } of tasks) {
    const worker = adapter.requests.find(r => r.sessionId !== agent.id && JSON.stringify(r.messages).includes(task));
    expect(worker).toBeDefined();
    expect(worker!.tools!.some(t => t.name === "pwsh")).toBe(false);
    const identity = worker!.messages.flatMap(m => m.content).find(b => b.type === "text" && b.text.startsWith("Agent ID:"));
    expect(identity?.type === "text" && identity.text.split("\n\n")[0]).toContain(`Role: ${role}\n`);
    expect(roster).toContainEqual(expect.objectContaining({ name, role, workerId: worker!.sessionId }));
  }
  const received = JSON.stringify(parent.slice(1).map(r => r.messages));
  expect(received).toContain("settled once");
  expect(received).toContain("same transaction ID");
});

it("forwards only this turn's human text to one Executor and returns one native result", async () => {
  const { ctx, agent, adapter, notes } = await start();
  agent.followup(user("旧指令：导出历史记录"));
  await agent.whenIdle();
  await mkdir(dirname(notes), { recursive: true });
  await writeFile(notes, "私有笔记标记");
  const task = "核对 inputs/报表.csv 的金额。\n保留原始数据，写入 outputs/结果.json。";
  let invoked = false;
  adapter.handler = request => {
    if (request.sessionId !== agent.id) return response("报表核对完成");
    if (invoked) return response("已收到");
    invoked = true;
    return call(owner);
  };
  agent.followup(user(task));
  const results = () => agent.session.snapshotEvents().filter(e =>
    e.type === "user/message" && e.data.source.kind === "project-mode-result");
  await agent.whenIdle();
  expect(results()).toHaveLength(1);
  expect(results()).toMatchObject([{ data: { source: { senderName: owner.owner } } }]);
  expect(JSON.stringify(results())).toContain("报表核对完成");
  expect(await ctx.subagents.listChildren(agent.id)).toHaveLength(1);
  const workers = adapter.requests.filter(r => r.sessionId !== agent.id);
  expect(workers).toHaveLength(1);
  const worker = workers[0]!;
  const roster = await ctx.projectMode.controlForAgent(agent, { action: "list" }, "list", new AbortController().signal);
  expect(roster).toMatchObject([{ workerId: worker.sessionId, name: owner.owner, role: "Executor" }]);
  const assignment = worker.messages.flatMap(m => m.content).find(b => b.type === "text" && b.text.startsWith("Agent ID:"));
  expect(assignment?.type === "text" && assignment.text).toContain("Role: Executor\n");
  expect(assignment?.type === "text" && assignment.text.slice(assignment.text.indexOf("\n\n") + 2)).toBe(task);
  expect(JSON.stringify(adapter.requests.filter(r => r.sessionId === agent.id))).not.toContain("私有笔记标记");
  expect(JSON.stringify(worker.messages)).not.toMatch(/旧指令|私有笔记标记/);
});

it.each(["both", "neither", "correction", "attachment"])("rejects %s before native admission", async scenario => {
  const { ctx, agent, adapter } = await start();
  const args = scenario === "both" ? { ...owner, tasks: [{ name: "writer", task: "write", role: "Executor" }] }
    : scenario === "neither" ? {} : owner;
  let step = 0;
  adapter.handler = request => {
    if (request.sessionId !== agent.id) return response("unexpected worker");
    if (scenario === "correction" && step++ === 0) {
      agent.steer(user("更正：只读"));
      return call({}, "working_directory");
    }
    if (request.messages.some(m => m.role === "tool" && m.toolCallId === "moa_dispatch")) return response("retry later");
    return call(args);
  };
  agent.followup(scenario === "attachment" ? createUserMessage({
    source: { kind: "user" }, content: [
      { type: "text", text: "按附件处理" },
      { type: "file", attachment: { attachmentId: AttachmentId("f".repeat(64)), name: "表.csv", bytes: 17 } },
    ],
  }) : user("处理报表"));
  await agent.whenIdle();
  if (scenario === "correction") {
    const inputs = agent.session.snapshotEvents().filter(e => e.type === "user/message" && e.data.source.kind === "user");
    expect(inputs).toHaveLength(2);
  }
  const result = adapter.requests.at(-1)?.messages.findLast(m => m.role === "tool");
  expect(result).toMatchObject({ isError: true });
  expect(JSON.stringify(result?.content)).toContain(scenario === "both" || scenario === "neither"
    ? "moa/choose-owner-or-tasks" : "moa/explicit-task-required");
  expect(await ctx.subagents.listChildren(agent.id)).toEqual([]);
});

it.each(["ask_user_question", "ask_user"])("requires explicit tasks after a %s answer changes the assignment", async name => {
  const { ctx, agent, adapter } = await start();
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
    if (request.sessionId !== agent.id) return response("unexpected worker");
    if (++step === 1) return call({ question: "允许覆盖原文件吗？" }, name);
    if (step === 2) return call(owner);
    return response("改用显式任务");
  };
  agent.followup(user("更新报表并写入原文件。"));
  await agent.whenIdle();
  const results = adapter.requests.at(-1)?.messages.filter(m => m.role === "tool");
  expect(results).toMatchObject([
    { toolCallId: name, content: [{ type: "text", text: clarification }] },
    { toolCallId: "moa_dispatch", isError: true },
  ]);
  expect(JSON.stringify(results?.[1]?.content)).toContain("moa/explicit-task-required");
  expect(await ctx.subagents.listChildren(agent.id)).toEqual([]);
});
