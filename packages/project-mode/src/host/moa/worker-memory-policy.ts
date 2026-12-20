import type { Context } from "@deepseek-ai/cordis";
import type { Agent } from "@deepseek-ai/dsh-agent";
import type { LegacyProjectPaths } from "../../shared/index.ts";
import type { FileSystem } from "@deepseek-ai/dsh-fs";
import type { ShellExecutor } from "@deepseek-ai/dsh-shell";
import type { SandboxPolicyService } from "@deepseek-ai/dsh-sandbox-policy";

export interface WorkerMemoryPolicyBinding {
  filesystem: FileSystem;
  shell: ShellExecutor | undefined;
  policy: SandboxPolicyService;
  notes: string;
  archived: string;
  restricted: boolean;
  dispose: () => void;
}

/**
 * Windows ACL record protection in dsh-sandbox-local only supports
 * `workspace-write` with a single writable workspace root. When the user
 * explicitly selects `danger-full-access` (or additional writable roots) on
 * Windows, attaching `readOnlyPaths` causes every shell command to fail with
 * `READ_ONLY_PATH_UNSUPPORTED`. Keep OS-level `restrictReadOnly` everywhere it
 * is supported, and fall back to tool/session isolation when Windows full-access
 * mode opts out of ACL confinement.
 */
function supportsSessionReadOnlyRestriction(
  policy: SandboxPolicyService,
  shell: ShellExecutor | undefined,
  agent: Agent,
): boolean {
  if (process.platform !== "win32" || !shell) return true;
  if (typeof policy.resolve !== "function") return true;
  try {
    const resolved = policy.resolve({ session: agent.session });
    if (!resolved) return true;
    if (resolved.mode === "danger-full-access") return false;
    const extraRoots =
      "additionalWritableRoots" in resolved
        ? (resolved as { additionalWritableRoots?: readonly unknown[] })
            .additionalWritableRoots
        : undefined;
    if (extraRoots?.length) return false;
  } catch {
    return true;
  }
  return true;
}

/** Bind the native session policy; keep it until this activation's work joins. */
export function bindWorkerMemoryPolicy(
  ctx: Context,
  agent: Agent,
  paths: Pick<LegacyProjectPaths, "notes" | "archived">,
  previous?: WorkerMemoryPolicyBinding,
): WorkerMemoryPolicyBinding {
  const presets = ctx.get("agentPresets");
  // Cordis get() returns a fresh trace proxy; implementation records own the
  // stable identities needed for reconciliation and provider replacement.
  const filesystem: FileSystem | undefined =
    presets?.serviceFor(agent, "fs") ?? agent.ctx.reflect._getImpl("fs")?.value;
  const shell: ShellExecutor | undefined =
    presets?.serviceFor(agent, "shell") ??
    agent.ctx.reflect._getImpl("shell")?.value;
  const policy: SandboxPolicyService | undefined =
    presets?.serviceFor(agent, "sandboxPolicy") ??
    agent.ctx.reflect._getImpl("sandboxPolicy")?.value;
  if (
    !filesystem?.supportsReadOnlyPaths ||
    (shell && !shell.supportsReadOnlyPaths) ||
    typeof policy?.restrictReadOnly !== "function"
  )
    throw new Error(
      "project-mode/native-readonly-path-incompatible: Workers require the matching native sandboxed filesystem, Bash executor, and session policy to protect Coordinator records",
    );
  const restricted = supportsSessionReadOnlyRestriction(policy, shell, agent);
  if (
    previous?.filesystem === filesystem &&
    previous.shell === shell &&
    previous.policy === policy &&
    previous.notes === paths.notes &&
    previous.archived === paths.archived &&
    previous.restricted === restricted
  )
    return previous;
  const binding: WorkerMemoryPolicyBinding = {
    filesystem,
    shell,
    policy,
    notes: paths.notes,
    archived: paths.archived,
    restricted,
    dispose: restricted
      ? policy.restrictReadOnly(agent.id, [paths.notes, paths.archived])
      : () => {},
  };
  // New policy is present before the replaced activation/service contribution leaves.
  previous?.dispose();
  return binding;
}
