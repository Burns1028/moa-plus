import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, unlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { makeReport } from '../../evals/moa-vs-single/report.mjs';

const repository = fileURLToPath(new URL('../..', import.meta.url));
const runner = join(repository, 'evals/moa-vs-single/run.mjs');
const read = path => JSON.parse(readFileSync(path, 'utf8'));

for (const mode of ['--boot-check', '--run']) {
  test(`${mode} preserves a missing engine failure on reopening and collects temporary runs`, t => {
    const root = mkdtempSync(join(tmpdir(), 'moa-launch-'));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const temp = join(root, 'temp'), runtime = join(root, 'runtime'), output = join(root, 'output');
    const engine = join(root, 'engine.exe'), credentials = join(root, 'empty.yaml'), plan = join(output, 'manifest.json');
    mkdirSync(temp);
    mkdirSync(runtime);
    writeFileSync(join(runtime, 'package.json'), '{}');
    writeFileSync(credentials, '{}');
    writeFileSync(engine, '');
    const cli = (...args) => {
      const result = spawnSync(process.execPath, [runner, ...args], {
        cwd: repository, encoding: 'utf8', timeout: 30000, windowsHide: true,
        env: { ...process.env, TMPDIR: temp, TMP: temp, TEMP: temp },
      });
      if (result.error) throw result.error;
      assert.equal(result.signal, null);
      return result;
    };
    const prepared = cli('--prepare', '--output', output, '--runtime', runtime, '--credentials', credentials,
      '--engine', engine, '--cases', 'acknowledge', '--repetitions', '1');
    assert.equal(prepared.status, 0, prepared.stderr);
    unlinkSync(engine);

    function checkFailure() {
      const { status, stdout, stderr } = cli(mode, '--plan', plan);
      assert.notEqual(status, 0);
      assert.match(stdout + stderr, /ENOENT/);
      assert.doesNotMatch(stdout + stderr, /EEXIST/);
      assert.deepEqual(readdirSync(temp), []);
    }
    checkFailure();
    const ids = mode === '--run' ? read(plan).runs.map(run => run.id) : ['preflight-single'];
    assert.equal(ids.length, mode === '--run' ? 2 : 1);
    const files = mode === '--run' ? ['result.json', 'scored.json'] : ['result.json'];
    const evidence = ids.flatMap(id => files.map(file => join(output, 'runs', id, file)));
    const marker = new Date('2000-01-01T00:00:00Z');
    for (const path of evidence) {
      const record = read(path);
      assert.equal(record.stopReason, 'engine-launch-failed');
      assert.equal(record.errors[0].code, 'ENOENT');
      assert.equal(record.completed, false);
      assert.equal(record.validControl, false);
      assert.equal(record.modelRequestCount, 0);
      if (path.endsWith('scored.json')) assert.equal(record.grade.score, null);
      // Detect even a byte-identical rewrite on retry.
      utimesSync(path, marker, marker);
    }
    if (mode === '--run') {
      const report = read(join(output, 'report.json'));
      assert.deepEqual(report.rows.map(row => row.stopReason), ['engine-launch-failed', 'engine-launch-failed']);
      assert.equal(report.qualityTies, 0);
      assert.equal(report.pairs[0].qualityDelta, null);
      assert.equal(report.pairs[0].tokenRatio, null);
      assert.ok(report.groups.filter(group => group.category === 'all')
        .every(group => group.meanScore === null && group.meanTokens === null && group.launchFailures === 1));
      assert.match(readFileSync(join(output, 'report.md'), 'utf8'), /engine-launch-failed/);
    }
    checkFailure();
    for (const path of evidence) assert.equal(statSync(path).mtimeMs, marker.getTime());
  });
}

test('a missing engine does not lower usage or delegation averages for runs that started', async t => {
  const root = mkdtempSync(join(tmpdir(), 'moa-report-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const plan = join(root, 'manifest.json');
  const runs = ['single', 'moa', 'moa'].map((arm, i) => ({
    id: 'run-' + i, caseId: 'sample', repetition: i === 2 ? 2 : 1, arm,
  }));
  writeFileSync(plan, JSON.stringify({ arms: ['single', 'moa'], runs, cases: [{ id: 'sample' }], repetitions: 2,
    model: {}, candidate: {}, sources: {}, limits: {} }));
  for (const run of runs) {
    const failed = run.id === 'run-1';
    const record = { ...run, completed: !failed, validControl: !failed, grade: { score: failed ? null : 100 },
      stopReason: failed ? 'engine-launch-failed' : null, modelRequestCount: failed ? 0 : 3,
      agents: failed ? [] : [{ kind: 'worker' }], usage: { totalTokens: failed ? 0 : 100, missingUsageRequests: 0 } };
    const dir = join(root, 'runs', run.id);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'scored.json'), JSON.stringify(record));
  }
  const report = await makeReport(plan);
  const group = report.groups.find(g => g.category === 'all' && g.arm === 'moa');
  assert.equal(group.launchFailures, 1);
  assert.equal(group.invalidControls, 1);
  assert.equal(group.fullyMeasuredUsageRuns, 1);
  assert.equal(group.meanTokens, 100);
  assert.equal(group.meanRequests, 3);
  assert.equal(group.delegationRate, 1);
  assert.equal(report.pairs[0].tokenRatio, null);
  assert.equal(report.pairs[0].qualityDelta, null);
  assert.equal(report.pairs[0].completedDelta, null);
  assert.equal(report.qualityLosses, 0);
});
