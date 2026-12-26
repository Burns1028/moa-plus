import { expect, it, describe } from "vitest";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { SessionId } from "@deepseek-ai/dsh-session";
import {
  createUserMessage,
  ReasoningEffortId,
  type GenerateOptions,
  type StreamChunk,
} from "@deepseek-ai/dsh-llm";
import { defineTool } from "@deepseek-ai/dsh-tools";
import { fixture, response } from "./fixture.ts";
import type { MoAAgents } from "../../packages/project-mode/src/host/moa/agents.ts";

const user = (text: string) =>
  createUserMessage({
    source: { kind: "user" },
    content: [{ type: "text", text }],
  });

function call(name: string, args: object = {}, id = "call"): StreamChunk[] {
  const argumentsValue = JSON.stringify(args);
  return [
    { type: "block-start", index: 0, blockType: "tool-call" },
    {
      type: "block-end",
      index: 0,
      block: { type: "tool-call", id, name, arguments: argumentsValue },
    },
    { type: "finish", reason: { kind: "tool-calls" } },
  ];
}

function registerStubTools(f: Awaited<ReturnType<typeof fixture>>) {
  const names = [
    "pwsh",
    "edit",
    "write",
    "read",
    "glob",
    "grep",
    "read_image",
    "web_search",
    "web_fetch",
    "ask_user_question",
  ];
  for (const name of names) {
    f.ctx.tools.register(
      defineTool({
        name,
        description: `Stub ${name}`,
        parameters: {},
        output: {
          schema: { type: "string" },
          render: (_a, v: string) => [{ type: "text", text: v }],
        },
        execute: async () => `ok:${name}`,
      }),
    );
  }
}

describe("MoA+ coordination", () => {
  const coordinationTools = [
    "moa_branch", "moa_dispatch", "moa_message", "moa_observe", "moa_send_user_message", "moa_stop",
  ];
  const investigations = [
    { name: "trace", role: "Reader", task: "Trace the failure." },
    { name: "check", role: "Reader", task: "Check the outage claim." },
  ];

  it.each(["inline", "offload"])("keeps role tools stable through delivery of %s reports", async scenario => {
    const f = await fixture(undefined, { workerReportInlineMaxChars: 1200 });
    try {
      registerStubTools(f);
      const { agent } = await f.ctx.agents.create({
        sessionId: SessionId("synthesis"), meta: { cwd: f.root },
        agentOptions: { provider: "test", model: "test" },
      });
      await f.ctx.projectMode.setEnabled(agent.id, true, 0, "enable");
      const root: string[][] = [], workers: string[][] = [];
      const canRun: boolean[] = [];
      const answer = "服务正常 🟢";
      const report = scenario === "offload" ? "a".repeat(1500) + "middle evidence" + "b".repeat(1500) : "Source checked.";
      let nextTask = false;
      f.adapter.handler = req => {
        const names = (req.tools ?? []).map(t => t.name);
        if (req.sessionId !== agent.id) {
          workers.push(names);
          return response(report);
        }
        root.push(names);
        canRun.push(!!f.ctx.tools.get("pwsh", agent));
        if (nextTask) return response("OK");
        if (root.length === 1) return call("moa_dispatch", { tasks: investigations });
        if (root.length === 2) return call("moa_observe", { wait: "all", timeout_ms: 5000 });
        if (root.length === 3 && scenario === "offload")
          return call("moa_observe", { history_offset: 0, history_limit: 1, wait: "all", timeout_ms: 5000 }, "full-report");
        return response(answer);
      };
      agent.followup(user("Investigate and check the outage, then summarize."));
      await agent.whenIdle();
      expect(root.length).toBeGreaterThanOrEqual(scenario === "offload" ? 4 : 3);
      const events = agent.session.snapshotEvents();
      expect(events.findLast(e => e.type === "turn/end")?.data.reason.kind).toBe("completed");
      expect(events.findLast(e => e.type === "assistant/message")?.data.message.content)
        .toMatchObject([{ type: "text", text: answer }]);
      if (scenario === "offload") {
        const previews = events.filter(e => e.type === "user/message" && e.data.source.kind === "project-mode-result");
        expect(JSON.stringify(previews)).toContain("full report saved to:");
        expect(JSON.stringify(previews)).not.toContain("middle evidence");
        const full = events.find(e => e.type === "tool/result" && e.data.message.toolCallId === "full-report");
        expect(JSON.stringify(full)).toContain(report);
      }
      expect(workers).toHaveLength(2);
      for (const names of workers) {
        expect(names).toEqual(expect.arrayContaining(["read", "glob", "grep"]));
        expect(names).not.toContain("pwsh");
        expect(names).not.toContain("bash");
      }
      expect(f.ctx.tools.get("pwsh", agent)).toBeUndefined();
      const beforeFollowup = root.length;
      nextTask = true;
      agent.followup(user("New task"));
      await agent.whenIdle();
      expect(root.length).toBeGreaterThan(beforeFollowup);
      expect(root[0]).toEqual(expect.arrayContaining(coordinationTools));
      for (const tool of ["bash", "pwsh", "glob", "read", "grep", "web_fetch", "web_search", "read_image", "edit", "write"])
        expect(root[0]).not.toContain(tool);
      for (const names of root) expect(names).toEqual(root[0]);
      expect(canRun).not.toContain(true);
    } finally { await f.dispose(); }
  });

  it.each(["read", "write"] as const)("delivers the result of a delegated %s in the original turn", async action => {
    const f = await fixture();
    try {
      const path = join(f.root, "sample.txt");
      await writeFile(path, "original");
      const expected = action === "read" ? "original" : "updated";
      f.ctx.tools.register(defineTool({
        name: action,
        description: "Access sample.txt",
        parameters: {},
        output: {
          schema: { type: "string" },
          render: (_, value: string) => [{ type: "text", text: value }],
        },
        async execute() {
          if (action === "write") await writeFile(path, "updated");
          return readFile(path, "utf8");
        },
      }));
      const created: SessionId[] = [];
      f.ctx.on("agent/created", ({ agent }) => { created.push(agent.id); });
      const { agent } = await f.ctx.agents.create({
        sessionId: SessionId("delegate-" + action),
        meta: { cwd: f.root },
        agentOptions: { provider: "test", model: "test" },
      });
      await f.ctx.projectMode.setEnabled(agent.id, true, 0, "enable");
      let steps = 0;
      f.adapter.handler = req => {
        if (req.sessionId !== agent.id) {
          const result = req.messages.findLast(m => m.role === "tool");
          if (!result) return call(action);
          const block = result.content[0];
          return response(block?.type === "text" ? block.text : "missing tool result");
        }
        if (++steps === 1) return call("moa_dispatch", {
          tasks: [{ name: "owner", role: "Executor", task: action + " sample.txt" }],
        });
        if (steps === 2) return call("moa_observe", { wait: "all", timeout_ms: 5000 });
        const report = req.messages.find(m => m.source.kind === "project-mode-result");
        return response(report?.content.some(b => b.type === "text" && b.text === expected)
          ? expected : "missing report");
      };
      agent.followup(user(action + " sample.txt"));
      await agent.whenIdle();

      const events = agent.session.snapshotEvents();
      expect(events.filter(e => e.type === "turn/end")).toMatchObject([{ data: { reason: { kind: "completed" } } }]);
      expect(events.findLast(e => e.type === "assistant/message")?.data.message.content)
        .toMatchObject([{ type: "text", text: expected }]);
      expect(events.filter(e => e.type === "tool/call").map(e => e.data.name)).toEqual(["moa_dispatch", "moa_observe"]);
      expect(created).toHaveLength(2);
      expect(created[0]).toBe(agent.id);
      expect(f.adapter.requests.filter(r => r.sessionId !== agent.id).map(r => r.sessionId))
        .toEqual([created[1], created[1]]);
      expect(await readFile(path, "utf8")).toBe(expected);
    } finally { await f.dispose(); }
  });

  it("retains direct execution across delegation and steering when explicitly enabled", async () => {
    const f = await fixture(undefined, { thinCoordinator: false });
    try {
      registerStubTools(f);
      const { agent } = await f.ctx.agents.create({
        sessionId: SessionId("direct-execution"), meta: { cwd: f.root },
        agentOptions: { provider: "test", model: "test" },
      });
      await f.ctx.projectMode.setEnabled(agent.id, true, 0, "enable");
      const root: string[][] = [];
      f.adapter.handler = req => {
        if (req.sessionId !== agent.id) return response("Checked.");
        root.push((req.tools ?? []).map(t => t.name));
        if (root.length === 1) return call("moa_dispatch", { tasks: investigations });
        if (root.length === 2) {
          agent.steer(user("Now run the tests."));
          return call("moa_observe", { wait: "all", timeout_ms: 5000 });
        }
        if (root.length === 3) return call("pwsh", {}, "run-tests");
        return response("Done.");
      };
      agent.followup(user("Check this."));
      await agent.whenIdle();
      expect(root.length).toBeGreaterThanOrEqual(4);
      expect(root[0]).toEqual(expect.arrayContaining(["moa_dispatch", "read", "pwsh", "edit"]));
      for (const names of root) expect(names).toEqual(root[0]);
      const events = agent.session.snapshotEvents();
      expect(events.filter(e => e.type === "turn/start")).toHaveLength(1);
      expect(events.find(e => e.type === "tool/result" && e.data.message.toolCallId === "run-tests"))
        .toMatchObject({ data: { message: { isError: false, content: [{ type: "text", text: "ok:pwsh" }] } } });
    } finally { await f.dispose(); }
  });

  it("enforces Thin Coordinator capability boundary while giving Workers full role tools", async () => {
    const f = await fixture(undefined, { thinCoordinator: true });
    try {
      registerStubTools(f);
      const { agent } = await f.ctx.agents.create({
        sessionId: SessionId("thin-coord"),
        meta: { cwd: f.root },
        agentOptions: { provider: "test", model: "test" },
      });
      expect(f.ctx.tools.get("moa_send_user_message", agent)).toBeUndefined();
      await f.ctx.projectMode.setEnabled(agent.id, true, 0, "enable");

      let coordTools: string[] = [];
      let investigatorTools: string[] = [];
      let executorTools: string[] = [];
      let criticTools: string[] = [];

      const controls: MoAAgents = (f.ctx.projectMode as any).moa;
      const seenWorkers = new Map<string, string[]>();

      f.adapter.handler = (req: GenerateOptions) => {
        const names = (req.tools ?? []).map((t) => t.name);
        if (req.sessionId === agent.id) {
          coordTools = names;
          return response("Coordinated cleanly.");
        }
        seenWorkers.set(String(req.sessionId), names);
        return response("Worker report complete.");
      };

      agent.followup(user("Hello"));
      await agent.whenIdle();

      for (const forbidden of [
        "pwsh",
        "bash",
        "edit",
        "write",
        "read",
        "glob",
        "grep",
        "read_image",
        "web_search",
        "web_fetch",
      ]) {
        expect(coordTools).not.toContain(forbidden);
      }
      expect(coordTools).toContain("ask_user_question");
      const moaTools = (names: string[]) => names.filter(t => t.startsWith("moa_")).sort();
      expect(moaTools(coordTools)).toEqual(coordinationTools);

      const receipts = await controls.dispatch(
        agent,
        [
          {
            name: "inv",
            task: "Investigate root cause without modifying files.",
            role: "Investigator",
          },
          {
            name: "exe",
            task: "Implement fix",
            role: "Executor",
            nested: true,
          },
          {
            name: "cri",
            task: "Check the evidence",
            role: "Critic",
          },
        ],
        "role-capability-check",
        new AbortController().signal,
      );
      expect(receipts).toHaveLength(3);
      for (const r of receipts) {
        await f.ctx.agents.get(r.workerId)?.whenIdle();
      }
      await agent.whenIdle();

      investigatorTools = seenWorkers.get(receipts[0]!.workerId) ?? [];
      executorTools = seenWorkers.get(receipts[1]!.workerId) ?? [];
      criticTools = seenWorkers.get(receipts[2]!.workerId) ?? [];

      expect(investigatorTools).toContain("web_search");
      for (const tools of [investigatorTools, criticTools]) {
        expect(tools).toEqual(expect.arrayContaining(["read", "grep", "glob", "read_image"]));
        for (const tool of ["pwsh", "bash", "write", "edit"])
          expect(tools).not.toContain(tool);
        expect(moaTools(tools)).toEqual(["moa_message"]);
      }

      expect(executorTools).toEqual(
        expect.arrayContaining(["pwsh", "write", "edit", "read", "glob"]),
      );
      expect(moaTools(executorTools)).toEqual([
        "moa_branch", "moa_dispatch", "moa_message", "moa_observe", "moa_stop",
      ]);
    } finally {
      await f.dispose();
    }
  });

  it.each([
    { text: "  第二份样本也复现了问题。  ", isError: false },
    { text: "   ", isError: true },
  ])("settles a Coordinator update within the existing human turn (isError=$isError)", async ({ text, isError }) => {
    const f = await fixture();
    try {
      const { agent } = await f.ctx.agents.create({
        sessionId: SessionId("coordinator-update"),
        meta: { cwd: f.root },
        agentOptions: { provider: "test", model: "test" },
      });
      await f.ctx.projectMode.setEnabled(agent.id, true, 0, "enable");
      f.adapter.handler = () => f.adapter.requests.length === 1
        ? call("moa_send_user_message", { text }, "update")
        : response("Final answer");
      agent.followup(user("Check the sample"));
      await agent.whenIdle();

      expect(f.adapter.requests).toHaveLength(2);
      const events = agent.session.snapshotEvents();
      expect(events.filter(e => e.type === "turn/start")).toHaveLength(1);
      const inputs = events.filter(e => e.type === "user/message")
        .map(e => e.data.source.kind)
        .filter(kind => kind !== "runtime-context");
      expect(inputs).toEqual(["user"]);
      const results = events.filter(e => e.type === "tool/result").map(e => e.data);
      expect(results).toMatchObject([{ message: { toolCallId: "update", isError } }]);
      if (isError) expect(results[0].meta).toBeUndefined();
      else {
        expect(results[0].meta).toEqual({ moaUserMessage: text.trim() });
        expect(results[0].message.content).toEqual([{ type: "text", text: "Sent." }]);
      }
      expect(events.findLast(e => e.type === "assistant/message")?.data.message.content)
        .toMatchObject([{ type: "text", text: "Final answer" }]);
    } finally {
      await f.dispose();
    }
  });

  it("defaults to the shared directory and rejects an isolated assignment without Git", async () => {
    const f = await fixture();
    try {
      const { agent } = await f.ctx.agents.create({
        sessionId: SessionId("non-git-shared"),
        meta: { cwd: f.root },
        agentOptions: { provider: "test", model: "test" },
      });
      await f.ctx.projectMode.setEnabled(agent.id, true, 0, "enable");
      const controls: MoAAgents = (f.ctx.projectMode as any).moa;

      const [receipt] = await controls.dispatch(
        agent,
        [{ name: "exec-shared", task: "Do work", role: "Executor" }],
        "shared-non-git",
        new AbortController().signal,
      );
      expect(receipt.accepted).toBe(true);
      expect(controls.descriptor(receipt.workerId)?.workspace?.mode).toBe(
        "shared",
      );
      await f.ctx.agents.get(receipt.workerId)?.whenIdle();
      await agent.whenIdle();

      await expect(
        controls.dispatch(
          agent,
          [
            {
              name: "exec-strict",
              task: "Need git",
              role: "Executor",
              workspace: "isolated",
            },
          ],
          "strict-non-git",
          new AbortController().signal,
        ),
      ).rejects.toThrow("project-mode/isolated-requires-git-repository-with-commit");
    } finally {
      await f.dispose();
    }
  });

  it("uses the caller's native effort for new work, including provider-specific levels", async () => {
    const f = await fixture();
    try {
      const effort = ReasoningEffortId("extended");
      f.adapter.resolveModel = async (provider, model) => ({
        provider, id: model, name: model,
        reasoning: { efforts: [{ id: effort, name: "Extended" }] },
      });
      const { agent } = await f.ctx.agents.create({
        sessionId: SessionId("inherit-effort"), meta: { cwd: f.root },
        agentOptions: { provider: "test", model: "base-model", reasoningEffort: effort },
      });
      await f.ctx.projectMode.setEnabled(agent.id, true, 0, "enable");
      let sent = false;
      f.adapter.handler = req => {
        if (req.sessionId !== agent.id || sent) return response("Done.");
        sent = true;
        return call("moa_dispatch", { name: "Read", task: "Read the record.", access: "read_only" });
      };
      agent.followup(user("Check the record."));
      await agent.whenIdle();
      const [parent] = f.adapter.requests;
      for (const name of ["moa_dispatch", "moa_branch"]) {
        const fields = parent!.tools!.find(tool => tool.name === name)!.parameters.properties;
        expect(fields).not.toHaveProperty("effort");
      }
      const worker = f.adapter.requests.find(req => req.sessionId !== agent.id);
      expect(worker?.reasoningEffort).toBe(effort);
    } finally {
      await f.dispose();
    }
  });

  it("routes heterogeneous reasoning effort and optional model overrides to Workers", async () => {
    const f = await fixture();
    try {
      f.adapter.resolveModel = async (provider: string, model: string) =>
        ({
          provider,
          id: model,
          name: model,
          reasoning: {
            efforts: [
              { id: "low" as any, name: "Low" },
              { id: "medium" as any, name: "Medium" },
              { id: "high" as any, name: "High" },
            ],
          },
        }) as any;
      const { agent } = await f.ctx.agents.create({
        sessionId: SessionId("effort-router"),
        meta: { cwd: f.root },
        agentOptions: { provider: "test", model: "base-model" },
      });
      await f.ctx.projectMode.setEnabled(agent.id, true, 0, "enable");

      const captured = new Map<string, GenerateOptions>();
      f.adapter.handler = (req) => {
        captured.set(String(req.sessionId), req);
        return response("done");
      };

      const controls: MoAAgents = (f.ctx.projectMode as any).moa;
      const [fast, deep] = await controls.dispatch(
        agent,
        [
          {
            name: "fast-scout",
            task: "Quick lookup",
            role: "Investigator",
            effort: "low",
          },
          {
            name: "deep-critic",
            task: "Deep critique",
            role: "Critic",
            effort: "high",
            model: "critic-model",
          },
        ],
        "hetero-routing",
        new AbortController().signal,
      );
      await Promise.all([
        f.ctx.agents.get(fast!.workerId)?.whenIdle(),
        f.ctx.agents.get(deep!.workerId)?.whenIdle(),
      ]);
      const snap = await f.ctx.projectMode.snapshot(agent.id);
      await agent.whenIdle();

      expect({
        fastEffort: captured.get(fast!.workerId)?.reasoningEffort,
        fastModel: captured.get(fast!.workerId)?.model,
        deepEffort: captured.get(deep!.workerId)?.reasoningEffort,
        deepModel: captured.get(deep!.workerId)?.model,
        keys: [...captured.keys()],
      }).toEqual({
        fastEffort: "low",
        fastModel: "base-model",
        deepEffort: "high",
        deepModel: "critic-model",
        keys: expect.arrayContaining([fast!.workerId, deep!.workerId]),
      });
      // WorkerView exposes role, workspaceMode, effort, and model for the UI
      const fastView = snap?.workers.find((w) => w.workerId === fast!.workerId);
      const deepView = snap?.workers.find((w) => w.workerId === deep!.workerId);
      expect(fastView).toMatchObject({
        role: "Investigator",
        workspaceMode: "shared",
        effort: "low",
      });
      expect(deepView).toMatchObject({
        role: "Critic",
        workspaceMode: "shared",
        effort: "high",
        model: "critic-model",
      });
    } finally {
      await f.dispose();
    }
  });

  it("offloads oversized Worker reports to disk and delivers a bounded pointer to Coordinator", async () => {
    const f = await fixture(undefined, { workerReportInlineMaxChars: 500 });
    try {
      const { agent } = await f.ctx.agents.create({
        sessionId: SessionId("pointer-over-payload"),
        meta: { cwd: f.root },
        agentOptions: { provider: "test", model: "test" },
      });
      await f.ctx.projectMode.setEnabled(agent.id, true, 0, "enable");

      const hugeLog = `HEAD_MARKER\n${"noisy diagnostic log line 1234567890\n".repeat(120)}TAIL_MARKER`;
      let workerId: string | undefined;
      f.adapter.handler = (req) => {
        if (req.sessionId !== agent.id) return response(hugeLog);
        return response("Synthesized from bounded pointer.");
      };

      const controls: MoAAgents = (f.ctx.projectMode as any).moa;
      const [receipt] = await controls.dispatch(
        agent,
        [{ name: "noisy-inv", task: "Collect logs", role: "Investigator" }],
        "offload-test",
        new AbortController().signal,
      );
      workerId = receipt.workerId;
      await f.ctx.agents.get(receipt.workerId)?.whenIdle();
      await f.ctx.projectMode.snapshot(agent.id);
      await agent.whenIdle();

      const relay = agent.session
        .snapshotEvents()
        .find(
          (e) =>
            e.type === "user/message" &&
            e.data.source.kind === "project-mode-result",
        );
      expect(relay).toBeDefined();
      const deliveredText = relay!.data.content
        .filter((b) => b.type === "text")
        .map((b) => b.text)
        .join("\n");
      expect(deliveredText.length).toBeLessThan(hugeLog.length);
      expect(deliveredText).toContain("HEAD_MARKER");
      expect(deliveredText).toContain("TAIL_MARKER");
      expect(deliveredText).toContain("full report saved to:");
      expect(deliveredText).toContain(`${hugeLog.length - 450} chars omitted`);

      const match = deliveredText.match(/full report saved to: ([^\]]+)/);
      expect(match?.[1]).toBeTruthy();
      const reportPath = match![1]!.trim();
      const onDisk = await readFile(reportPath, "utf8");
      expect(onDisk).toBe(hugeLog);
      expect(workerId).toBeTruthy();
      // Offloaded report is surfaced as a clickable artifact in the Worker timeline
      const timelineIter = f.ctx.projectMode.timeline(
        agent.id,
        receipt.workerId,
        10,
        new AbortController().signal,
      );
      const firstPage = (await timelineIter[Symbol.asyncIterator]().next()).value;
      expect(firstPage?.turns.at(-1)?.artifacts).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ path: reportPath, kind: "presented" }),
        ]),
      );
    } finally {
      await f.dispose();
    }
  });

  it("keeps concurrent Executors in the shared project directory even in a Git repository", async () => {
    const f = await fixture();
    const { execFileSync } = await import("node:child_process");
    try {
      execFileSync("git", ["init", "-q"], { cwd: f.root });
      execFileSync("git", ["config", "user.name", "Test"], { cwd: f.root });
      execFileSync("git", ["config", "user.email", "test@local"], { cwd: f.root });
      await writeFile(join(f.root, "app.txt"), "initial\n");
      execFileSync("git", ["add", "app.txt"], { cwd: f.root });
      execFileSync("git", ["commit", "-q", "-m", "init"], { cwd: f.root });

      const { agent } = await f.ctx.agents.create({
        sessionId: SessionId("smart-worktree"),
        meta: { cwd: f.root },
        agentOptions: { provider: "test", model: "test" },
      });
      await f.ctx.projectMode.setEnabled(agent.id, true, 0, "enable");
      f.adapter.handler = () => response("done");

      const controls: MoAAgents = (f.ctx.projectMode as any).moa;
      const [solo] = await controls.dispatch(
        agent,
        [{ name: "solo-exec", task: "Single edit", role: "Executor" }],
        "solo-shared",
        new AbortController().signal,
      );
      await f.ctx.agents.get(solo!.workerId)?.whenIdle();
      expect(controls.descriptor(solo!.workerId)?.workspace?.mode).toBe("shared");

      const [execA, execB] = await controls.dispatch(
        agent,
        [
          { name: "exec-a", task: "Branch A", role: "Executor" },
          { name: "exec-b", task: "Branch B", role: "Executor" },
        ],
        "parallel-shared",
        new AbortController().signal,
      );
      await Promise.all([
        f.ctx.agents.get(execA!.workerId)?.whenIdle(),
        f.ctx.agents.get(execB!.workerId)?.whenIdle(),
      ]);
      const snap = await f.ctx.projectMode.snapshot(agent.id);
      for (const receipt of [execA, execB]) {
        expect(snap?.workers.find(w => w.workerId === receipt.workerId)?.workspaceMode).toBe("shared");
      }
    } finally {
      await f.dispose();
    }
  });

  it("supports mid-conversation escalation from an ordinary session to MoA+ while idle", async () => {
    const f = await fixture();
    try {
      const { agent } = await f.ctx.agents.create({
        sessionId: SessionId("mid-chat-escalate"),
        meta: { cwd: f.root },
        agentOptions: { provider: "test", model: "test" },
      });
      f.adapter.handler = (req) => {
        if (String(req.sessionId) === agent.id) return response("Ordinary turn 1 done.");
        return response("Escalated worker finding.");
      };
      // Turn 1 as an ordinary single Agent
      agent.followup(user("Hello in ordinary mode"));
      await agent.whenIdle();
      expect(f.ctx.projectMode.mode(agent.id)).toMatchObject({
        role: "ordinary",
        enabled: false,
        canToggle: true,
      });

      const upgraded = await f.ctx.projectMode.setEnabled(
        agent.id,
        true,
        0,
        "escalate-mid-chat",
      );
      expect(upgraded).toMatchObject({
        role: "coordinator",
        enabled: true,
        modeLocked: true,
      });
      expect(f.ctx.tools.get("moa_dispatch", agent)).toBeDefined();
      expect(f.ctx.tools.get("moa_send_user_message", agent)).toBeDefined();
      agent.followup(user("Continue in MoA+"));
      await agent.whenIdle();
      expect(f.adapter.requests.at(-1)?.tools?.map(t => t.name).filter(name => name.startsWith("moa_")).sort()).toEqual(coordinationTools);
    } finally {
      await f.dispose();
    }
  });

  it("preserves already-completed Worker outcomes when the Coordinator turn is later aborted", async () => {
    const f = await fixture();
    try {
      const { agent } = await f.ctx.agents.create({
        sessionId: SessionId("preserve-completed-on-abort"),
        meta: { cwd: f.root },
        agentOptions: { provider: "test", model: "test" },
      });
      await f.ctx.projectMode.setEnabled(agent.id, true, 0, "enable");

      let coordStep = 0;
      const holdSecondStep = Promise.withResolvers<void>();
      const enteredSecondStep = Promise.withResolvers<void>();
      f.adapter.handler = async (req) => {
        if (String(req.sessionId) !== agent.id) {
          return response("Worker finished cleanly.");
        }
        coordStep++;
        if (coordStep === 1) {
          return call("moa_dispatch", {
            tasks: [{ name: "done-worker", task: "Quick check", role: "Reader" }],
          });
        }
        if (coordStep === 2) {
          return call("moa_observe", { wait: "all", timeout_ms: 5000 });
        }
        enteredSecondStep.resolve();
        await holdSecondStep.promise;
        return response("unreachable");
      };

      agent.followup(user("Run worker then stall"));
      await enteredSecondStep.promise;
      agent.cancel({ kind: "user" });
      holdSecondStep.resolve();
      await agent.whenIdle();

      const snap = await f.ctx.projectMode.snapshot(agent.id);
      expect(snap?.closedTurnOutcomes).toHaveLength(1);
      expect(snap?.closedTurnOutcomes[0]?.status).toBe("completed");
    } finally {
      await f.dispose();
    }
  });
});
