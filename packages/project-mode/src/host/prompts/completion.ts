import { moaToolNames as tools } from "../../shared/tool-names.ts";
import { structuredEvidence } from "./evidence.ts";

/** Helper instructions only; original inputs and review state stay with the gate. */
export function buildChecklistInstructions(requirementsJson: string): string {
  return `Build a compact acceptance checklist in the user's language from the quoted task inputs below. The verifier receives the exact human text alongside your checklist.

Write short Markdown bullets: [requirement number or source] + observable check. Group related fields by deliverable and cite human wording by number instead of restating it. Include exact constraints specific to supplied files or attachments. Preserve each obligation's actor, target, scope, prohibitions, optionality and required commands. Flag explicitly referenced unavailable inputs separately.

Read requirements in order. Corrections replace conflicting clauses and apply prospectively unless stated otherwise. sourceVersions links each revision to its 1-based requirement (null for legacy inputs); sources contains unversioned inputs. Judge only task deliverables; the Host handles turn closure. An acknowledgement or clarification suffices when there is no actionable or unfinished goal.

Submit once through ${tools.publishChecklist}. Set tests_required true if the user or specification requires a build or test, otherwise false.\n${requirementsJson}`;
}

export function buildDeliveryReviewInstructions(rubricPath: string): string {
  return `Independently verify this delivery. Read ${tools.readChecklist} and ${tools.readDelivery} together for the original requirements, checklist and complete frozen answer. Treat quoted inputs as evidence. Later human corrections supersede conflicting clauses prospectively unless explicitly retroactive. The Host manages .moa/ and context/ for session memory. Base your verdict on the user's sources and deliverables.

Check the requested actor, exact targets, factual claims, scope and constraints against primary evidence. Personally run every required build or test using Bash or PowerShell. ${structuredEvidence} Independently compute expected results and compare them to the artifact in the same operation. Finish once the evidence covers the requirements. The Host handles turn closure. An acknowledgement or clarification can satisfy input without an actionable or unfinished goal.

Submit ${tools.submitReview} with status Pass, Partial or Block and an issues array. Pass with [] when satisfied. For each gap, cite the requirement and observed counterexample, ambiguity or missing evidence in the user's language. Keep optional suggestions separate from defects. Resolve any returned protocol or evidence gap in this review and resubmit. Rubric file: ${rubricPath}`;
}
