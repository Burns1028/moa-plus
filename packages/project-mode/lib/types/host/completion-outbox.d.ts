import { SessionId } from "@deepseek-ai/dsh-session";
import { type ContentBlock } from "@deepseek-ai/dsh-llm";
import type { HostAccess } from "./host-access.ts";
/** Serializes result collection and durable native inbox admission. */
export declare class CompletionOutbox {
    private host;
    readonly normalizing: Set<SessionId>;
    readonly workerCuts: Map<SessionId, {
        turn: number;
        executed: boolean;
        inheritedEventCount: number;
        segmentStartSeq: number;
        lastSeq: number;
        resultAnchors: Record<string, {
            coordinatorTurn: number;
            segmentStartSeq: number;
            participationSeq: number;
        }>;
        messageIds: string[];
        handoffMessageIds: string[];
        finished: {
            turn: number;
            executed: boolean;
            seq: number;
            reason: "error" | "completed" | "aborted" | "max-tokens" | "refusal";
            time: number;
            messageIds: string[];
            lastAssistant?: {
                messageId: string;
                seq: number;
                content: readonly ContentBlock[];
            } | undefined;
        }[];
        consumed: string[];
        lastAssistant?: {
            messageId: string;
            seq: number;
            content: readonly ContentBlock[];
        } | undefined;
    }>;
    readonly claimed: Map<SessionId, Set<string>>;
    private ingestions;
    private admissions;
    private retries;
    constructor(host: HostAccess);
    dispose(): void;
    ingest(workerId: SessionId): Promise<void>;
    private ingestCompletion;
    consume(targetId: SessionId, messageId: string): Promise<void>;
    deliver(parentId: SessionId): Promise<void>;
    private admitDeliveries;
    private admitTarget;
}
