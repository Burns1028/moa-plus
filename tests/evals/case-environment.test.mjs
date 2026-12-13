import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { caseEnvironment } from '../../evals/moa-vs-single/case-environment.mjs';

test('evaluation child isolates all numbered Git settings without mutating the caller', () => {
  const parent = Object.freeze({
    GIT_CONFIG_COUNT: '2', GIT_CONFIG_KEY_0: 'test.host', GIT_CONFIG_VALUE_0: 'private',
    git_config_key_1: 'test.other', git_config_value_1: 'other', GIT_CONFIG_VALUE_12: 'stale',
    GIT_CONFIG_NOSYSTEM: '1', GIT_TERMINAL_PROMPT: '0', PATH: 'tools',
  });
  assert.deepEqual(caseEnvironment(parent), {
    ELECTRON_RUN_AS_NODE: '1', GIT_CONFIG_NOSYSTEM: '1', GIT_TERMINAL_PROMPT: '0', PATH: 'tools',
  });
  assert.equal(parent.GIT_CONFIG_COUNT, '2');
});

test('local fixture Git works even when the shell filtered a numbered key', async t => {
  const cwd = await mkdtemp(join(tmpdir(), 'moa-eval-git-'));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  const env = caseEnvironment(process.env);
  const broken = { ...env, GIT_CONFIG_COUNT: '1', GIT_CONFIG_VALUE_0: 'orphan' };
  const git = (env, ...args) => execFileSync('git', args, { cwd, env, stdio: 'pipe', encoding: 'utf8' });
  git(env, 'init', '--quiet');
  assert.throws(() => git(broken, 'status', '--porcelain'), /GIT_CONFIG_KEY_0/);
  assert.equal(git(caseEnvironment(broken), 'status', '--porcelain'), '');
});
