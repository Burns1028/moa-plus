import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { makeReport } from './report.mjs';

test('a resumed worker counts once per run while legacy workers without IDs stay distinct', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'moa-worker-count-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const plan = join(dir, 'manifest.json');
  const runs = [1, 2].map(repetition => ({ id: 'run-' + repetition, arm: 'moa', caseId: 'task', repetition }));
  await writeFile(plan, JSON.stringify({ model: { provider: 'test', model: 'model' },
    arms: ['single', 'moa'], cases: [{ id: 'task' }], repetitions: 2, runs }));
  const teams = [
    [{ kind: 'root', id: 'root' }, { kind: 'worker', id: 'a' },
      { kind: 'worker', id: 'b' }, { kind: 'worker', id: 'a' }],
    [{ kind: 'worker', id: 'a' }, { kind: 'worker' }, { kind: 'worker' }],
  ];
  for (const [i, entry] of runs.entries()) {
    const run = join(dir, 'runs', entry.id);
    await mkdir(run, { recursive: true });
    await writeFile(join(run, 'scored.json'), JSON.stringify({
      ...entry, title: 'task', completed: true, validControl: true, grade: { score: 100 },
      agents: teams[i], toolErrorCount: 0, modelRequestCount: 12,
    }));
  }
  const report = await makeReport(plan);
  const group = report.groups.find(g => g.category === 'all' && g.arm === 'moa');
  assert.equal(group.meanWorkers, 2.5);
  assert.equal(group.delegationRate, 1);
  assert.deepEqual(report.rows.map(row => row.agents), teams);
  const md = await readFile(join(dir, 'report.md'), 'utf8');
  const html = await readFile(join(dir, 'report.html'), 'utf8');
  for (const count of [2, 3]) {
    assert.ok(md.includes(`| 12 | ${count} | 0 | — |`));
    assert.ok(html.includes(`<td>12</td><td>${count}</td><td>0</td></tr>`));
  }
});

test('missing scores are not deliveries, and older scores keep their original verdicts', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'moa-report-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const plan = join(dir, 'manifest.json');
  const runs = ['single', 'moa'].map(arm => ({ id: arm, arm, caseId: 'task', repetition: 1 }));
  await writeFile(plan, JSON.stringify({ model: { provider: 'test', model: 'model' },
    repetitions: 1, cases: [{ id: 'task' }], runs, concurrency: 2 }));
  async function score(entry, data) {
    const run = join(dir, 'runs', entry.id);
    await mkdir(run, { recursive: true });
    await writeFile(join(run, 'scored.json'), JSON.stringify({
      ...entry, title: 'task', validControl: true, grade: { score: 100 }, ...data,
    }));
  }
  const moa = report => report.groups.find(group => group.category === 'all' && group.arm === 'moa');
  await score(runs[0], { completed: true, toolErrorCount: 2 });
  const partial = await makeReport(plan);
  assert.equal(partial.complete, false);
  assert.equal(partial.pairs.length, 0);
  assert.equal(moa(partial).completed, 0);
  await score(runs[1], { completed: false, stopReason: 'legacy-stop',
    agents: [{ kind: 'root' }, { kind: 'worker' }, { kind: 'legacy-helper' }] });
  const report = await makeReport(plan);
  assert.equal(report.complete, true);
  assert.equal(report.pairs.length, 1);
  assert.equal(report.pairs[0].bothCompleted, false);
  assert.equal(moa(report).perfectCompleted, 0);
  assert.equal(moa(report).meanWorkers, 1);
  assert.equal(moa(report).delegationRate, 1);
  assert.equal(Object.hasOwn(moa(report), 'verificationRate'), false);
  const html = await readFile(join(dir, 'report.html'), 'utf8');
  const md = await readFile(join(dir, 'report.md'), 'utf8');
  assert.ok(html.includes('<td>0</td><td>2</td></tr>'));
  assert.ok(html.includes('<td>1</td><td>—</td></tr>'));
  assert.ok(md.includes('| 0 | 2 | — |'));
  assert.ok(md.includes('| 1 | — | legacy-stop |'));
  for (const content of [html, md]) {
    assert.match(content, /Worker.*工具失败次数/);
    assert.match(content, /legacy-stop/);
    assert.doesNotMatch(content, /验收助手/);
  }
});
