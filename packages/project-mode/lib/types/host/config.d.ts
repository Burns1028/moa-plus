import z from "@deepseek-ai/schemastery";
export type CompletionVerificationMode = boolean | "on-demand" | "risk-triggered";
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
export declare const Config: z<Config>;
