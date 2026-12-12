import * as React from "react";
import type { Context } from "@deepseek-ai/cordis";
import type {} from "@deepseek-ai/dsh-client-ui-sidebar-right/client";
import type { PropsRuntime, PropsLocale } from "@deepseek-ai/dsh-client-ui-slots";
import { MenuItemButton } from "@deepseek-ai/dsh-client-ui-primitives";
import { fileAddressFor } from "@deepseek-ai/dsh-util-workspace-path";
import type { ProjectClient } from "./runtime.ts";
import { useSelected } from "./hooks.ts";
import { projectForSession } from "./tree.ts";
import { WorkersPanel, type WorkersPanelProps } from "./worker-timeline.tsx";

const WORKERS = "project-mode-workers";

export function registerProjectPanels(
  ctx: Context,
  client: ProjectClient,
  open: WorkersPanelProps["open"],
): void {
  const shared = () => ({
    client,
    open,
    timeline: ctx.remote.projectMode.timeline.bind(ctx.remote.projectMode),
  });
  ctx.effect(() =>
    ctx.sidebarRightTabs.register({
      id: WORKERS,
      kind: WORKERS,
      keepMounted: true,
      title: () => ctx.locale.bind("project-mode")("workers"),
    }),
  );
  ctx.slots.inject("sidebar.right.pane.tab", () =>
    ctx.slots.register(
      {
        name: "sidebar.right.pane.tab",
        key: WORKERS,
        locale: "project-mode",
        inject: shared,
      },
      WorkersPanel,
    ),
  );
  ctx.slots.inject("conversation.session.header.views.actions", () =>
    ctx.slots.register(
      {
        name: "conversation.session.header.views.actions",
        id: "project-mode.open-panels",
        locale: "project-mode",
      },
      function OpenPanels({
        onDismiss,
        t,
      }: PropsRuntime<"conversation.session.header.views.actions"> &
        PropsLocale<"project-mode">) {
        const sessionId = useSelected(
          ctx.sidebarRight.mounted.subscribe,
          ctx.sidebarRight.mounted.getSnapshot,
        );
        const project = useSelected(client.store.subscribe, () =>
          sessionId ? projectForSession(client, sessionId) : undefined,
        );
        if (!sessionId || project?.project.mode !== "enabled") return null;
        return (
          <>
            <MenuItemButton
              onSelect={() => {
                onDismiss();
                ctx.sidebarRight.openTabIn(sessionId, WORKERS);
              }}
            >
              {t("workers")}
            </MenuItemButton>
            <MenuItemButton
              onSelect={() => {
                onDismiss();
                ctx.sidebarRight.openResourceIn(
                  sessionId,
                  fileAddressFor(
                    project.project.coordinatorSessionId,
                    project.project.workspacePath,
                    project.project.paths.notes,
                  ),
                );
              }}
            >
              {t("notesPanel")}
            </MenuItemButton>
          </>
        );
      },
    ),
  );
}
