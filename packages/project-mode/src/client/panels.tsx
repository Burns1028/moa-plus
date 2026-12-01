import * as React from "react";
import type { Context } from "@deepseek-ai/cordis";
import type {} from "@deepseek-ai/dsh-client-ui-sidebar-right/client";
import type { PropsRuntime, PropsLocale } from "@deepseek-ai/dsh-client-ui-slots";
import { MenuItemButton } from "@deepseek-ai/dsh-client-ui-primitives";
import { fileAddressFor } from "@deepseek-ai/dsh-util-workspace-path";
import { isVisibleWorker } from "../shared/worker-membership.ts";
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
  const initialized = new Set<string>();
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
  ctx.slots.inject("conversation.session.header.actions", () =>
    ctx.slots.register(
      {
        name: "conversation.session.header.actions",
        id: "project-mode.panels",
      },
      function ProgressiveWorkersPanel({
        sessionId,
        useSession,
      }: PropsRuntime<"conversation.session.header.actions">) {
        const project = useSelected(client.store.subscribe, () =>
          projectForSession(client, sessionId),
        );
        const hasVisibleWorkers = Boolean(
          project?.workers.some(isVisibleWorker),
        );
        const mounted = useSelected(
          ctx.sidebarRight.mounted.subscribe,
          ctx.sidebarRight.mounted.getSnapshot,
        );
        const openState = useSession((s) => s.openState);
        const types = useSelected(
          (listener) => ctx.sidebarRightTabs.subscribe(listener),
          () => ctx.sidebarRightTabs.entries(),
        );
        React.useEffect(() => {
          // Progressive disclosure: never force-open empty panels on a blank or
          // direct-reply MoA+ session; surface Workers only once collaboration starts.
          if (
            mounted !== sessionId ||
            project?.project.mode !== "enabled" ||
            !hasVisibleWorkers
          )
            return;
          const marker = `project-mode.panels.v2.${sessionId}`;
          if (initialized.has(marker)) return;
          try {
            if (localStorage.getItem(marker)) return;
          } catch {
            /* In-memory native layout still works. */
          }
          const frame = requestAnimationFrame(() => {
            if (ctx.sidebarRight.mounted.getSnapshot() !== sessionId) return;
            const existing = ctx.sidebarRight.tabsIn(sessionId),
              previous = ctx.sidebarRight.active();
            const guide =
              existing.length === 1 && existing[0].kind === "guide"
                ? existing[0]
                : undefined;
            if (!existing.some((tab) => tab.kind === WORKERS)) {
              ctx.sidebarRight.openTabIn(
                sessionId,
                WORKERS,
                guide ? { replaceTab: guide.id } : {},
              );
            }
            const tabs = ctx.sidebarRight.tabsIn(sessionId),
              workers = tabs.find((tab) => tab.kind === WORKERS);
            if (!workers) return;
            initialized.add(marker);
            // Preserve an already-open user file; otherwise focus Workers.
            ctx.sidebarRight.focus(
              previous && !guide ? previous.id : workers.id,
            );
            try {
              localStorage.setItem(marker, "1");
            } catch {
              /* Never block native navigation on storage. */
            }
          });
          return () => cancelAnimationFrame(frame);
        }, [
          project?.project.id,
          project?.project.mode,
          hasVisibleWorkers,
          mounted,
          openState,
          sessionId,
          types,
        ]);
        return null;
      },
    ),
  );
}
