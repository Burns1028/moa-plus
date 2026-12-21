import type { Context } from "@deepseek-ai/cordis";
import type { Agent } from "@deepseek-ai/dsh-agent";
export const publicRoleEnum = ["Executor", "Reader", "Researcher"] as const;
// Earlier assignments and saved sessions retain their original tool permissions.
export const acceptedRoleEnum = [
  ...publicRoleEnum,
  "Investigator",
  "Critic",
  "Explorer",
  "Planner",
  "Deep Research",
  "General-purpose",
] as const;
export type WorkerRole = (typeof acceptedRoleEnum)[number];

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
      names = ["glob", "grep", "read", "read_image", "web_search", "web_fetch"];
      break;
    case "Reader":
    case "Critic":
      names = ["glob", "grep", "read", "read_image"];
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
