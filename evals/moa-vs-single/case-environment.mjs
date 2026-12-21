import { mkdir, mkdtemp, readdir, rename, rmdir, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

// A parent-directory search from the project must not pick up the runner's
// own sessions, dependencies or copies of the plugin under test.
export function casePaths(stage, archive) {
  return {
    project: join(stage, 'project'),
    home: join(archive, 'home'),
    agentsHome: join(archive, 'agents-home'),
  };
}

// Native workspace-write can allow reads outside the workspace. Keep other
// arms' scores and working directories out of the project's parent directories.
export async function stageCase(archive) {
  await mkdir(archive); // A previous partial run is evidence too.
  const base = (await stat(tmpdir())).dev === (await stat(archive)).dev
    ? tmpdir() : dirname(dirname(archive));
  const root = await mkdtemp(join(base, 'moa-'));
  const directory = join(root, 'run');
  await mkdir(directory);
  return {
    directory,
    // Called by the parent after child exit, including forced timeouts.
    async collect() {
      for (const name of await readdir(directory)) {
        await rename(join(directory, name), join(archive, name));
      }
      await rmdir(directory);
      await rmdir(root);
    },
  };
}

/** Only the isolated evaluation child gets this environment. A shell that
 * filters *_KEY_* can otherwise inherit a count and orphaned Git values,
 * breaking even local git status in the temporary fixture repository. */
export function caseEnvironment(parent) {
  const env = { ...parent, ELECTRON_RUN_AS_NODE: '1' };
  for (const name of Object.keys(env)) {
    if (/^GIT_CONFIG_(?:COUNT|(?:KEY|VALUE)_\d+)$/i.test(name)) delete env[name];
  }
  return env;
}
