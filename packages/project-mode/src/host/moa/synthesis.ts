import type { Agent } from "@deepseek-ai/dsh-agent";
import type { SessionId } from "@deepseek-ai/dsh-session";
import type { HostAccess } from "../host-access.ts";
import { projected } from "../native.ts";
import type { RecordState } from "../state.ts";
import type { AgentDescriptor } from "./agents.ts";
import { READ_ONLY_ROLES, shellTools } from "./roles.ts";

const localTools = [
  ...shellTools, "read", "read_image", "glob", "grep", "web_search", "web_fetch", "edit", "write",
];

/** Only direct assignments for this human input can take over evidence collection. */
function delegated(record: RecordState, segment: number): boolean {
  const workers = new Set<string>();
  const assignments = new Set<string>();
  const root = record.project.coordinatorSessionId;
  for (const a of record.assignments) {
    // Session sequences increase across a native background handoff.
    if (a.segmentStartSeq === undefined || a.segmentStartSeq < segment) continue;
    const worker = record.operations[`moa:agent:${a.workerId}`] as unknown as AgentDescriptor | undefined;
    if (a.admission !== "accepted" || worker?.creatorId !== root ||
        worker.reportTo !== root || !READ_ONLY_ROLES.has(worker.role)) return false;
    workers.add(a.workerId);
    assignments.add(a.id);
  }
  if (workers.size < 2) return false;
  if (record.workers.some(w => workers.has(w.id) && w.lifecycle !== "active")) return false;
  // Offloading only shortens the delivery preview. The original reply remains
  // available through the native history window of moa_observe.
  return !record.completions.some(c => c.assignmentIds.some(id => assignments.has(id)) &&
    (c.outcome !== "completed" ||
      !c.lastAssistant?.content.some(b => b.type === "text" && b.text.trim())));
}

/** DSH snapshots tools after inbox claim and before pre-step. Never change a running batch. */
export function bindSynthesis(host: HostAccess) {
  const active = new Map<SessionId, { segment: number; dispose: () => void }>();
  const direct = new Set<SessionId>();
  function release(id: SessionId, resume = false) {
    const scope = active.get(id);
    active.delete(id);
    if (resume) direct.add(id);
    else direct.delete(id);
    scope?.dispose();
  }
  function refresh(agent: Agent) {
    const scope = active.get(agent.id);
    if (direct.has(agent.id)) return;
    const record = host.record(agent.id);
    if (record?.project.mode !== "enabled" || record.assignments.length < 2) return release(agent.id);
    const segment = scope?.segment ?? projected(host.ctx, agent.session).segmentStartSeq;
    if (!delegated(record, segment)) {
      release(agent.id);
    } else if (!scope) {
      active.set(agent.id, { segment, dispose: agent.ctx.tools.suppress({ deny: localTools }) });
    }
  }
  host.ctx.on("session/event", (session, event) => {
    if (event.type === "turn/end" && event.data.reason.kind !== "handoff") release(session.id);
    if (event.type === "tool/call" && ["edit", "write"].includes(event.data.name) &&
        !active.has(session.id) && host.record(session.id))
      direct.add(session.id);
    if (event.type !== "step/end") return;
    const agent = host.ctx.agents.get(session.id);
    if (agent) refresh(agent);
  });
  host.ctx.on("agent/inbox/claimed", ({ agent, message }) => {
    if (message.source.kind === "user") release(agent.id);
    else if (message.source.kind === "moa-completion" && active.has(agent.id)) release(agent.id, true);
    else if (message.source.kind === "project-mode-result" && active.has(agent.id)) refresh(agent);
  });
  host.ctx.on("agent/disposed", ({ agent }) => release(agent.id));
  host.ctx.effect(() => () => {
    for (const id of active.keys()) release(id);
    direct.clear();
  });
  const sections = new Set(localTools.map(name => `tool:${name}`));
  return {
    active: (agent: Agent) => active.has(agent.id),
    hides: (agent: Agent, section: string) => active.has(agent.id) && sections.has(section),
  };
}
