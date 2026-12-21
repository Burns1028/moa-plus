import type { Context } from "@deepseek-ai/cordis";
import type { Agent } from "@deepseek-ai/dsh-agent";
import type { ProjectPaths } from "../shared/index.ts";
import { resolve, dirname } from "node:path";
import type { HostAccess } from "./host-access.ts";

/** Persist an oversized Worker report to the session's private reports/ folder. */
export async function writeOffloadedReport(
  host: HostAccess,
  agent: Agent,
  project: { workspacePath: string; paths: ProjectPaths },
  filename: string,
  content: string,
  signal: AbortSignal,
): Promise<string | undefined> {
  try {
    const { fs, policy } = filesystem(host.ctx, agent);
    if (policy?.mode === "read-only") return undefined;
    const workspace = await fs.resolve(project.workspacePath, { signal });
    const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, "_");
    const reportsDir = "reports" in project.paths ? project.paths.reports : resolve(dirname(project.paths.notes), "reports");
    const rawTarget = resolve(reportsDir, safeName);
    const target = await fs.resolve(rawTarget, {
      cwd: project.workspacePath,
      signal,
    });
    if (!fs.contains(workspace, target)) return undefined;
    await fs.writeText(target, content, undefined, signal, policy);
    return rawTarget;
  } catch (error) {
    if (signal.aborted) throw error;
    host.ctx.logger.warn(`project-mode: offload report failed: ${String(error)}`);
    return undefined;
  }
}

function filesystem(ctx: Context, agent: Agent) {
  const presets = ctx.get("agentPresets");
  const fs = presets?.serviceFor(agent, "fs") ?? agent.ctx.get("fs");
  if (!fs) throw new Error("project-mode/filesystem-unavailable");
  const policy = (
    presets?.serviceFor(agent, "sandboxPolicy") ??
    agent.ctx.get("sandboxPolicy")
  )?.resolve({ session: agent.session });
  if (fs.sandboxMode && !policy)
    throw new Error("project-mode/missing-filesystem-policy");
  return { fs, policy };
}
