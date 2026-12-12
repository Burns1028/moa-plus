import * as React from "react";
import type { ConversationNodeDefinition } from "@deepseek-ai/dsh-client-ui-conversation/client";
import type { ChatNode } from "@deepseek-ai/dsh-client-ui-chat/client";
import type {} from "@deepseek-ai/dsh-client-ui-tool/client";
import type { PropsLocale, PropsRuntime } from "@deepseek-ai/dsh-client-ui-slots";
import { useStylesheet } from "./hooks.ts";
import { styles } from "./styles.ts";

declare module "@deepseek-ai/dsh-client-ui-chat/client" {
  interface ChatNodeDataMap {
    "project-mode-user-update": { text: string };
  }
}

function publishedText(event: Parameters<ConversationNodeDefinition["match"]>[0]) {
  if (event.type !== "tool/result" || event.surfaceOp !== "append" || event.data.message.isError)
    return;
  const meta = event.data.meta;
  if (!meta || typeof meta !== "object" || Array.isArray(meta)) return;
  if (typeof meta.moaUserMessage === "string") return meta.moaUserMessage;
}

/** A published update sits outside collapsed tool steps and inside its native Turn's process. */
export const userUpdateDefinition: ConversationNodeDefinition<string | undefined> = {
  kind: "project-mode-user-update",
  target: "chat",
  match(event) {
    if (event.type !== "tool/result" || !publishedText(event)) return null;
    const { turn, step, message } = event.data;
    return { id: JSON.stringify([turn, step, message.toolCallId]), role: "start" };
  },
  start: (_context, match) => publishedText(match.event),
  update: (context) => context.state,
  publication: () => "immediate",
  buildViewNode(context): ChatNode<"project-mode-user-update"> | null {
    if (!context.start || !context.state) return null;
    return {
      kind: "project-mode-user-update",
      target: "chat",
      id: context.id,
      key: context.key,
      anchorSeq: context.start.event.seq,
      location: context.start.location,
      visibility: "visible",
      groupTree: "process",
      data: { text: context.state },
    };
  },
};

export function UserUpdate({ node }: PropsRuntime<"conversation.chat.node", "project-mode-user-update">) {
  useStylesheet("moa-core", styles);
  return <p className="pm-user-update">{node.data.text}</p>;
}

/** The native step keeps an inspectable receipt, including failures before publication. */
export function UserUpdateReceipt(props: PropsRuntime<"tool.call.toolview"> & PropsLocale<"project-mode">) {
  useStylesheet("moa-core", styles);
  let label = props.t("updateSending");
  if (props.phase === "result") {
    label = props.block.isError
      ? props.t(props.block.error?.code === "interrupted" ? "updateInterrupted" : "updateFailed")
      : props.t("updateSent");
  }
  return props.inspect
    ? <button type="button" className="pm-update-receipt" onClick={props.inspect}>{label}</button>
    : <span className="pm-update-receipt">{label}</span>;
}
