import { expect, it } from "vitest";
import { orchestrationPacks } from "../../packages/project-mode/src/shared/orchestration.ts";
import { moaToolNames } from "../../packages/project-mode/src/shared/tool-names.ts";

it("保留五个内部标识，原生输入只展示中文方案名", () => {
  expect(Object.keys(orchestrationPacks)).toEqual([
    "fan-out",
    "panel-team",
    "blackboard-team",
    "critique-loop",
    "auto-orchestration",
  ]);
  expect(Object.values(orchestrationPacks).map(pack => pack.title)).toEqual([
    "并行攻坚", "多方会审", "协同探索", "迭代精修", "统筹推进",
  ]);
  for (const pack of Object.values(orchestrationPacks)) {
    expect(Object.keys(pack).sort()).toEqual(["description", "prompt", "title"]);
    expect(pack.description).not.toContain("\n");
    expect(pack.prompt).toContain(`# MoA+ 协作方案：${pack.title}`);
    for (const visible of [pack.title, pack.description, pack.prompt]) {
      expect(visible).toMatch(/[\u4e00-\u9fff]/);
      expect(visible).not.toMatch(
        /fan[\s-]?out|panel[\s-]?team|blackboard[\s-]?team|critique[\s-]?loop|auto[\s-]?orchestration/i,
      );
    }
  }
});

it("手选方案不重复实现工具协议或强制验收流程", () => {
  for (const { prompt } of Object.values(orchestrationPacks)) {
    expect(prompt).not.toMatch(/APPROVED|NEEDS_REVISION|timeout_ms|wait_timeout|完整的最后一条 AI 消息/);
    for (const name of prompt.match(/\bmoa_\w+/g) ?? [])
      expect(Object.values(moaToolNames)).toContain(name);
  }
});

it("并行攻坚协调共享材料的写入范围并由原负责人补齐缺口", () => {
  const { prompt } = orchestrationPacks["fan-out"];
  expect(prompt).toMatch(/并行处理/);
  expect(prompt).toMatch(/同一份材料.*修改范围.*衔接顺序/);
  expect(prompt).toMatch(/原负责人补齐/);
});

it("多方会审和协同探索都先确定汇报对象，再分派不同的职责", () => {
  const panel = orchestrationPacks["panel-team"].prompt;
  expect(panel).toMatch(/先.*主持.*再.*主持人的会话 ID 作为 reportTo/);
  expect(panel).toMatch(/独立.*判断.*反例/);
  expect(panel).toContain("共识与分歧");
  const exploration = orchestrationPacks["blackboard-team"].prompt;
  expect(exploration).toMatch(/先.*记录员.*再.*记录员的会话 ID 作为 reportTo/);
  expect(exploration).toMatch(/已验证的事实.*排除的方向.*待查问题/);
  expect(exploration).toContain("调整路线");
});

it("迭代精修复用原作者，按需复核并有明确的交付条件", () => {
  const { prompt } = orchestrationPacks["critique-loop"];
  expect(prompt).toContain("同一位作者");
  expect(prompt).toMatch(/仍有疑问时.*独立复核/);
  expect(prompt).toMatch(/达到标准.*交付.*缺材料.*已完成.*仍需解决/);
});

it("统筹推进根据任务依赖决定直接回答、并行或依次推进", () => {
  const { prompt } = orchestrationPacks["auto-orchestration"];
  expect(prompt).toMatch(/直接回答.*并行.*依赖/);
  expect(prompt).toMatch(/新证据调整/);
});
