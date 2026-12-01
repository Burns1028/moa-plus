import { SessionId } from "@deepseek-ai/dsh-session";
import type { SessionProjectionStateMap } from "@deepseek-ai/dsh-session-projection/types";
import type { ProjectSnapshot, WorkerView, VerificationStatusView } from "../shared/index.ts";
import type { RecordState } from "./state.ts";
interface SnapshotInput {
    sessionId: SessionId;
    record: RecordState;
    workers: WorkerView[];
    memberIds: ReadonlySet<string>;
    boundary: SessionProjectionStateMap["turnBoundary"] | undefined;
    waiting: boolean;
    pendingSteerCount: number;
    verification?: VerificationStatusView;
    streamEpoch: string;
}
/** Assemble a transport view from already-observed native and durable facts. */
export declare function buildProjectSnapshot({ sessionId, record: r, workers, memberIds, boundary, waiting, pendingSteerCount, verification, streamEpoch, }: SnapshotInput): ProjectSnapshot;
export {};
