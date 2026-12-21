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
    /** Inline char threshold for Worker final reports delivered to Coordinator; larger reports offload to disk with a pointer. */
    workerReportInlineMaxChars: number;
    /** Grace window (ms) before TurnCoordination notifies Coordinator that idle Workers are only held open by lingering background tools. */
    idleBackgroundGraceMs: number;
    coordinatorHiddenTools: string[];
    progressTextMaxChars: number;
    retryInitialDelayMs: number;
    retryMaxDelayMs: number;
    retryMaxAttempts: number;
}
export declare const Config: z<Config>;
