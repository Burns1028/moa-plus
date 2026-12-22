import type {} from "@deepseek-ai/dsh-user-approval";
import { withManagedAgent } from "./residency.ts";
import { randomUUID } from "node:crypto";
import { observeForTurn, waitForTurn } from "../native.ts";
import { identityMessage } from "../prompts/identity.ts";
import {
  inspectLingeringBackground,
  lingeringBackgroundKey,
} from "../turn-coordination.ts";
import {
  MoAWorkspaceManager,
  MoAWorkspacePrepareError,
  type MoAWorkspaceRecord,
} from "./workspaces.ts";
import {
  buildForkSeed,
  SessionId,
  type SessionEvent,
  type SessionSeq,
} from "@deepseek-ai/dsh-session";
import type { SubagentProvider } from "@deepseek-ai/dsh-subagent";

/** Native continuation manager reserves the child and owns activation. */
export function createHistoryBranchProvider(
  loadSeed: (id: SessionId) => readonly SessionEvent[] | undefined,
): SubagentProvider {
  return {
    name: "moa-fork",
    capabilities: {
      agentOptions: true,
      agentPreset: false,
      outputSchema: true,
      depthLimit: true,
    },
    inheritsParentContext: true,
    async prepareContinuable({ sessionId, signal }) {
      signal.throwIfAborted();
      const seed = loadSeed(sessionId);
      if (!seed) throw new Error("moa/fork-seed-unavailable");
      return seed.length ? { seed } : {};
    },
  };
}

/** The inclusive committed watermark is selected by the caller observing the source. */
export function prepareHistoryBranch(
  events: readonly SessionEvent[],
  watermark: SessionSeq,
): SessionEvent[] {
  if (!events.some((event) => event.seq === watermark))
    throw new Error("moa/fork-watermark-unavailable");
  return buildForkSeed(events, watermark);
}

import type { Agent } from "@deepseek-ai/dsh-agent";
import type { HostAccess } from "../host-access.ts";
import { checkAdmission, type WorkerOperations } from "../worker-operations.ts";
import type { ControlReceipt } from "../../shared/index.ts";

import type { WorkerRole } from "./roles.ts";
export type { WorkerRole } from "./roles.ts";

export type WorkerEffort = "low" | "medium" | "high";

export interface WorkAssignment {
  name: string;
  task: string;
  role: WorkerRole;
  source?: string;
  workspace?: "auto" | "shared" | "isolated";
  reportTo?: string;
  nested?: boolean;
  effort?: WorkerEffort;
  model?: string;
}
export interface AgentDescriptor {
  id: string;
  outcomes?: Record<string, string>;
  creatorId: string;
  reportTo: string;
  role: WorkerRole;
  nested: boolean;
  sourceDirectory: string;
  workspaceMode: "auto" | "shared" | "isolated";
  effort?: WorkerEffort;
  model?: string;
  workspace?: MoAWorkspaceRecord;
  forkOperation?: string;
  workspaceIncomplete?: boolean;
}
export interface TeamWait {
  ids?: string[];
  timeoutMs?: number;
}

/** Views are derived from native Agents and Project membership; no agent loop is duplicated. */
export class MoAAgents {
  private waiting = new Set<string>();
  private spawns = new Map<
    string,
    Promise<Awaited<ReturnType<MoAAgents["startAgent"]>>>
  >();
  private unregisterFork?: () => void;
  dispose() {
    this.unregisterFork?.();
    this.unregisterFork = undefined;
  }
  constructor(
    private host: HostAccess,
    private workers: WorkerOperations,
  ) {
    if (!host.ctx.subagents.getProvider("moa-fork"))
      this.unregisterFork = host.ctx.subagents.registerProvider(
        createHistoryBranchProvider((id) => {
          const descriptor = this.descriptor(id);
          const fork = descriptor?.forkOperation
            ? (host.owner(id)?.operations[
                descriptor.forkOperation
              ] as unknown as { seed?: SessionEvent[] } | undefined)
            : undefined;
          return fork?.seed;
        }),
      );
  }
  descriptor(id: SessionId): AgentDescriptor | undefined {
    return this.host.owner(id)?.operations[`moa:agent:${id}`] as unknown as
      | AgentDescriptor
      | undefined;
  }
  requireActiveChild(agent: Agent, childId: SessionId) {
    const record = this.host.record(agent.id) ?? this.host.owner(agent.id);
    if (!record?.workers.some(w => w.id === childId && w.lifecycle === "active") ||
        this.descriptor(childId)?.creatorId !== agent.id)
      throw new Error("moa/not-direct-child");
  }
  lifecycle(
    agent: Agent,
  ): "Idle" | "Waiting" | "Running" | "Aborting" | "Zombie" {
    if (agent.moaAborting) return "Aborting";
    if (this.waiting.has(agent.id)) return "Waiting";
    const events = agent.session
      .snapshotEvents()
      .filter((event) => event.seq >= agent.session.inheritedEventCount);
    if (agent.status === "running") {
      const pending = new Set<string>();
      for (const event of events) {
        if (event.type === "turn/start" || event.type === "turn/end")
          pending.clear();
        if (event.type === "approval/asked") pending.add(event.data.id);
        if (event.type === "approval/decided") pending.delete(event.data.id);
      }
      return pending.size ? "Waiting" : "Running";
    }
    return events.some((e) => e.type === "turn/start") ? "Zombie" : "Idle";
  }
  private workspaceManager(agent: Agent): MoAWorkspaceManager {
    const presets = this.host.ctx.get("agentPresets");
    const fs = presets?.serviceFor(agent, "fs") ?? agent.ctx.get("fs");
    const policy =
      presets?.serviceFor(agent, "sandboxPolicy") ??
      agent.ctx.get("sandboxPolicy");
    const sandbox =
      presets?.serviceFor(agent, "sandbox") ?? agent.ctx.get("sandbox");
    if (!fs || (fs.sandboxMode && !policy))
      throw new Error("moa/workspace-capability-unavailable");
    const source = this.host.ctx.workingDirectory.get(agent.session);
    const project = (this.host.record(agent.id) ?? this.host.owner(agent.id))
      ?.project;
    return new MoAWorkspaceManager({
      fs,
      // Workspace management owns only the project's Git resources. Preserve
      // the actor's mode/identity; ordinary execution keeps its own cwd policy.
      policy: () => ({
        ...(policy?.resolve({ session: agent.session }) ?? {
          mode: "danger-full-access" as const,
        }),
        workspaceRoot: project?.workspacePath ?? source,
      }),
      sandbox: sandbox ?? {
        confine: async () => {
          throw new Error("moa/workspace-sandbox-unavailable");
        },
      },
      subprocess: presets?.serviceFor(agent, "subprocess") ?? agent.ctx.get("subprocess"),
    });
  }
  spawn(
    agent: Agent,
    item: WorkAssignment,
    operationId: string,
    signal: AbortSignal,
  ) {
    const key = JSON.stringify([agent.id, operationId]);
    const pending = this.spawns.get(key);
    if (pending) return pending;
    const work = this.startAgent(agent, item, operationId, signal).finally(() => {
      if (this.spawns.get(key) === work) this.spawns.delete(key);
    });
    this.spawns.set(key, work);
    return work;
  }
  private validateAssignment(agent: Agent, item: WorkAssignment) {
    const record = this.host.record(agent.id) ?? this.host.owner(agent.id);
    if (
      !record ||
      record.project.mode !== "enabled" ||
      this.host.ctx.agents.get(agent.id) !== agent
    )
      throw new Error("moa/not-member");
    const rootId = SessionId(record.project.coordinatorSessionId);
    if (
      agent.id !== rootId &&
      !(
        record.operations[`moa:agent:${agent.id}`] as unknown as
          | AgentDescriptor
          | undefined
      )?.nested
    )
      throw new Error("moa/nested-disabled");
    const member = (id: string) => id === rootId ||
      record.workers.some(w => w.id === id && w.lifecycle === "active");
    if (item.source !== undefined && !member(item.source))
      throw new Error("moa/not-member");
    if (item.reportTo !== undefined && !member(item.reportTo))
      throw new Error("moa/invalid-report-to");
    return record;
  }
  private async startAgent(
    agent: Agent,
    item: WorkAssignment,
    operationId: string,
    signal: AbortSignal,
  ) {
    const record = this.validateAssignment(agent, item);
    const rootId = SessionId(record.project.coordinatorSessionId);
    // Keep the existing on-disk operation keys for replay of interrupted spawns.
    const taskKey = `moa:task:${operationId}`;
    const ids = record.operations[taskKey] as string[] | undefined;
    if (ids && ids.length !== 1) throw new Error("moa/task-replay-mismatch");
    const childId = SessionId(ids?.[0] ?? randomUUID());
    if (!ids) {
      await this.host.update(rootId, (r) => ({
        ...r,
        operations: { ...r.operations, [taskKey]: [childId] },
      }));
    }
    const manager = this.workspaceManager(agent);
    const key = `moa:agent:${childId}`;
    const admissionId = `${operationId}:0`;
    const forkKey = `moa:fork:${operationId}`;
    const current = this.host.record(rootId)!;
    let descriptor = current.operations[key] as unknown as
      | AgentDescriptor
      | undefined;
    const forkOperation = item.source === undefined ? undefined : forkKey;
    const fork = current.operations[forkKey] as unknown as
      { sourceId: string; seed?: SessionEvent[] } | undefined;
    if ((descriptor && descriptor.forkOperation !== forkOperation) ||
        (fork && fork.sourceId !== item.source))
      throw new Error("moa/fork-replay-mismatch");
    if (descriptor) {
      const receipt = current.operations[admissionId];
      if (receipt) return receipt as unknown as ControlReceipt;
      checkAdmission(current.assignments.find(a => a.operationId === admissionId));
    }
    if ((fork || descriptor?.forkOperation) && !fork?.seed)
      throw new Error("moa/fork-seed-unavailable");
    if (item.source !== undefined && !fork)
      await this.prepareFork(rootId, SessionId(item.source), forkKey, signal);
    if (!descriptor) {
      descriptor = {
        id: childId,
        creatorId: agent.id,
        reportTo: item.reportTo ?? agent.id,
        role: item.role,
        nested: item.nested ?? false,
        sourceDirectory: this.host.ctx.workingDirectory.get(agent.session),
        workspaceMode: item.workspace === "isolated" ? "isolated" : "shared",
        ...(item.effort ? { effort: item.effort } : {}),
        ...(item.model ? { model: item.model } : {}),
        workspaceIncomplete: true,
        ...(forkOperation ? { forkOperation } : {}),
      };
      await this.host.update(rootId, (r) => ({
        ...r,
        operations: {
          ...r.operations,
          [key]: JSON.parse(JSON.stringify(descriptor)),
        },
      }));
    }
    if (descriptor.workspaceIncomplete && descriptor.workspace) {
      await manager.destroy(descriptor.workspace, signal);
      descriptor = {
        ...descriptor,
        workspace: undefined,
        workspaceIncomplete: undefined,
      };
      await this.host.update(rootId, (r) => ({
        ...r,
        operations: {
          ...r.operations,
          [key]: JSON.parse(JSON.stringify(descriptor)),
        },
      }));
    }
    if (!descriptor.workspace) {
      if (descriptor.workspaceMode === "isolated") {
        const recovered = await manager.discoverOwned(
          descriptor.sourceDirectory,
          childId,
          signal,
        );
        for (const partial of recovered)
          await manager.destroy(partial, signal);
      }
      let workspace: MoAWorkspaceRecord;
      try {
        workspace = await manager.prepare({
          ownerId: childId,
          sourceDirectory: descriptor.sourceDirectory,
          mode: descriptor.workspaceMode,
          signal,
        });
      } catch (error) {
        await this.host.update(rootId, (r) => ({
          ...r,
          operations: {
            ...r.operations,
            [key]: JSON.parse(
              JSON.stringify(
                error instanceof MoAWorkspacePrepareError
                  ? {
                      ...descriptor,
                      workspace: error.record,
                      workspaceIncomplete: true,
                    }
                  : { ...descriptor, workspaceIncomplete: undefined },
              ),
            ),
          },
        }));
        throw error;
      }
      descriptor = {
        ...descriptor,
        workspaceMode: workspace.mode,
        workspace,
        workspaceIncomplete: undefined,
      };
      await this.host.update(rootId, (r) => ({
        ...r,
        operations: {
          ...r.operations,
          [key]: JSON.parse(JSON.stringify(descriptor)),
        },
      }));
    }
    const identity = identityMessage({
      id: childId,
      role: descriptor.role,
      workdir: descriptor.workspace!.directory,
      isolated: descriptor.workspace!.mode === "isolated",
      reportTo: descriptor.reportTo,
    });
    try {
      const result = await this.workers.spawnMoA(
        agent,
        {
          name: item.name,
          task: item.task,
          childId,
          cwd: descriptor.workspace!.directory,
          identity,
          provider: descriptor.forkOperation ? "moa-fork" : "spawn",
        },
        admissionId,
        signal,
      );
      if (!("workerId" in result))
        throw new Error("moa/invalid-task-receipt");
      return result;
    } catch (error) {
      // Only a native pre-admission rejection proves the workspace was unused.
      if (
        this.host
          .record(rootId)
          ?.workers.some(
            (w) => w.id === childId && w.lifecycle === "provision-failed",
          )
      ) {
        try {
          await manager.destroy(
            descriptor.workspace!,
            new AbortController().signal,
          );
          await this.clearWorkspace(rootId, key);
        } catch (cleanupError) {
          throw new AggregateError(
            [error, cleanupError],
            "MoA admission failed and workspace cleanup remains pending",
          );
        }
      }
      throw error;
    }
  }
  private async prepareFork(
    rootId: SessionId,
    sourceId: SessionId,
    key: string,
    signal: AbortSignal,
  ) {
    using observed = await observeForTurn(this.host.ctx, sourceId, signal);
    const last = observed.events.at(-1);
    const stored = {
      sourceId,
      watermark: last?.seq ?? null,
      seed: last ? prepareHistoryBranch(observed.events, last.seq) : [],
    };
    await this.host.update(rootId, (r) => ({
      ...r,
      operations: { ...r.operations, [key]: JSON.parse(JSON.stringify(stored)) },
    }));
  }
  private recoveryState(record: import("../state.ts").RecordState) {
    const descriptors = Object.entries(record.operations)
      .filter(([key]) => key.startsWith("moa:agent:"))
      .map(([, value]) => value as unknown as AgentDescriptor);
    const deleted = new Set(
      record.workers.filter((w) => w.lifecycle === "deleted").map((w) => w.id),
    );
    let changed = true;
    while (changed) {
      changed = false;
      for (const d of descriptors)
        if (deleted.has(d.creatorId) && !deleted.has(d.id)) {
          deleted.add(d.id);
          changed = true;
        }
    }
    return { descriptors, deleted };
  }
  needsRecovery(record: import("../state.ts").RecordState): boolean {
    const { descriptors, deleted } = this.recoveryState(record);
    return (
      record.workers.some(
        (w) =>
          w.lifecycle === "deleting" ||
          (deleted.has(w.id) && w.lifecycle !== "deleted"),
      ) ||
      descriptors.some((d) => {
        const worker = record.workers.find((w) => w.id === d.id);
        return (
          (!worker ||
            worker.lifecycle === "provision-failed" ||
            deleted.has(d.id)) &&
          !!(d.workspace || d.workspaceIncomplete)
        );
      })
    );
  }
  private clearWorkspace(rootId: SessionId, key: string) {
    return this.host.update(rootId, (r) => {
      const descriptor = r.operations[key];
      if (
        !descriptor ||
        typeof descriptor !== "object" ||
        Array.isArray(descriptor)
      )
        return r;
      const {
        workspace: _workspace,
        workspaceIncomplete: _preparing,
        ...facts
      } = descriptor;
      return { ...r, operations: { ...r.operations, [key]: facts } };
    });
  }
  /** Startup reconciliation cleans abandoned preparations and removed native families. */
  async recover(agent: Agent, signal: AbortSignal) {
    let record = this.host.record(agent.id) ?? this.host.owner(agent.id);
    if (!record || record.project.mode !== "enabled") return;
    const rootId = SessionId(record.project.coordinatorSessionId);
    const { descriptors, deleted } = this.recoveryState(record);
    if (
      record.workers.some(
        (w) => deleted.has(w.id) && w.lifecycle !== "deleted",
      ) ||
      record.deliveries.some(
        (d) =>
          deleted.has(d.targetId ?? rootId) &&
          d.state !== "consumed" &&
          d.state !== "suppressed",
      )
    ) {
      await this.host.update(rootId, (r) => ({
        ...r,
        workers: r.workers.map((w) =>
          deleted.has(w.id)
            ? {
                ...w,
                lifecycle: "deleted",
                deletedAt: w.deletedAt ?? Date.now(),
              }
            : w,
        ),
        deliveries: r.deliveries.map((d) =>
          deleted.has(d.targetId ?? rootId) && d.state !== "consumed"
            ? { ...d, state: "suppressed" }
            : d,
        ),
      }));
      record = this.host.record(rootId)!;
    }
    if (!descriptors.length) return;
    const manager = this.workspaceManager(agent);
    const activePreparations = new Set<string>();
    for (const key of this.spawns.keys()) {
      const [creator, operation] = JSON.parse(key);
      const owner =
        this.host.record(SessionId(creator)) ??
        this.host.owner(SessionId(creator));
      if (owner?.project.coordinatorSessionId === rootId)
        for (const id of (record.operations[`moa:task:${operation}`] as
          | string[]
          | undefined) ?? [])
          activePreparations.add(id);
    }
    for (const descriptor of descriptors) {
      if (activePreparations.has(descriptor.id)) continue;
      const worker = record.workers.find((w) => w.id === descriptor.id);
      if (
        worker &&
        worker.lifecycle !== "deleted" &&
        worker.lifecycle !== "provision-failed"
      )
        continue;
      if (descriptor.workspace)
        await manager.destroy(descriptor.workspace, signal);
      else if (
        descriptor.workspaceIncomplete &&
        descriptor.workspaceMode === "isolated"
      ) {
        for (const owned of await manager.discoverOwned(
          record.project.workspacePath,
          descriptor.id,
          signal,
        ))
          await manager.destroy(owned, signal);
      } else continue;
      await this.clearWorkspace(rootId, `moa:agent:${descriptor.id}`);
    }
  }
  async stopWork(
    agent: Agent,
    childId: SessionId,
    signal: AbortSignal,
    options: { destroy?: boolean } = {},
  ) {
    const record = this.host.record(agent.id) ?? this.host.owner(agent.id);
    if (
      !record ||
      record.project.mode !== "enabled" ||
      this.host.ctx.agents.get(agent.id) !== agent ||
      !record.workers.some((w) => w.id === childId && w.lifecycle !== "deleted")
    )
      throw new Error("moa/not-member");
    const direct = await this.host.ctx.subagents.listChildren(agent.id, signal);
    if (!direct.some((child) => child.id === childId))
      throw new Error("moa/not-direct-child");
    signal.throwIfAborted();
    const rootId = SessionId(record.project.coordinatorSessionId);
    const child = this.host.ctx.agents.get(childId);
    this.host.notify();
    try {
      if (child) await withManagedAgent(this.host, childId, signal, async (target) => {
        this.host.ctx.subagents.interrupt(childId, { kind: "ancestor", agent });
        const joined = target.cancelAndJoin({ kind: "parent" });
        this.host.notify();
        await joined;
        if (!options.destroy && target.moaStopped) {
          await this.host.update(rootId, r => ({
            ...r,
            workers: r.workers.map(w =>
              w.id === childId && target.moaStopped ? { ...w, reportsPaused: true } : w,
            ),
          }));
        }
      });
      if (options.destroy) {
        await this.host.update(rootId, (r) => ({
          ...r,
          workers: r.workers.map((w) =>
            w.id === childId ? { ...w, lifecycle: "deleting" } : w,
          ),
        }));
        await this.host.ctx.subagents.drainChildren(agent, [childId]);
        await this.host.update(rootId, (r) => ({
          ...r,
          workers: r.workers.map((w) =>
            w.id === childId
              ? { ...w, lifecycle: "deleted", deletedAt: Date.now() }
              : w,
          ),
        }));
        await this.recover(agent, signal);
      }
      return {
        workerId: childId,
        accepted: true,
        lifecycle: options.destroy
          ? ("deleted" as const)
          : this.host.ctx.agents.get(childId)
            ? this.lifecycle(this.host.ctx.agents.get(childId)!)
            : ("Zombie" as const),
      };
    } finally {
      this.host.notify();
    }
  }
  // An idle child can still have its turn/end queued for ingestion. Once
  // recorded, the next native step can consume the report from the outbox.
  private awaitingReport(
    rootId: SessionId,
    recipient: SessionId,
    children: readonly { workerId: SessionId }[],
  ) {
    if (!this.host.pendingOperations(rootId)) return false;
    const current = this.host.record(rootId);
    if (!current) return false;
    return children.some(({ workerId }) => {
      const seq = this.host.latestWorkerEnd(workerId);
      return (
        seq !== undefined &&
        (this.descriptor(workerId)?.reportTo ?? rootId) === recipient &&
        !current.completions.some(
          (c) => c.workerId === workerId && c.turnEndSeq === seq,
        )
      );
    });
  }
  async wait(agent: Agent, input: TeamWait, signal: AbortSignal) {
    const record = this.host.record(agent.id) ?? this.host.owner(agent.id);
    if (
      !record ||
      record.project.mode !== "enabled" ||
      this.host.ctx.agents.get(agent.id) !== agent
    )
      throw new Error("moa/not-member");
    this.waiting.add(agent.id);
    const rootId = SessionId(record.project.coordinatorSessionId);
    const deadline = input.timeoutMs === undefined ? null : Date.now() + input.timeoutMs;
    try {
      for (;;) {
        signal.throwIfAborted();
        let wake!: () => void;
        const changed = new Promise<void>((resolve) => {
          wake = resolve;
        });
        this.host.listeners.add(wake);
        try {
          const direct = await this.host.ctx.subagents.listChildren(
            agent.id,
            signal,
          );
          const ids = new Set(direct.map((child) => child.id));
          const current = this.host.record(rootId) ?? record;
          const selected = current.workers.filter(
            (worker) =>
              ids.has(SessionId(worker.id)) &&
              worker.lifecycle !== "deleted" &&
              worker.lifecycle !== "provision-failed" &&
              (!input.ids || input.ids.includes(worker.id)),
          );
          if (
            input.ids &&
            input.ids.some((id) => !selected.some((worker) => worker.id === id))
          )
            throw new Error("moa/not-direct-child");
          const children = await Promise.all(
            selected.map(async (worker) => {
              const view = await this.host.view(worker, signal);
              const lingering = inspectLingeringBackground(
                this.host.ctx,
                SessionId(worker.id),
                worker.name,
              );
              const acknowledgedLingering =
                lingering !== undefined &&
                Boolean(current.reminders[lingeringBackgroundKey(lingering)]);
              return {
                workerId: view.workerId,
                name: view.name,
                role: view.role,
                status: view.status,
                phase: view.phase,
                workspaceBranch: view.workspaceBranch,
                ...(view.status === "busy" && view.progressText ? { progressText: view.progressText } : {}),
                ...(lingering
                  ? {
                      hasPendingBackground: true,
                      backgroundJobs: lingering.runningJobs,
                    }
                  : {}),
                acknowledgedLingering,
              };
            }),
          );
          const snapshot = (reason: "interrupted" | "done" | "timeout") => ({
            reason,
            children: children.map(({ acknowledgedLingering: _ack, ...child }) => child),
          });
          signal.throwIfAborted();
          // Successful reports from the requested workers satisfy this wait.
          // Leave them in the native inbox for the same next model step.
          const completions = (this.host.record(rootId) ?? current).completions;
          if (agent.inbox.nextStep.some(({ source }) =>
            source.kind !== "project-mode-result" ||
            !children.some(child => child.workerId === source.workerId) ||
            completions.findLast(c => c.id === source.completionId)?.outcome !== "completed"
          ))
            return snapshot("interrupted");
          if (
            children.every(
              (child) =>
                child.status === "idle" ||
                (!input.ids && child.acknowledgedLingering),
            ) &&
            !this.awaitingReport(rootId, agent.id, children)
          )
            return snapshot("done");
          if (deadline === null) {
            await waitForTurn(changed, signal);
            continue;
          }
          const remaining = deadline - Date.now();
          if (remaining <= 0) return snapshot("timeout");
          let timer: ReturnType<typeof setTimeout> | undefined;
          try {
            await waitForTurn(Promise.race([
              changed,
              new Promise<void>((resolve) => {
                timer = setTimeout(resolve, remaining);
              }),
            ]), signal);
          } finally {
            if (timer) clearTimeout(timer);
          }
        } finally {
          this.host.listeners.delete(wake);
        }
      }
    } finally {
      this.waiting.delete(agent.id);
    }
  }
}
