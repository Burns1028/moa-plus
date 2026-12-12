import { SessionId } from "@deepseek-ai/dsh-session";
import type { Agent } from "@deepseek-ai/dsh-agent";
import { ToolCallId } from "@deepseek-ai/dsh-llm";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, it } from "vitest";
import { fixture } from "./fixture.ts";

async function setup(options: Parameters<typeof fixture>[1] = {}) {
  const f = await fixture(undefined, options);
  await f.ctx.plugin(await import("@deepseek-ai/dsh-tool-fs"));
  const create = async (name: string) => (await f.ctx.agents.create({
    sessionId: SessionId(name), meta: { cwd: f.root },
    agentOptions: { provider: "test", model: "test" },
  })).agent;
  const root = await create("preview");
  const ordinary = await create("ordinary");
  await f.ctx.projectMode.setEnabled(root.id, true, 0, "enable");
  const file_path = join(f.root, "lines.txt");
  await writeFile(file_path, Array.from({ length: 10 }, (_, i) => String(i).repeat(500)).join("\n"));
  let id = 0;
  const read = (agent: Agent, args: object = {}) => f.ctx.tools.execute({
    agent, name: "read", arguments: { file_path, ...args },
    callId: ToolCallId(`file-${id++}`), signal: new AbortController().signal,
  });
  return { ...f, rootAgent: root, ordinary, read, file_path };
}

it("pages only open-ended reads by the thin Coordinator, with matching native UI and model output", async () => {
  const f = await setup();
  try {
    const preview = await f.read(f.rootAgent);
    expect(preview).toMatchObject({ isError: false, meta: { totalLines: 10, offset: 1 } });
    expect(preview.value).toMatchObject({ totalLines: 10, offset: 1 });
    expect((preview.meta as { lines: unknown[] }).lines).toHaveLength(4);
    expect(preview.content).toMatchObject([{ text: expect.stringContaining("offset=5") }]);
    const rest = await f.read(f.rootAgent, { offset: 5 });
    const full = await f.read(f.rootAgent, { limit: 10 });
    const lines = (r: typeof full) => (r.value as { lines: unknown[] }).lines;
    expect(lines(full)).toHaveLength(10);
    expect([...lines(preview), ...lines(rest)]).toEqual(lines(full));
    expect(lines(await f.read(f.ordinary))).toEqual(lines(full));
    expect((await f.read(f.rootAgent, { offset: 99 })).isError).toBe(true);
    await writeFile(f.file_path, "short\nfile");
    expect(await f.read(f.rootAgent)).toEqual(await f.read(f.ordinary));
  } finally { await f.dispose(); }
});

it.each([{ thinCoordinator: false }, { coordinatorReadPreviewChars: 0 }])(
  "uses native defaults when the preview is off (%j)", async (options) => {
    const f = await setup(options);
    try {
      expect(await f.read(f.rootAgent)).toEqual(await f.read(f.ordinary));
    } finally { await f.dispose(); }
  },
);
