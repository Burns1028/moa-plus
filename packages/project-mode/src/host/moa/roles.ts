import type { Context } from "@deepseek-ai/cordis";
import type { Agent } from "@deepseek-ai/dsh-agent";
import type { WorkAssignment } from "./agents.ts";

export const shellTools = ["pwsh", "bash"];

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
        ...shellTools,
        "job_output",
      ];
      break;
    case "Critic":
      names = [
        "glob",
        "grep",
        "read",
        "read_image",
        ...shellTools,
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
