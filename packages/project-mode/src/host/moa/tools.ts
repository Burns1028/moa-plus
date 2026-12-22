import { moaToolNames } from "../../shared/tool-names.ts";
import { defineTool } from "@deepseek-ai/dsh-tools";
import { SessionId } from "@deepseek-ai/dsh-session";
import { z } from "zod";
import type { MoAAgents } from "./agents.ts";
import { acceptedRoleEnum, accessRoles } from "./roles.ts";
import type { HostAccess } from "../host-access.ts";
import { toolOperationId } from "../native.ts";
import { peerMessageSchema, type MoAMessageBroker } from "./messages.ts";

const output = {
  schema: { type: "string" as const },
  render: (_args: unknown, value: string) => [
    { type: "text" as const, text: value },
  ],
};
const observationSchema = z
  .object({
    ids: z.array(z.string().min(1)).optional(),
    result_seqs: z.array(z.number().int().nonnegative()).min(1).max(20).optional(),
    wait: z.enum(["all", "selected"]).optional(),
    timeout_ms: z.number().int().positive().optional(),
    history_offset: z.number().int().nonnegative().optional(),
    history_limit: z.number().int().nonnegative().optional(),
  })
  .refine(
    (value) =>
      (value.history_offset === undefined) ===
      (value.history_limit === undefined),
    "history_offset and history_limit must be supplied together",
  );
export function createTeamObserver(agents: MoAAgents) {
  return defineTool({
    name: moaToolNames.observe,
    description:
      "Inspect direct workers, their recorded tool results and dialogue, or wait for completion, messages or timeout.",
    parameters: {
      ids: {
        type: "array",
        items: { type: "string" },
        description: "Direct child IDs; omit for all",
      },
      result_seqs: {
        type: "array",
        items: { type: "integer" },
        description: "Retrieve recorded outputs and file changes by tools[].seq for one worker in ids. Up to 20 results.",
      },
      wait: {
        type: "string",
        enum: ["all", "selected"],
        description: "Wait for all or selected children",
      },
      timeout_ms: {
        type: "integer",
        description: "Wait timeout in milliseconds",
      },
      history_offset: {
        type: "integer",
        description:
          "Newest-relative message offset. Must be supplied together with history_limit.",
      },
      history_limit: {
        type: "integer",
        description:
          "Number of human and AI messages. Must be supplied together with history_offset.",
      },
    },
    output,
    async execute(args, exec) {
      if (!exec.agent) throw new Error("moa/agent-required");
      const input = observationSchema.parse(args);
      return JSON.stringify(
        await agents.observe(
          exec.agent,
          {
            ids: input.ids,
            resultSeqs: input.result_seqs,
            wait: input.wait,
            timeoutMs: input.timeout_ms,
            ...(input.history_offset === undefined
              ? {}
              : {
                  history: {
                    offset: input.history_offset,
                    limit: input.history_limit!,
                  },
                }),
          },
          exec.signal,
        ),
      );
    },
  });
}
export function createWorkStopper(agents: MoAAgents) {
  return defineTool({
    name: moaToolNames.stop,
    description:
      "Stop a direct child and await exit. Keep history and workspace by default. Use continue_with to redirect.",
    parameters: {
      id: { type: "string", required: true, description: "Direct child ID" },
      destroy: {
        type: "boolean",
        description: "Delete membership and clean the owned isolated worktree",
      },
      continue_with: {
        type: "string",
        description:
          "New instruction admitted only after the old execution exits",
      },
    },
    output,
    async execute(args, exec) {
      if (!exec.agent) throw new Error("moa/agent-required");
      const input = z
        .object({
          id: z.string().min(1),
          destroy: z.boolean().optional(),
          continue_with: z.string().min(1).optional(),
        })
        .parse(args);
      return JSON.stringify(
        await agents.stopWork(exec.agent, SessionId(input.id), exec.signal, {
          destroy: input.destroy,
          continueWith: input.continue_with,
          operationId: toolOperationId(exec),
        }),
      );
    },
  });
}

const optionalText = z.string().trim().optional().transform(value => value || undefined);
const assignment = {
  name: z.string().trim().min(1),
  task: z.string().trim().min(1),
  source: optionalText,
  workspace: z.enum(["shared", "isolated"]).optional(),
  reportTo: optionalText,
  nested: z.boolean().optional(),
  effort: z.enum(["low", "medium", "high"]).optional(),
  model: optionalText,
};
const grant = z.strictObject({ ...assignment, access: z.enum(Object.keys(accessRoles) as (keyof typeof accessRoles)[]) });
const saved = z.strictObject({ ...assignment, role: z.enum(acceptedRoleEnum) });
// The two strict shapes keep old calls replayable and reject conflicting grants.
function resolveRole<T extends { access: keyof typeof accessRoles }>({ access, ...task }: T) {
  return { ...task, role: accessRoles[access] };
}
const followUp = z.strictObject({ workerId: z.string().trim().min(1), task: assignment.task });
const newWork = z.union([grant.transform(resolveRole), saved]);
const savedBatch = z.strictObject({ tasks: z.array(newWork).min(1).max(20) });
const assignmentSchema = z.union([followUp, newWork, savedBatch]);
// Older branch calls may carry a named subtask. New scopes belong to dispatch.
const legacyScope = { name: optionalText, task: optionalText };
const branchSchema = z.union([
  grant.extend(legacyScope).transform(resolveRole),
  saved.extend(legacyScope),
]);
const assignmentParameters = {
  workerId: { type: "string", description: "Existing direct owner. Keeps its conversation, tools and workspace." },
  task: { type: "string", description: "Work for this owner." },
  name: { type: "string", description: "Short name of a new deliverable." },
  access: {
    type: "string",
    enum: Object.keys(accessRoles),
    description: "Tools for the complete deliverable, including verification. native_tools includes skills and integrations.",
  },
  source: { type: "string", description: "Previous worker ID to copy its history and tool results into a new owner." },
  workspace: {
    type: "string",
    enum: ["shared", "isolated"],
    description: "Shared by default. Isolated creates a separate Git worktree.",
  },
  effort: {
    type: "string",
    enum: ["low", "medium", "high"],
    description: "Low for lookups, medium for bounded checks, high for complex reasoning.",
  },
  reportTo: { type: "string", description: "Recipient session ID. Defaults to the creator." },
  nested: { type: "boolean" },
} as const;

export function createWorkDispatcher(agents: MoAAgents, broker: MoAMessageBroker) {
  return defineTool({
    name: moaToolNames.dispatch,
    description: "Continue with {workerId, task} or assign one new deliverable with {name, access, task}. Independent assignments run in parallel.",
    parameters: assignmentParameters,
    output,
    async execute(args, exec) {
      if (!exec.agent) throw new Error("moa/agent-required");
      const item = assignmentSchema.parse(args);
      const operation = toolOperationId(exec);
      if ("workerId" in item) {
        agents.requireActiveChild(exec.agent, SessionId(item.workerId));
        await broker.send(exec.agent, {
          target: item.workerId, message: item.task, delivery: "steer", mode: "notify",
        }, operation, exec.signal);
        return JSON.stringify({ workerId: item.workerId, continued: true });
      }
      const tasks = "tasks" in item ? item.tasks : [item];
      const receipts = await agents.dispatch(exec.agent, tasks, operation, exec.signal);
      return JSON.stringify("tasks" in item ? receipts : receipts[0]);
    },
  });
}

export function createContextBrancher(agents: MoAAgents) {
  return defineTool({
    name: moaToolNames.branch,
    description:
      "Hand off the entire request with its history and wait for the owner's report or an incoming message.",
    parameters: {
      access: assignmentParameters.access,
      workspace: assignmentParameters.workspace,
      effort: assignmentParameters.effort,
    },
    output,
    async execute(args, exec) {
      if (!exec.agent) throw new Error("moa/agent-required");
      const { source, ...item } = branchSchema.parse(args);
      const receipt = await agents.branch(
        exec.agent,
        source === undefined ? exec.agent.id : SessionId(source),
        { ...item, name: item.name ?? item.role, task: item.task ?? item.name ?? "" },
        toolOperationId(exec),
        exec.signal,
      );
      // Keep saved scoped branches asynchronous. New whole-request handoffs
      // use the same interruptible wait and the same native inbox as observe.
      if (item.name || item.reportTo) return JSON.stringify(receipt);
      const { reason, children } = await agents.observe(exec.agent, {
        ids: [receipt!.workerId], wait: "all", timeoutMs: null,
      }, exec.signal);
      return JSON.stringify({ ...children[0], reason });
    },
  });
}

export function createUserMessenger(host: Pick<HostAccess, "requireCoordinator">) {
  return defineTool({
    name: moaToolNames.sendUserMessage,
    nativeOnly: true,
    description:
      "Show the user a concise update in the main conversation and continue the task immediately.",
    parameters: {
      text: { type: "string", required: true, description: "Update to display to the user" },
    },
    output: {
      schema: output.schema,
      render: () => [{ type: "text", text: "Sent." }],
      presentationMeta: (_args, text: string) => ({ moaUserMessage: text }),
    },
    async execute(args, exec) {
      if (!exec.agent) throw new Error("moa/agent-required");
      host.requireCoordinator(exec.agent);
      return z.string().trim().min(1).parse(args.text);
    },
  });
}

export function createPeerMessenger(broker: MoAMessageBroker) {
  return defineTool({
    name: moaToolNames.message,
    nativeOnly: true,
    description:
      "Send a notification or ask another MoA agent a question. Answer an existing request with mode=notify and reply_to, not a new request. Requests wait for an answer, matching final report, timeout, or priority input.",
    parameters: {
      target: {
        type: "string",
        required: true,
        description: "Target agent session ID",
      },
      message: {
        type: "string",
        required: true,
        description: "Message content",
      },
      mode: {
        type: "string",
        enum: ["notify", "request"],
        description:
          "notify (default) sends information or a reply; request asks a new question and waits",
      },
      delivery: {
        type: "string",
        enum: ["steer", "queue"],
        description: "Next step (default) or next turn",
      },
      timeout_ms: {
        type: "integer",
        description: "Required request timeout in milliseconds",
      },
      reply_to: {
        type: "string",
        description: "Request ID being answered; use mode=notify",
      },
    },
    output,
    execute: async (args, exec) => {
      if (!exec.agent) throw new Error("moa/agent-required");
      return JSON.stringify(
        await broker.send(
          exec.agent,
          peerMessageSchema.parse(args),
          toolOperationId(exec),
          exec.signal,
        ),
      );
    },
  });
}
