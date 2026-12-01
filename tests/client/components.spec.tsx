// @vitest-environment jsdom
import React from "react";
import userEvent from "@testing-library/user-event";
import { it, expect, vi, afterEach } from "vitest";
import {
  render,
  screen,
  fireEvent,
  cleanup,
  act,
} from "@testing-library/react";
import {
  WorkerCapsuleList,
  ProjectToggle,
  VerificationStrip,
} from "../../packages/project-mode/src/client/components.tsx";
import { ProjectClient } from "../../packages/project-mode/src/client/runtime.ts";
import { en } from "../../packages/project-mode/src/client/locales.ts";
import { snapshot, sid } from "./fixture.ts";
afterEach(cleanup);
const t = (key: keyof typeof en, args?: Record<string, unknown>) =>
  Object.entries(args ?? {}).reduce(
    (s, [k, v]) => s.replace("{" + k + "}", String(v)),
    en[key] as string,
  );
it("membership alone makes mounted tail visible and native closure avoids live historical fallback; click uses address", async () => {
  const client = new ProjectClient({} as any),
    open = vi.fn();
  const s = snapshot();
  const { rerender } = render(
    <WorkerCapsuleList
      client={client}
      sessionId={sid("parent")}
      turn={3}
      closed={false}
      open={open}
      t={t}
    />,
  );
  expect(screen.queryByRole("button")).toBeNull();
  act(() => client.store.accept(s));
  const button = screen.getByRole("button", { name: "Open worker: Builder" });
  fireEvent.click(button);
  expect(open).toHaveBeenCalledWith({
    parentSessionId: "parent",
    childSessionId: "child",
    mode: "continuable",
  });
  button.focus();
  const keyboard = userEvent.setup();
  await keyboard.keyboard("{Enter}");
  await keyboard.keyboard(" ");
  expect(open).toHaveBeenCalledTimes(3);
  rerender(
    <WorkerCapsuleList
      client={client}
      sessionId={sid("parent")}
      turn={3}
      closed
      open={open}
      t={t}
    />,
  );
  // Native closure may precede the durable Project outcome. Keep the same
  // mounted row in its original seat through that transport gap.
  expect(screen.getByRole("button", { name: "Open worker: Builder" })).toBe(
    button,
  );
  client.dispose();
});
it("wordmark stays stable during request, exposes busy without adjacent text and retains Host errors", async () => {
  let finish: (v: unknown) => void = () => {};
  const setEnabled = vi.fn(() => new Promise((r) => (finish = r)));
  const client = new ProjectClient({
    mode: async () => ({
      ok: true,
      value: {
        sessionId: sid("parent"),
        role: "ordinary",
        enabled: false,
        revision: 4,
        canToggle: true,
      },
    }),
    setEnabled,
  } as any);
  render(
    <ProjectToggle
      client={client}
      sessionId={sid("parent")}
      running={false}
      open={vi.fn()}
      t={t}
    />,
  );
  await act(async () => {});
  const check = screen.getByRole("button", { name: "MoA+" }) as HTMLButtonElement;
  fireEvent.click(check);
  expect(check.getAttribute("aria-pressed")).toBe("false");
  expect(check.disabled).toBe(true);
  expect(check.parentElement?.getAttribute("aria-busy")).toBe("true");
  expect(check.parentElement?.textContent).toBe("");
  expect(screen.queryByRole("status")).toBeNull();
  fireEvent.click(check);
  expect(setEnabled).toHaveBeenCalledOnce();
  await act(async () =>
    finish({ ok: false, error: { message: "Workers active" } }),
  );
  expect(screen.getByRole("alert").textContent).toContain("Workers active");
  expect(check.disabled).toBe(false);
  expect(check.parentElement?.getAttribute("aria-busy")).toBe("false");
  client.dispose();
});

it("shows one completed label without duplicating a missing progress fallback", () => {
  const client = new ProjectClient({} as any);
  const data = snapshot();
  data.closedTurnOutcomes = [
    {
      coordinatorSessionId: sid("parent"),
      coordinatorTurn: 3,
      workerId: sid("child"),
      status: "completed",
      completionIds: [],
    },
  ];
  client.store.accept(data);
  try {
    render(
      <WorkerCapsuleList
        client={client}
        sessionId={sid("parent")}
        turn={3}
        closed
        open={vi.fn()}
        t={t}
      />,
    );
    const button = screen.getByRole("button", { name: "Open worker: Builder" });
    expect(button.textContent?.match(/Completed/g)).toHaveLength(1);
  } finally {
    client.dispose();
  }
});

it("shows worker role pill, rich tooltip, and inline stop button on active capsules", async () => {
  const control = vi.fn(async () => ({ ok: true, value: { accepted: true } }));
  const client = new ProjectClient({ control } as any);
  const data = snapshot();
  data.workers[0] = {
    ...data.workers[0],
    role: "Investigator",
    workspaceMode: "shared",
    effort: "medium",
    phase: "working",
    status: "busy",
  };
  client.store.accept(data);
  try {
    render(
      <WorkerCapsuleList
        client={client}
        sessionId={sid("parent")}
        turn={3}
        closed={false}
        open={vi.fn()}
        t={t}
      />,
    );
    const capsule = screen.getByRole("button", { name: "Open worker: Builder" });
    expect(capsule.textContent).toContain("Investigator");
    expect(capsule.getAttribute("title")).toContain("Shared workspace");
    expect(capsule.getAttribute("title")).toContain("Medium effort");
    // Markdown table noise is stripped from capsule progress preview
    act(() =>
      client.store.accept({
        ...data,
        revision: 2,
        workers: [
          {
            ...data.workers[0],
            progressText: "| Col | Val |\n| --- | --- |\n| OK | 42 |",
          },
        ],
      }),
    );
    expect(capsule.textContent).not.toContain("|");
    expect(capsule.textContent).toContain("OK 42");
    const stopBtn = screen.getByRole("button", { name: "Stop Builder" });
    fireEvent.click(stopBtn);
    await vi.waitFor(() =>
      expect(control).toHaveBeenCalledWith(
        sid("parent"),
        { action: "interrupt", worker_id: sid("child") },
        expect.any(String),
        expect.any(AbortSignal),
      ),
    );
  } finally {
    client.dispose();
  }
});

it("renders blind verification progress and settled phases for the matching turn", () => {
  const client = new ProjectClient({} as any);
  const base = snapshot();
  try {
    render(
      <VerificationStrip
        client={client}
        sessionId={sid("parent")}
        turn={3}
        t={t}
      />,
    );
    expect(screen.queryByRole("status")).toBeNull();
    act(() =>
      client.store.accept({
        ...base,
        revision: 2,
        verification: { turn: 3, phase: "building-rubric", updatedAt: 10 },
      }),
    );
    expect(screen.getByRole("status").textContent).toContain(
      en["verification.building-rubric"],
    );
    act(() =>
      client.store.accept({
        ...base,
        revision: 3,
        verification: {
          turn: 3,
          phase: "rework",
          issuesCount: 2,
          issues: ["Missing unit test", "Typo in CLI output"],
          rubric: "- Run tests [human]",
          updatedAt: 20,
        },
      }),
    );
    expect(screen.getByRole("status").textContent).toContain(
      "Blind review found 2 gap(s)",
    );
    expect(screen.getByText("Missing unit test")).toBeTruthy();
    expect(screen.getByText("Typo in CLI output")).toBeTruthy();
    expect(screen.getByText("- Run tests [human]")).toBeTruthy();
    act(() =>
      client.store.accept({
        ...base,
        revision: 4,
        verification: {
          turn: 3,
          phase: "halted",
          issuesCount: 2,
          issues: ["Unresolved blocker"],
          updatedAt: 25,
        },
      }),
    );
    expect(screen.getByRole("status").textContent).toContain(
      "Blind review found 2 unresolved gap(s)",
    );
    act(() =>
      client.store.accept({
        ...base,
        revision: 5,
        verification: {
          turn: 3,
          phase: "passed",
          rubric: "- Run tests [human]",
          updatedAt: 30,
        },
      }),
    );
    expect(screen.getByRole("status").textContent).toContain(
      en["verification.passed"],
    );
    // Deduplicated stylesheet injection: only one style element in document.head
    expect(document.head.querySelectorAll('style[data-moa-style="moa-core"]')).toHaveLength(1);
  } finally {
    client.dispose();
  }
});
