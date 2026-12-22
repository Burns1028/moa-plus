import type { Context } from "@deepseek-ai/cordis";
import type { Agent } from "@deepseek-ai/dsh-agent";
export declare const publicRoleEnum: readonly ["Reader", "Editor", "Executor", "Researcher"];
export declare const acceptedRoleEnum: readonly ["Reader", "Editor", "Executor", "Researcher", "Investigator", "Critic", "Explorer", "Planner", "Deep Research", "General-purpose"];
export type WorkerRole = (typeof acceptedRoleEnum)[number];
/** Restrict inherited tools while keeping the worker's own communication tools. */
export declare function applyRoleRestrictions(ctx: Context, agent: Agent, role: WorkerRole): {
    allow: string[];
    dispose: () => void;
} | undefined;
