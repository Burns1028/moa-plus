import { expect, it } from "vitest";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { SessionId } from "@deepseek-ai/dsh-session";
import { createUserMessage } from "@deepseek-ai/dsh-llm";
import { fixture, response } from "./fixture.ts";

it.each([true, false])("leaves workspace files alone and omits notes from model input (sessionScopedMemory=%s)", async sessionScopedMemory => {
  const f = await fixture(undefined, { sessionScopedMemory });
  try {
    const { agent } = await f.ctx.agents.create({
      sessionId: SessionId("memory-parent"),
      meta: { cwd: f.root },
      agentOptions: { provider: "test", model: "test" },
    });
    const mode = await f.ctx.projectMode.setEnabled(agent.id, true, 0, "enable");
    const dir = sessionScopedMemory ? join(f.root, ".moa", "sessions", mode.projectId!) : f.root;
    expect(mode.paths).toEqual({ root: f.root, reports: join(dir, "reports") });
    const notes = join(dir, "notes.md"), archived = join(dir, "archived.md"), context = join(f.root, "context");
    for (const file of [notes, archived, join(context, "index.md")])
      await expect(readFile(file)).rejects.toMatchObject({ code: "ENOENT" });

    await mkdir(dirname(notes), { recursive: true });
    await writeFile(notes, "Legacy user note, keep private");
    f.adapter.handler = () => response("Done");
    for (const text of ["Hello", "Another question"]) {
      agent.followup(createUserMessage({ source: { kind: "user" }, content: [{ type: "text", text }] }));
      await agent.whenIdle();
    }
    expect(f.adapter.requests).toHaveLength(2);
    for (const { messages } of f.adapter.requests) {
      expect(JSON.stringify(messages)).not.toMatch(/moa-notes|Legacy user note|moa_notes|moa_context/);
    }
    expect(await readFile(notes, "utf8")).toBe("Legacy user note, keep private");
    await expect(readFile(join(context, "index.md"))).rejects.toMatchObject({ code: "ENOENT" });
  } finally { await f.dispose(); }
});
