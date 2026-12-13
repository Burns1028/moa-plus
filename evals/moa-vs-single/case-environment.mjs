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
