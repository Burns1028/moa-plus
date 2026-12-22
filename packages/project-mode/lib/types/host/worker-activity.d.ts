import type { WorkerActivity, WorkerInputView, WorkerView } from "../shared/index.ts";
import type { HostAccess } from "./host-access.ts";
import { SessionId } from "@deepseek-ai/dsh-session";
/** The coordinator already has its assignments and delivered reports in history. */
export declare function workerInputContext(worker: WorkerView): {
    workerId: SessionId;
    name: string;
    role: string | undefined;
    phase: "failed" | "stopped" | "idle" | "starting" | "working" | "waiting-user" | "stopping" | "disconnected";
    availability: "live" | "cold" | "unavailable";
    workspaceBranch: string | undefined;
    progressText: string | undefined;
    queueLength: number | null | undefined;
    pendingSteerCount: number | null | undefined;
    pendingUserInputCount: number | undefined;
    inputs: WorkerInputView[] | null;
};
/** Read native committed messages and the native Inbox; no shadow task queue. */
export declare function readWorkerActivity(host: HostAccess, workerId: SessionId, signal?: AbortSignal, previewChars?: number): Promise<WorkerActivity>;
