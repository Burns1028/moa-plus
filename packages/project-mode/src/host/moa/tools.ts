import { moaToolNames } from "../../shared/tool-names.ts";
import { defineTool, parameterSchemaSpecToJsonSchema, type ToolDefinition } from "@deepseek-ai/dsh-tools";
import { SessionId } from "@deepseek-ai/dsh-session";
import { z } from "zod";
import type { MoAAgents, WorkAssignment } from "./agents.ts";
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
        description: "Retrieve recorded outputs and file changes by tools[].seq. Select one worker, using ids when there are several. Up to 20 results.",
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
const source = z.string().trim().min(1);
const assignment = {
  name: z.string().trim().min(1),
  task: z.string().trim().min(1),
  source: source.optional(),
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
const newWork = z.union([grant.transform(resolveRole), saved]);
const savedBatch = z.strictObject({ tasks: z.array(newWork).min(1).max(20) });
const assignmentSchema = z.union([grant.omit({ source: true, model: true }).transform(resolveRole), saved, savedBatch]);
const branchSchema = z.union([
  grant.omit({ reportTo: true, nested: true, model: true }).extend({ source }),
  // Only the role set accepted by v0.4.0 has the older member-wide branch contract.
  saved.extend({
    source,
    role: saved.shape.role.extract([
      "Executor", "Reader", "Researcher", "Investigator", "Critic", "Explorer",
      "Planner", "Deep Research", "General-purpose",
    ]),
  }),
]);
const assignmentParameters = {
  task: { type: "string", required: true, description: "Work for this owner." },
  name: { type: "string", required: true, description: "Short name of a new deliverable." },
  access: {
    type: "string",
    required: true,
    enum: Object.keys(accessRoles),
    description: "Tools for the complete deliverable, including verification. native_tools includes skills and integrations.",
  },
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

// Advertise only current calls. The strict input unions also decode saved v0.4.0 calls.
export function createWorkDispatcher(agents: MoAAgents): ToolDefinition {
  return {
    name: moaToolNames.dispatch,
    description: "Assign one new deliverable with {name, access, task}. Independent assignments run in parallel.",
    parameters: { ...parameterSchemaSpecToJsonSchema(assignmentParameters), additionalProperties: false },
    output,
    async execute(args, exec) {
      if (!exec.agent) throw new Error("moa/agent-required");
      const item = assignmentSchema.parse(args);
      const operation = toolOperationId(exec);
      const tasks: WorkAssignment[] = "tasks" in item ? item.tasks : [item];
      const sources = tasks.flatMap(({ source }) => source ? [SessionId(source)] : []);
      if (sources.length) await agents.requireBranchSource(exec.agent, sources, exec.signal);
      const receipts = await agents.dispatch(exec.agent, tasks, operation, exec.signal);
      return JSON.stringify("tasks" in item ? receipts : receipts[0]);
    },
  };
}

export function createContextBrancher(agents: MoAAgents, coordinatorId?: SessionId): ToolDefinition {
  return {
    name: moaToolNames.branch,
    description:
      "Fork committed conversation and tool results for a new task. Wait for its report or an incoming message.",
    parameters: {
      ...parameterSchemaSpecToJsonSchema({
        source: {
          type: "string", required: true,
          description: coordinatorId
            ? `Use ${JSON.stringify(coordinatorId)} for this conversation or a direct worker ID from moa_observe.`
            : "Direct worker ID from moa_observe.",
        },
        name: assignmentParameters.name,
        task: assignmentParameters.task,
        access: assignmentParameters.access,
        workspace: assignmentParameters.workspace,
        effort: assignmentParameters.effort,
      }),
      additionalProperties: false,
    },
    output,
    async execute(args, exec) {
      if (!exec.agent) throw new Error("moa/agent-required");
      const { source, ...item } = branchSchema.parse(args);
      const operation = toolOperationId(exec);
      const id = SessionId(source);
      // Published role-based forks use explicit member IDs and return on admission.
      if ("role" in item)
        return JSON.stringify(await agents.branch(exec.agent, id, item, operation, exec.signal));
      await agents.requireBranchSource(exec.agent, [id], exec.signal);
      const receipt = await agents.branch(
        exec.agent, id, resolveRole(item), operation, exec.signal,
      );
      const { reason, children } = await agents.awaitBranchReport(exec.agent, receipt!, exec.signal);
      return JSON.stringify({ ...children[0], reason });
    },
  };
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
