import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { casePaths, stageCase } from './case-environment.mjs';

test('concurrent cases see no sibling runs or scores in their parent directories', async t => {
  const output = await mkdtemp(join(tmpdir(), 'moa-archive-'));
  t.after(() => rm(output, { recursive: true, force: true }));
  const runs = join(output, 'runs');
  await mkdir(runs);
  const [first, second] = await Promise.all(['first', 'second'].map(id => stageCase(join(runs, id))));
  assert.notEqual(dirname(first.directory), dirname(second.directory));
  const { project, home, agentsHome } = casePaths(second.directory, join(runs, 'second'));
  await Promise.all([join(first.directory, 'project'), project, home, agentsHome].map(path => mkdir(path)));
  await writeFile(join(home, 'session.jsonl'), 'private session');
  await writeFile(join(first.directory, 'project', 'answer'), 'private');
  await first.collect();
  await writeFile(join(runs, 'first', 'scored.json'), 'private grade');
  assert.deepEqual(await readdir(second.directory), ['project']);
  assert.deepEqual(await readdir(dirname(second.directory)), ['run']);
  assert.deepEqual((await readdir(join(runs, 'second'))).sort(), ['agents-home', 'home']);
  await writeFile(join(second.directory, 'project', 'answer'), 'partial');
  await second.collect(); // Forced exit with no result.json still retains the project.
  assert.equal(await readFile(join(runs, 'second', 'home', 'session.jsonl'), 'utf8'), 'private session');
  assert.equal(await readFile(join(runs, 'second', 'project', 'answer'), 'utf8'), 'partial');
  await assert.rejects(stat(dirname(second.directory)), { code: 'ENOENT' });
  await assert.rejects(stageCase(join(runs, 'second')), { code: 'EEXIST' });
});
