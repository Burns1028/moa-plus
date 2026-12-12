import * as React from "react";
import type { ConversationNodeDefinition } from "@deepseek-ai/dsh-client-ui-conversation/client";
import type { PropsLocale, PropsRuntime } from "@deepseek-ai/dsh-client-ui-slots";
declare module "@deepseek-ai/dsh-client-ui-chat/client" {
    interface ChatNodeDataMap {
        "project-mode-user-update": {
            text: string;
        };
    }
}
/** A published update sits outside collapsed tool steps and inside its native Turn's process. */
export declare const userUpdateDefinition: ConversationNodeDefinition<string | undefined>;
export declare function UserUpdate({ node }: PropsRuntime<"conversation.chat.node", "project-mode-user-update">): React.JSX.Element;
/** The native step keeps an inspectable receipt, including failures before publication. */
export declare function UserUpdateReceipt(props: PropsRuntime<"tool.call.toolview"> & PropsLocale<"project-mode">): React.JSX.Element;
