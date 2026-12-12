import type { Context } from "@deepseek-ai/cordis";
import type { Agent } from "@deepseek-ai/dsh-agent";
import type { WorkAssignment } from "./agents.ts";
import { z } from "zod";

const readWindow = z.strictObject({
  path: z.string(),
  offset: z.literal(1),
  totalLines: z.number().int(),
  lines: z.array(z.strictObject({ number: z.number().int(), text: z.string() })),
});

/** Let the native read renderer produce a consistent continuation and file card.
 * Explicit windows, SDK clients and downstream policy decisions retain their own result. */
export function bindReadPreview(agent: Agent, budget: number) {
  return agent.ctx.on("tools/post-execute", async (exec, result, next) => {
    const decision = await next();
    if (exec.agent !== agent || exec.name !== "read" || exec.parent !== undefined ||
        exec.signal.aborted || result.isError || decision.kind !== "accept" ||
        "content" in decision || "value" in decision) return decision;
    const args = exec.arguments;
    if (!args || typeof args !== "object" || !("file_path" in args) ||
        "limit" in args || "offset" in args) return decision;
    const parsed = readWindow.safeParse(result.value);
    if (!parsed.success) return decision;
    const { lines } = parsed.data;
    let length = 0;
    const end = lines.findIndex(({ text }) => (length += text.length + 1) > budget);
    if (end < 0 || lines.length < 2) return decision;
    // Always show at least one whole line, even when that line exceeds the budget.
    return {
      kind: "accept",
      value: { ...parsed.data, lines: lines.slice(0, Math.max(1, end)) },
      additionalContexts: decision.additionalContexts,
    };
  });
}

export const READ_ONLY_ROLES = new Set<WorkAssignment["role"]>([
  "Investigator",
  "Critic",
  "Researcher",
  "Explorer",
  "Planner",
  "Deep Research",
]);

export const EXECUTION_ROLES = new Set<WorkAssignment["role"]>([
  "Executor",
  "General-purpose",
]);

/** Restrict inherited execution tools by cognitive role; own MoA communication tools remain available. */
export function applyRoleRestrictions(
  ctx: Context,
  agent: Agent,
  role: WorkAssignment["role"],
): () => void {
  if (role === "Executor" || role === "General-purpose") return () => {};
  let names: readonly string[];
  switch (role) {
    case "Investigator":
      names = [
        "glob",
        "grep",
        "read",
        "read_image",
        "web_search",
        "web_fetch",
        "pwsh",
        "bash",
        "job_output",
      ];
      break;
    case "Critic":
      names = [
        "glob",
        "grep",
        "read",
        "read_image",
        "pwsh",
        "bash",
        "job_output",
      ];
      break;
    case "Researcher":
      names = ["web_search", "web_fetch", "read", "glob", "grep"];
      break;
    case "Deep Research":
      names = ["web_search", "web_fetch"];
      break;
    case "Explorer":
    case "Planner":
    default:
      names = ["glob", "grep", "read"];
      break;
  }
  const available = names.filter((name) => !!ctx.tools.get(name, agent));
  return agent.ctx.tools.restrict({ allow: available });
}
