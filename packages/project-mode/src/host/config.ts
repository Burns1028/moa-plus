import z from "@deepseek-ai/schemastery";
export type CompletionVerificationMode =
  | boolean
  | "on-demand"
  | "risk-triggered";
export interface Config {
  backgroundStrategy: "after-seconds" | "new-message" | "llm-judge";
  backgroundAfterSeconds: number;
  /** Unconditionally promote any slow foreground tool to background after this many seconds even without incoming messages (0 disables). */
  slowToolBackgroundAfterSeconds: number;
  completionVerification: CompletionVerificationMode;
  dataDirectory: string;
  /** Keep Coordinator cognitively thin by suppressing heavy execution/noisy tools. */
  thinCoordinator: boolean;
  /** Soft character budget for an unpaged thin Coordinator read. Zero uses the native window. */
  coordinatorReadPreviewChars: number;
  /** Heavy execution and high-entropy inspection tools reserved for Workers when thinCoordinator is true. */
  coordinatorHeavyTools: string[];
  /** Isolate per-session notes.md / archived.md / reports under .moa/sessions/<projectId> while sharing context/. */
  sessionScopedMemory: boolean;
  /** Inline char threshold for Worker final reports delivered to Coordinator; larger reports offload to disk with a pointer. */
  workerReportInlineMaxChars: number;
  /** Maximum consecutive blind-verification rework cycles per task without new human input before halting cleanly. */
  maxVerificationReworks: number;
  /** Grace window (ms) before TurnCoordination notifies Coordinator that idle Workers are only held open by lingering background tools. */
  idleBackgroundGraceMs: number;
  /** Maximum time (ms) hidden Rubric Builder / Blind Verifier may run before halting cleanly and releasing Coordinator turn closure (0 disables). */
  verificationTimeoutMs: number;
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
  completionVerification: z
    .union([z.const("risk-triggered"), z.const("on-demand"), z.boolean()])
    .default("risk-triggered"),
  dataDirectory: z.string().default("."),
  thinCoordinator: z.boolean().default(true),
  coordinatorReadPreviewChars: z.number().min(0).step(1).default(2048),
  coordinatorHeavyTools: z
    .array(z.string())
    .default([
      "pwsh",
      "bash",
      "edit",
      "write",
      "grep",
      "read_image",
      "web_search",
      "web_fetch",
    ]),
  sessionScopedMemory: z.boolean().default(true),
  workerReportInlineMaxChars: z.number().min(500).step(1).default(6000),
  maxVerificationReworks: z.number().min(1).step(1).default(3),
  idleBackgroundGraceMs: z.number().min(0).default(90000),
  verificationTimeoutMs: z.number().min(0).default(300000),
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
