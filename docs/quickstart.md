# Run MoA+ in an isolated DSH Web runtime

Set up **[MoA+ v0.4.1](https://github.com/Burns1028/moa-plus/tree/v0.4.1)** in a separate local Web environment. The commands below use the plugin, launcher and native profile from the same tag. If you already checked out that tag, start at `npm ci` in the repository root.

Requires **Node 24.9+**, npm, and Git, plus the matching **DSH 0.2.1-rc.3 compatibility runtime**. Setup prepares the locked runtime. Its manifest covers **22 native packages across 50 file paths**.

This release also includes an audited **DSH 0.2.2-rc.1 / DSH Next 2.0.22-next** profile. The launcher here remains pinned to rc.3; use the separate [native compatibility instructions](native-compatibility.md) to prepare Desktop Next with a full application backup.

## Install and start

Run from a parent directory where `moa-plus-0.4.1` is available for the clone. Choose a new empty runtime directory outside the checkout and your ordinary DSH home. Use the same `--dir` for setup, doctor, and start.

```sh
git clone --branch v0.4.1 --single-branch https://github.com/Burns1028/moa-plus.git moa-plus-0.4.1
cd moa-plus-0.4.1
npm ci
node scripts/apply-native-compat.mjs --dry-run
node scripts/apply-native-compat.mjs --backup "$PWD/.superpowers/native-backup"
npm run build
node scripts/moa.mjs setup --dir "$HOME/moa-plus-web-0.4.1"
node scripts/moa.mjs doctor --dir "$HOME/moa-plus-web-0.4.1"
node scripts/moa.mjs start --dir "$HOME/moa-plus-web-0.4.1"
```

Check the read-only `doctor` result before starting. It compares the installed Host and Client files with this checkout, even when the version numbers match. Use a fresh `--dir` for a different build to preserve the existing runtime and its conversations.

The compatibility command backs up the changed files before extending this checkout's dependencies. Setup installs the locked runtime and this plugin build in the chosen directory, with its own `home/`, `agents/`, configuration, documents, native backups, and plugin archive. It does not modify an installed Desktop app or reuse your personal `~/.dsh` profile.

When reopening a legacy project with protected records, rc.3 needs macOS Seatbelt or Linux bubblewrap with working user namespaces to run restricted Worker shell commands. See [compatibility](compatibility.md) for platform limits, including the Windows policy exceptions.

Keep the plugin build, runtime lockfile, and compatibility manifest from the same checkout. A dry-run preflight does not apply changes. The [compatibility guide](compatibility.md) covers manual installation and rollback.

## Upgrade from v0.3.x

1. Keep the previous checkout and Web directory together for access to old conversations. Install v0.4.1 in a new directory using the steps above. This creates a separate profile. For Desktop Next, stop the application, back it up and follow the [native profile instructions](native-compatibility.md#preparation-and-verification).
2. Update custom prompts to use the [six tools](tool-api.md). Pass a `tasks` array to `moa_dispatch`, even for one Worker. For fresh assignments, combine the goal, scope limits and expected evidence in `task`. To hand off the current conversation, call `moa_branch` with a short assignment as `name` and a `role`. When migrating a template, remove separate fields for scope and evidence after moving their contents into `task` once. Use `moa_message` for follow-ups and `moa_observe` for a report or status. Update saved assignments to choose `Reader`, `Editor`, `Researcher` or `Executor` by [the tools needed](tool-api.md#choose-a-role-by-the-tools-needed). Restored Workers retain their original role restrictions.
3. Assign one writer per change. Workers share the workspace by default, including parallel writers. Replace `workspace: "auto"` with `"shared"` or `"isolated"`. Review and bring back changes from an isolated worktree with Git before destroying its Worker.
4. Remove obsolete review settings (`completionVerification`, `maxVerificationReworks`, `verificationTimeoutMs`). The default `thinCoordinator: true` delegates file reads, searches and commands to Workers. Check any custom `coordinatorHeavyTools` list against the [current defaults](tool-api.md#moa_dispatch).

Existing conversations keep their original tool names and records. Workers deliver full reports by default. Remove any saved `workerReportInlineMaxChars` setting to use this default, or keep an explicit threshold for [optional report archiving](tool-api.md#configuration). For work you want to reuse, continue the original Worker conversation or ask an Editor to save the result in a project file.

## Configure a conversation

The start command opens the native DSH Web UI locally. Configure your model using its native settings, create a conversation, and select **MoA+** before sending its first message. Mode identity remains fixed after starting.

In a blank conversation, the first-run guide highlights the **MoA+** button. After enabling the mode, choose **Fill in sample** to edit a sample task in the composer, or write your own. The model runs when you send the message. The guide shows a notice after your first successful turn and includes the number of Workers when participation is recorded.

Close or skip the guide at any point. The browser profile remembers its first appearance even if you refresh before clicking anything. To replay it, choose **MoA+ first-run guide** from the right sidebar's panel menu in a blank conversation.

You can supply the provider's `DEEPSEEK_API_KEY` in the launching environment. The launcher does not copy keys from another profile. Choose model and permissions in the native settings.

The Web server listens on `127.0.0.1` by default and selects an available port. Ctrl+C stops it; closing the browser tab leaves the terminal process running.

## Check or choose the location

Existing scripts can keep using `node scripts/project-mode.mjs`. Both commands use the same runtime directory and profile.

```sh
node scripts/moa.mjs doctor --dir "$HOME/moa-plus-web-0.4.1"
node scripts/moa.mjs start --dir "$HOME/moa-plus-web-0.4.1" -- --no-open --port 8080
```

`doctor` is read-only. It checks ownership, runtime lock/package versions, the plugin artifact, and applied native hashes. Symlinked paths are refused; on macOS, the canonical temporary root is `/private/tmp` rather than `/tmp`.

The default location, `~/.dsh-project-mode/rc3`, and the profile/package names remain compatibility identifiers. An explicit `--dir` keeps this runtime separate from earlier installations.

## Give the team its first task

Give the Coordinator a goal with an observable result. Workers share a workspace by default. Assign a single writer to each change. If an experiment needs a separate Git worktree, specify `workspace: "isolated"`. See the [Tool API](tool-api.md) for the six coordination tools.

The [Note Bundle starter](../examples/note-bundle) is a small task fixture with one intentionally failing feature test. Copy it to a new workspace, initialize Git if using isolated Workers, and follow its feature request.

Click a Worker capsule to enter its native conversation, give it instructions directly, and use Back to return to the Coordinator. Each finished Worker turn sends a report to the designated Agent. The conversation remains available for another assignment.

For an independent check, name the question and the sources. A `Reader` can check local files and images, a `Researcher` can consult web and file sources, and an `Executor` can run a test. See [roles and common flows](moa-architecture.md).

For an optional collaboration prompt, type `@` and choose **并行攻坚**, **多方会审**, **协同探索**, **迭代精修**, or **统筹推进**. Selection inserts editable text; add the actual task and send normally. A simple chat acknowledgement or clarification does not require a team or workspace investigation. See the [orchestration guide](orchestration.md).

Share the outcome, including installation blockers, through the existing [trial feedback form](https://github.com/Burns1028/moa-plus/issues/new?template=project-mode-trial.yml). Do not include API keys, private conversations, or credentials.

## Restart and recovery

If downloading is interrupted, rerun setup with the same directory. Only a directory carrying a valid launcher ownership marker can be retried. Setup verifies a prepared runtime before reuse and retains its checked native backups. A changed runtime template or plugin artifact needs a new empty directory.

Native Session persistence preserves collaboration and result-delivery records for interrupted work. Retained Workers can continue with new input. See [manual verification](manual-verification.md) for model and UI checks beyond installation. The [verification archive](verification.md) records earlier runs.

To stop a trial, stop its terminal process. Keep its directory if you need the work records; [compatibility](compatibility.md) explains reversal.

## Earlier published Project Mode

For the **v0.1.23** tag, follow its [installation instructions](https://github.com/Burns1028/moa-plus/tree/v0.1.23#quick-start). It uses the Project label, the earlier `control_workers` interface, and three compatibility extensions. Use that tag's build and runtime together. Its [demo recording](demo-workflow.md) illustrates that version's workflow; current tool contracts are documented separately in the [Tool API](tool-api.md).
