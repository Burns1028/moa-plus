import type { Agent } from "@deepseek-ai/dsh-agent";
import type { HostAccess } from "../host-access.ts";
/** DSH snapshots tools after inbox claim and before pre-step. Never change a running batch. */
export declare function bindSynthesis(host: HostAccess): {
    active: (agent: Agent) => boolean;
    hides: (agent: Agent, section: string) => boolean;
};
