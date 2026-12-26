import type {} from "@deepseek-ai/dsh-user-approval";
import { withManagedAgent } from "./residency.ts";
import { randomUUID } from "node:crypto";
import { observeForTurn, waitForTurn } from "../native.ts";
import { toolHistory } from "../history.ts";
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
export interface TeamObservation {
  ids?: string[];
  resultSeqs?: number[];
  wait?: "all" | "selected";
  /** A branch waits until its native tool signal ends or the inbox changes. */
  timeoutMs?: number | null;
  history?: { offset: number; limit: number };
}

/** Views are derived from native Agents and Project membership; no agent loop is duplicated. */
export class MoAAgents {
  private waiting = new Set<string>();
  private dispatches = new Map<
    string,
    Promise<Awaited<ReturnType<MoAAgents["startAssignments"]>>>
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
  async requireBranchSource(
    agent: Agent, sources: readonly SessionId[], signal: AbortSignal,
  ) {
    const record = this.host.record(agent.id) ?? this.host.owner(agent.id);
    const permitted = new Set(
      (await this.host.ctx.subagents.listChildren(agent.id, signal)).map(child => child.id),
    );
    if (agent.id === record?.project.coordinatorSessionId) permitted.add(agent.id);
    for (const id of sources)
      if (!permitted.has(id)) throw new Error("moa/not-direct-child");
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
  dispatch(
    agent: Agent,
    tasks: WorkAssignment[],
    operationId: string,
    signal: AbortSignal,
  ) {
    const key = JSON.stringify([agent.id, operationId]);
    const pending = this.dispatches.get(key);
    if (pending) return pending;
    const work = this.startAssignments(agent, tasks, operationId, signal).finally(() => {
      if (this.dispatches.get(key) === work) this.dispatches.delete(key);
    });
    this.dispatches.set(key, work);
    return work;
  }
  private validateAssignments(agent: Agent, tasks: WorkAssignment[]) {
    if (!tasks.length || tasks.length > 20)
      throw new Error("moa/invalid-task-batch-size");
    const record = this.workers.requireSpawner(agent);
    const rootId = SessionId(record.project.coordinatorSessionId);
    const member = (id: string) => id === rootId ||
      record.workers.some(w => w.id === id && w.lifecycle === "active");
    for (const [index, item] of tasks.entries()) {
      if (item.source !== undefined && !member(item.source))
        throw new Error("moa/not-member");
      const reportTo = item.reportTo ?? agent.id;
      if (!member(reportTo))
        throw new Error(
          `moa/invalid-report-to: ${tasks.length > 1 ? `tasks[${index}].` : ""}reportTo requires the session ID of the coordinator or an active worker. Received ${JSON.stringify(reportTo)}. Omit reportTo to send the result to the creator (${agent.id}).`,
        );
    }
    return record;
  }
  private async startAssignments(
    agent: Agent,
    tasks: WorkAssignment[],
    operationId: string,
    signal: AbortSignal,
  ) {
    // DSH can start the caller before its creator has committed the activation
    // receipt. Join that admission only, never the caller's running turn.
    const activation = this.host.pendingActivation(agent.id);
    if (activation) {
      const control = AbortSignal.any([signal, this.host.closing.signal]);
      await waitForTurn(activation, control);
      control.throwIfAborted();
    }
    const record = this.validateAssignments(agent, tasks);
    const rootId = SessionId(record.project.coordinatorSessionId);
    const batchKey = `moa:task:${operationId}`;
    let ids = this.host.record(rootId)?.operations[batchKey] as
      | string[]
      | undefined;
    if (!ids) {
      ids = tasks.map(() => randomUUID());
      await this.host.update(rootId, (r) => ({
        ...r,
        operations: { ...r.operations, [batchKey]: ids! },
      }));
    }
    if (ids.length !== tasks.length)
      throw new Error("moa/task-replay-mismatch");
    const outcomes = Object.fromEntries(tasks.flatMap((task, index) =>
      task.workspace !== "isolated" ? [[ids[index]!, task.name]] : [],
    ));
    // A review is often dispatched after the author has already returned.
    // Include the same shared-workspace contacts as a single batched dispatch.
    const root = this.host.ctx.agents.get(rootId);
    const sourceDirectory = this.host.ctx.workingDirectory.get(agent.session);
    if (root) {
      const turn = this.host.ctx.sessionProjections.stateOf(root.session, "turnBoundary")!.lastTurn;
      const participants = new Set(record.assignments
        .filter(a => a.coordinatorTurn === turn && a.admission === "accepted")
        .map(a => a.workerId));
      for (const worker of record.workers) {
        if (!participants.has(worker.id) || worker.lifecycle !== "active" || worker.reportsPaused) continue;
        const peer = this.descriptor(SessionId(worker.id));
        if (peer?.creatorId === agent.id && peer.workspaceMode === "shared" &&
            peer.sourceDirectory === sourceDirectory)
          outcomes[worker.id] = worker.name;
      }
    }
    const manager = this.workspaceManager(agent);
    const results = [];
    for (let i = 0; i < tasks.length; i++) {
      const item = tasks[i],
        childId = SessionId(ids[i]);
      const key = `moa:agent:${childId}`;
      const admissionId = `${operationId}:${i}`;
      // Each native admission consumes its own seed. Keep the existing key for single branches.
      const forkKey = `moa:fork:${tasks.length === 1 ? operationId : admissionId}`;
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
        if (receipt) {
          results.push(receipt as unknown as ControlReceipt);
          continue;
        }
        checkAdmission(current.assignments.find(a => a.operationId === admissionId));
      }
      if ((fork || descriptor?.forkOperation) && !fork?.seed)
        throw new Error("moa/fork-seed-unavailable");
      if (item.source !== undefined && !fork)
        await this.prepareFork(rootId, SessionId(item.source), forkKey, signal);
      if (!descriptor) {
        descriptor = {
          id: childId,
          ...(outcomes[childId] && Object.keys(outcomes).length > 1 ? { outcomes } : {}),
          creatorId: agent.id,
          reportTo: item.reportTo ?? agent.id,
          role: item.role,
          nested: item.nested ?? false,
          sourceDirectory,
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
        outcomes: descriptor.outcomes,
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
        if (!("accepted" in result))
          throw new Error("moa/invalid-task-receipt");
        results.push(result);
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
    return results;
  }
  async branch(
    agent: Agent,
    sourceId: SessionId,
    item: WorkAssignment,
    operationId: string,
    signal: AbortSignal,
  ) {
    const [result] = await this.dispatch(agent, [{ ...item, source: sourceId }], operationId, signal);
    return result;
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
    for (const key of this.dispatches.keys()) {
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
    options: {
      destroy?: boolean;
      continueWith?: string;
      operationId?: string;
    } = {},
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
    if (options.destroy && options.continueWith)
      throw new Error("moa/destroy-cannot-continue");
    signal.throwIfAborted();
    const rootId = SessionId(record.project.coordinatorSessionId);
    const child = this.host.ctx.agents.get(childId);
    this.host.notify();
    try {
      const stop = async (target: Agent) => {
        const { createUserMessage } = await import("@deepseek-ai/dsh-llm");
        const operationId = options.operationId ?? `kill:${randomUUID()}`;
        const alreadyAdmitted =
          target.session
            .snapshotEvents()
            .some(
              (e) =>
                e.type === "user/message" &&
                e.data.source.kind === "moa-message" &&
                e.data.source.operationId === operationId,
            ) ||
          [...target.inbox.nextStep, ...target.inbox.nextTurn].some(
            (m) =>
              m.source.kind === "moa-message" &&
              m.source.operationId === operationId,
          );
        if (alreadyAdmitted) return;
        const continuation = options.continueWith
          ? createUserMessage({
              source: {
                kind: "moa-message",
                form: "relay",
                rootId,
                senderId: agent.id,
                operationId,
              },
              content: [{ type: "text", text: options.continueWith }],
            })
          : undefined;
        const join = async () => {
          this.host.ctx.subagents.interrupt(childId, {
            kind: "ancestor",
            agent,
          });
          const joined = target.cancelAndJoin(
            { kind: "parent" },
            continuation ? { continuation } : undefined,
          );
          this.host.notify();
          await joined;
          if (!continuation && !options.destroy && target.moaStopped) {
            await this.host.update(rootId, (r) => ({
              ...r,
              workers: r.workers.map((w) =>
                w.id === childId && target.moaStopped
                  ? { ...w, reportsPaused: true }
                  : w,
              ),
            }));
          }
          return continuation?.id ?? "";
        };
        if (continuation && agent.id === rootId)
          await this.workers.controlForAgent(
            agent,
            {
              action: "send",
              worker_id: childId,
              delivery: "steer",
              message: options.continueWith!,
            },
            operationId,
            signal,
            join,
          );
        else await join();
      };
      if (child || options.continueWith)
        await withManagedAgent(this.host, childId, signal, stop);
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
  awaitBranchReport(agent: Agent, receipt: ControlReceipt, signal: AbortSignal) {
    return this.observe(agent, {
      ids: [receipt.workerId], wait: "all", timeoutMs: null,
    }, signal, receipt.assignmentId);
  }
  async observe(agent: Agent, input: TeamObservation, signal: AbortSignal, assignmentId?: string) {
    const record = this.host.record(agent.id) ?? this.host.owner(agent.id);
    if (
      !record ||
      record.project.mode !== "enabled" ||
      this.host.ctx.agents.get(agent.id) !== agent
    )
      throw new Error("moa/not-member");
    if (
      input.history &&
      (!Number.isInteger(input.history.offset) ||
        input.history.offset < 0 ||
        !Number.isInteger(input.history.limit) ||
        input.history.limit < 0)
    )
      throw new Error("moa/invalid-history-window");
    if (input.wait) this.waiting.add(agent.id);
    const rootId = SessionId(record.project.coordinatorSessionId);
    const deadline = input.timeoutMs === null ? null : Date.now() + (input.timeoutMs ?? 30000);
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
          // Sequence numbers are local to the selected session. Omitted IDs select all direct children.
          if (input.resultSeqs && selected.length !== 1)
            throw new Error("moa/select-one-worker");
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
                ...(view.status === "busy" && !lingering && view.progressText ? { progressText: view.progressText } : {}),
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
          const history = input.history
            ? await Promise.all(
                selected.map((worker) =>
                  this.host.readHistory(
                    rootId,
                    SessionId(worker.id),
                    input.history!.offset,
                    input.history!.limit,
                    signal,
                  ),
                ),
              )
            : undefined;
          const snapshot = async (reason?: "interrupted" | "done" | "timeout") => ({
            callerId: agent.id,
            children: await Promise.all(children.map(async ({ acknowledgedLingering: _ack, ...child }) => {
              if (!input.resultSeqs) {
                if (history) return child;
                if (child.status === null) return { ...child, evidenceUnavailable: true };
              }
              const evidence = await toolHistory(this.host, child.workerId, signal, input.resultSeqs);
              return { ...child, ...evidence };
            })),
            ...(history ? { history } : {}),
            ...(reason ? { reason } : {}),
          });
          if (!input.wait) return await snapshot();
          signal.throwIfAborted();
          // Wait for the assignment's report independently of any long-lived jobs.
          // The native inbox still owns delivery at the next model step.
          const completions = (this.host.record(rootId) ?? current).completions;
          let reported = false;
          for (const { source } of agent.inbox.nextStep) {
            if (source.kind !== "project-mode-result" ||
                !children.some(child => child.workerId === source.workerId))
              return await snapshot("interrupted");
            const completion = completions.findLast(c => c.id === source.completionId);
            if (completion?.outcome !== "completed") return await snapshot("interrupted");
            if (assignmentId && completion.assignmentIds.includes(assignmentId)) reported = true;
          }
          if (reported) return await snapshot("done");
          if (
            children.every(
              (child) =>
                child.status === "idle" ||
                ((!input.ids || input.wait === "all") && child.acknowledgedLingering),
            ) &&
            !this.awaitingReport(rootId, agent.id, children)
          )
            return await snapshot("done");
          if (deadline === null) {
            await waitForTurn(changed, signal);
            continue;
          }
          const remaining = deadline - Date.now();
          if (remaining <= 0) return await snapshot("timeout");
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
      if (input.wait) this.waiting.delete(agent.id);
    }
  }
}
