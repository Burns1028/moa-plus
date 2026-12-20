import { moaToolNames } from "../../shared/tool-names.ts";
import { defineTool } from "@deepseek-ai/dsh-tools";
import { SessionId } from "@deepseek-ai/dsh-session";
import { z } from "zod";
import type { MoAAgents } from "./agents.ts";
import type { HostAccess } from "../host-access.ts";
import type { CompletionVerificationMode } from "../config.ts";
import { toolOperationId } from "../native.ts";
import { peerMessageSchema, type MoAMessageBroker } from "./messages.ts";

const output = {
  schema: { type: "string" as const },
  render: (_args: unknown, value: string) => [
    { type: "text" as const, text: value },
  ],
};
export const fitText = defineTool({
  name: moaToolNames.fitText,
  description: "Compose a complete draft under a character limit in one pass. The core must stand alone. Optional additions are appended verbatim in order while they fit. Returns text and Unicode code point count.",
  parameters: {
    limit: { type: "integer", required: true },
    core: { type: "string", required: true, description: "All essential facts in a short answer. Aim for half the limit." },
    additions: { type: "array", items: { type: "string" }, description: "Optional complete sentences with separators, most useful first." },
  },
  output,
  async execute(args) {
    const { limit, core, additions } = z.object({
      limit: z.number().int().positive(),
      core: z.string().min(1),
      additions: z.array(z.string()).default([]),
    }).parse(args);
    let text = core;
    let length = Array.from(text).length;
    if (length > limit)
      return JSON.stringify({ fits: false, length, shortenCoreBy: length - limit });
    for (const addition of additions) {
      const size = Array.from(addition).length;
      if (length + size > limit) break;
      text += addition;
      length += size;
    }
    return JSON.stringify({ fits: true, text, length });
  },
});
const observationSchema = z
  .object({
    ids: z.array(z.string().min(1)).optional(),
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
      "Inspect direct child status, optionally read a newest-relative history window, or natively wait for completion, incoming messages, or timeout.",
    parameters: {
      ids: {
        type: "array",
        items: { type: "string" },
        description: "Direct child IDs; omit for all",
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

const publicRoleEnum = [
  "Investigator",
  "Executor",
  "Critic",
  "Researcher",
] as const;

const acceptedRoleEnum = [
  ...publicRoleEnum,
  "Explorer",
  "Planner",
  "Deep Research",
  "General-purpose",
] as const;

const assignmentSchema = z.object({
  tasks: z
    .array(
      z.object({
        name: z.string().min(1),
        task: z.string().min(1),
        role: z.enum(acceptedRoleEnum),
        diagnostic_shell: z.boolean().optional(),
        workspace: z.enum(["auto", "shared", "isolated"]).optional(),
        reportTo: z.string().min(1).optional(),
        nested: z.boolean().optional(),
        evidence_required: z.string().min(1).optional(),
        constraints: z.string().min(1).optional(),
        effort: z.enum(["low", "medium", "high"]).optional(),
        model: z.string().min(1).optional(),
      }),
    )
    .min(1)
    .max(20),
});
const roleDescription =
  "Investigator diagnoses. Critic checks disputed claims. Researcher searches web and files. Executor runs commands, edits and tests.";
const diagnosticShell = {
  type: "boolean" as const,
  description: "Enable shell for an Investigator or Critic when diagnosis requires a command.",
};
export function createWorkDispatcher(agents: MoAAgents, verification: CompletionVerificationMode) {
  const review = verification === true || verification === "risk-triggered"
    ? " The Host independently verifies Executor deliverables before final delivery. Assign extra reviewers only a distinct unresolved question."
    : "";
  return defineTool({
    name: moaToolNames.dispatch,
    description: "Start specialists in parallel with tasks. Pair Investigator and Critic for independent diagnosis and validation. Use owner only for a single self-contained assignment. Choose exactly one form." + review,
    parameters: {
      tasks: {
        type: "array",
        description: "One focused question per worker with relevant context and attachment references.",
        items: {
          type: "object",
          properties: {
            name: { type: "string", required: true },
            task: { type: "string", required: true },
            role: {
              type: "string",
              required: true,
              enum: [...publicRoleEnum],
              description: roleDescription,
            },
            diagnostic_shell: diagnosticShell,
            workspace: {
              type: "string",
              enum: ["auto", "shared", "isolated"],
              description:
                "Auto shares by default and isolates concurrent Git writers in worktrees.",
            },
            evidence_required: {
              type: "string",
              description:
                "Key evidence to cite, such as records, paths or exit codes.",
            },
            constraints: {
              type: "string",
              description:
                "Scope and restrictions.",
            },
            effort: {
              type: "string",
              enum: ["low", "medium", "high"],
              description:
                "Use medium for bounded evidence checks, low for lookups, high for complex reasoning.",
            },
            model: {
              type: "string",
              description:
                "Optional configured model ID.",
            },
            reportTo: {
              type: "string",
              description:
                "Existing recipient session ID. Defaults to the creator.",
            },
            nested: { type: "boolean" },
          },
          additionalProperties: false,
        },
      },
      owner: {
        type: "string",
        description: "Coordinator only. Name one Executor to receive this turn's single human text verbatim. Use tasks for prior context or attachments.",
      },
    },
    output,
    async execute(args, exec) {
      if (!exec.agent) throw new Error("moa/agent-required");
      if ((args.owner === undefined) === (args.tasks === undefined))
        throw new Error("moa/choose-owner-or-tasks: supply either owner or tasks");
      const tasks = args.owner === undefined
        ? assignmentSchema.parse(args).tasks
        : [agents.currentAssignment(exec.agent, z.string().trim().min(1).parse(args.owner))];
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
      "Fork a specialist with a new identity from a project member's committed history.",
    parameters: {
      source: {
        type: "string",
        required: true,
        description: "Source agent session ID",
      },
      name: { type: "string", required: true },
      task: { type: "string", required: true },
      role: {
        type: "string",
        required: true,
        enum: [...publicRoleEnum],
        description: roleDescription,
      },
      diagnostic_shell: diagnosticShell,
      workspace: { type: "string", enum: ["auto", "shared", "isolated"] },
      evidence_required: { type: "string" },
      constraints: { type: "string" },
      effort: { type: "string", enum: ["low", "medium", "high"] },
      model: { type: "string" },
      reportTo: {
        type: "string",
        description:
          "Existing recipient session ID. Defaults to the creator.",
      },
      nested: { type: "boolean" },
    },
    output,
    async execute(args, exec) {
      if (!exec.agent) throw new Error("moa/agent-required");
      const { source, ...item } = z
        .object({
          source: z.string().min(1),
          ...assignmentSchema.shape.tasks.element.shape,
        })
        .parse(args);
      return JSON.stringify(
        await agents.branch(
          exec.agent,
          SessionId(source),
          item,
          toolOperationId(exec),
          exec.signal,
        ),
      );
    },
  });
}

export function createSharedContextAccess(agents: MoAAgents) {
  return defineTool({
    name: moaToolNames.context,
    description:
      "Read or write verified, cross-task reusable workspace knowledge under context/. Never dump ephemeral task logs here. For updates, read version first and supply it; keep index.md current.",
    parameters: {
      action: { type: "string", required: true, enum: ["read", "write"] },
      path: {
        type: "string",
        required: true,
        description: "Path within the shared context directory",
      },
      content: {
        type: "string",
        description: "Complete file content for write",
      },
      version: {
        type: "string",
        description: "Version from read; omit only when creating a file",
      },
    },
    output,
    async execute(args, exec) {
      if (!exec.agent) throw new Error("moa/agent-required");
      const input = z
        .object({
          action: z.enum(["read", "write"]),
          path: z.string().min(1),
          content: z.string().optional(),
          version: z.string().min(1).optional(),
        })
        .parse(args);
      return JSON.stringify(
        await agents.sharedContext(exec.agent, input, exec.signal),
      );
    },
  });
}

export function createCoordinatorNotesAccess(agents: MoAAgents) {
  return defineTool({
    name: moaToolNames.notes,
    description:
      "Coordinator-only access to this session's private working memory (notes.md) and archive (archived.md). Keep notes concise: goal, verified facts with pointers, disproved hypotheses, active workers, and open uncertainties.",
    parameters: {
      action: { type: "string", required: true, enum: ["read", "write"] },
      file: {
        type: "string",
        required: true,
        enum: ["notes", "archived"],
        description: "Session memory file to read or write",
      },
      content: {
        type: "string",
        description: "Complete file content for write",
      },
    },
    output,
    async execute(args, exec) {
      if (!exec.agent) throw new Error("moa/agent-required");
      const input = z
        .object({
          action: z.enum(["read", "write"]),
          file: z.enum(["notes", "archived"]),
          content: z.string().optional(),
        })
        .parse(args);
      return JSON.stringify(
        await agents.notes(exec.agent, input, exec.signal),
      );
    },
  });
}

export function createWorkspaceTool(agents: MoAAgents) {
  return defineTool({
    name: moaToolNames.workspace,
    description:
      "Inspect net changes (action=diff) or safely apply changes into the main workspace (action=land) for an isolated worktree Worker without needing shell tools on the Coordinator.",
    parameters: {
      id: {
        type: "string",
        required: true,
        description: "Worker session ID whose workspace to inspect or land",
      },
      action: {
        type: "string",
        required: true,
        enum: ["diff", "land"],
        description:
          "diff returns file stat and patch against the worktree snapshot base; land applies those changes cleanly to the main workspace via 3-way git apply.",
      },
    },
    output,
    async execute(args, exec) {
      if (!exec.agent) throw new Error("moa/agent-required");
      const input = z
        .object({
          id: z.string().min(1),
          action: z.enum(["diff", "land"]),
        })
        .parse(args);
      return JSON.stringify(
        await agents.inspectWorkspace(
          exec.agent,
          SessionId(input.id),
          input.action,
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
      "Send a notification or ask another MoA agent a question. Answer an existing request with mode=notify and reply_to, not a new request. Requests wait for an explicit answer, timeout, or priority input.",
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
