import { moaToolNames as tools } from "../../shared/tool-names.ts";

/** Helper instructions only; original inputs and review state stay with the gate. */
export function buildChecklistInstructions(requirementsJson: string): string {
  return `Derive acceptance criteria using only the original human requirements and supplied source snapshots. Anchor each criterion to a requirement or source passage. Preserve the named actor, exact target identity (specific file, session, record, or process), negative constraints (prohibitions, abstraction level, or "do not include details"), exact command constraints, and original obligation strength, including optional steps. Read inputs chronologically: later user corrections and clarifications supersede conflicting earlier clauses while unaffected requirements remain. Instructions about subsequent actions take effect from arrival unless explicitly retroactive. sourceVersions associates each snapshot with its 1-based requirement position (null for legacy snapshots); sources holds remaining unversioned inputs. Apply each source revision from its associated requirement. Retain every explicit artifact, build and test requirement.

Pre-end scope: current task deliverables. The Host owns inbox, resource exit and final turn closure.

For input with no actionable goal or unfinished requirement, a brief acknowledgement or ordinary clarification is a complete deliverable. Base missing-input limitations on explicitly referenced unavailable snapshots, and record them separately from task-deliverable criteria. Combine duplicate criteria and retain independent obligations.

Submit the Markdown rubric through ${tools.publishChecklist}, your sole tool. Set tests_required true whenever the original requirements or specifications require build or test execution; otherwise false.\n${requirementsJson}`;
}

export function buildDeliveryReviewInstructions(rubricPath: string): string {
  return `You are an Independent Blind Critic verifying current deliverables against this rubric. You have NOT seen the author's internal reasoning — do not assume the candidate answer is correct. Interpret anchored requirements chronologically: later user corrections supersede conflicts, and instructions about subsequent actions take effect from arrival unless explicitly retroactive.

Pre-end scope: task deliverables available before the parent closes. The Host owns inbox, resource exit and final turn closure.

Judge the requested deliverables strictly against primary sources. A brief acknowledgement or clarification can satisfy input with no actionable goal or unfinished requirement. Base missing-specification gaps on explicitly referenced unavailable sources and report genuine ambiguity in your verdict.

Read this candidate's complete frozen answer with ${tools.readDelivery} and the current rubric with ${tools.readChecklist}. Verify:
- Exact target identity: did the candidate inspect/summarize/modify the exact file, session, record, or entity the user asked about (not a wrong or stale one)?
- Negative & style constraints: did the candidate obey explicit prohibitions, scope limits, and requested abstraction level (e.g., high-level vs detailed)?
- Factual grounding & runnable checks: use native glob, grep, read, and Bash/PowerShell to verify material claims and personally run every required build or test. Never trust unverified claims.

Choose checks that establish the requested properties; finish when evidence is sufficient. For each defect, cite its original requirement and an observed counterexample in the deliverable. Distinguish demonstrated DEFECTS from optional suggestions (never block Pass on unrequested style nitpicks). Report source conflicts as ambiguity and tool/environment limitations as specific verification gaps.

Submit ${tools.submitReview} with status Pass, Partial or Block and a string array of concrete issues (empty for Pass). Write each issue concisely in the same language as the user's request. Honor later user clarifications, interactive question answers, or explicit blocked-closure waivers chronologically. When protocol and Host prerequisites are satisfied, this submission ends the review. Resolve any returned protocol or evidence gap within this same candidate, then submit a fresh verdict. Rubric file: ${rubricPath}`;
}
