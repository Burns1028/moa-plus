import type { Context } from "@deepseek-ai/cordis";
import { messageSchema } from "./state.ts";
import { moaToolNames } from "../shared/tool-names.ts";
import { createUserMessage } from "@deepseek-ai/dsh-llm";
import { SessionId } from "@deepseek-ai/dsh-session";
import type { Agent } from "@deepseek-ai/dsh-agent";
import { abortableChange, waitForTurn, observeForTurn } from "./native.ts";
import type { HostAccess } from "./host-access.ts";

export interface LingeringBackgroundEntry {
  workerId: SessionId;
  name: string;
  lastTurnEndSeq: number;
  runningJobs: Array<{ id: string; label: string }>;
}

/** Snapshot an idle live worker's lingering background job state (if any). */
export function inspectLingeringBackground(
  ctx: Context,
  workerId: SessionId,
  name: string,
): LingeringBackgroundEntry | undefined {
  const live = ctx.agents.get(workerId);
  if (!live || live.status === "running" || !live.moaHasPendingBackground)
    return undefined;
  const lastTurnEndSeq =
    [...live.session.snapshotEvents()]
      .reverse()
      .find((e) => e.type === "turn/end")?.seq ?? 0;
  let runningJobs: Array<{ id: string; label: string }> = [];
  try {
    const jobs = ctx.get("jobs");
    if (jobs) {
      runningJobs = jobs
        .list(workerId)
        .filter(
          (j) =>
            j.owner === workerId &&
            (j.status === "running" || j.status === "stopping"),
        )
        .map((j) => ({
          id: String(j.id),
          label: j.label.replace(/\s+/g, " ").trim().slice(0, 80),
        }))
        .sort((a, b) => a.id.localeCompare(b.id));
    }
  } catch {
    /* Best-effort job metadata for notice. */
  }
  return { workerId, name, lastTurnEndSeq, runningJobs };
}

/** Deterministic per-worker reminder key for an idle worker's lingering background state. */
export function lingeringBackgroundKey(entry: LingeringBackgroundEntry): string {
  return JSON.stringify([
    "lingering-background",
    entry.workerId,
    entry.lastTurnEndSeq,
    entry.runningJobs.map((j) => j.id),
  ]);
}

/** Event-driven native turn closure. No worker lock is held while waiting. */
export class TurnCoordination {
  readonly waiting = new Set<string>();
  constructor(private host: HostAccess) {}
  async guardTurn(agent: Agent, signal: AbortSignal) {
    const lifetime = AbortSignal.any([signal, this.host.closing.signal]);
    const inputReady = new AbortController();
    const control = AbortSignal.any([lifetime, inputReady.signal]);
    // Native steer must reach its next safe step even while unrelated shared
    // work or an observation is pending. Only this guard's local waits stop;
    // ordinary worker/projection notifications do not bypass strict closure.
    const wakeForInput = () => {
      if (agent.inbox.nextStep.length) inputReady.abort();
    };
    this.host.listeners.add(wakeForInput);
    this.waiting.add(agent.id);
    let backgroundWait: { identity: string; since: number } | undefined;
    const ingestedOrphanKeys = new Set<string>();
    try {
      wakeForInput();
      for (;;) {
        control.throwIfAborted();
        const iteration = new AbortController();
        const change = abortableChange(
          this.host.listeners,
          AbortSignal.any([control, iteration.signal]),
        );
        try {
          void change.catch(() => {});
          await waitForTurn(this.host.settledJobs(agent.id), control);
          control.throwIfAborted();
          if (agent.inbox.nextStep.length) return;
          const r = this.host.record(agent.id)!;
          // A reserved child has no observable native session until activation.
          // Its operation notifies us on both acceptance and failure.
          if (r.workers.some((w) =>
            w.lifecycle === "provisioning" && this.host.pendingActivation(SessionId(w.id))
          )) {
            await change;
            continue;
          }
          const views = await waitForTurn(
            Promise.all(
              r.workers
                .filter(
                  (w) =>
                    w.lifecycle !== "deleted" &&
                    w.lifecycle !== "provision-failed",
                )
                .map((w) => this.host.view(w, control)),
            ),
            control,
          );
          control.throwIfAborted();
          if (
            this.host.record(agent.id)!.project.revision !== r.project.revision
          )
            continue;
          if (views.some((v) => v.status === null))
            throw new Error("project-mode/worker-activity-unavailable");
          const pending = r.assignments.filter(
            (a) =>
              a.admission !== "rejected" &&
              !r.completions.some((c) => c.assignmentIds.includes(a.id)) &&
              r.workers.some(
                (w) =>
                  w.id === a.workerId &&
                  w.lifecycle !== "deleted" &&
                  w.lifecycle !== "provision-failed",
              ),
          );
          const uncertain = pending.find((a) => a.admission === "unknown");
          if (uncertain)
            throw new Error(
              `project-mode/admission-uncertain: ${uncertain.operationId}`,
            );
          // Reports parked by Stop remain owed to their recipient on resume.
          // They cannot advance while the Coordinator waits for this turn.
          const results = r.deliveries.filter((d) => {
            if (d.state === "consumed" || d.state === "suppressed") return false;
            if (!d.targetId || d.targetId === agent.id) return true;
            return (
              !r.workers.some((w) => w.id === d.targetId && w.reportsPaused) &&
              !this.host.ctx.agents.get(SessionId(d.targetId))?.moaStopped
            );
          });
          const failed = results.find(
            (d) =>
              d.lastError && d.attempts > this.host.config.retryMaxAttempts,
          );
          if (failed)
            throw new Error(
              `project-mode/result-admission-failed: ${failed.completionId}: ${failed.lastError}`,
            );
          if (
            !pending.length &&
            !results.length &&
            !views.some(
              (v) =>
                v.status === "busy" || v.queueLength || v.pendingSteerCount,
            ) &&
            !this.host.pendingOperations(agent.id)
          )
            return;
          const parked = views.find(
            (v) =>
              v.status === "idle" && (v.queueLength || v.pendingSteerCount),
          );
          if (parked) {
            backgroundWait = undefined;
            const worker = this.host.ctx.agents.get(parked.workerId);
            let ids: string[];
            if (worker)
              ids = [...worker.inbox.nextStep, ...worker.inbox.nextTurn].map(
                (m) => m.id,
              );
            else {
              using observed = await observeForTurn(
                this.host.ctx,
                parked.workerId,
                control,
              );
              const inbox = observed.projections?.values.inbox;
              if (!inbox)
                throw new Error("project-mode/worker-activity-unavailable");
              ids = [...inbox["next-step"], ...inbox["next-turn"]].map(
                (m) => messageSchema.parse(m).id,
              );
            }
            control.throwIfAborted();
            const identity = JSON.stringify([parked.workerId, ...ids]);
            if (r.reminders[identity])
              throw new Error(
                `project-mode/parked-worker-input: ${parked.workerId}; continue, delete, or ask the user`,
              );
            await waitForTurn(
              this.host.update(agent.id, (record) => {
                control.throwIfAborted();
                return {
                  ...record,
                  reminders: { ...record.reminders, [identity]: true },
                };
              }),
              control,
            );
            control.throwIfAborted();
            agent.steer(
              createUserMessage({
                source: {
                  kind: "project-mode-notice",
                  form: "notice",
                  summary: "parked worker input",
                },
                content: [
                  {
                    type: "text",
                    text: `Worker ${parked.name} (${parked.workerId}) is stopped with ${ids.length} pending inputs. Review the queued work and decide whether to resume it or ask the user for direction.`,
                  },
                ],
              }),
            );
            return;
          }
          const busy = views.filter((v) => v.status === "busy");
          const settled =
            !results.length &&
            !this.host.pendingOperations(agent.id) &&
            !views.some((v) => v.queueLength || v.pendingSteerCount);
          const entries = settled
            ? busy.flatMap((v) =>
                inspectLingeringBackground(this.host.ctx, v.workerId, v.name) ?? [],
              )
            : [];
          const idleExceptBackground = settled && entries.length === busy.length;
          const unacknowledged = entries.filter(
            (entry) => !r.reminders[lingeringBackgroundKey(entry)],
          );
          // Orphaned accepted assignments on completely idle workers (e.g. a
          // Worker crashed or the host restarted mid-worker-turn without
          // emitting turn/end) would otherwise deadlock every future turn.
          const orphanedPending =
            pending.length > 0 &&
            idleExceptBackground &&
            pending.every((a) => {
              const view = views.find((v) => v.workerId === a.workerId);
              return (
                a.admission === "accepted" &&
                view !== undefined &&
                view.status === "idle" &&
                !view.queueLength &&
                !view.pendingSteerCount
              );
            });
          // Resolve any outstanding daemon notice first. An acknowledged
          // daemon cannot produce a completion for another idle Worker.
          if (orphanedPending && !unacknowledged.length) {
            backgroundWait = undefined;
            const pairs = pending
              .map((a) => [a.workerId, a.id] as const)
              .sort((a, b) =>
                a[0] === b[0]
                  ? a[1].localeCompare(b[1])
                  : a[0].localeCompare(b[0]),
              );
            const identity = JSON.stringify(["orphaned-pending", pairs]);
            if (!ingestedOrphanKeys.has(identity)) {
              ingestedOrphanKeys.add(identity);
              const workerIds = [...new Set(pending.map((a) => SessionId(a.workerId)))];
              await waitForTurn(
                Promise.all(workerIds.map((id) => this.host.ingest(id))),
                control,
              );
              continue;
            }
            if (r.reminders[identity]) return;
            await waitForTurn(
              this.host.update(agent.id, (record) => {
                control.throwIfAborted();
                return {
                  ...record,
                  reminders: { ...record.reminders, [identity]: true },
                };
              }),
              control,
            );
            control.throwIfAborted();
            const workerSummary = [...new Set(pending.map((a) => a.workerId))]
              .map((id) => {
                const name = views.find((v) => v.workerId === id)?.name ?? id;
                return `${name} (${id})`;
              })
              .join(", ");
            agent.steer(
              createUserMessage({
                source: {
                  kind: "project-mode-notice",
                  form: "notice",
                  summary: "orphaned worker assignment",
                },
                content: [
                  {
                    type: "text",
                    text: `Idle workers have unfinished assignments and no queued input. Affected workers include ${workerSummary}. Use ${moaToolNames.message} to follow up on outstanding work, or conclude the turn if the result is already sufficient.`,
                  },
                ],
              }),
            );
            return;
          }
          if (
            idleExceptBackground &&
            busy.length &&
            (!pending.length || orphanedPending)
          ) {
            // If the Coordinator was already notified of every lingering
            // background worker and explicitly chose to conclude its turn (e.g.
            // an intentionally running daemon/app), release turn closure cleanly.
            if (!unacknowledged.length) return;
            unacknowledged.sort((a, b) => a.workerId.localeCompare(b.workerId));
            const identity = JSON.stringify(
              unacknowledged.map((e) => lingeringBackgroundKey(e)),
            );
            if (!backgroundWait || backgroundWait.identity !== identity) {
              backgroundWait = { identity, since: Date.now() };
            }
            const graceMs = Math.max(
              0,
              this.host.config.idleBackgroundGraceMs ?? 90_000,
            );
            const remaining = graceMs - (Date.now() - backgroundWait.since);
            if (remaining <= 0) {
              await waitForTurn(
                this.host.update(agent.id, (record) => {
                  control.throwIfAborted();
                  const nextReminders = { ...record.reminders };
                  for (const e of unacknowledged) {
                    nextReminders[lingeringBackgroundKey(e)] = true;
                  }
                  return {
                    ...record,
                    reminders: nextReminders,
                  };
                }),
                control,
              );
              control.throwIfAborted();
              const summary = unacknowledged
                .map((e) => {
                  const jobsText = e.runningJobs.length
                    ? ` [${e.runningJobs.map((j) => (j.label ? `${j.id}: ${j.label}` : j.id)).join("; ")}]`
                    : "";
                  return `${e.name} (${e.workerId})${jobsText}`;
                })
                .join(", ");
              agent.steer(
                createUserMessage({
                  source: {
                    kind: "project-mode-notice",
                    form: "notice",
                    summary: "lingering background worker tool",
                  },
                  content: [
                    {
                      type: "text",
                      text: `Workers have finished their turns with background jobs still running. Jobs by worker — ${summary}. Use ${moaToolNames.message} to ask the owner about a job. You can stop a direct worker with ${moaToolNames.stop}. For an intentional service, tell the user what remains active and finish the turn.`,
                    },
                  ],
                }),
              );
              return;
            }
            let timer: ReturnType<typeof setTimeout> | undefined;
            try {
              await Promise.race([
                change,
                new Promise<void>((resolve) => {
                  timer = setTimeout(resolve, remaining);
                }),
              ]);
            } finally {
              if (timer !== undefined) clearTimeout(timer);
            }
            continue;
          }
          backgroundWait = undefined;
          await change;
        } finally {
          iteration.abort();
        }
      }
    } catch (error) {
      // A pending input returns normally to native preStep. Native Stop/unload
      // remains authoritative if it arrives at the same boundary.
      lifetime.throwIfAborted();
      if (inputReady.signal.aborted && error === inputReady.signal.reason)
        return;
      throw error;
    } finally {
      this.host.listeners.delete(wakeForInput);
      this.waiting.delete(agent.id);
    }
  }
  async freezeTurn(parentId: SessionId, turn: number, parentReason: string) {
    await this.host.update(parentId, (r) => ({
      ...r,
      outcomes: [
        ...r.outcomes,
        ...r.memberships
          .filter(
            (m) =>
              m.coordinatorTurn === turn &&
              !r.outcomes.some(
                (o) =>
                  o.coordinatorTurn === turn &&
                  o.workerId === m.workerId &&
                  o.segmentStartSeq === m.segmentStartSeq,
              ),
          )
          .map((m) => {
            const worker = this.host.worker(r, SessionId(m.workerId)),
              completed = r.completions.filter(
                (c) =>
                  c.workerId === m.workerId &&
                  (m.completionIds?.includes(c.id) ||
                    c.assignmentIds.some((id) =>
                      r.assignments.some(
                        (a) =>
                          a.id === id &&
                          a.coordinatorTurn === turn &&
                          a.segmentStartSeq === m.segmentStartSeq,
                      ),
                    )),
              ),
              last = completed.at(-1);
            const pending = r.assignments.some(
              (a) =>
                a.workerId === m.workerId &&
                a.coordinatorTurn === turn &&
                a.segmentStartSeq === m.segmentStartSeq &&
                a.admission !== "rejected" &&
                !completed.some((c) => c.assignmentIds.includes(a.id)),
            );
            const continued = parentReason === "handoff" && (pending || !last);
            // Preserve the true settled outcome of Workers that already finished
            // cleanly in this turn; only mark still-pending (or never-settled)
            // Workers as interrupted when the parent turn is aborted.
            const interrupted =
              pending ||
              (parentReason !== "completed" &&
                parentReason !== "handoff" &&
                !last);
            return {
              coordinatorSessionId: parentId,
              coordinatorTurn: turn,
              ...(m.segmentStartSeq === undefined
                ? {}
                : { segmentStartSeq: m.segmentStartSeq }),
              workerId: m.workerId,
              status:
                worker.lifecycle === "deleted"
                  ? ("deleted" as const)
                  : continued
                    ? ("continued" as const)
                  : interrupted
                    ? ("stopped" as const)
                    : last?.outcome === "completed"
                      ? ("completed" as const)
                      : last?.outcome === "aborted"
                        ? ("stopped" as const)
                        : ("failed" as const),
              completionIds: completed.map((c) => c.id),
              ...(interrupted && !continued
                ? {
                    summary:
                      "Coordinator turn interrupted; worker work may continue.",
                  }
                : {}),
              ...(last?.lastAssistant
                ? {
                    lastResultMessageId: last.lastAssistant.messageId,
                    lastResultSeq: last.lastAssistant.seq,
                  }
                : {}),
            };
          }),
      ],
    }));
  }
}
