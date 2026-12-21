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
  roleLabel,
  WorkerCapsuleList,
  ProjectToggle,
} from "../../packages/project-mode/src/client/components.tsx";
import { ProjectClient } from "../../packages/project-mode/src/client/runtime.ts";
import { en, zh } from "../../packages/project-mode/src/client/locales.ts";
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

it.each([
  ["Reader", "Reader", "本地只读"],
  ["Investigator", "Investigator", "调查"],
  ["Executor", "Executor", "执行"],
  ["Critic", "Critic", "审阅"],
  ["Researcher", "Researcher", "检索"],
  ["Explorer", "Investigator", "调查"],
  ["Planner", "Critic", "审阅"],
  ["Deep Research", "Researcher", "检索"],
  ["General-purpose", "Executor", "执行"],
])("localizes %s for both the Worker timeline and capsule tooltip", (role, english, chinese) => {
  expect(roleLabel(key => en[key], role)).toBe(english);
  expect(roleLabel(key => zh[key], role)).toBe(chinese);
});

it("renders a minimal capsule with only icon and worker name while keeping full details in tooltip", () => {
  const client = new ProjectClient({} as any);
  const data = snapshot();
  data.workers[0] = {
    ...data.workers[0],
    role: "Investigator",
    workspaceMode: "shared",
    effort: "medium",
    phase: "working",
    status: "busy",
    progressText: "| Col | Val |\n| --- | --- |\n| OK | 42 |",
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
    // Minimal capsule shows only the worker's name (no noisy status, timer, role pill, or stop button)
    expect(capsule.textContent).toBe("Builder");
    expect(screen.queryByRole("button", { name: "Stop Builder" })).toBeNull();
    // Active worker renders loading indicator to the left of (before) the worker icon inside the capsule
    const spinner = capsule.querySelector(".pm-capsule-running");
    const icon = capsule.querySelector(".pm-capsule-icon");
    expect(spinner).not.toBeNull();
    expect(icon).not.toBeNull();
    expect(
      spinner!.compareDocumentPosition(icon!) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    // Rich details remain cleanly accessible in hover tooltip without Markdown table pipes
    const title = capsule.getAttribute("title") ?? "";
    expect(title).toContain("Investigator");
    expect(title).toContain("Shared workspace");
    expect(title).toContain("Medium effort");
    expect(title).toContain("OK 42");
    expect(title).not.toContain("|");
  } finally {
    client.dispose();
  }
});
