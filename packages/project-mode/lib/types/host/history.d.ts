import type { SessionId } from "@deepseek-ai/dsh-session";
import type { WorkerHistoryPage } from "../shared/index.ts";
import type { HostAccess } from "./host-access.ts";
/** The caller has selected direct children. Only materialize evidence at the end of a wait. */
export declare function toolHistory(host: HostAccess, workerId: SessionId, signal: AbortSignal, seqs?: number[]): Promise<{
    results: ({
        seq: number;
        text: string;
        diffs?: undefined;
    } | {
        seq: number;
        text: string;
        diffs: import("@deepseek-ai/dsh-util-values").JsonValue[];
    } | {
        seq: number;
        text: string;
        diffs: {
            path: string;
            oldText: null;
            newText: string;
        }[];
    })[];
    tools?: undefined;
} | {
    tools: {
        description?: string | undefined;
        path?: string | undefined;
        seq: import("@deepseek-ai/dsh-session").SessionSeq;
        name: string;
        isError: boolean;
    }[];
    results?: undefined;
} | {
    results?: undefined;
    tools?: undefined;
}>;
/** A relative window over committed dialogue, indexed from its newest message. */
export declare function readHistory(host: HostAccess, parentId: SessionId, workerId: SessionId, offset: number, limit: number, signal: AbortSignal): Promise<WorkerHistoryPage>;
