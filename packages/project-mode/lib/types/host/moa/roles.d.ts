import type { Context } from "@deepseek-ai/cordis";
import type { Agent } from "@deepseek-ai/dsh-agent";
import type { WorkAssignment } from "./agents.ts";
/** Let the native read renderer produce a consistent continuation and file card.
 * Explicit windows, SDK clients and downstream policy decisions retain their own result. */
export declare function bindReadPreview(agent: Agent, budget: number): () => boolean;
export declare const READ_ONLY_ROLES: Set<import("./agents.ts").WorkerRole>;
export declare const EXECUTION_ROLES: Set<import("./agents.ts").WorkerRole>;
/** Restrict inherited execution tools by cognitive role; own MoA communication tools remain available. */
export declare function applyRoleRestrictions(ctx: Context, agent: Agent, role: WorkAssignment["role"]): () => void;
