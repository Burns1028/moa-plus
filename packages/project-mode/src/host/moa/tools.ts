import { moaToolNames } from "../../shared/tool-names.ts";
import { defineTool } from "@deepseek-ai/dsh-tools";
import { SessionId } from "@deepseek-ai/dsh-session";
import { z } from "zod";
import type { MoAAgents } from "./agents.ts";
import type { HostAccess } from "../host-access.ts";
import { toolOperationId } from "../native.ts";
import { peerMessageSchema, type MoAMessageBroker } from "./messages.ts";

const output = {
  schema: { type: "string" as const },
  render: (_args: unknown, value: string) => [
    { type: "text" as const, text: value },
  ],
};
const spawnSchema = z.strictObject({
  name: z.string().trim().min(1),
  task: z.string().trim().min(1),
  source: z.string().trim().min(1).optional(),
  workspace: z.enum(["shared", "isolated"]).optional(),
  nested: z.boolean().optional(),
});

export function createAgentSpawner(agents: MoAAgents) {
  return defineTool({
    name: moaToolNames.spawn,
    description: "Start a persistent agent. Its workerId addresses the same conversation for follow-ups. Independent agents run in parallel.",
    parameters: {
      name: { type: "string", required: true, description: "Short agent name" },
      task: { type: "string", required: true, description: "Initial goal and relevant context" },
      source: { type: "string", description: "Direct workerId whose committed conversation and tool results to inherit" },
      workspace: { type: "string", enum: ["shared", "isolated"], description: "Shared by default. Isolated uses a separate Git worktree." },
      nested: { type: "boolean", description: "Allow this agent to create and manage its own team" },
    },
    output,
    async execute(args, exec) {
      if (!exec.agent) throw new Error("moa/agent-required");
      const assignment = spawnSchema.parse(args);
      if (assignment.source) agents.requireActiveChild(exec.agent, SessionId(assignment.source));
      const receipt = await agents.spawn(
        exec.agent, { ...assignment, role: "Executor" }, toolOperationId(exec), exec.signal,
      );
      return JSON.stringify(receipt);
    },
  });
}

const waitSchema = z.strictObject({
  ids: z.array(z.string().min(1)).min(1).optional(),
  timeout_ms: z.number().int().positive().max(86400000).optional(),
});

export function createAgentWaiter(agents: MoAAgents) {
  return defineTool({
    name: moaToolNames.wait,
    description: "Wait for agents to finish or for an incoming message. Reports arrive automatically in this conversation.",
    parameters: {
      ids: { type: "array", items: { type: "string" }, description: "Direct workerIds. Defaults to all direct agents." },
      timeout_ms: { type: "integer", description: "Optional maximum wait in milliseconds" },
    },
    output,
    async execute(args, exec) {
      if (!exec.agent) throw new Error("moa/agent-required");
      const { ids, timeout_ms } = waitSchema.parse(args);
      return JSON.stringify(await agents.wait(exec.agent, { ids, timeoutMs: timeout_ms }, exec.signal));
    },
  });
}

const stopSchema = z.strictObject({ id: z.string().min(1), destroy: z.boolean().optional() });

export function createWorkStopper(agents: MoAAgents) {
  return defineTool({
    name: moaToolNames.stop,
    description: "Stop a direct agent and wait for cleanup. Its conversation and workspace are retained by default.",
    parameters: {
      id: { type: "string", required: true, description: "Direct workerId" },
      destroy: { type: "boolean", description: "Remove membership and the owned isolated worktree" },
    },
    output,
    async execute(args, exec) {
      if (!exec.agent) throw new Error("moa/agent-required");
      const { id, destroy } = stopSchema.parse(args);
      return JSON.stringify(await agents.stopWork(exec.agent, SessionId(id), exec.signal, { destroy }));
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
      "Continue an existing agent’s work in its conversation, share information or ask a question. Answer a request with mode=notify and reply_to.",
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
