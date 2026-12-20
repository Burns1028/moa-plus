import type { Agent } from "@deepseek-ai/dsh-agent";
import type { ProjectPaths } from "../shared/index.ts";
import type { HostAccess } from "./host-access.ts";
/** Persist an oversized Worker report to the session's private reports/ folder. */
export declare function writeOffloadedReport(host: HostAccess, agent: Agent, project: {
    workspacePath: string;
    paths: ProjectPaths;
}, filename: string, content: string, signal: AbortSignal): Promise<string | undefined>;
