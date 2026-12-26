import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, cp, mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL, fileURLToPath } from 'node:url';

const modules = process.env.MOA_COMPAT_MODULES;
const repository = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const load = (name) => import(pathToFileURL(join(resolve(modules), '@deepseek-ai', name, 'lib/index.js')).href);
const text = body => [
  { type: 'block-start', index: 0, blockType: 'text' },
  { type: 'text-delta', index: 0, text: body },
  { type: 'block-end', index: 0, block: { type: 'text', text: body } },
  { type: 'finish', reason: { kind: 'stop' } },
];
const call = (name, args = {}) => [
  { type: 'block-start', index: 0, blockType: 'tool-call' },
  { type: 'block-end', index: 0, block: { type: 'tool-call', id: 'first-turn-call', name, arguments: JSON.stringify(args) } },
  { type: 'finish', reason: { kind: 'tool-calls' } },
];

const completePrompt = 'A preset-owned complete SYSTEM prompt.';
async function fixture({
  mode = 'native', selectedEffort, shell, completePreset = false,
  sandboxMode = 'danger-full-access', thinCoordinator = true,
} = {}) {
  const directory = await mkdtemp(join(tmpdir(), 'moa-rc2-first-turn-'));
  const home = join(directory, 'home');
  const profileDirectory = join(home, 'profiles', 'fixture');
  // Use the host's real profile routing, with no runtime node_modules link.
  // Native providers may be supplied through transitive installation peers.
  const pluginDirectory = join(profileDirectory, 'node_modules', '@agents-anywhere', 'project-mode');
  await mkdir(join(pluginDirectory, 'lib'), { recursive: true });
  await cp(join(repository, 'packages/project-mode/lib/index.js'), join(pluginDirectory, 'lib/index.js'));
  await cp(join(repository, 'packages/project-mode/package.json'), join(pluginDirectory, 'package.json'));
  const [{ Context }, kit, { default: AgentLoop }, { LlmAdapter, createUserMessage },
    { default: Policy }, { default: Fs }, { default: WorkingDirectory }, Persistence,
    { default: Jobs }, { default: Storage }, StorageJson, StorageDomain,
    { default: Query }, { default: Subagents }, Spawn, { default: Cache },
    { snapshotJsonValue }, boot] = await Promise.all([
    load('cordis'), load('dsh-agent-loop-testkit'), load('dsh-agent-loop'), load('dsh-llm'),
    load('dsh-sandbox-policy'), load('dsh-fs-sandbox'), load('dsh-working-directory'), load('dsh-session-persistence-jsonl'),
    load('dsh-jobs-local'), load('dsh-storage'), load('dsh-storage-json'), load('dsh-storage-domain'),
    load('dsh-session-query'), load('dsh-subagent'), load('dsh-subagent-spawn-in-process'), load('dsh-session-projection-cache'),
    load('dsh-util-values'), load('dsh-app-boot'),
  ]);
  const installAnchor = join(dirname(resolve(modules)), 'package.json');
  boot.initProfile(profileDirectory, []);
  const resolution = await boot.createRuntimeResolution({ installAnchor,
    profile: boot.loadProfileDirectory('dsh', profileDirectory, installAnchor), home });
  const nativeExecutorEntry = resolution.entries.find(entry => entry.name === '@deepseek-ai/dsh-tool-executor-native');
  assert.equal(nativeExecutorEntry?.scope, 'installation');
  const ctx = new Context();
  try {
    await ctx.plugin(boot.PluginPackages, { resolution });
    // Prove the same bare imports the packaged plugin uses keep the host's
    // core identities and find the official provider under profile routing.
    await writeFile(join(pluginDirectory, 'resolution-probe.mjs'), `
      import * as tools from '@deepseek-ai/dsh-tools';
      import * as cordis from '@deepseek-ai/cordis';
      export { tools, cordis };
      export const nativeExecutor = await import(import.meta.resolve('@deepseek-ai/dsh-tool-executor-native'));
    `);
    const probe = await import(pathToFileURL(join(pluginDirectory, 'resolution-probe.mjs')).href);
    assert.equal(probe.tools, await load('dsh-tools'));
    assert.equal(probe.cordis, await load('cordis'));
    assert.equal(probe.nativeExecutor, await load('dsh-tool-executor-native'));
    const { default: ProjectMode } = await import(pathToFileURL(join(pluginDirectory, 'lib/index.js')).href);
    await kit.mountAgentLoopTestDependencies(ctx);
    await ctx.plugin(Policy, { mode: sandboxMode });
    await ctx.plugin(Fs, { cwd: directory });
    await ctx.plugin(WorkingDirectory);
    await ctx.plugin(Persistence, { root: join(directory, 'sessions'), compression: 'none' });
    await ctx.plugin(AgentLoop, { agents: [] });
    await ctx.plugin(Jobs);
    await ctx.plugin(Storage);
    await ctx.plugin(StorageJson, { root: join(directory, 'storage') });
    await ctx.plugin(StorageDomain, { backend: 'json' });
    await ctx.plugin(Query);
    await ctx.plugin(Subagents);
    await ctx.plugin(Spawn, { providerName: 'spawn' });
    await ctx.plugin(Cache, { writeEveryEvents: 100, writeIntervalMs: 60000 });
    if (mode === 'ptc' || shell || sandboxMode !== 'danger-full-access') {
      await ctx.plugin((await load('dsh-subprocess-local')).default);
      await ctx.plugin((await load('dsh-sandbox-local')).default);
    }
    if (mode === 'ptc') await ctx.plugin((await load('dsh-ptc-runtime-node')).default);
    if (shell) {
      await ctx.plugin(await load('dsh-tool-fs'));
      if (shell === 'persistent') {
        await ctx.plugin((await load('dsh-terminal')).default);
        await ctx.plugin(await load('dsh-terminal-bash'), { backendType: 'shell', shellDialect: 'pwsh' });
        await ctx.plugin(await load('dsh-tool-pwsh-persistent'));
        assert.deepEqual(ctx.terminals.listBackends(), ['shell']);
      } else {
        await ctx.plugin((await load('dsh-pwsh-sandbox')).default);
        await ctx.plugin(await load('dsh-shell-env'));
        if (shell === 'jobs') {
          await ctx.plugin((await load('dsh-user-approval')).default, { policy: 'ask' });
          await ctx.plugin(await load('dsh-tool-jobs'));
          await ctx.plugin(await load('dsh-tool-pwsh'));
        }
        else await ctx.plugin(await load('dsh-tool-pwsh'), { promoteOnTimeout: false });
      }
    }
    if (completePreset) {
      ctx.baseUrl = pathToFileURL(profileDirectory + '/').href;
      await ctx.plugin((await load('cordis-plugin-loader')).default);
      ctx.loader.builtins['completion-complete-prompt'] = {
        inject: ['systemPrompt'],
        apply(scope) {
          scope.systemPrompt.section({ name: 'preset:complete-system', order: 0, complete: true, text: completePrompt });
          scope.systemPrompt.suppressRuntimeContext();
        },
      };
      await ctx.plugin((await load('dsh-agent-preset-registry')).default, { default: 'completion-complete' });
      await ctx.agentPresets.register({ id: 'completion-complete', plugins: [{ name: 'cordis:completion-complete-prompt' }] });
    }
    class ScriptedModel extends LlmAdapter {
      requests = [];
      handler = () => text('candidate');
      async resolveModel(provider, model) {
        return { provider, id: model, name: model,
          reasoning: { efforts: ['off', 'low', 'high', 'max'].map(id => ({ id, name: id })),
            defaultEffort: selectedEffort === undefined ? 'low' : 'high' } };
      }
      async *stream(request) { this.requests.push(request); yield* this.handler(request); }
    }
    const adapter = new ScriptedModel();
    ctx.llm.registerAdapter(['test'], adapter);
    await ctx.plugin(ProjectMode, { thinCoordinator });
    const created = [];
    ctx.on('agent/created', ({ agent }) => { created.push(agent.id); });
    const { agent } = await ctx.agents.create({
      sessionId: 'rc2-first-turn', meta: { cwd: directory },
      agentOptions: { provider: 'test', model: 'initial', reasoningEffort: 'high' },
      async setup(scope) {
        if (completePreset) await ctx.agentPresets.mount(scope);
        if (mode === 'ptc') await scope.plugin(await load('dsh-tool-executor-ptc'));
      },
    });
    // The desktop Session Controller records this selection before the turn;
    // no request header has been written yet, and options still name initial.
    agent.model.select({ provider: 'test', model: 'selected',
      ...(selectedEffort === undefined ? {} : { reasoningEffort: selectedEffort }) });
    await ctx.projectMode.setEnabled(agent.id, true, 0, 'enable');
    return { ctx, agent, adapter, directory, created, createUserMessage, snapshotJsonValue,
      async dispose() { await ctx.fiber.dispose(); await rm(directory, { recursive: true, force: true }); },
    };
  } catch (error) { await ctx.fiber.dispose(); await rm(directory, { recursive: true, force: true }); throw error; }
}

const coordinationTools = [
  'moa_branch', 'moa_dispatch', 'moa_message', 'moa_observe', 'moa_send_user_message', 'moa_stop',
];
const user = (f, body) => f.createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text: body }] });
const messageText = message => message.content.filter(block => block.type === 'text').map(block => block.text).join('');

function assertDelivered(f, expected) {
  assert.deepEqual(f.created, [f.agent.id]);
  const events = f.agent.session.snapshotEvents();
  assert.deepEqual(events.filter(event => event.type === 'turn/end').map(event => event.data.reason.kind), ['completed']);
  const answer = events.findLast(event => event.type === 'assistant/message').data.message;
  assert.equal(messageText(answer), expected);
  assert.ok(answer.content.every(block => block.type !== 'tool-call'));
  assert.ok(!events.some(event => event.type === 'user/message' && event.data.source.kind === 'moa-notes'));
}

const scenarios = [
  { mode: 'native', selectedEffort: 'high' },
  { mode: 'native', selectedEffort: undefined },
  { mode: 'ptc', selectedEffort: 'high' },
  { mode: 'native', selectedEffort: 'high', completePreset: true },
];
for (const { mode, selectedEffort, completePreset } of scenarios) {
  test(`rc2 first turn delivers directly and persists JSON cache (parent=${mode}, effort=${selectedEffort ?? 'default'}, completePreset=${!!completePreset})`, {
    skip: !modules, timeout: 20000,
  }, async () => {
    const f = await fixture({ mode, selectedEffort, completePreset });
    const errors = [];
    f.ctx.on('agent/error', ({ error }) => errors.push(error));
    try {
      const answer = 'The requested completed report';
      f.adapter.handler = () => text(answer);
      f.agent.followup(user(f, 'Deliver a report'));
      await f.agent.whenIdle();
      assert.deepEqual(errors, []);
      assertDelivered(f, answer);
      assert.equal(f.adapter.requests.length, 1);
      const [request] = f.adapter.requests;
      assert.equal(request.sessionId, f.agent.id);
      assert.equal(request.model, 'selected');
      assert.equal(request.reasoningEffort, selectedEffort ?? 'low');
      const names = request.tools.map(tool => tool.name);
      assert.equal(names.includes('run_code'), mode === 'ptc');
      if (mode === 'native') assert.deepEqual(names.filter(name => name.startsWith('moa_')).sort(), coordinationTools);
      assert.deepEqual(request.messages.filter(message => message.source?.kind === 'user').map(messageText), ['Deliver a report']);
      assert.ok(!request.messages.some(message => message.source?.kind === 'moa-notes'));
      const context = request.messages.findLast(message => message.source?.kind === 'runtime-context')?.source;
      assert.ok(!context?.sections?.some(section => section.name === 'project-mode:task'));
      if (completePreset) {
        const system = request.messages.filter(message => message.role === 'system').map(messageText).join('\n');
        assert.equal(system, completePrompt);
        const role = context?.sections.find(section => section.name === 'project-mode:role');
        assert.match(role?.text ?? '', /You are the MoA\+ coordinator/);
        assert.equal(request.messages.map(messageText).join('\n').split('You are the MoA+ coordinator').length - 1, 1);
      }
      await f.ctx.sessionProjectionCache.write(f.agent.session);
      const rows = f.ctx.sessionProjections.checkpoint(f.agent.session);
      assert.deepEqual(f.snapshotJsonValue(rows), rows);
      assert.equal(rows['project-mode-results'].ver, 5);
      const cache = join(f.directory, 'storage/session_projcache/sessions');
      const files = await readdir(cache);
      assert.ok(files.some(file => file.endsWith('.json')));
      const stored = await Promise.all(files.filter(file => file.endsWith('.json')).map(file => readFile(join(cache, file), 'utf8')));
      assert.ok(stored.some(body => body.includes('project-mode-results')));
    } finally { await f.dispose(); }
  });
}

test('rc2 new workers inherit the caller effort even when branching from lower effort history', {
  skip: !modules, timeout: 20000,
}, async () => {
  const f = await fixture({ selectedEffort: 'max' });
  const errors = [];
  f.ctx.on('agent/error', ({ error }) => errors.push(error));
  f.ctx.on('tools/result', (_exec, result) => { if (result.isError) errors.push(result.content); });
  async function run(name, args, nextEffort) {
    let sent = false;
    const workers = [];
    f.adapter.handler = request => {
      if (request.sessionId === f.agent.id) {
        if (sent) return text('Done');
        sent = true;
        return call(name, args);
      }
      workers.push(request);
      // Select the worker's own next-turn effort while its native handle is live.
      if (nextEffort) f.ctx.agents.get(request.sessionId).model.select({
        provider: request.provider, model: request.model, reasoningEffort: nextEffort,
      });
      return text('Checked');
    };
    f.agent.followup(user(f, args.task ?? args.message));
    await f.agent.whenIdle();
    assert.deepEqual(errors, []);
    assert.equal(workers.length, 1);
    return workers[0];
  }
  try {
    const fresh = await run('moa_dispatch', { name: 'source', access: 'read_only', task: 'Collect evidence' }, 'low');
    assert.equal(fresh.reasoningEffort, 'max');
    const source = await run('moa_message', { target: fresh.sessionId, message: 'Confirm evidence' });
    assert.equal(source.sessionId, fresh.sessionId);
    assert.equal(source.reasoningEffort, 'low');

    const branch = await run('moa_branch', {
      source: source.sessionId, name: 'review', access: 'read_only', task: 'Review evidence',
    }, 'high');
    assert.notEqual(branch.sessionId, source.sessionId);
    await f.ctx.subagents.drainChildren(f.agent, [branch.sessionId]);
    const resumed = await run('moa_message', { target: branch.sessionId, message: 'Continue the review' });
    assert.equal(resumed.sessionId, branch.sessionId);
    assert.equal(resumed.reasoningEffort, 'high');
    assert.equal(branch.reasoningEffort, 'max');
  } finally { await f.dispose(); }
});

for (const shell of ['standard', 'persistent', 'jobs']) {
  test(`rc2 Windows native ${shell} PowerShell enforces an explicit read-only path and preserves file access`, {
    skip: !modules || process.platform !== 'win32', timeout: 20000,
  }, async () => {
    const f = await fixture({ shell, selectedEffort: 'high', thinCoordinator: false });
    const path = join(f.directory, 'host-record.txt');
    const shellResults = [], inspections = [], jobEvents = [], approvalEvents = [];
    f.ctx.on('tools/result', (exec, result) => {
      if (exec.name === 'pwsh') shellResults.push(result);
      if (exec.name === 'read') inspections.push(result);
    });
    f.ctx.on('session/event', (_session, event) => {
      if ((event.type === 'job/registered' || event.type === 'job/settled') && event.data.kind === 'pwsh') jobEvents.push(event);
      if (event.type === 'approval/asked') approvalEvents.push(event);
    });
    try {
      await writeFile(path, 'ACTUAL NATIVE FILE INSPECTION');
      f.agent.ctx.effect(() => f.ctx.sandboxPolicy.restrictReadOnly(f.agent.id, [path]), 'fixture host record policy');
      f.adapter.handler = () => {
        switch (f.adapter.requests.length) {
          case 1: return call('pwsh', { command: "Write-Output 'should not run without record protection'",
            ...(shell === 'persistent' ? {} : { description: 'Inspect host capability', timeoutMs: 1000 }) });
          case 2: return call('read', { file_path: path });
          case 3: return text('Native file read completed');
          default: throw new Error('unexpected extra request');
        }
      };
      f.agent.followup(user(f, 'Read the host record'));
      await f.agent.whenIdle();
      assertDelivered(f, 'Native file read completed');
      assert.equal(shellResults.length, 1);
      assert.equal(shellResults[0].error?.info?.code, 'READ_ONLY_PATH_UNSUPPORTED');
      assert.equal(shellResults[0].error?.info?.name, 'ReadOnlyPathUnsupportedError');
      assert.equal(inspections.length, 1);
      assert.notEqual(inspections[0].isError, true, JSON.stringify(inspections[0]));
      assert.match(JSON.stringify(inspections[0].content), /ACTUAL NATIVE FILE INSPECTION/);
      if (shell === 'persistent') assert.deepEqual(f.ctx.terminals.list(f.agent), []);
      if (shell === 'jobs') {
        assert.equal(jobEvents.filter(event => event.type === 'job/registered').length, 1);
        assert.equal(jobEvents.filter(event => event.type === 'job/settled' && event.data.status === 'failed').length, 1);
        assert.deepEqual(f.ctx.jobs.list(f.agent.id), []);
        assert.deepEqual(approvalEvents, []);
      }
    } finally { await f.dispose(); }
  });
}

test('Windows full-access PowerShell completes directly after one native command', {
  skip: !modules || process.platform !== 'win32', timeout: 60000,
}, async () => {
  const f = await fixture({ shell: 'standard', selectedEffort: 'high', thinCoordinator: false });
  const results = [], errors = [];
  f.ctx.on('agent/error', ({ error }) => errors.push(error));
  f.ctx.on('tools/result', (exec, result) => {
    if (exec.name === 'pwsh') results.push(result);
  });
  try {
    f.adapter.handler = () => f.adapter.requests.length === 1
      ? call('pwsh', { command: "Write-Output 'CHECK_OK'", description: 'Verify output' })
      : text('Report ready');
    f.agent.followup(user(f, 'Run the PowerShell check'));
    await f.agent.whenIdle();
    assert.deepEqual(errors, []);
    assert.equal(results.length, 1);
    assert.equal(results[0].isError, false);
    assert.match(JSON.stringify(results[0].content), /CHECK_OK/);
    assert.equal(f.adapter.requests.length, 2);
    assertDelivered(f, 'Report ready');
  } finally { await f.dispose(); }
});

test('rc2 Windows native moa_dispatch and Fork run native PowerShell in isolated workspaces and clean only owned resources', {
  skip: !modules || process.platform !== 'win32', timeout: 180000,
}, async t => {
  const f = await fixture({ selectedEffort: 'high', shell: 'jobs', sandboxMode: 'workspace-write' });
  const git = (...args) => execFileSync('git', args, { cwd: f.directory, encoding: 'utf8', stdio: 'pipe' }).trim();
  const results = [], errors = [], childTurns = [];
  const childSteps = new Map();
  const childShellResults = [];
  let parentSteps = 0, cleaning = false;
  f.ctx.on('agent/error', ({ error }) => errors.push(error));
  f.ctx.on('tools/result', (exec, result) => {
    if (exec.agent !== f.agent && exec.name === 'pwsh') childShellResults.push(result);
    if (exec.agent === f.agent) results.push({ name: exec.name, result });
  });
  try {
    git('init'); git('config', 'user.name', 'MoA fixture'); git('config', 'user.email', 'moa-fixture@example.invalid');
    const paths = { notes: join(f.directory, "notes.md"), archived: join(f.directory, "archived.md") };
    await mkdir(dirname(paths.notes), { recursive: true });
    await writeFile(paths.notes, 'Legacy coordinator record');
    await writeFile(paths.archived, 'Legacy archived record');
    await writeFile(join(f.directory, '.gitignore'), 'home/\nsessions/\nstorage/\n.moa/\nnotes.md\narchived.md\ncontext/\n');
    await writeFile(join(f.directory, 'tracked.txt'), 'initial committed content');
    git('add', '.gitignore', 'tracked.txt'); git('commit', '-m', 'fixture base');
    await writeFile(join(f.directory, 'tracked.txt'), 'dirty current content');
    await writeFile(join(f.directory, 'staged.txt'), 'staged current content');
    git('add', 'staged.txt');
    await writeFile(join(f.directory, 'untracked.txt'), 'untracked current content');
    const sourceHead = git('rev-parse', 'HEAD');
    const sourceIndex = await readFile(join(f.directory, '.git', 'index'));
    f.adapter.handler = request => {
      if (request.sessionId !== f.agent.id) {
        const child = f.ctx.agents.get(request.sessionId);
        const step = (childSteps.get(request.sessionId) ?? 0) + 1;
        childSteps.set(request.sessionId, step);
        if (step === 1) {
          childTurns.push({ id: request.sessionId, policy: f.ctx.sandboxPolicy.resolve({ session: child.session }),
            events: child.session.snapshotEvents() });
          assert.ok(request.tools.some(tool => tool.name === 'pwsh'));
          return call('pwsh', { command: "Set-Content -LiteralPath worker-proof.txt -Value 'NATIVE_WORKER_OK'; Get-Content -LiteralPath tracked.txt",
            description: 'Write the isolated Worker proof and read its snapshot' });
        }
        return text(`Actual native Worker result ${request.sessionId}`);
      }
      parentSteps++;
      if (cleaning) {
        if (parentSteps <= childTurns.length) return call('moa_stop', { id: childTurns[parentSteps - 1].id, destroy: true });
        return text('Owned isolated resources removed');
      }
      if (parentSteps === 1) return call('moa_dispatch', { tasks: [{ name: 'isolated task', task: 'Execute the native Worker command and return its result', role: 'Executor', workspace: 'isolated' }] });
      if (parentSteps === 2) return call('moa_branch', { source: f.agent.id, name: 'isolated fork', task: 'Execute the native fork command and return its result', role: 'Executor', workspace: 'isolated' });
      if (parentSteps === 3) return call('moa_observe', { wait: 'all', timeout_ms: 5000 });
      return text('Both native Workers have returned');
    };
    f.agent.followup(f.createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text: 'Create isolated Workers and collect both real results' }] }));
    // A native handoff can make the parent idle before the second worktree is ready.
    // Verify delivery of each distinct report, including background completions.
    await t.waitFor(() => {
      if (errors.length || results.some(({ result }) => result.isError)) return;
      assert.equal(childTurns.length, 2);
      const transcript = JSON.stringify(f.agent.session.snapshotEvents());
      for (const child of childTurns) assert.ok(transcript.includes(`Actual native Worker result ${child.id}`));
    }, { timeout: 120000, interval: 100 });
    await f.agent.whenIdle();
    assert.deepEqual(errors, [], JSON.stringify(results));
    assert.equal(results.some(({ result }) => result.isError), false, JSON.stringify(results));
    assert.equal(childShellResults.length, 2);
    for (const result of childShellResults) {
      assert.equal(result.isError, false, JSON.stringify(result));
      assert.match(JSON.stringify(result), /dirty current content/);
    }
    const snapshot = await f.ctx.projectMode.snapshot(f.agent.id);
    assert.equal(snapshot.workers.length, 2);
    for (const first of childTurns) {
      assert.ok(snapshot.workers.some(worker => worker.workerId === first.id));
      assert.ok(snapshot.turnMemberships.some(member => member.workerId === first.id));
      assert.ok(snapshot.closedTurnOutcomes.some(outcome => outcome.workerId === first.id));
      assert.equal(first.policy.mode, 'workspace-write');
      assert.deepEqual(first.policy.readOnlyPaths ?? [], []);
      assert.ok(first.events.some(event => event.type === 'turn/start'));
    }
    const record = f.ctx.storageDomain.get('project_mode').table('projects').get(f.agent.id);
    const workspaces = childTurns.map(child => record.operations[`moa:agent:${child.id}`].workspace);
    for (const workspace of workspaces) {
      assert.equal(workspace.mode, 'isolated');
      assert.notEqual(workspace.directory, f.directory);
      assert.equal(await readFile(join(workspace.directory, 'tracked.txt'), 'utf8'), 'dirty current content');
      assert.equal(await readFile(join(workspace.directory, 'staged.txt'), 'utf8'), 'staged current content');
      assert.equal(await readFile(join(workspace.directory, 'untracked.txt'), 'utf8'), 'untracked current content');
      assert.equal((await readFile(join(workspace.directory, 'worker-proof.txt'), 'utf8')).trim(), 'NATIVE_WORKER_OK');
      await writeFile(join(workspace.directory, 'tracked.txt'), 'isolated Worker output');
    }
    assert.equal(await readFile(join(f.directory, 'tracked.txt'), 'utf8'), 'dirty current content');
    assert.equal(git('rev-parse', 'HEAD'), sourceHead);
    assert.equal(await readFile(paths.notes, 'utf8'), 'Legacy coordinator record');
    assert.equal(await readFile(paths.archived, 'utf8'), 'Legacy archived record');
    assert.deepEqual(await readFile(join(f.directory, '.git', 'index')), sourceIndex);
    cleaning = true; parentSteps = 0;
    f.agent.followup(f.createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text: 'Delete only those owned isolated Workers' }] }));
    await f.agent.whenIdle();
    assert.deepEqual(errors, [], JSON.stringify(results));
    assert.equal(results.some(({ result }) => result.isError), false, JSON.stringify(results));
    assert.deepEqual((await f.ctx.projectMode.snapshot(f.agent.id)).workers, []);
    for (const workspace of workspaces) {
      await assert.rejects(stat(workspace.worktreeRoot), { code: 'ENOENT' });
      await assert.rejects(stat(join(workspace.gitDirectory, 'moa-owners', workspace.id)), { code: 'ENOENT' });
      assert.equal(git('branch', '--list', workspace.branch), '');
    }
    assert.equal(await readFile(join(f.directory, 'tracked.txt'), 'utf8'), 'dirty current content');
    assert.deepEqual(await readFile(join(f.directory, '.git', 'index')), sourceIndex);
  } finally { await f.dispose(); }
});
