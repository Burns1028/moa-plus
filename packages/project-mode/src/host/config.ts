import z from "@deepseek-ai/schemastery";
export interface Config {
  backgroundStrategy: "after-seconds" | "new-message" | "llm-judge";
  backgroundAfterSeconds: number;
  /** Unconditionally promote any slow foreground tool to background after this many seconds even without incoming messages (0 disables). */
  slowToolBackgroundAfterSeconds: number;
  dataDirectory: string;
  /** Assign inspection and execution to specialists for the whole MoA conversation. */
  thinCoordinator: boolean;
  /** Native tools reserved for Workers when thinCoordinator is true. */
  coordinatorHeavyTools: string[];
  /** Store oversized Worker reports in a per-session directory. */
  sessionScopedMemory: boolean;
  /** Set a limit to archive oversized Worker reports and deliver a preview. */
  workerReportInlineMaxChars?: number;
  /** Grace window (ms) before TurnCoordination notifies Coordinator that idle Workers are only held open by lingering background tools. */
  idleBackgroundGraceMs: number;
  coordinatorHiddenTools: string[];
  progressTextMaxChars: number;
  retryInitialDelayMs: number;
  retryMaxDelayMs: number;
  retryMaxAttempts: number;
}
export const Config: z<Config> = z.object({
  backgroundStrategy: z.union(["after-seconds", "new-message", "llm-judge"]).default("llm-judge"),
  backgroundAfterSeconds: z.number().min(0).default(10),
  slowToolBackgroundAfterSeconds: z.number().min(0).default(180),
  dataDirectory: z.string().default("."),
  thinCoordinator: z.boolean().default(true),
  coordinatorHeavyTools: z
    .array(z.string())
    .default([
      "todo_write",
      "skill",
      "create_goal",
      "get_goal",
      "update_goal",
      "pwsh",
      "bash",
      "job_list",
      "job_output",
      "job_kill",
      "working_directory",
      "apply_patch",
      "edit",
      "write",
      "read",
      "glob",
      "grep",
      "read_image",
      "web_search",
      "web_fetch",
    ]),
  sessionScopedMemory: z.boolean().default(true),
  workerReportInlineMaxChars: z.number().min(500).step(1),
  idleBackgroundGraceMs: z.number().min(0).default(90000),
  coordinatorHiddenTools: z
    .array(z.string())
    .default([
      "subagent",
      "subagent_fork",
      "list_agents",
      "send_message",
      "interrupt_agent",
      "list_subagent_models",
      "workflow",
    ]),
  progressTextMaxChars: z.number().min(1).default(100),
  retryInitialDelayMs: z.number().min(10).default(1000),
  retryMaxDelayMs: z.number().min(10).default(30000),
  retryMaxAttempts: z.number().min(0).step(1).default(5),
});
