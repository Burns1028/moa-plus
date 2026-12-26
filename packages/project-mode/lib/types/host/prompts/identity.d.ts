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
export declare function identityMessage(identity: MoAIdentity): string;
/** Match the exact prefix of assignments saved before role-aware identities. */
export declare function legacyReportingInstructions(contextIndex: string, notes: string, archived: string): string;
