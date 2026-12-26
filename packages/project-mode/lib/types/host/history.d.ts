import type { SessionId } from "@deepseek-ai/dsh-session";
import type { WorkerHistoryPage } from "../shared/index.ts";
import type { HostAccess } from "./host-access.ts";
/** The caller has selected direct children. Only materialize evidence at the end of a wait. */
export declare function toolHistory(host: HostAccess, workerId: SessionId, signal: AbortSignal, seqs?: number[]): Promise<{
    results: ({
        isError?: boolean | undefined;
        resultSeq?: number | undefined;
        pending?: boolean | undefined;
        seq: number;
        text: string;
    } | {
        diffs: import("@deepseek-ai/dsh-util-values").JsonValue[];
        isError?: boolean | undefined;
        resultSeq?: number | undefined;
        pending?: boolean | undefined;
        seq: number;
        text: string;
    } | {
        diffs: {
            path: string;
            oldText: null;
            newText: string;
        }[];
        isError?: boolean | undefined;
        resultSeq?: number | undefined;
        pending?: boolean | undefined;
        seq: number;
        text: string;
    })[];
    tools?: undefined;
    evidenceUnavailable?: undefined;
} | {
    tools: ({
        description?: string | undefined;
        path?: string | undefined;
        pending: boolean;
        seq: number;
        name: string;
    } | {
        description?: string | undefined;
        path?: string | undefined;
        isError: boolean;
        seq: number;
        name: string;
    })[];
    results?: undefined;
    evidenceUnavailable?: undefined;
} | {
    results?: undefined;
    tools?: undefined;
    evidenceUnavailable?: undefined;
} | {
    evidenceUnavailable: true;
    results?: undefined;
    tools?: undefined;
}>;
/** A relative window over committed dialogue, indexed from its newest message. */
export declare function readHistory(host: HostAccess, parentId: SessionId, workerId: SessionId, offset: number, limit: number, signal: AbortSignal): Promise<WorkerHistoryPage>;
