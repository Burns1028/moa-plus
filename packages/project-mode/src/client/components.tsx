import * as React from "react";
import { useEffect } from "react";
import {
  StateDot,
  extractMarkdownPlainText,
} from "@deepseek-ai/dsh-client-ui-primitives";
import type { SessionId } from "@deepseek-ai/dsh-session/types";
import type { SessionTarget } from "@deepseek-ai/dsh-api-session-controller/client";
import type { ProjectKey } from "./locales.ts";
import type { ProjectClient } from "./runtime.ts";
import type { WorkerCapsule } from "./store.ts";
import { useElapsed, useSelected, useStylesheet } from "./hooks.ts";
import { styles } from "./styles.ts";
import { WorkerIcon } from "./worker-icon.tsx";

export type Translator = (
  key: ProjectKey,
  args?: Record<string, string | number>,
) => string;
export interface SharedProps {
  client: ProjectClient;
  open: (target: SessionTarget) => void;
  t: Translator;
}

const ROLE_KEYS: Record<string, ProjectKey> = {
  Investigator: "role.Investigator",
  Executor: "role.Executor",
  Critic: "role.Critic",
  Researcher: "role.Researcher",
  Explorer: "role.Explorer",
  Planner: "role.Planner",
  "Deep Research": "role.Deep Research",
  "General-purpose": "role.General-purpose",
};

export function roleLabel(t: Translator, role?: string): string | undefined {
  if (!role) return undefined;
  const key = ROLE_KEYS[role];
  return key ? t(key) : role;
}

/** Crisp vector MoA+ wordmark with zero DOM textContent. */
function MoaWordmark() {
  return (
    <svg
      className="pm-wordmark"
      viewBox="0 0 46 14"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M1.5 12V2h2.2l3.1 5.4L9.9 2h2.2v10h-2V5.3L7.4 10H6.2L3.5 5.3V12z"
        fill="currentColor"
      />
      <path
        d="M18 4.4c2.3 0 3.9 1.6 3.9 3.9s-1.6 3.9-3.9 3.9-3.9-1.6-3.9-3.9 1.6-3.9 3.9-3.9m0 1.8c-1.1 0-1.9.9-1.9 2.1s.8 2.1 1.9 2.1 1.9-.9 1.9-2.1-.8-2.1-1.9-2.1"
        fill="currentColor"
      />
      <path
        d="M27.3 2h2.2l3.6 10h-2.1l-.7-2.2h-3.8L25.8 12h-2.1zm1.1 2.5L27 8.1h2.8z"
        fill="currentColor"
      />
      <path
        className="pm-wordmark-plus"
        d="M38.6 3.2h1.9v2.9h2.9V8h-2.9v2.9h-1.9V8h-2.9V6.1h2.9z"
      />
    </svg>
  );
}

export function VerificationStrip({
  client,
  sessionId,
  turn,
  t,
}: Pick<SharedProps, "client" | "t"> & {
  sessionId: SessionId;
  turn: number;
}) {
  useStylesheet("moa-core", styles);
  const verification = useSelected(client.store.subscribe, () => {
    const status = client.store.project(sessionId)?.verification;
    return status?.turn === turn ? status : undefined;
  });
  if (!verification) return null;
  const active =
    verification.phase === "building-rubric" ||
    verification.phase === "verifying";
  const label =
    verification.phase === "rework" && verification.issuesCount
      ? t("verification.reworkCount", { count: verification.issuesCount })
      : verification.phase === "halted" && verification.issuesCount
        ? t("verification.haltedCount", { count: verification.issuesCount })
        : t(`verification.${verification.phase}` as ProjectKey);
  const icon = active ? (
    <StateDot state="ongoing" size={14} />
  ) : verification.phase === "passed" ? (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
      <path
        d="M2.5 6.2 4.9 8.6 9.6 3.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ) : (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
      <circle cx="6" cy="6" r="4.5" stroke="currentColor" strokeWidth="1.4" />
      <path
        d="M6 3.7v2.7M6 8.3h.01"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
  const hasDetails =
    Boolean(verification.issues?.length) || Boolean(verification.rubric);
  if (!hasDetails) {
    return (
      <div
        className="pm-verification"
        data-phase={verification.phase}
        role="status"
      >
        <span className="pm-verification-dot" aria-hidden="true">
          {icon}
        </span>
        <span>{label}</span>
      </div>
    );
  }
  return (
    <details
      className="pm-verification-details"
      data-phase={verification.phase}
      open={verification.phase === "rework" || verification.phase === "halted"}
    >
      <summary role="status">
        <span className="pm-verification-dot" aria-hidden="true">
          {icon}
        </span>
        <span>{label}</span>
        <svg className="pm-agent-chevron" viewBox="0 0 16 16" aria-hidden="true">
          <path d="m6 4 4 4-4 4" />
        </svg>
      </summary>
      <div className="pm-verification-body">
        {verification.issues && verification.issues.length > 0 && (
          <>
            <h5>{t("verificationIssues")}</h5>
            <ul>
              {verification.issues.map((issue, idx) => (
                <li key={idx}>{issue}</li>
              ))}
            </ul>
          </>
        )}
        {verification.rubric && (
          <>
            <h5>{t("verificationRubric")}</h5>
            <pre>{verification.rubric}</pre>
          </>
        )}
      </div>
    </details>
  );
}

function WorkerCapsuleItem({
  c,
  sessionId,
  closed,
  client,
  open,
  t,
}: {
  c: WorkerCapsule;
  sessionId: SessionId;
  closed: boolean;
  client: ProjectClient;
  open: SharedProps["open"];
  t: Translator;
}) {
  const status = t(c.status),
    role = roleLabel(t, c.role),
    workspace = c.workspaceMode
      ? t(`workspace.${c.workspaceMode}` as ProjectKey)
      : undefined,
    effort = c.effort ? t(`effort.${c.effort}` as ProjectKey) : undefined,
    progress = c.text
      ? extractMarkdownPlainText(c.text)
          .replace(/\|+/g, " ")
          .replace(/\s+/g, " ")
          .trim()
      : undefined,
    running =
      c.status === "working" ||
      c.status === "starting" ||
      c.status === "stopping",
    active = running || c.status === "waiting-user",
    canStop = !closed && (c.status === "working" || c.status === "starting"),
    stopping = client.isStoppingWorker(c.workerId);
  const elapsed = useElapsed(c.startedAt, running && !closed);
  const detail = active && progress ? progress : status;
  const metaLine = [role, workspace, c.workspaceBranch, effort, c.model]
    .filter(Boolean)
    .join(" · ");
  const tooltip = [
    ...new Set(
      [
        c.name,
        metaLine,
        status,
        progress,
        c.queueLength ? t("queued", { count: c.queueLength }) : undefined,
      ].filter(Boolean),
    ),
  ].join("\n");
  return (
    <li>
      <button
        type="button"
        className="pm-capsule"
        onClick={() => open(c.address)}
        aria-label={t("openWorker", { name: c.name })}
        title={tooltip}
      >
        <span className="pm-capsule-icon">
          <WorkerIcon workerId={c.workerId} />
          {running && (
            <StateDot
              state="ongoing"
              size={22}
              className="pm-capsule-running"
            />
          )}
        </span>
        <strong>{c.name}</strong>
        {role && <span className="pm-role-pill">{role}</span>}
        <span className="pm-progress">{detail}</span>
        {elapsed && <span className="pm-elapsed">{elapsed}</span>}
      </button>
      {canStop && (
        <button
          type="button"
          className="pm-capsule-stop"
          aria-label={t("stopWorker", { name: c.name })}
          title={t("stopWorker", { name: c.name })}
          disabled={stopping}
          onClick={() => {
            void client.stopWorker(sessionId, c.workerId);
          }}
        >
          <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
            <rect x="2" y="2" width="6" height="6" rx="1" fill="currentColor" />
          </svg>
        </button>
      )}
    </li>
  );
}

export function WorkerCapsuleList({
  client,
  sessionId,
  turn,
  closed,
  segmentStartSeq,
  open,
  t,
}: SharedProps & {
  sessionId: SessionId;
  turn: number;
  closed: boolean;
  segmentStartSeq?: number;
}) {
  useStylesheet("moa-core", styles);
  const capsules = useSelected(client.store.subscribe, () =>
    client.store.turn(sessionId, turn, closed, segmentStartSeq),
  );
  const stopVersion = useSelected(
    client.subscribeModes,
    () => client.modeVersion,
  );
  void stopVersion;
  if (!capsules.length) return null;
  return (
    <ul className="pm-capsules" aria-label={t("workers")}>
      {capsules.map((c) => (
        <WorkerCapsuleItem
          key={c.key}
          c={c}
          sessionId={sessionId}
          closed={closed}
          client={client}
          open={open}
          t={t}
        />
      ))}
    </ul>
  );
}

export function ProjectToggle({
  client,
  sessionId,
  running,
  open,
  t,
}: SharedProps & {
  sessionId: SessionId;
  running: boolean;
}) {
  useStylesheet("moa-core", styles);
  const state = useSelected(client.subscribeModes, () =>
    client.mode(sessionId),
  );
  const projectMode = useSelected(client.store.subscribe, () => {
    const project = client.store
      .projects()
      .find(
        (p) =>
          p.project.coordinatorSessionId === sessionId ||
          p.workers.some((w) => w.workerId === sessionId),
      )?.project;
    return project ? `${project.mode}:${project.modeLocked}` : undefined;
  });
  useEffect(() => {
    void client.refreshMode(sessionId);
  }, [client, sessionId, running, projectMode]);
  if (state.value?.role === "worker")
    return (
      <button
        type="button"
        className="pm-toggle pm-parent"
        onClick={() =>
          state.value?.coordinatorSessionId &&
          open(state.value.coordinatorSessionId)
        }
      >
        {t("parent")}
      </button>
    );
  const reason = state.value?.toggleBlockedReason;
  if (
    state.value?.enabled &&
    (state.value.modeLocked || running || projectMode === "enabled:true")
  )
    return (
      <span
        className="pm-toggle pm-fixed"
        role="img"
        aria-label={t("project")}
        title={t("blocked.session-mode-locked")}
      >
        <MoaWordmark />
      </span>
    );
  return (
    <span className="pm-toggle" aria-busy={state.busy}>
      <button
        type="button"
        className="pm-mode-button"
        aria-label={t("project")}
        aria-pressed={state.value?.enabled ?? false}
        title={
          reason
            ? t(`blocked.${reason}`)
            : state.value?.enabled
              ? t("toggleEnabledHint")
              : t("toggleHint")
        }
        disabled={state.busy || !state.value?.canToggle}
        onClick={() => {
          void client.toggle(sessionId, !state.value?.enabled);
        }}
      >
        <MoaWordmark />
      </button>
      {state.error && (
        <span role="alert">{t("error", { message: state.error })}</span>
      )}
    </span>
  );
}
