import { it, expect } from "vitest";
import { join } from "node:path";
import { realpath } from "node:fs/promises";
import { SessionId } from "@deepseek-ai/dsh-session";
import { createUserMessage, type GenerateOptions } from "@deepseek-ai/dsh-llm";
import Loader from "@deepseek-ai/cordis-plugin-loader";
import Presets from "@deepseek-ai/dsh-agent-preset-registry";
import { fixture, response } from "./fixture.ts";
import { coordinatorPrompt } from "../../packages/project-mode/src/host/prompts/coordinator.ts";
import { workerPrompt } from "../../packages/project-mode/src/host/prompts/worker.ts";
import type { MoAAgents } from "../../packages/project-mode/src/host/moa/agents.ts";

function systemText(request: GenerateOptions) {
  return request.messages
    .filter((message) => message.role === "system")
    .flatMap((message) => message.content)
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("\n");
}

function prompt(text: string) {
  return createUserMessage({
    source: { kind: "user" },
    content: [{ type: "text", text }],
  });
}

function runtimeText(request: GenerateOptions) {
  return (
    request.messages
      .filter((message) => message.source.kind === "runtime-context")
      .at(-1)?.content.filter((block) => block.type === "text")
      .map((block) => block.text)
      .join("\n") ?? ""
  );
}

function policyCopies(request: GenerateOptions) {
  return (
    request.messages
      .flatMap((message) => message.content)
      .filter((block) => block.type === "text")
      .map((block) => block.text)
      .join("\n")
      .split(coordinatorPrompt).length - 1
  );
}

it("provides the worker role and workspace once without suggesting memory files as task inputs", async () => {
  const f = await fixture();
  try {
    const { agent } = await f.ctx.agents.create({
      sessionId: SessionId("guidance-work-ownership"),
      meta: { cwd: f.root },
      agentOptions: { provider: "test", model: "test" },
    });
    await f.ctx.projectMode.setEnabled(agent.id, true, 0, "enable");
    agent.followup(prompt("Continue from the existing evidence and assign the remaining work."));
    await agent.whenIdle();
    const coordinator = f.adapter.requests.find((request) => request.sessionId === agent.id)!;
    expect(policyCopies(coordinator)).toBe(1);
    expect(systemText(coordinator)).toContain(coordinatorPrompt);

    const seen = Promise.withResolvers<GenerateOptions>();
    f.adapter.handler = (request) => {
      if (request.sessionId !== agent.id) seen.resolve(request);
      return response("done");
    };
    const controls: MoAAgents = (f.ctx.projectMode as any).moa;
    const [receipt] = await controls.dispatch(
      agent,
      [{ name: "reviewer", task: "Review the existing evidence without modifying any file.", role: "General-purpose" }],
      "selective-memory",
      new AbortController().signal,
    );
    // Native ownership may release a completed Worker before admission returns.
    // The captured model request is the contract under test, not residency.
    const worker = await seen.promise;
    expect(worker.sessionId).toBe(receipt.workerId);
    const instructions = JSON.stringify(worker.messages);
    expect(instructions).toContain("without modifying any file");
    const workerPolicy = `${systemText(worker)}\n${runtimeText(worker)}`;
    expect(workerPolicy.split(workerPrompt)).toHaveLength(2);
    expect(workerPolicy).not.toContain(coordinatorPrompt);
    expect(workerPolicy).toContain("form your own judgment");
    expect(workerPolicy).toContain("share the evidence promptly through moa_message");
    expect(workerPolicy).toContain("Check your work against the assignment");
    expect(workerPolicy).toContain("designated recipient automatically");
    expect(workerPolicy).toContain("what you verified from what you inferred");
    expect(workerPolicy).not.toContain("moa_send_user_message");
    const identity = worker.messages
      .flatMap((message) => message.content)
      .find((block) => block.type === "text" && block.text.startsWith("Agent ID:"));
    expect(identity?.type).toBe("text");
    if (identity?.type !== "text") throw new Error("missing worker identity");
    expect(identity.text).toContain(`Agent ID: ${receipt.workerId}`);
    expect(identity.text).toContain(`Workdir: ${await realpath(f.root)} (Shared)`);
    expect(identity.text).toContain(`Report to: ${agent.id}`);
    expect(identity.text).toContain("Role: General-purpose");
    expect(workerPolicy).not.toMatch(/moa_context|moa_notes|moa_review|moa_workspace/);
    expect(identity.text).not.toContain(join(f.root, "context", "index.md"));
    expect(identity.text).not.toMatch(/notes\.md|archived\.md|rubrics\.md/);
  } finally {
    await f.dispose();
  }
});

it("explains role execution capabilities and explicit reply syntax in native tool schemas", async () => {
  const f = await fixture();
  try {
    const { agent } = await f.ctx.agents.create({
      sessionId: SessionId("guidance-role-tools"),
      meta: { cwd: f.root },
      agentOptions: { provider: "test", model: "test" },
    });
    await f.ctx.projectMode.setEnabled(agent.id, true, 0, "enable");
    agent.followup(prompt("Assign an independent check that can run the required commands."));
    await agent.whenIdle();
    const request = f.adapter.requests.find((entry) => entry.sessionId === agent.id)!;
    for (const name of ["moa_dispatch", "moa_branch"]) {
      const tool = request.tools!.find(t => t.name === name)!;
      const schema = JSON.stringify(tool);
      expect(schema).toContain(JSON.stringify(["read_write_and_run", "read_only", "read_write", "read_and_search_web", "native_tools"]));
      expect(schema).not.toMatch(/Reader|Editor|Executor|Researcher|Investigator|Critic/);
      expect(schema).toContain('"access"');
      expect(tool.parameters.properties).not.toHaveProperty("evidence_required");
      expect(tool.parameters.properties).not.toHaveProperty("constraints");
      expect(schema).not.toContain("diagnostic_shell");
    }
    const message = request.tools!.find((tool) => tool.name === "moa_message")!;
    expect(message.parameters).toMatchObject({
      properties: { delivery: { enum: ["steer", "queue"] } },
    });
    const send = JSON.stringify(message);
    expect(send).toContain("mode=notify");
    expect(send).toContain("reply_to");
    expect(send).toContain("existing request");
    expect(send).toContain("matching report");
    expect(send).toContain("next safe step");
    const visible = new Map(request.tools!.map(tool => [tool.name, tool]));
    for (const name of ["moa_branch", "moa_dispatch"]) {
      const fields = visible.get(name)!.parameters.properties;
      for (const option of fields.access.enum)
        expect(fields.access.description.split(/\W+/)).toContain(option);
      expect(fields.access.description).toMatch(/commands and jobs/);
      expect(fields.access.description).toMatch(/skills and integrations/);
    }
    expect(visible.get("moa_dispatch")!.description).toMatch(/fresh worker.*workerId/);
    expect(visible.get("moa_branch")!.description).toMatch(/committed conversation.*tool results/);
    for (const [name, tool] of visible) {
      if (!name.startsWith("moa_")) continue;
      for (const field of Object.values(tool.parameters.properties))
        expect(field).toMatchObject({ description: expect.stringMatching(/\S/) });
    }
  } finally {
    await f.dispose();
  }
});

it("keeps collaboration controls in native schemas with one Coordinator policy", async () => {
  const f = await fixture();
  try {
    const { agent } = await f.ctx.agents.create({
      sessionId: SessionId("guidance-adaptive"),
      meta: { cwd: f.root },
      agentOptions: { provider: "test", model: "test" },
    });
    await f.ctx.projectMode.setEnabled(agent.id, true, 0, "enable");
    agent.followup(prompt("Continue familiar work and start the independent branches as their prerequisites finish."));
    await agent.whenIdle();
    const request = f.adapter.requests.find((entry) => entry.sessionId === agent.id)!;
    const policy = `${systemText(request)}\n${runtimeText(request)}`;
    expect(policyCopies(request)).toBe(1);
    const tools = request.tools?.map(tool => tool.name) ?? [];
    for (const name of policy.match(/\bmoa_\w+/g) ?? []) expect(tools).toContain(name);

    const query = request.tools!.find((tool) => tool.name === "moa_observe");
    expect(query?.parameters).toMatchObject({
      properties: {
        wait: { enum: ["all", "selected"] },
        timeout_ms: { type: "integer" },
        history_offset: {
          description: expect.stringContaining("Pair with history_limit"),
        },
        history_limit: {
          description: expect.stringContaining("Pair with history_offset"),
        },
      },
    });
    expect(policy).not.toContain("history_offset");
    expect(policy).not.toContain("timeout_ms");
  } finally {
    await f.dispose();
  }
});

it("puts coordinator policy in the actual system message and removes it on plugin disposal", async () => {
  const f = await fixture();
  try {
    f.ctx.baseUrl = new URL("./", import.meta.url).href;
    await f.ctx.plugin(Loader);
    await f.ctx.plugin(Presets, { default: "ordinary" });
    await f.ctx.agentPresets.register({ id: "ordinary", plugins: [] });
    const { agent } = await f.ctx.agents.create({
      sessionId: SessionId("guidance-coordinator"),
      meta: { cwd: f.root },
      agentOptions: { provider: "test", model: "test" },
      setup: async (ctx) => {
        await f.ctx.agentPresets.mount(ctx);
      },
    });
    await f.ctx.projectMode.setEnabled(agent.id, true, 0, "enable");
    agent.followup(prompt("盘点磁盘使用情况，分类给我"));
    await agent.whenIdle();
    const first = f.adapter.requests[0];
    expect(first.tools?.some((tool) => tool.name === "moa_dispatch")).toBe(
      true,
    );
    const system = systemText(first);
    expect(system).toContain("MoA+ coordinator");
    expect(first.tools?.some(tool => tool.name === "moa_branch")).toBe(true);
    expect(system).not.toContain("moa_dispatch");
    expect(system).toContain(coordinatorPrompt);
    expect(system).not.toContain("shared index");
    expect(system).toContain("existing worker");
    expect(system).toContain("Reports arrive automatically");
    expect(system).toContain("criteria for success");
    expect(system).toContain("Run independent tasks in parallel");
    expect(system).toMatch(/When another perspective would help, .*independent check/);
    expect(system).toContain("Weigh conflicting claims against the evidence");
    expect(system).toContain("combined result meets the user's requirements");
    expect(policyCopies(first)).toBe(1);
    expect(runtimeText(first)).not.toContain(coordinatorPrompt);
    expect(runtimeText(first)).not.toContain(JSON.stringify(join(f.root, "context", "index.md")));
    expect(runtimeText(first)).not.toContain("Worker state sampled for this user input");
    expect(system).not.toContain("Give each outcome one owner");
    expect(coordinatorPrompt).not.toMatch(/\b(Reader|Editor|Executor|Researcher)\b/);
    expect(system).toContain("Answer directly");
    expect(runtimeText(first)).not.toContain("moa_dispatch");

    agent.followup(prompt("Continue with the latest team state"));
    await agent.whenIdle();
    const continued = f.adapter.requests.at(-1)!;
    expect(policyCopies(continued)).toBe(1);
    expect(runtimeText(continued)).not.toContain(coordinatorPrompt);
    expect(runtimeText(continued)).not.toContain("moa_dispatch");
    expect(runtimeText(continued)).not.toContain(JSON.stringify(join(f.root, "context", "index.md")));
    expect(runtimeText(continued)).not.toContain("Worker state sampled for this user input");

    const snapshot = await f.ctx.projectMode.snapshot(agent.id);
    await expect(
      f.ctx.projectMode.setEnabled(
        agent.id,
        false,
        snapshot!.revision,
        "disable",
      ),
    ).rejects.toThrow("project-mode/session-mode-locked");
    await f.plugin.dispose();
    agent.followup(prompt("普通会话"));
    await agent.whenIdle();
    expect(systemText(f.adapter.requests.at(-1)!)).not.toContain(
      "MoA+ coordinator",
    );
    expect(runtimeText(f.adapter.requests.at(-1)!)).not.toContain("Worker state sampled");
  } finally {
    await f.dispose();
  }
});

it("keeps one coordinator policy in required context when the native preset owns the complete system prompt", async () => {
  const f = await fixture();
  const completePrompt = "A preset-owned complete SYSTEM prompt.";
  let registerComplete!: () => () => void;
  let removeComplete!: () => void;
  try {
    f.ctx.baseUrl = new URL("./", import.meta.url).href;
    await f.ctx.plugin(Loader);
    f.ctx.loader.builtins["complete-system-prompt"] = {
      inject: ["systemPrompt"],
      apply(ctx) {
        registerComplete = () =>
          ctx.systemPrompt.section({
            name: "preset:complete-system",
            order: 0,
            complete: true,
            text: completePrompt,
          });
        removeComplete = registerComplete();
        ctx.systemPrompt.suppressRuntimeContext();
      },
    };
    await f.ctx.plugin(Presets, { default: "complete" });
    await f.ctx.agentPresets.register({
      id: "complete",
      plugins: [{ name: "cordis:complete-system-prompt" }],
    });
    const { agent } = await f.ctx.agents.create({
      sessionId: SessionId("guidance-complete-preset"),
      meta: { cwd: f.root },
      agentOptions: { provider: "test", model: "test" },
      setup: async (ctx) => {
        await f.ctx.agentPresets.mount(ctx);
      },
    });
    await f.ctx.projectMode.setEnabled(agent.id, true, 0, "enable");
    agent.followup(prompt("Coordinate the project"));
    await agent.whenIdle();
    const request = f.adapter.requests[0];
    const fallbackSnapshot = request.messages.find(
      (message) => message.source.kind === "runtime-context",
    )!;
    expect(systemText(request)).toBe(completePrompt);
    expect(policyCopies(request)).toBe(1);
    expect(runtimeText(request)).toContain(coordinatorPrompt);
    expect(runtimeText(request)).not.toContain(JSON.stringify(join(f.root, "context", "index.md")));
    expect(runtimeText(request)).not.toContain("Worker state sampled for this user input");
    expect(runtimeText(request)).not.toContain("moa_dispatch");

    // Native history retains previous runtime snapshots. Check the current
    // system and latest runtime contributions as ownership changes live.
    removeComplete();
    agent.followup(prompt("Continue after removing complete ownership"));
    await agent.whenIdle();
    const ordinary = f.adapter.requests.at(-1)!;
    expect(systemText(ordinary)).toContain(coordinatorPrompt);
    expect(runtimeText(ordinary)).not.toContain(coordinatorPrompt);
    expect(runtimeText(ordinary)).not.toContain(JSON.stringify(join(f.root, "context", "index.md")));
    expect(ordinary.messages).toContainEqual(fallbackSnapshot);
    expect(
      `${systemText(ordinary)}\n${runtimeText(ordinary)}`.split(coordinatorPrompt),
    ).toHaveLength(2);

    removeComplete = registerComplete();
    agent.followup(prompt("Continue with complete ownership restored"));
    await agent.whenIdle();
    const restored = f.adapter.requests.at(-1)!;
    expect(systemText(restored)).toBe(completePrompt);
    expect(runtimeText(restored)).toContain(coordinatorPrompt);
    expect(runtimeText(restored)).not.toContain(JSON.stringify(join(f.root, "context", "index.md")));
    expect(
      `${systemText(restored)}\n${runtimeText(restored)}`.split(coordinatorPrompt),
    ).toHaveLength(2);

    await f.plugin.dispose();
    agent.followup(prompt("Continue after plugin disposal"));
    await agent.whenIdle();
    expect(systemText(f.adapter.requests.at(-1)!)).toBe(completePrompt);
    expect(runtimeText(f.adapter.requests.at(-1)!)).not.toContain(coordinatorPrompt);
  } finally {
    await f.dispose();
  }
});

it("does not give the coordinator policy to workers or ordinary sessions", async () => {
  const f = await fixture();
  const seen = Promise.withResolvers<GenerateOptions>();
  const gate = Promise.withResolvers<void>();
  try {
    const { agent } = await f.ctx.agents.create({
      sessionId: SessionId("guidance-parent"),
      meta: { cwd: f.root },
      agentOptions: { provider: "test", model: "test" },
    });
    await f.ctx.projectMode.setEnabled(agent.id, true, 0, "enable");
    f.adapter.handler = async (request) => {
      if (request.sessionId !== agent.id) {
        seen.resolve(request);
        await gate.promise;
      }
      return response("done");
    };
    const receipt = await f.ctx.projectMode.controlForAgent(
      agent,
      { action: "spawn", name: "inventory", task: "Do the inventory" },
      "spawn",
      new AbortController().signal,
    );
    const workerRequest = await seen.promise;
    expect(systemText(workerRequest)).not.toContain("MoA+ coordinator");
    expect(JSON.stringify(workerRequest)).toContain("MoA+ worker");
    gate.resolve();
    await f.ctx.agents
      .get((receipt as { workerId: ReturnType<typeof SessionId> }).workerId)!
      .whenIdle();
    await agent.whenIdle();
    const { agent: ordinary } = await f.ctx.agents.create({
      sessionId: SessionId("guidance-ordinary"),
      meta: { cwd: f.root },
      agentOptions: { provider: "test", model: "test" },
    });
    ordinary.followup(prompt("hello"));
    await ordinary.whenIdle();
    expect(systemText(f.adapter.requests.at(-1)!)).not.toContain(
      "MoA+ coordinator",
    );
  } finally {
    gate.resolve();
    await f.dispose();
  }
});

it("omits hidden tool guidance only from the coordinator and restores it on disposal", async () => {
  const f = await fixture();
  const workflowGuidance =
    "Native workflow guidance: prefer plain subagent calls.";
  const unrelatedGuidance =
    "A workflow report is an ordinary project document.";
  try {
    f.ctx.systemPrompt.section({
      name: "tool:workflow",
      order: 2600,
      text: workflowGuidance,
    });
    f.ctx.systemPrompt.section({
      name: "tool:workflow-report",
      order: 2601,
      text: unrelatedGuidance,
    });
    const create = async (id: string) =>
      (
        await f.ctx.agents.create({
          sessionId: SessionId(id),
          meta: { cwd: f.root },
          agentOptions: { provider: "test", model: "test" },
        })
      ).agent;
    const coordinator = await create("guidance-tools-parent");
    const ordinary = await create("guidance-tools-ordinary");
    await f.ctx.projectMode.setEnabled(coordinator.id, true, 0, "on");
    coordinator.followup(prompt("Inspect project"));
    ordinary.followup(prompt("Ordinary work"));
    await Promise.all([coordinator.whenIdle(), ordinary.whenIdle()]);
    const parentRequest = f.adapter.requests.find(
      (r) => r.sessionId === coordinator.id,
    )!;
    const ordinaryRequest = f.adapter.requests.find(
      (r) => r.sessionId === ordinary.id,
    )!;
    expect(systemText(parentRequest)).not.toContain(workflowGuidance);
    expect(systemText(parentRequest)).toContain(unrelatedGuidance);
    expect(systemText(ordinaryRequest)).toContain(workflowGuidance);

    const workerRequest = Promise.withResolvers<GenerateOptions>();
    f.adapter.handler = (request) => {
      if (request.sessionId !== coordinator.id) workerRequest.resolve(request);
      return response("done");
    };
    await f.ctx.projectMode.controlForAgent(
      coordinator,
      { action: "spawn", name: "investigation", task: "Inspect the evidence" },
      "spawn-guidance",
      new AbortController().signal,
    );
    expect(systemText(await workerRequest.promise)).not.toContain(workflowGuidance);
    await coordinator.whenIdle();
    await f.plugin.dispose();
    coordinator.followup(prompt("Continue after plugin disposal"));
    await coordinator.whenIdle();
    expect(systemText(f.adapter.requests.at(-1)!)).toContain(workflowGuidance);
  } finally {
    await f.dispose();
  }
});
