import type { Context } from "@deepseek-ai/cordis";
import type { Agent } from "@deepseek-ai/dsh-agent";
export declare const accessRoles: {
    readonly read_write_and_run: "LocalExecutor";
    readonly read_only: "Reader";
    readonly read_write: "Editor";
    readonly read_and_search_web: "Researcher";
    readonly native_tools: "Executor";
};
export declare const acceptedRoleEnum: readonly [...("LocalExecutor" | "Reader" | "Editor" | "Researcher" | "Executor")[], "Investigator", "Critic", "Explorer", "Planner", "Deep Research", "General-purpose"];
export type WorkerRole = (typeof acceptedRoleEnum)[number];
/** Restrict inherited tools while keeping the worker's own communication tools. */
export declare function applyRoleRestrictions(ctx: Context, agent: Agent, role: WorkerRole): {
    allow: string[];
    dispose: () => void;
} | undefined;
