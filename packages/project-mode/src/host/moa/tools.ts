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
      "Inspect direct workers, review recorded evidence or wait for their work. New input can interrupt a wait.",
    parameters: {
      ids: {
        type: "array",
        items: { type: "string" },
        description: "Direct worker IDs to inspect or wait for. Defaults to all direct workers.",
      },
      result_seqs: {
        type: "array",
        items: { type: "integer" },
        description: "Retrieve recorded output and file changes by tools[].seq for one worker. Up to 20 entries. Pending jobs can be checked again by the same number.",
      },
      wait: {
        type: "string",
        enum: ["all", "selected"],
        description: "Omit for a snapshot. Both modes respect ids. Use all to allow acknowledged background jobs to continue, or selected with explicit ids to wait for those jobs too.",
      },
      timeout_ms: {
        type: "integer",
        description: "Maximum wait in milliseconds. Defaults to 30000. A timeout leaves the work running.",
      },
      history_offset: {
        type: "integer",
        description:
          "Messages to skip from the newest, starting at zero. Pair with history_limit.",
      },
      history_limit: {
        type: "integer",
        description:
          "Number of user and assistant messages. Pair with history_offset.",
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
      "Cancel a direct worker’s current work and wait for it to stop. The session and workspace are kept by default.",
    parameters: {
      id: { type: "string", required: true, description: "Direct worker ID." },
      destroy: {
        type: "boolean",
        description: "Remove the worker and its owned isolated worktree. Mutually exclusive with continue_with.",
      },
      continue_with: {
        type: "string",
        description:
          "Redirect the same worker after the current execution stops.",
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
  task: { type: "string", required: true, description: "Outcome, relevant context, constraints and evidence to return." },
  name: { type: "string", required: true, description: "Short name for the work." },
  access: {
    type: "string",
    required: true,
    enum: Object.keys(accessRoles),
    description: "Choose for the work and its checks. read_only reads local files and images. read_write adds edits. read_write_and_run adds commands and jobs. read_and_search_web reads local text and web sources. Choose native_tools for skills and integrations available in DSH.",
  },
  workspace: {
    type: "string",
    enum: ["shared", "isolated"],
    description: "Use the shared workspace by default or an isolated Git worktree for separate changes.",
  },
  effort: {
    type: "string",
    enum: ["low", "medium", "high"],
    description: "Reasoning effort for this assignment.",
  },
  reportTo: { type: "string", description: "Session ID of the coordinator or active worker to receive the final report. Defaults to the creator." },
  nested: { type: "boolean", description: "Allow this worker to coordinate its own team. Defaults to false." },
} as const;

// Advertise only current calls. The strict input unions also decode saved v0.4.0 calls.
export function createWorkDispatcher(agents: MoAAgents): ToolDefinition {
  return {
    name: moaToolNames.dispatch,
    description: "Start a fresh worker with the context in task. Returns a workerId on acceptance. Independent assignments run in parallel.",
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
      "Start a new worker when the task builds on a session’s committed conversation and tool results. Returns status on completion or interruption. The report arrives separately.",
    parameters: {
      ...parameterSchemaSpecToJsonSchema({
        source: {
          type: "string", required: true,
          description: coordinatorId
            ? `Use ${JSON.stringify(coordinatorId)} for this conversation or a direct worker ID from ${moaToolNames.observe}.`
            : `Direct worker ID from ${moaToolNames.observe}.`,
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
      "Share a significant development with the user while work continues. Use the native question flow for decisions.",
    parameters: {
      text: { type: "string", required: true, description: "Concise update for the main conversation." },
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
      "Continue work with an existing teammate in their current session. Send a follow-up, share evidence or ask for a reply.",
    parameters: {
      target: {
        type: "string",
        required: true,
        description: "Session ID of an existing teammate or the coordinator.",
      },
      message: {
        type: "string",
        required: true,
        description: "Update, follow-up task, question or answer.",
      },
      mode: {
        type: "string",
        enum: ["notify", "request"],
        description:
          "Use notify for delivery without waiting (default). Use request to wait for an answer or matching report until interrupted or timed out.",
      },
      delivery: {
        type: "string",
        enum: ["steer", "queue"],
        description: "Choose steer for the next safe step (default) or queue for a later turn.",
      },
      timeout_ms: {
        type: "integer",
        description: "Required for request. Wait between 1 and 86400000 milliseconds.",
      },
      reply_to: {
        type: "string",
        description: "Answer an existing request with its request ID and mode=notify.",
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
