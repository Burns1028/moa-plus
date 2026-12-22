import type { Context } from "@deepseek-ai/cordis";
import type { Agent } from "@deepseek-ai/dsh-agent";
export type WorkerRole = "Executor" | "General-purpose" | "LocalExecutor" | "Reader" | "Editor" | "Investigator" | "Critic" | "Researcher" | "Deep Research" | "Explorer" | "Planner";
/** Restrict inherited tools while keeping the worker's own communication tools. */
export declare function applyRoleRestrictions(ctx: Context, agent: Agent, role: WorkerRole): {
    allow: string[];
    dispose: () => void;
} | undefined;
