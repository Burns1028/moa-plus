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
        description: "Read recorded outputs by tools[].seq for one worker in ids. Up to 20 results.",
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
const dispatchTask = grant.extend({
  source: z.string().trim().min(1).nullable().transform(id => id ?? undefined),
}).transform(resolveRole);
const assignmentSchema = z.object({ tasks: z.array(z.union([dispatchTask, saved])).min(1).max(20) });
const branchSchema = z.union([
  grant.extend({ task: optionalText }).transform(resolveRole),
  saved.extend({ task: optionalText }),
]);
const assignmentParameters = {
  name: { type: "string", required: true },
  task: { type: "string", required: true },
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
  model: { type: "string", description: "Optional configured model ID." },
  reportTo: { type: "string", description: "Recipient session ID. Defaults to the creator." },
  nested: { type: "boolean" },
} as const;

const access = { type: "string", enum: Object.keys(accessRoles) } as const;
const role = { type: "string", description: "Legacy alternative to access." } as const;

export function createWorkDispatcher(agents: MoAAgents) {
  return defineTool({
    name: moaToolNames.dispatch,
    description: "Assign outcomes to specialists. Independent assignments run in parallel.",
    parameters: {
      tasks: {
        type: "array",
        required: true,
        description: "Each worker's outcome, source and access.",
        items: {
          oneOf: [
            {
              type: "object",
              properties: {
                source: {
                  required: true,
                  oneOf: [{ type: "string" }, { type: "null" }],
                  description: "Session ID whose conversation and tool results this assignment continues, or null for a fresh context.",
                },
                access: { ...access, required: true },
                ...assignmentParameters,
              },
              additionalProperties: false,
            },
            {
              type: "object",
              description: "Saved role-based assignments.",
              properties: {
                role: { ...role, required: true },
                source: { type: "string" },
                ...assignmentParameters,
              },
              additionalProperties: false,
            },
          ],
        },
      },
    },
    output,
    async execute(args, exec) {
      if (!exec.agent) throw new Error("moa/agent-required");
      const { tasks } = assignmentSchema.parse(args);
      return JSON.stringify(
        await agents.dispatch(
          exec.agent,
          tasks,
          toolOperationId(exec),
          exec.signal,
        ),
      );
    },
  });
}

export function createContextBrancher(agents: MoAAgents) {
  return defineTool({
    name: moaToolNames.branch,
    description:
      "Hand off the original request and committed tool results to a specialist in a new branch.",
    parameters: {
      source: {
        type: "string",
        description: "Omit for the caller's history. An explicit member ID copies only that member's history.",
      },
      ...assignmentParameters,
      access,
      role,
      name: { type: "string", required: true, description: "Short assignment within the inherited conversation." },
      task: { type: "string", description: "Optional detailed scope in place of the short assignment." },
    },
    output,
    async execute(args, exec) {
      if (!exec.agent) throw new Error("moa/agent-required");
      const { source, ...item } = branchSchema.parse(args);
      return JSON.stringify(
        await agents.branch(
          exec.agent,
          source === undefined ? exec.agent.id : SessionId(source),
          { ...item, task: item.task ?? item.name },
          toolOperationId(exec),
          exec.signal,
        ),
      );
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
