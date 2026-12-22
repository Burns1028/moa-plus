# Native compatibility profiles

MoA+ uses the native DSH Agent Loop, tool executor, Sessions, projection, jobs,
permissions and Client slots. Installing a package and providing its required
native capabilities are separate operations. A permissive package version range
alone cannot provide missing native behavior.

The tested dependency baselines are DSH 0.2.1-rc.3 and 0.2.2-rc.1. The latter
is used by DSH Next 2.0.22-next. MoA+ v0.4.1 includes two manifests.

| Runtime | Manifest | Packages | Unique package/file paths |
| --- | --- | ---: | ---: |
| DSH 0.2.1-rc.3 · isolated Web | [rc.3](../compat/rc3/manifest.json) | 22 | 50 |
| DSH 0.2.2-rc.1 · Desktop Next | [rc.2](../compat/rc2/manifest.json) | 33 | 38 |

`scripts/apply-native-compat.mjs` prefers a matching version profile, then checks
every affected file before making changes. A different version label can reuse
one complete audited profile when all its runtime bytes and package export
contracts match. Packages from different profiles cannot be combined to pass.

Each such entry has a `runtimeFingerprint`: a digest of `type`, `main`, `exports`,
`imports` and `dsh` metadata, preserving conditional-export ordering, plus any
additional runtime anchors. A package with declaration-only changes must have
an actual JavaScript anchor. Anchors are checked without changing or backing up
those files. The older rc.3 Desktop variant has not been fingerprinted here and
retains its existing version-bound support. npm and Desktop artifacts can differ.

Plugin peers accept the candidate ranges `^0.2.1-rc.3 || ^0.2.2-rc.1`; development
dependencies and the isolated Web runtime remain locked to their tested baseline.
The peer ranges permit installation candidates, not a claim that every candidate
already supplies the required native APIs. Runtime activation checks capabilities
and reports missing interfaces. A native runtime supplying the contracts directly
does not need a patch merely because its version label is new.

The legacy rc.3 profile is retained. The rc.2 profile preserves the newer native
pipeline, ToolSet admission, file-upload receipts and UI controls, extending the
owners of the missing capabilities. Its reviewed boundaries are described in:

- [Execution and cancellation](native-rc2-execution-contract.md)
- [Client, Worker residency and attachments](native-rc2-client-contract.md)
- [Record ownership](native-rc2-memory-contract.md)
- [Job-output observations](native-job-output-observation-contract.md)

PTC uses the existing native pipeline. `nativeOnly` tools appear as direct model
schemas, have no SDK or runtime program binding, and are rejected as nested
calls. Ordinary tools remain SDK-only under PTC. Rejection receives the resolved
definition from the same native scope/ToolSet as execution, preserving per-Agent
visibility. This preserves moa_message Request/Reply lifetime without a separate
executor or message loop.

When explicitly requested, isolated worktree preparation and cleanup execute fixed Git/Node argv
through the acting Session's native sandbox policy. They accept the provider's
declared `full` or `partial` enforcement, matching the stock native worktree
service; missing or unknown enforcement is refused. Windows keeps its documented
partial ACL boundary. This neither upgrades its claim to full enforcement nor
selects `danger-full-access`. Native policy refusals, read-only mode, protected
record paths, canonical project containment and owned-resource checks remain in
force; using a workspace API cannot bypass them.

The Coordinator can request a second opinion through the normal native
delegation path. `Reader` checks local files and images. `Researcher` looks up
web and file sources. Neither read-only role has a shell. `Editor` can also
write local files through the native filesystem tools. `Executor` uses
DSH's permitted tools for commands, edits and tests.

The `project-mode-results` projection uses `stateVersion: 5`. Starting a turn
removes the prior optional `lastAssistant` field, keeping checkpoints plain JSON
even when that turn ends before an AI reply. The native projection registry
invalidates older-version cache rows and replays the Session history; handoff
assignment ids and completed results retain their existing meaning.

## Preparation and verification

Use Node 24.9+ and Git. Stop the affected runtime and retain a full application
backup before modifying an installed Desktop distribution. Keep your original
backup for rollback. The v0.4.0 profile also updates previously patched builds
whose exact bytes match an upgrade entry. Use a new backup directory for this
step. On an extracted runtime, point `--modules` to its actual dependency
directory. Check the dry run before applying the plan.

```sh
node scripts/apply-native-compat.mjs --modules /runtime/node_modules --runtime-only --dry-run
node scripts/apply-native-compat.mjs --modules /runtime/node_modules --runtime-only --backup /backup/native-0.4.1
```

Omit `--runtime-only` when matching declarations are installed. The helper checks
the entire plan before writing, saves the original files, verifies resulting
SHA-256 hashes, restores saved files after a failure, and accepts reapplication
of recognized final bytes. Windows CRLF patch checkouts are normalized to LF;
Git's user-level newline conversion cannot change the audited runtime bytes.

For prepared rc.2 runtime regressions, set `MOA_COMPAT_MODULES` to that runtime's
`node_modules`, then run `node --test tests/compat/*.test.mjs`. These tests do not
use personal profiles or credentials. A Desktop startup and real-model task are
separate acceptance checks; passing imports or scripted tests does not establish
that every model workflow has been exercised.

The first-turn regression uses the built plugin and a disposable prepared rc.2
runtime with its matching AgentLoop testkit:

```powershell
npm run build
$env:MOA_COMPAT_MODULES = 'C:\path\to\prepared-runtime\node_modules'
node --test tests/compat/rc2-completion.test.mjs
```

It drives native and PTC parents with a scripted model, checks direct first-turn
delivery and verifies an explicit cache write and the persisted version-5
projection. Windows cases exercise real PowerShell, host-imposed read-only paths
and cleanup of owned isolated worktrees. They skip on other platforms. The suite requires
`MOA_COMPAT_MODULES` and runs separately from the default rc.3 tests.

## Platform and version limits

Shared capabilities should be detected through native APIs. Missing required
capabilities must be reported by name; unrelated optional capabilities should not
be inferred from a package version. A future native release that incorporates
these contracts can remove its corresponding patch rather than carry an older
implementation forward. An unrecognized implementation is never changed with
an older diff. Broad compatibility requires shared API and lifecycle contracts;
matching a version string or a method name alone does not establish those facts.

The updated rc.2 Desktop Next profile implements Windows record protection for
the native nonpersistent PowerShell and Bash sandbox executors. It reuses the
existing Session's private-temp SID, the native filesystem mutation locks and
the actual Windows Job process range. Existing regular single-link records
remain protected while the Coordinator performs native atomic updates; missing,
reparse or multiply-linked records refuse the call. Source records outside an
isolated worktree remain protected through the reviewed owned-ancestor/MIC
boundary. Full-access and additional-root policies are not substituted for the
reviewed single-workspace policy. Windows still reports `partial` enforcement.

When Windows runs with full access or extra writable roots, MoA+ does not
attach its own session record lease to a shell-backed Worker.
Direct shell access in this configuration lacks OS protection for those
legacy records. Use the supported single-root workspace policy for native
record protection. Restrictions explicitly imposed by the host remain in force.
New projects deliver full reports by default. Archiving requires an explicit
[threshold](tool-api.md#configuration).

Persistent PowerShell/PTY, PTC's persistent Node owner and the experimental
worktree/forge command consumers do not acknowledge this new Windows lease
lifetime, so protected use refuses before acquisition. They cannot discard
`readOnlyPaths` through a full-access fast path. Ordinary Coordinator sessions
retain their native behavior. A preset using one of these unsupported protected
process owners is not made compatible merely by installing the plugin.

The rc.3 profile has the shared optional lifecycle declarations but does not
implement the new Windows ACL/filesystem lease. Its restricted shell calls still
require macOS Seatbelt or Linux bubblewrap; Landlock-only and custom-runner
dialects also refuse unsupported protection. The isolated Web launcher's locked
rc.3 runtime does not acquire the rc.2 Windows implementation.

The Windows owner regressions use owned temporary directories and actual
restricted children. They cover first-visible staging attacks, data/deletion/
rename/hardlink and same-user `WRITE_DAC` attempts, overlapping Session SIDs,
native Host atomic updates, isolated-worktree record reads, ancestor mutation
admission and cleanup, and active MIC-boundary lowering refusal. The shell
lifetime suite additionally covers strict spawn refusal, background Job exit,
late preparation, cleanup errors and composition teardown. Run:

```sh
node --test tests/compat/rc2-windows-*.test.mjs tests/compat/rc2-shell-lifetime.test.mjs
```

These OS/runtime checks establish their specific owner boundaries. They do not
claim full Windows confinement, all presets or every model-driven workflow.

The current two families are tested targets, not a claim about every historical
or future DSH release. Broader support requires compatible public APIs or a new
reviewed profile and corresponding runtime tests.
