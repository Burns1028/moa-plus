import { expect, it } from "vitest";
import { SessionId } from "@deepseek-ai/dsh-session";
import { createUserMessage } from "@deepseek-ai/dsh-llm";
import { Config } from "../../packages/project-mode/src/host/config.ts";
import { fixture, response } from "./fixture.ts";

it.each([
  { question: "123", answer: "收到。" },
  { question: "仅扣款一次。用八字以内概括。", answer: "无重复扣款。" },
])("delivers a brief answer in one native step for $question", async ({ question, answer }) => {
  const defaults = Config({});
  expect(defaults.thinCoordinator).toBe(true);
  expect(defaults.coordinatorHeavyTools).toEqual(expect.arrayContaining([
    "glob", "read", "grep", "pwsh", "bash", "working_directory", "apply_patch", "edit", "write",
    "todo_write", "skill", "create_goal", "get_goal", "update_goal",
  ]));
  expect(Config({ thinCoordinator: false }).thinCoordinator).toBe(false);
  expect(defaults.sessionScopedMemory).toBe(true);
  expect(defaults.slowToolBackgroundAfterSeconds).toBe(180);
  const f = await fixture();
  try {
    const created: SessionId[] = [];
    f.ctx.on("agent/created", ({ agent }) => {
      created.push(agent.id);
    });
    const { agent } = await f.ctx.agents.create({
      sessionId: SessionId("default-config"),
      meta: { cwd: f.root },
      agentOptions: { provider: "test", model: "test" },
    });
    await f.ctx.projectMode.setEnabled(agent.id, true, 0, "enable");
    f.adapter.handler = (request) => {
      expect(request.sessionId).toBe(agent.id);
      expect(f.adapter.requests).toHaveLength(1);
      return response(answer);
    };
    agent.followup(
      createUserMessage({
        source: { kind: "user" },
        content: [{ type: "text", text: question }],
      }),
    );
    await agent.whenIdle();

    expect(created).toEqual([agent.id]);
    expect(f.adapter.requests).toHaveLength(1);
    const request = f.adapter.requests[0];
    expect(request.tools?.map(t => t.name).filter(name => name.startsWith("moa_")).sort()).toEqual([
      "moa_branch", "moa_dispatch", "moa_message", "moa_observe", "moa_send_user_message", "moa_stop",
    ]);
    const facts = request.messages
      .filter((message) => message.source.kind === "runtime-context")
      .flatMap((message) => message.content)
      .filter((block) => block.type === "text")
      .map((block) => block.text)
      .join("\n");
    expect(facts).not.toMatch(/moa_review|moa_fit_text|rubrics\.md|risk-triggered|Outcome Verifier/i);
    const events = agent.session.snapshotEvents();
    expect(
      events.filter(
        (event) =>
          event.type === "user/message" && event.data.source.kind === "user",
      ),
    ).toMatchObject([
      {
        data: {
          source: { kind: "user" },
          content: [{ type: "text", text: question }],
        },
      },
    ]);
    expect(events.filter(event => event.type === "tool/call")).toHaveLength(0);
    expect(
      events.filter((event) => event.type === "assistant/message"),
    ).toMatchObject([
      { data: { message: { content: [{ type: "text", text: answer }] } } },
    ]);
    expect(events.filter((event) => event.type === "step/start")).toHaveLength(
      1,
    );
    expect(events.filter((event) => event.type === "turn/end")).toMatchObject([
      { data: { reason: { kind: "completed" } } },
    ]);
  } finally {
    await f.dispose();
  }
});
