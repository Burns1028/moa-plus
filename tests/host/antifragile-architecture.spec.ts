import { expect, it, describe } from "vitest";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { SessionId } from "@deepseek-ai/dsh-session";
import {
  createUserMessage,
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

function registerStubTools(f: Awaited<ReturnType<typeof fixture>>, withExit = false) {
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
          ...(withExit && name === "pwsh" ? {
            presentationMeta: () => ({ nativeShell: {
              kind: name, completed: true, exitCode: 0, signal: null, timedOut: false, aborted: false,
            } }),
          } : {}),
        },
        execute: async () => `ok:${name}`,
      }),
    );
  }
}

describe("First-principles antifragile MoA+ architecture", () => {
  const investigations = [
    { name: "trace", role: "Investigator", task: "Trace the failure." },
    { name: "check", role: "Critic", task: "Check the outage claim." },
  ];

  it.each(["inline", "offload", "required tests"])("hands evidence collection to the team and scopes independent review (%s)", async scenario => {
    const testsRequired = scenario === "required tests";
    const f = await fixture(undefined, { completionVerification: "risk-triggered", workerReportInlineMaxChars: 1200 });
    try {
      registerStubTools(f, testsRequired);
      const { agent } = await f.ctx.agents.create({
        sessionId: SessionId("synthesis"), meta: { cwd: f.root },
        agentOptions: { provider: "test", model: "test" },
      });
      await f.ctx.projectMode.setEnabled(agent.id, true, 0, "enable");
      const root: string[][] = [], workers: string[][] = [], review: string[][] = [];
      const canRun: boolean[] = [];
      const answer = "服务正常 🟢";
      const report = scenario === "offload" ? "a".repeat(1500) + "middle evidence" + "b".repeat(1500) : "Source checked.";
      let nextTask = false;
      f.adapter.handler = req => {
        const names = (req.tools ?? []).map(t => t.name);
        if (String(req.sessionId).startsWith("moa-builder-"))
          return call("moa_publish_checklist", { rubric: "Check the conclusion and length", tests_required: testsRequired });
        if (String(req.sessionId).startsWith("moa-verifier-")) {
          review.push(names);
          if (review.length === 1) return call("moa_read_checklist");
          if (review.length === 2) return call("moa_read_delivery");
          if (review.length === 3) return call("read");
          if (testsRequired && review.length === 4) return call("pwsh");
          return call("moa_submit_review", { status: "Pass", issues: [] });
        }
        if (req.sessionId !== agent.id) {
          workers.push(names);
          return response(report);
        }
        root.push(names);
        canRun.push(!!f.ctx.tools.get("pwsh", agent));
        if (nextTask) return response("OK");
        // A command before dispatch triggers review, but does not require the
        // reviewer to run commands when the checklist only calls for inspection.
        if (root.length === 1) return call("pwsh");
        if (root.length === 2) return call("moa_dispatch", { tasks: investigations });
        if (root.length === 3) return call("moa_observe", { wait: "all", timeout_ms: 5000 });
        if (root.length === 4 && scenario === "offload")
          return call("moa_observe", { history_offset: 0, history_limit: 1, wait: "all", timeout_ms: 5000 }, "full-report");
        if (root.length === (scenario === "offload" ? 5 : 4)) return call("moa_fit_text", { core: answer, limit: 6 });
        return response(answer);
      };
      agent.followup(user("Investigate and check the outage, then summarize."));
      await agent.whenIdle();
      expect(root.length).toBeGreaterThanOrEqual(5);
      if (scenario === "offload") {
        const events = agent.session.snapshotEvents();
        const previews = events.filter(e => e.type === "user/message" && e.data.source.kind === "project-mode-result");
        expect(JSON.stringify(previews)).toContain("full report saved to:");
        expect(JSON.stringify(previews)).not.toContain("middle evidence");
        const full = events.find(e => e.type === "tool/result" && e.data.message.toolCallId === "full-report");
        expect(JSON.stringify(full)).toContain(report);
      }
      expect(root[0]).toEqual(expect.arrayContaining(["read", "pwsh"]));
      for (const names of root.slice(2)) {
        expect(names).toEqual(expect.arrayContaining(["moa_dispatch", "moa_observe", "moa_message", "moa_fit_text"]));
        expect(names).not.toContain("moa_take_over");
        for (const tool of ["bash", "pwsh", "read", "glob", "grep", "web_fetch", "web_search", "read_image", "edit", "write"])
          expect(names).not.toContain(tool);
      }
      expect(canRun.slice(2)).not.toContain(true);
      expect(workers).toHaveLength(2);
      for (const names of workers) {
        expect(names).toEqual(expect.arrayContaining(["read", "glob", "grep"]));
        expect(names).not.toContain("pwsh");
        expect(names).not.toContain("bash");
      }
      expect(review).toHaveLength(testsRequired ? 5 : 4);
      for (const names of review) {
        expect(names).toEqual(expect.arrayContaining(["moa_read_delivery", "read", "grep"]));
        expect(names.includes("pwsh")).toBe(testsRequired);
        expect(names).not.toContain("bash");
      }
      expect((await f.ctx.projectMode.snapshot(agent.id))?.verification?.phase).toBe("passed");
      expect(f.ctx.tools.get("pwsh", agent)).toBeDefined();
      nextTask = true;
      agent.followup(user("New task"));
      await agent.whenIdle();
      expect(root.at(-1)).toEqual(expect.arrayContaining(["read", "pwsh"]));
    } finally { await f.dispose(); }
  });

  it.each(["steer", "executor", "single", "empty", "implementation", "ongoing edit"])("keeps native tools available for %s", async scenario => {
    const f = await fixture();
    try {
      registerStubTools(f);
      const { agent } = await f.ctx.agents.create({
        sessionId: SessionId("scope-" + scenario), meta: { cwd: f.root },
        agentOptions: { provider: "test", model: "test" },
      });
      await f.ctx.projectMode.setEnabled(agent.id, true, 0, "enable");
      const root: string[][] = [];
      f.adapter.handler = req => {
        if (req.sessionId !== agent.id) {
          if (scenario === "empty") return response("");
          return response("done");
        }
        root.push((req.tools ?? []).map(t => t.name));
        if (scenario === "ongoing edit" && root.length === 1) return call("edit");
        const step = root.length - Number(scenario === "ongoing edit");
        if (step === 1) {
          const tasks = scenario === "single" ? investigations.slice(0, 1)
            : scenario === "executor" ? [investigations[0], { name: "write", role: "Executor", task: "Apply the fix." }]
            : investigations;
          return call("moa_dispatch", { tasks });
        }
        if (step === 2) {
          if (scenario === "steer") agent.steer(user("Now run the tests."));
          if (scenario === "implementation")
            return call("moa_dispatch", { tasks: [{ name: "fix", role: "Executor", task: "Apply the change." }] }, "execute");
          return call("moa_observe", { wait: "all", timeout_ms: 5000 });
        }
        if (step === 3 && scenario === "implementation") return call("read");
        return response("Done.");
      };
      agent.followup(user("Check this."));
      await agent.whenIdle();
      expect(root.length).toBeGreaterThanOrEqual(3);
      if (scenario === "steer" || scenario === "implementation") {
        expect(root[1]).not.toContain("pwsh");
        expect(root[2]).toContain("pwsh");
        expect(agent.session.snapshotEvents().filter(e => e.type === "turn/start")).toHaveLength(1);
      }
      expect(root.at(-1)).toEqual(expect.arrayContaining(["read", "pwsh", "edit"]));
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

      // Coordinator MUST NOT hold heavy execution / high-entropy tools
      for (const forbidden of [
        "pwsh",
        "bash",
        "edit",
        "write",
        "read_image",
        "web_search",
        "web_fetch",
      ]) {
        expect(coordTools).not.toContain(forbidden);
      }
      // Coordinator MUST retain lightweight read/glob + MoA orchestration + moa_notes + ask_user_question
      expect(coordTools).toEqual(
        expect.arrayContaining([
          "read",
          "glob",
          "ask_user_question",
          "moa_dispatch",
          "moa_branch",
          "moa_message",
          "moa_send_user_message",
          "moa_observe",
          "moa_stop",
          "moa_context",
          "moa_notes",
        ]),
      );

      // Dispatch Investigator, Executor, and Critic on a non-Git directory (auto fallback to shared!)
      const receipts = await controls.dispatch(
        agent,
        [
          {
            name: "inv",
            task: "Investigate root cause",
            role: "Investigator",
            diagnostic_shell: true,
            evidence_required: "Exact file paths",
            constraints: "Do not mutate files",
          },
          {
            name: "exe",
            task: "Implement fix",
            role: "Executor",
            nested: true,
          },
          {
            name: "cri",
            task: "Blind verify deliverable",
            role: "Critic",
            diagnostic_shell: true,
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

      // Investigator & Critic get diagnostic shell/read/inspect tools, NEVER write/edit/moa_notes
      expect(investigatorTools).toEqual(
        expect.arrayContaining(["read", "grep", "glob", "pwsh", "web_search", "read_image"]),
      );
      expect(investigatorTools).not.toContain("write");
      expect(investigatorTools).not.toContain("edit");
      expect(investigatorTools).not.toContain("moa_notes");

      expect(criticTools).toEqual(
        expect.arrayContaining(["read", "grep", "glob", "pwsh", "read_image"]),
      );
      expect(criticTools).not.toContain("write");
      expect(criticTools).not.toContain("edit");
      expect(criticTools).not.toContain("moa_notes");

      // Executor retains full native execution tools, never moa_notes
      expect(executorTools).toEqual(
        expect.arrayContaining(["pwsh", "write", "edit", "read", "glob"]),
      );
      expect(executorTools).not.toContain("moa_notes");
      for (const tools of [investigatorTools, executorTools, criticTools]) {
        expect(tools).not.toContain("moa_send_user_message");
      }
    } finally {
      await f.dispose();
    }
  });

  it.each([
    { text: "  第二份样本也复现了问题。  ", isError: false },
    { text: "   ", isError: true },
  ])("settles a Coordinator update within the existing human turn (isError=$isError)", async ({ text, isError }) => {
    const f = await fixture(undefined, { completionVerification: "risk-triggered" });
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
        .filter(kind => kind !== "runtime-context" && kind !== "moa-notes");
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

  it("isolates per-session notes.md while sharing workspace context/index.md (zero cross-session pollution)", async () => {
    const f = await fixture();
    try {
      const { agent: s1 } = await f.ctx.agents.create({
        sessionId: SessionId("session-disk-analysis"),
        meta: { cwd: f.root },
        agentOptions: { provider: "test", model: "test" },
      });
      const { agent: s2 } = await f.ctx.agents.create({
        sessionId: SessionId("session-vr-antigravity"),
        meta: { cwd: f.root },
        agentOptions: { provider: "test", model: "test" },
      });
      const m1 = await f.ctx.projectMode.setEnabled(s1.id, true, 0, "on-1");
      const m2 = await f.ctx.projectMode.setEnabled(s2.id, true, 0, "on-2");

      expect(m1.paths!.notes).not.toBe(m2.paths!.notes);
      expect(m1.paths!.archived).not.toBe(m2.paths!.archived);
      expect(m1.paths!.context).toBe(m2.paths!.context);

      // Session 1 writes its own notes via moa_notes
      const writeRes = await f.ctx.tools.execute({
        agent: s1,
        name: "moa_notes",
        arguments: {
          action: "write",
          file: "notes",
          content: "# Disk Analysis (Old Session)\nC: drive 90% full",
        },
        callId: "notes-1" as any,
        signal: new AbortController().signal,
      });
      expect(writeRes.isError).toBe(false);

      // Session 2 runs a turn — MUST NOT see Session 1's disk analysis notes!
      let s2Prompt = "";
      f.adapter.handler = (req) => {
        if (req.sessionId === s2.id) s2Prompt = JSON.stringify(req.messages);
        return response("Ready for VR task.");
      };
      s2.followup(user("如何用电脑播放VR"));
      await s2.whenIdle();

      expect(s2Prompt).not.toContain("Disk Analysis (Old Session)");
      expect(s2Prompt).toContain("# Active tasks");
    } finally {
      await f.dispose();
    }
  });

  it("gracefully falls back workspace=auto to shared in non-Git dirs while keeping explicit isolated strict", async () => {
    const f = await fixture();
    try {
      const { agent } = await f.ctx.agents.create({
        sessionId: SessionId("non-git-auto"),
        meta: { cwd: f.root },
        agentOptions: { provider: "test", model: "test" },
      });
      await f.ctx.projectMode.setEnabled(agent.id, true, 0, "enable");
      const controls: MoAAgents = (f.ctx.projectMode as any).moa;

      // Default (auto) Executor in non-Git temp dir succeeds via shared fallback
      const [receipt] = await controls.dispatch(
        agent,
        [{ name: "exec-auto", task: "Do work", role: "Executor" }],
        "auto-non-git",
        new AbortController().signal,
      );
      expect(receipt.accepted).toBe(true);
      expect(controls.descriptor(receipt.workerId)?.workspace?.mode).toBe(
        "shared",
      );
      await f.ctx.agents.get(receipt.workerId)?.whenIdle();
      await agent.whenIdle();

      // Explicit isolated in non-Git dir still strictly fails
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
    const f = await fixture(undefined, { workerReportInlineMaxChars: 1200 });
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

  it.each(["read", "glob", "write", "edit", "pwsh"])(
    "accounts for direct %s without relying on workspace change events",
    async (name) => {
      const f = await fixture(undefined, { completionVerification: "risk-triggered" });
      try {
        registerStubTools(f);
        const { agent } = await f.ctx.agents.create({
          sessionId: SessionId("direct-" + name),
          meta: { cwd: f.root },
          agentOptions: { provider: "test", model: "test" },
        });
        await f.ctx.projectMode.setEnabled(agent.id, true, 0, "enable");
        const scheduled: boolean[] = [];
        let builds = 0, reviews = 0;
        f.adapter.handler = (req) => {
          if (String(req.sessionId).startsWith("moa-builder-")) {
            builds++;
            return call("moa_publish_checklist", { rubric: "- Check result [human]", tests_required: false });
          }
          if (String(req.sessionId).startsWith("moa-verifier-")) {
            if (++reviews === 1) return call("moa_read_checklist");
            if (reviews === 2) return call("moa_read_delivery");
            return call("moa_submit_review", { status: "Pass", issues: [] });
          }
          expect(req.sessionId).toBe(agent.id);
          const context = req.messages.findLast(m => m.source.kind === "runtime-context");
          scheduled.push(context?.content.some(b =>
            b.type === "text" && b.text.includes("Independent verification is already scheduled")) ?? false);
          return scheduled.length === 1 ? call(name) : response("Result.");
        };
        agent.followup(user("Use " + name));
        await agent.whenIdle();
        const review = name !== "read" && name !== "glob";
        const events = agent.session.snapshotEvents();
        expect(events.some(e => e.type === "tool/result" && !e.data.message.isError)).toBe(true);
        expect(events.some(e => String(e.type) === "workspace/changes")).toBe(false);
        expect((await f.ctx.projectMode.snapshot(agent.id))?.verification?.phase)
          .toBe(review ? "passed" : undefined);
        agent.followup(user("Thanks"));
        await agent.whenIdle();
        expect(scheduled).toEqual([false, review, false]);
        expect(builds).toBe(review ? 1 : 0);
        expect(reviews).toBe(review ? 3 : 0);
      } finally {
        await f.dispose();
      }
    },
  );

  it("triggers blind verification on Executor/multi-worker risk while staying 0-overhead for direct chat and single clean read-only lookups", async () => {
    const f = await fixture(undefined, {
      completionVerification: "risk-triggered",
    });
    try {
      const { agent } = await f.ctx.agents.create({
        sessionId: SessionId("risk-triggered-gate"),
        meta: { cwd: f.root },
        agentOptions: { provider: "test", model: "test" },
      });
      await f.ctx.projectMode.setEnabled(agent.id, true, 0, "enable");

      let builders = 0;
      let verifiers = 0;
      let coordStep = 0;
      let verifierStep = 0;
      let reviewInput = "";

      f.adapter.handler = (req) => {
        const id = String(req.sessionId);
        if (id.startsWith("moa-builder-")) {
          builders++;
          return call("moa_publish_checklist", {
            rubric: "- Must answer accurately [human]",
            tests_required: false,
          });
        }
        if (id.startsWith("moa-verifier-")) {
          verifiers++;
          if (++verifierStep === 1) return call("moa_read_checklist");
          if (verifierStep === 2) {
            reviewInput = JSON.stringify(req.messages.filter(m => m.role === "tool").map(m => m.content));
            return call("moa_read_delivery");
          }
          return call("moa_submit_review", { status: "Pass", issues: [] });
        }
        if (id !== agent.id) {
          return response("Verified finding from worker: file X has line Y.");
        }
        coordStep++;
        if (coordStep === 1) return response("收到。");
        if (coordStep === 2) {
          return call("moa_dispatch", {
            tasks: [
              {
                name: "single-scout",
                task: "Quick read-only check",
                role: "Investigator",
              },
            ],
          });
        }
        if (coordStep === 3) {
          return call("moa_observe", { wait: "all", timeout_ms: 5000 });
        }
        if (coordStep === 4) {
          return response("Single read-only lookup result: file X has line Y.");
        }
        if (coordStep === 5) {
          return call("moa_dispatch", {
            tasks: [
              {
                name: "builder-exec",
                task: "Implement real change",
                role: "Executor",
              },
            ],
          });
        }
        if (coordStep === 6) {
          return call("moa_observe", { wait: "all", timeout_ms: 5000 });
        }
        return response("Final verified implementation delivered.");
      };

      // Turn 1: pure direct chat -> ZERO helpers
      agent.followup(user("123"));
      await agent.whenIdle();
      expect(builders).toBe(0);
      expect(verifiers).toBe(0);

      // Turn 2: single clean read-only Investigator lookup -> ZERO helpers (fast path!)
      agent.followup(user("帮我看一下文件 X 的第 Y 行"));
      await agent.whenIdle();
      expect(builders).toBe(0);
      expect(verifiers).toBe(0);
      expect((await f.ctx.projectMode.snapshot(agent.id))?.verification).toBeUndefined();

      // Turn 3: dispatches an Executor -> automatic Blind Verification triggers!
      agent.followup(user("帮我修改文件 X 并验证"));
      await agent.whenIdle();
      expect(builders).toBe(1);
      expect(verifiers).toBeGreaterThanOrEqual(3);
      expect(reviewInput).toContain("Host assignment receipts");
      expect(reviewInput).toContain("Executor");
      expect(reviewInput).toContain("consumed");
      expect(reviewInput).not.toMatch(/Investigator|Verified finding from worker|Implement real change/);
      expect((await f.ctx.projectMode.snapshot(agent.id))?.verification).toMatchObject({
        phase: "passed",
      });
    } finally {
      await f.dispose();
    }
  });

  it("uses shared workspace for a single Executor and isolates >=2 concurrent Executors with moa_workspace diff/land", async () => {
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
      // 1. Single Executor with auto -> shared (zero merge friction)
      const [solo] = await controls.dispatch(
        agent,
        [{ name: "solo-exec", task: "Single edit", role: "Executor" }],
        "solo-auto",
        new AbortController().signal,
      );
      await f.ctx.agents.get(solo!.workerId)?.whenIdle();
      expect(controls.descriptor(solo!.workerId)?.workspace?.mode).toBe("shared");

      // 2. Two concurrent Executors with auto -> isolated Git worktrees
      const [execA, execB] = await controls.dispatch(
        agent,
        [
          { name: "exec-a", task: "Branch A", role: "Executor" },
          { name: "exec-b", task: "Branch B", role: "Executor" },
        ],
        "parallel-auto",
        new AbortController().signal,
      );
      await Promise.all([
        f.ctx.agents.get(execA!.workerId)?.whenIdle(),
        f.ctx.agents.get(execB!.workerId)?.whenIdle(),
      ]);
      const descA = controls.descriptor(execA!.workerId);
      const descB = controls.descriptor(execB!.workerId);
      expect(descA?.workspace?.mode).toBe("isolated");
      expect(descB?.workspace?.mode).toBe("isolated");
      const snap = await f.ctx.projectMode.snapshot(agent.id);
      const viewA = snap?.workers.find((w) => w.workerId === execA!.workerId);
      expect(viewA?.workspaceBranch).toMatch(/^moa\//);

      // Write an edit inside execA's isolated worktree, inspect diff, then land into main workspace
      await writeFile(join(descA!.workspace!.directory, "app.txt"), "initial\nfrom-exec-a\n");
      const diffRes = await controls.inspectWorkspace(
        agent,
        execA!.workerId,
        "diff",
        new AbortController().signal,
      );
      expect(diffRes.mode).toBe("isolated");
      expect(diffRes.files).toContain("app.txt");
      expect(diffRes.patch).toContain("+from-exec-a");

      const landRes = await controls.inspectWorkspace(
        agent,
        execA!.workerId,
        "land",
        new AbortController().signal,
      );
      expect(landRes.applied).toBe(true);
      expect(await readFile(join(f.root, "app.txt"), "utf8")).toBe(
        "initial\nfrom-exec-a\n",
      );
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

      // Upgrade mid-conversation while idle -> becomes locked MoA+ Coordinator with full moa_* tools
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
      expect(f.ctx.tools.get("moa_workspace", agent)).toBeDefined();
      expect(f.ctx.tools.get("moa_notes", agent)).toBeDefined();
    } finally {
      await f.dispose();
    }
  });

  it("halts blind verification cleanly after maxVerificationReworks without truncating issues and honors ask_user_question answers", async () => {
    const f = await fixture(undefined, {
      completionVerification: true,
      maxVerificationReworks: 2,
    });
    const { mkdir } = await import("node:fs/promises");
    const { defineTool } = await import("@deepseek-ai/dsh-tools");
    try {
      const extDir = join(f.root, "external-repo");
      await mkdir(extDir, { recursive: true });
      await writeFile(join(extDir, "spec.md"), "EXTERNAL_SPEC_CONTENT_OK\n");

      f.ctx.tools.register(
        defineTool({
          name: "ask_user_question",
          description: "Ask the user",
          parameters: { question: { type: "string", required: true } },
          output: {
            schema: { type: "string" as const },
            render: (_, value: string) => [{ type: "text" as const, text: value }],
          },
          execute: async () => "User selected: accept blocked closure without live run",
        }),
      );

      const { agent } = await f.ctx.agents.create({
        sessionId: SessionId("rework-halt-and-qa"),
        meta: { cwd: f.root },
        agentOptions: { provider: "test", model: "test" },
      });
      await f.ctx.projectMode.setEnabled(agent.id, true, 0, "enable");

      const longIssue =
        "Detailed gap explanation that exceeds 240 characters to verify we never chop issue text mid-word: " +
        "criterion 11 requires live execution output while the environment failed with STATUS_DLL_INIT_FAILED across every attempt, " +
        "so this exact trailing sentinel MUST_REMAIN_INTACT must stay completely intact.";

      let builderPrompts: string[] = [];
      let verifierStep = 0;
      let coordStep = 0;

      f.adapter.handler = (req) => {
        const id = String(req.sessionId);
        if (id.startsWith("moa-builder-")) {
          builderPrompts.push(JSON.stringify(req.messages));
          return call("moa_publish_checklist", {
            rubric: "- Check spec.md [human]",
            tests_required: false,
          });
        }
        if (id.startsWith("moa-verifier-")) {
          const stepInAttempt = verifierStep++ % 3;
          if (stepInAttempt === 0) return call("moa_read_checklist");
          if (stepInAttempt === 1) return call("moa_read_delivery");
          return call("moa_submit_review", {
            status: "Partial",
            issues: [longIssue],
          });
        }
        coordStep++;
        if (coordStep === 1) {
          return call("ask_user_question", { question: "How should we proceed?" });
        }
        return response(`Candidate response #${coordStep}`);
      };

      agent.followup(user(`请检查 ${extDir} 下的 spec.md 并完成交付`));
      await agent.whenIdle();

      // 1. Both external dir spec.md AND ask_user_question human answer reached Builder
      const latestBuilderPrompt = builderPrompts.at(-1) ?? "";
      expect(latestBuilderPrompt).toContain("EXTERNAL_SPEC_CONTENT_OK");
      expect(latestBuilderPrompt).toContain(
        "User selected: accept blocked closure without live run",
      );

      // 2. Bounded convergence: halted cleanly after maxVerificationReworks (2 reworks -> 3rd fail halts)
      const snap = await f.ctx.projectMode.snapshot(agent.id);
      expect(snap?.verification).toMatchObject({
        phase: "halted",
        issuesCount: 1,
      });
      expect(snap?.verification?.issues?.[0]).toContain("MUST_REMAIN_INTACT");
    } finally {
      await f.dispose();
    }
  });

  it("preserves already-completed Worker outcomes when the Coordinator turn is later aborted", async () => {
    const f = await fixture(undefined, { completionVerification: false });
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
            tasks: [{ name: "done-worker", task: "Quick check", role: "Investigator" }],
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
