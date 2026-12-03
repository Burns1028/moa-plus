import type { Context } from "@deepseek-ai/cordis";
import { SessionId } from "@deepseek-ai/dsh-session";
import type { Agent } from "@deepseek-ai/dsh-agent";
import type { HostAccess } from "./host-access.ts";
export interface LingeringBackgroundEntry {
    workerId: SessionId;
    name: string;
    lastTurnEndSeq: number;
    runningJobs: Array<{
        id: string;
        label: string;
    }>;
}
/** Snapshot an idle live worker's lingering background job state (if any). */
export declare function inspectLingeringBackground(ctx: Context, workerId: SessionId, name: string): LingeringBackgroundEntry | undefined;
/** Deterministic per-worker reminder key for an idle worker's lingering background state. */
export declare function lingeringBackgroundKey(entry: LingeringBackgroundEntry): string;
/** Event-driven native turn closure. No worker lock is held while waiting. */
export declare class TurnCoordination {
    private host;
    readonly waiting: Set<string>;
    constructor(host: HostAccess);
    guardTurn(agent: Agent, signal: AbortSignal): Promise<void>;
    freezeTurn(parentId: SessionId, turn: number, parentReason: string): Promise<void>;
}
