import { isAbsolute } from "node:path";

export interface MoAIdentity {
  id: string;
  /** Older assignment messages predate the role field. */
  role?: string;
  outcomes?: Record<string, string>;
  workdir: string;
  isolated: boolean;
  reportTo: string;
  reportingInstructions?: string;
}

/** Identity is dialogue content; it never personalizes the system prompt. */
export function identityMessage(identity: MoAIdentity): string {
  if (!isAbsolute(identity.workdir))
    throw new Error("project-mode/workdir-not-absolute");
  const role = identity.role ? `Role: ${identity.role}\n` : "";
  const outcomes = identity.outcomes ? `\nShared assignments by agent ID: ${JSON.stringify(identity.outcomes)}` : "";
  const legacy = identity.reportingInstructions ? `\nReporting instructions: ${identity.reportingInstructions}` : "";
  return `Agent ID: ${identity.id}\n${role}Workdir: ${identity.workdir} (${identity.isolated ? "Isolated" : "Shared"})\nReport to: ${identity.reportTo}${outcomes}${legacy}`;
}

/** Match the exact prefix of assignments saved before role-aware identities. */
export function legacyReportingInstructions(
  contextIndex: string,
  notes: string,
  archived: string,
): string {
  return `Report the finding and its evidence. Optional memory for prior work only: ${contextIndex}, ${notes}, ${archived} (notes and archive are Coordinator-owned, read-only).`;
}
