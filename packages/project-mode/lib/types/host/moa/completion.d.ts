import type { Agent } from "@deepseek-ai/dsh-agent";
import type { HostAccess } from "../host-access.ts";
import type { RecordState } from "../state.ts";
declare module "@deepseek-ai/dsh-llm" {
    interface MessageSourceMap {
        "moa-completion": {
            kind: "moa-completion";
            form: "notice";
            summary: string;
        };
    }
}
/** A resumed task or an interactive clarification needs an explicit assignment. */
export declare function needsTaskContext(record: RecordState, agent: Agent, turn: number): boolean;
/** Bind to native pre-step and candidate-end events after the existing turn guard. */
export declare function bindDeliveryReview(host: HostAccess, synthesizing: (agent: Agent) => boolean): (agent: Agent) => void;
