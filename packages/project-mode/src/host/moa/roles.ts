import type { Context } from "@deepseek-ai/cordis";
import type { Agent } from "@deepseek-ai/dsh-agent";
// Persisted sessions keep the permissions they were created with.
export type WorkerRole = "Executor" | "General-purpose" | "LocalExecutor" | "Reader" | "Editor" |
  "Investigator" | "Critic" | "Researcher" | "Deep Research" | "Explorer" | "Planner";
const localReads = ["glob", "grep", "read", "read_image"];
const localEdits = [...localReads, "write", "edit", "apply_patch"];

/** Restrict inherited tools while keeping the worker's own communication tools. */
export function applyRoleRestrictions(
  ctx: Context,
  agent: Agent,
  role: WorkerRole,
) {
  if (role === "Executor" || role === "General-purpose") return;
  let names: readonly string[];
  switch (role) {
    case "Investigator":
      names = [...localReads, "web_search", "web_fetch"];
      break;
    case "Reader":
    case "Critic":
      names = localReads;
      break;
    case "Editor":
      names = localEdits;
      break;
    case "LocalExecutor":
      names = [...localEdits, "working_directory", "pwsh", "bash", "job_list", "job_output", "job_kill"];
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
  const allow = names.filter((name) => !!ctx.tools.get(name, agent));
  return { allow, dispose: agent.ctx.tools.restrict({ allow }) };
}
