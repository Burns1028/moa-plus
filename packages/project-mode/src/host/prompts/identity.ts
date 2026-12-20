import { isAbsolute } from "node:path";

export interface MoAIdentity {
  id: string;
  workdir: string;
  isolated: boolean;
  reportTo: string;
  reportingInstructions: string;
}

/** Identity is dialogue content; it never personalizes the system prompt. */
export function identityMessage(identity: MoAIdentity): string {
  if (!isAbsolute(identity.workdir))
    throw new Error("project-mode/workdir-not-absolute");
  return `Agent ID: ${identity.id}\nWorkdir: ${identity.workdir} (${identity.isolated ? "Isolated" : "Shared"})\nReport to: ${identity.reportTo}\nReporting instructions: ${identity.reportingInstructions}`;
}

export function workerReportingInstructions(
  contextIndex: string,
  notes: string,
  archived: string,
): string {
  return `Report the finding and its evidence. Optional memory for prior work only: ${contextIndex}, ${notes}, ${archived} (notes and archive are Coordinator-owned, read-only).`;
}
