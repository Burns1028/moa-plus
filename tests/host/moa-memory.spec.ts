import { expect, it } from "vitest";
import { identityMessage } from "../../packages/project-mode/src/host/prompts/identity.ts";

it("places identity facts and reporting instructions in history content", () => {
  const message = identityMessage({
    id: "worker-1",
    role: "Investigator",
    workdir: "/tmp/work",
    isolated: true,
    reportTo: "parent-1",
    reportingInstructions: "Report evidence and blockers.",
  });
  expect(message).toContain("worker-1");
  expect(message).toContain("Role: Investigator");
  expect(message).toContain("/tmp/work");
  expect(message).toContain("Isolated");
  expect(message).toContain("parent-1");
  expect(message).toContain("Report evidence and blockers.");
  expect(
    identityMessage({
      id: "w",
      role: "Critic",
      workdir: "/tmp",
      isolated: false,
      reportTo: "p",
      reportingInstructions: "done",
    }),
  ).toContain("Shared");
});
