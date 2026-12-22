import { type MoAWorkspaceRecord } from "./workspaces.ts";
import { SessionId, type SessionEvent, type SessionSeq } from "@deepseek-ai/dsh-session";
import type { SubagentProvider } from "@deepseek-ai/dsh-subagent";
/** Native continuation manager reserves the child and owns activation. */
export declare function createHistoryBranchProvider(loadSeed: (id: SessionId) => readonly SessionEvent[] | undefined): SubagentProvider;
/** The inclusive committed watermark is selected by the caller observing the source. */
export declare function prepareHistoryBranch(events: readonly SessionEvent[], watermark: SessionSeq): SessionEvent[];
import type { Agent } from "@deepseek-ai/dsh-agent";
import type { HostAccess } from "../host-access.ts";
import { type WorkerOperations } from "../worker-operations.ts";
import type { ControlReceipt } from "../../shared/index.ts";
import type { WorkerRole } from "./roles.ts";
export type { WorkerRole } from "./roles.ts";
export type WorkerEffort = "low" | "medium" | "high";
export interface WorkAssignment {
    name: string;
    task: string;
    role: WorkerRole;
    source?: string;
    workspace?: "auto" | "shared" | "isolated";
    reportTo?: string;
    nested?: boolean;
    effort?: WorkerEffort;
    model?: string;
}
export interface AgentDescriptor {
    id: string;
    creatorId: string;
    reportTo: string;
    role: WorkerRole;
    nested: boolean;
    sourceDirectory: string;
    workspaceMode: "auto" | "shared" | "isolated";
    effort?: WorkerEffort;
    model?: string;
    workspace?: MoAWorkspaceRecord;
    forkOperation?: string;
    workspaceIncomplete?: boolean;
}
export interface TeamObservation {
    ids?: string[];
    resultSeqs?: number[];
    wait?: "all" | "selected";
    timeoutMs?: number;
    history?: {
        offset: number;
        limit: number;
    };
}
/** Views are derived from native Agents and Project membership; no agent loop is duplicated. */
export declare class MoAAgents {
    private host;
    private workers;
    private waiting;
    private dispatches;
    private unregisterFork?;
    dispose(): void;
    constructor(host: HostAccess, workers: WorkerOperations);
    descriptor(id: SessionId): AgentDescriptor | undefined;
    lifecycle(agent: Agent): "Idle" | "Waiting" | "Running" | "Aborting" | "Zombie";
    private workspaceManager;
    dispatch(agent: Agent, tasks: WorkAssignment[], operationId: string, signal: AbortSignal): Promise<(ControlReceipt | import("../../shared/index.ts").WorkerView | import("../../shared/index.ts").WorkerHistoryPage)[]>;
    private validateAssignments;
    private startAssignments;
    branch(agent: Agent, sourceId: SessionId, item: WorkAssignment, operationId: string, signal: AbortSignal): Promise<ControlReceipt | import("../../shared/index.ts").WorkerView | import("../../shared/index.ts").WorkerHistoryPage>;
    private prepareFork;
    private recoveryState;
    needsRecovery(record: import("../state.ts").RecordState): boolean;
    private clearWorkspace;
    /** Startup reconciliation cleans abandoned preparations and removed native families. */
    recover(agent: Agent, signal: AbortSignal): Promise<void>;
    stopWork(agent: Agent, childId: SessionId, signal: AbortSignal, options?: {
        destroy?: boolean;
        continueWith?: string;
        operationId?: string;
    }): Promise<{
        workerId: SessionId;
        accepted: boolean;
        lifecycle: "deleted" | "Idle" | "Waiting" | "Running" | "Aborting" | "Zombie";
    }>;
    private awaitingReport;
    observe(agent: Agent, input: TeamObservation, signal: AbortSignal): Promise<{
        history?: import("../../shared/index.ts").WorkerHistoryPage[] | undefined;
        callerId: SessionId;
        children: {
            hasPendingBackground?: boolean | undefined;
            backgroundJobs?: {
                id: string;
                label: string;
            }[] | undefined;
            progressText?: string | undefined;
            status: "busy" | "idle" | null;
            phase: "failed" | "stopped" | "idle" | "starting" | "working" | "waiting-user" | "stopping" | "disconnected";
            workspaceBranch: string | undefined;
            results?: {
                seq: number;
                text: string;
            }[] | undefined;
            workerId: SessionId;
            name: string;
            role: string | undefined;
            tools: {
                seq: number;
                name: string;
                path?: string;
                description?: string;
                isError: boolean;
            }[] | undefined;
        }[];
    } | {
        reason: "interrupted";
        history?: import("../../shared/index.ts").WorkerHistoryPage[] | undefined;
        callerId: SessionId;
        children: {
            hasPendingBackground?: boolean | undefined;
            backgroundJobs?: {
                id: string;
                label: string;
            }[] | undefined;
            progressText?: string | undefined;
            status: "busy" | "idle" | null;
            phase: "failed" | "stopped" | "idle" | "starting" | "working" | "waiting-user" | "stopping" | "disconnected";
            workspaceBranch: string | undefined;
            results?: {
                seq: number;
                text: string;
            }[] | undefined;
            workerId: SessionId;
            name: string;
            role: string | undefined;
            tools: {
                seq: number;
                name: string;
                path?: string;
                description?: string;
                isError: boolean;
            }[] | undefined;
        }[];
    } | {
        reason: "done";
        history?: import("../../shared/index.ts").WorkerHistoryPage[] | undefined;
        callerId: SessionId;
        children: {
            hasPendingBackground?: boolean | undefined;
            backgroundJobs?: {
                id: string;
                label: string;
            }[] | undefined;
            progressText?: string | undefined;
            status: "busy" | "idle" | null;
            phase: "failed" | "stopped" | "idle" | "starting" | "working" | "waiting-user" | "stopping" | "disconnected";
            workspaceBranch: string | undefined;
            results?: {
                seq: number;
                text: string;
            }[] | undefined;
            workerId: SessionId;
            name: string;
            role: string | undefined;
            tools: {
                seq: number;
                name: string;
                path?: string;
                description?: string;
                isError: boolean;
            }[] | undefined;
        }[];
    } | {
        reason: "timeout";
        history?: import("../../shared/index.ts").WorkerHistoryPage[] | undefined;
        callerId: SessionId;
        children: {
            hasPendingBackground?: boolean | undefined;
            backgroundJobs?: {
                id: string;
                label: string;
            }[] | undefined;
            progressText?: string | undefined;
            status: "busy" | "idle" | null;
            phase: "failed" | "stopped" | "idle" | "starting" | "working" | "waiting-user" | "stopping" | "disconnected";
            workspaceBranch: string | undefined;
            results?: {
                seq: number;
                text: string;
            }[] | undefined;
            workerId: SessionId;
            name: string;
            role: string | undefined;
            tools: {
                seq: number;
                name: string;
                path?: string;
                description?: string;
                isError: boolean;
            }[] | undefined;
        }[];
    }>;
}
