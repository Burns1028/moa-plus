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

/** A native end can also follow a halted review or a tool-only message. */
export function deliveryGap(events, participants, verification) {
  const end = events.findLast(e => e.type === 'turn/end');
  const final = events.findLast(e => e.type === 'assistant/message');
  if (end?.data.reason.kind !== 'completed') return 'turn-incomplete';
  if (!final || final.data.interrupted || final.seq >= end.seq || final.data.turn !== end.data.turn ||
      observeNativeOutcome(events).terminalCandidate.seq === null) return 'missing-final-answer';
  const reviewed = participants.some(p => p.kind === 'verifier' || p.kind === 'builder');
  if ((reviewed || verification) && (verification?.phase !== 'passed' || verification.turn !== end.data.turn))
    return 'review-not-passed';
  for (const participant of participants) {
    if (participant.status !== 'idle') return 'active-agent';
    const jobs = new Set();
    for (const e of participant.events) {
      if (e.type === 'job/registered') jobs.add(e.data.jobId);
      if (e.type === 'job/settled') jobs.delete(e.data.jobId);
    }
    if (jobs.size) return 'active-job';
  }
  return null;
}
