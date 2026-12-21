/** Read-only native facts. A terminal candidate is never a completion verdict. */
export function observeNativeOutcome(events) {
  const end = events.findLast(event => event.type === 'turn/end');
  const index = events.findLastIndex(event => event.type === 'assistant/message');
  let terminalCandidate = { characters: 0, seq: null };
  if (index >= 0) {
    const event = events[index];
    const content = event.data.message.content;
    const characters = content.filter(block => block.type === 'text').reduce((sum, block) => sum + block.text.length, 0);
    // Closing the current step is normal. Starting another step/turn or doing
    // later tool work means this text was intermediate, not the last candidate.
    const continued = events.slice(index + 1).some(later =>
      later.type === 'step/start' || later.type === 'turn/start' || later.type.startsWith('tool/'));
    const hasText = content.some(block => block.type === 'text' && block.text.trim());
    if (hasText && !content.some(block => block.type === 'tool-call') && !continued)
      terminalCandidate = { characters, seq: event.seq };
  }
  return { endReason: end?.data.reason ?? null, lastTurnEndSeq: end?.seq ?? null, terminalCandidate };
}

/** A resumed session can have several agent instances. Forks share their parent's prefix. */
export function countToolErrors(agents) {
  const sessions = new Map(agents.map(agent => [agent.id, agent.session]));
  let count = 0;
  for (const session of sessions.values()) {
    for (const event of session.snapshotEvents()) {
      if (event.seq < session.inheritedEventCount) continue;
      if (event.type === 'tool/result' && event.data.message?.isError === true) count++;
    }
  }
  return count;
}

/** Park late reports before draining workers. Plain cancellation only ends the current turn. */
export async function stopEvaluation(root, subagents) {
  if (!root) return;
  async function stopRoot() {
    const cause = { kind: 'user' };
    if (typeof root.cancelAndJoin === 'function') await root.cancelAndJoin(cause);
    else root.cancel(cause); // Single-agent DSH without the MoA extension.
    await root.whenIdle();
  }
  // The parent may be waiting on a child. Start both stops and join both even on failure.
  const results = await Promise.allSettled([stopRoot(), subagents?.drainDescendants([root])]);
  const failed = results.find(result => result.status === 'rejected');
  if (failed) throw failed.reason;
}

/** A completed native turn can still lack a final reply or leave work running. */
export function deliveryGap(events, participants) {
  const end = events.findLast(e => e.type === 'turn/end');
  const final = events.findLast(e => e.type === 'assistant/message');
  if (end?.data.reason.kind !== 'completed') return 'turn-incomplete';
  if (!final || final.data.interrupted || final.seq >= end.seq || final.data.turn !== end.data.turn ||
      observeNativeOutcome(events).terminalCandidate.seq === null) return 'missing-final-answer';
  for (const participant of participants) {
    if (participant.status !== 'idle') return 'active-agent';
    if (participant.pendingBackground) return 'active-job';
    const jobs = new Set();
    for (const e of participant.events) {
      if (e.type === 'job/registered') jobs.add(e.data.jobId);
      if (e.type === 'job/settled') jobs.delete(e.data.jobId);
    }
    if (jobs.size) return 'active-job';
  }
  return null;
}
