import test from 'node:test';
import assert from 'node:assert/strict';
import { countToolErrors, deliveryGap, observeNativeOutcome } from './outcome-observation.mjs';

const event = (type, seq, data = {}) => ({ type, seq, time: seq, data });
const assistant = (seq, text, extra = []) => event('assistant/message', seq, {
  turn: 1, step: 1, message: { role: 'assistant', source: { kind: 'model' }, content: [{ type: 'text', text }, ...extra] },
});
const start = event('turn/start', 0, { turn: 1 });
const step = event('step/start', 1, { turn: 1, step: 1 });
const finish = event('step/end', 3, { turn: 1, step: 1 });
const tool = { type: 'tool-call', id: 'call-1', name: 'read', arguments: '{}' };

test('tool failures count once per session across forks and retries without invalidating delivery', () => {
  const result = (seq, isError) => event('tool/result', seq, { message: { isError } });
  const agent = (id, events, inheritedEventCount = 0) => ({
    id, session: { inheritedEventCount, snapshotEvents: () => events },
  });
  const prefix = [start, step, result(2, true), result(3, false)];
  const root = [...prefix, assistant(4, 'done'), event('turn/end', 5, { turn: 1, reason: { kind: 'completed' } })];
  const fork = [...prefix, result(4, true), result(5, true), result(6, false)];
  const worker = agent('worker', fork, prefix.length);
  assert.equal(countToolErrors([agent('root', root), worker, worker]), 3);
  assert.equal(countToolErrors([agent('clean', [
    result(0, false), result(1, 'true'), event('tool/call', 2, { message: { isError: true } }),
  ])]), 0);
  assert.equal(deliveryGap(root, [{ status: 'idle', events: fork }]), null);
});

test('delivery requires an uninterrupted final answer on the completed turn', () => {
  const end = event('turn/end', 4, { turn: 1, reason: { kind: 'completed' } });
  const answer = assistant(2, 'done');
  const interrupted = assistant(2, 'partial');
  interrupted.data.interrupted = true;
  assert.equal(deliveryGap([start, step, answer, finish, end], []), null);
  assert.equal(deliveryGap([start, step, answer, finish], []), 'turn-incomplete');
  assert.equal(deliveryGap([start, step, finish, end], []), 'missing-final-answer');
  for (const message of [assistant(2, ' '), assistant(2, 'checking', [tool]), interrupted])
    assert.equal(deliveryGap([start, step, message, finish, end], []), 'missing-final-answer');
  const laterEnd = event('turn/end', 6, { turn: 2, reason: { kind: 'completed' } });
  assert.equal(deliveryGap([start, step, answer, finish, end, laterEnd], []), 'missing-final-answer');
});

test('work left running in another session prevents delivery', () => {
  const events = [start, step, assistant(2, 'done'), finish, event('turn/end', 4, { turn: 1, reason: { kind: 'completed' } })];
  const worker = { status: 'running', events: [event('job/registered', 1, { jobId: 'a' })] };
  assert.equal(deliveryGap(events, [worker]), 'active-agent');
  worker.status = 'idle';
  assert.equal(deliveryGap(events, [worker]), 'active-job');
  worker.events.push(event('job/settled', 2, { jobId: 'a' }));
  assert.equal(deliveryGap(events, [worker]), null);
  assert.equal(deliveryGap(events, [{ ...worker, pendingBackground: true }]), 'active-job');
});

test('final text survives ordinary step/end and records the actual last turn/end', () => {
  const result = observeNativeOutcome([start, step, assistant(2, 'done'), finish, event('turn/end', 4, { turn: 1, reason: { kind: 'completed' } })]);
  assert.deepEqual(result, { endReason: { kind: 'completed' }, lastTurnEndSeq: 4, terminalCandidate: { characters: 4, seq: 2 } });
  assert.equal(Object.hasOwn(result, 'completed'), false);
});

test('text in a tool-call message is commentary', () => {
  assert.deepEqual(observeNativeOutcome([start, step, assistant(2, 'Reading now', [tool])]).terminalCandidate, { characters: 0, seq: null });
});

test('a later native step or tool event makes earlier text intermediate', () => {
  for (const later of [event('step/start', 4, { turn: 1, step: 2 }), event('tool/call', 4), event('tool/result', 4), event('tool/ptc-dispatch', 4), event('turn/start', 4, { turn: 2 })])
    assert.deepEqual(observeNativeOutcome([start, step, assistant(2, 'Candidate'), finish, later]).terminalCandidate, { characters: 0, seq: null });
});

test('only the last assistant message can be the candidate', () => {
  assert.deepEqual(observeNativeOutcome([start, step, assistant(2, 'Earlier'), finish, event('step/start', 4), assistant(5, 'Checking', [tool])]).terminalCandidate, { characters: 0, seq: null });
});

test('a candidate can exist on an aborted turn without implying completion', () => {
  const reason = { kind: 'aborted', cause: { kind: 'user' } };
  const events = [start, step, assistant(2, 'A final candidate'), finish, event('turn/end', 4, { turn: 1, reason })];
  const result = observeNativeOutcome(events);
  assert.equal(deliveryGap(events, []), 'turn-incomplete');
  assert.deepEqual(result.endReason, reason);
  assert.deepEqual(result.terminalCandidate, { characters: 17, seq: 2 });
  assert.equal(Object.hasOwn(result, 'completed'), false);
});

test('earlier tools do not invalidate a later candidate; missing text/end stays absent', () => {
  assert.deepEqual(observeNativeOutcome([start, step, event('tool/result', 2), assistant(3, 'ready')]).terminalCandidate, { characters: 5, seq: 3 });
  assert.deepEqual(observeNativeOutcome([start, step, assistant(2, '')]), { endReason: null, lastTurnEndSeq: null, terminalCandidate: { characters: 0, seq: null } });
  assert.deepEqual(observeNativeOutcome([start, step, assistant(2, ' \n ')]).terminalCandidate, { characters: 0, seq: null });
});
