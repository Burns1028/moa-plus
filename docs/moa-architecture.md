# MoA+：目标、角色与协作方式

MoA+ 的目标是通过 Agent 之间的协作，把系统的智能能力推向下一个台阶。它把多个独立的执行上下文、共享知识、可中断通信与结果审阅组织成一支可以持续工作的团队。Coordinator 对全局方向和交付负责，Workers 在各自的上下文中推进具体责任，已经确认的知识继续服务后续任务。

MoA+ 以 DeepSeek Harness 插件的形式，复用原生运行体、会话、工具、收件箱、权限和后台任务。这份文档说明 Coordinator 与 Workers 的职责、生命周期和协作流程；模块与数据模型见[代码架构](architecture.md)，工具行为见[工具 API](tool-api.md)，运行环境要求见[兼容说明](compatibility.md)。

## 为什么需要协作

复杂长程任务会遇到三类结构性问题：

- **上下文腐烂。** 工具输出和反复试错持续膨胀主会话，使最初的约束逐渐失焦。Worker 承接执行细节，Coordinator 保持全局记录，Context 保存可复用知识。
- **思维框架自锁。** 沿着既定方向自我审查，容易重复同一套假设。独立 moa_dispatch 从干净上下文出发，moa_branch 继承确实需要的记忆，独立审阅回到原始要求与实际产物。
- **串行瓶颈与信息孤岛。** 单 Agent 逐项推进限制吞吐；简单增加 Agent 又容易重复搬运背景或覆盖文件。隔离 worktree 支持并行尝试，直接通信交换问题和发现，索引式知识让后续工作继续受益。

这些机制可以组合成探索、执行、比较、审阅、返工和继续的工作流程。运行时负责把消息送达、释放等待和保留执行状态，Agent 根据任务判断如何合作；模型判断和实际任务结果共同决定团队的表现。

## 同构运行体，不同权责

Coordinator 与 Worker 使用同一套原生 Agent Loop。区别在于身份、工具和继承权限。身份写入对话历史：moa_dispatch 放在初始任务之前，moa_branch 放在继承历史之后，说明实际 ID、目录与隔离方式、`reportTo` 和汇报要求，不为每个 Worker 改写 System Prompt。

Coordinator 是面向用户的**薄协调器（Thin Coordinator）与认知控制面**，负责意图主权、任务拆解、证据裁判、风险控制和最终交付。默认开启 `thinCoordinator: true` 时，重型与高熵执行工具（`pwsh`、`bash`、`edit`、`write`、`grep`、`read_image`、`web_search`、`web_fetch`）从 Coordinator 物理剥离，主上下文保持干净；纯聊天或简单概念答复仍可直接 1 步零开销完成，凡涉真实探测、执行或复杂综合均通过 `moa_dispatch` 委派给 Worker。

Worker 在独立上下文中承担具体职责，采用四个正交专家角色：`Investigator`（读/查/搜/诊断取证，禁止改文件）、`Executor`（全量原生执行、修改、构建与测试）、`Critic`（独立盲审与可复现核查，禁止改产物）、`Researcher`（联网与文档检索）；同时在运行时保持对旧角色名（`Explorer`/`Planner`/`Deep Research`/`General-purpose`）的兼容。每条工作线只有一名负责人；`workspace` 默认为 `auto`（只读角色、单个写入者和非 Git 目录使用 `shared`，Git 仓库中有多个并发写入者时自动使用独立 worktree）；支持按 Worker 传入 `evidence_required`、`constraints`、`effort`（通过原生 `agent.model.select()` 路由）与可选 `model`。独立审阅与盲审只接收原始需求与一手产物引用，不传递作者内部推理。默认不开放下级派生；需要多层团队时明确启用 `nested`。创建者、`moa_branch` 的历史来源和最终汇报对象是三个不同的事实。

## Coordinator 的操作流

当本轮只有一条纯文字请求，而且单凭这条请求就能完成任务时，主助手可用 `moa_dispatch({"owner":"实现"})` 将原文交给一位执行者。执行者负责读取材料、完成工作和自检。若任务依赖前文、附件或补充指令，主助手通过 `tasks` 明确传递适用的要求和文件引用。两个入口沿用相同的工作区、权限和验收机制。

1. 判断用户目标和当前工作。若新消息涉及已有 Workers，用 `moa_observe` 核对其最新状态；用户可能直接修改过子会话。只读取有用的人类／AI 历史窗口。
2. 可以直接执行，也可以延续已有 Worker、用 `moa_dispatch` 冷启动，或用 `moa_branch` 继承有效记忆。委派时提供已有发现和文件引用，避免先完整调查再要求 Worker 重做。
3. 只把后续继续工作所需的状态写入 `notes.md`，普通任务无需另建一份工作日志。单个写入者默认使用共享目录，并发写入时自动尝试隔离工作区。可用 `shared` 或 `isolated` 显式指定。原生容量上限与 moa_dispatch 单次最多 20 个是两项不同约束。
4. 用 `moa_message` 引导工作：`steer` 在下个安全步骤接入，`queue` 留到后续 turn。Notify 接受后返回；Request 在当前工具调用中等待，回答必须带明确的 `reply_to`。
5. 需要等待时使用可被来信、完成、超时或 Stop 中断的 `moa_observe`。需要立刻改方向时，用 `moa_stop` 等待旧执行实际退出，再发送新指令；停止待命与显式销毁分开处理。
6. 每轮真正结束的 Worker 自动把完整最后一条 AI 消息交给 `reportTo`，默认是创建者。空结果也会回传；Coordinator 可查历史、继续下发或改变分工。转后台交接不是完成。
7. 复用已有合格检查，补齐具体缺口；目标和所需证据就绪后交付。已无必要的分支可以停止并等待原生清理，避免为结束而再启动一轮相同审计。

这些操作让 Coordinator 承担原本由人完成的上下文管理和协调判断。它不只是把一个大 Prompt 分给几次一次性调用。

## Worker 的工作方式

Worker 在共享知识与当前责任有关时先读索引，再只获取所需的上下文。遇到阻塞时先利用已有知识；需要上级判断则 Request 提问，等待原生 Tool Result，不凭空假设答案。Notify 用于无需阻塞的中途发现、阻塞和同伴信息，普通通知不要求反复回复“收到”。

结束时给出自包含的 AI 消息：做了什么、结果与证据、文件或产物、补充了哪些可复用知识，以及未解决事项。系统自动回传完整正文，不需要再手工发送一份重复结果。用户也可以直接操作该会话，新的指令继续遵循原生 steer／queue 和权限。

## 五态与工作区

| 状态 | 含义 |
| --- | --- |
| Idle | 已创建，还未开始一轮工作。 |
| Running | 正在执行；Request 在 Tool Call 内等回答也属于 Running。 |
| Waiting | Query 等待协作进展或原生人工确认。 |
| Aborting | 已请求取消，实际协程或资源仍在清理。 |
| Zombie | 当前工作结束／停止后保留会话与工作区，moa_message 可以继续。 |

这是原生活动、等待和清理事实的派生视图，不是另一套调度状态机。冷会话也不等于无法使用；恢复按真实父子链进行，不用假消息唤醒中间父会话。

Isolated 默认使用独立 Git worktree，带入源目录当前的暂存、未暂存和未跟踪内容。Shared 直接操作创建者的目录。普通结束或 Kill 保留目录；显式销毁才清理拥有归属标记的隔离资源，不删除共享源目录。

## 工作记录与共享知识

```text
workspace/
├── .moa/sessions/<projectId>/
│   ├── notes.md             Coordinator 私有：当前会话目标、已验证事实、已证伪路径、分工与阻塞
│   ├── archived.md          Coordinator 私有：当前会话告一段落的工作及结果
│   ├── rubrics.md           当前会话独立验收标准
│   └── reports/             超长 Worker 报告自动落盘目录（Pointer over Payload）
└── context/
    ├── index.md             工作区共享：跨任务可复用的已验证事实索引
    └── ...                  可复用的事实、决策和方法
```

每个 MoA+ 会话的 `notes.md`、`archived.md`、`rubrics.md` 与 `reports/` 物理隔离在 `.moa/sessions/<projectId>/` 下，彻底消除同一工作区内不同会话互相串味。Coordinator 通过专属工具 `moa_notes` 维护自身笔记，每次推理仅注入一份当前完整快照，旧快照通过原生 surface replacement 退出模型输入。超过 8,000 字符只追加整理提醒，不截断。Worker 超长最终报告（默认 >6,000 字符）在投递给 Coordinator 前自动落盘到 `reports/`，仅投递有界头尾预览与文件路径指针。

Coordinator 与 Workers 共同维护工作区共享的 `context/`。需要共享知识时先读 `context/index.md`，再按需读正文；只贡献已证实、跨任务可复用的事实。`moa_context` 从隔离 worktree 访问真正的共享库，按版本替换避免覆盖他人更新。已有旧会话保存路径保持兼容不被迁移。

## 后台工具与风险触发盲审门禁

慢工具超过阈值后，可按 AfterSeconds、NewMessage 或轻量 LLM Judge 策略转后台。没有新消息的 AfterSeconds 在当前 turn 内继续思考；消息驱动的转后台写入 Tool Message 占位、结束原 turn，再由新消息开启下一轮。真实结果随后回流，Agent 可以查询、取消，并在空闲时被唤醒。

默认验收策略为 `completionVerification: "risk-triggered"`：纯聊天与单次干净的只读查询零开销直接结束，不创建任何验收助手；一旦本任务调用了 `Executor`、产生工作区变更、协调了多个 Worker、经历了 Worker 异常重试，或主 Agent 显式调用 `moa_review`，Host 会在结束前自动运行隐藏的 Rubric Builder 与独立盲审 Outcome Verifier。原始人类需求和规格快照仍在实现前保留；Builder 只看原始需求与规格快照，使用模型支持的最低推理档位提取标准；Verifier 读当前会话的 `rubrics.md` 并通过原生工具核查实际产物与目标一致性。未通过、缺证据或违背负向约束会触发继续工作。任务完成后解除绑定，下一任务重新按需/按风险判断；Worker 自己的承诺不会递归启动验收助手。

Verifier 通过私有的 `moa_submit_review` 工具提交本次判词，直接结束原生审查轮次。提交不算取证，也不能代替必需的成功测试；旧的合法 JSON 判词格式继续兼容。判词与当前候选绑定，中断或下一次审查不会复用旧的 Pass。Coordinator 会收到与实际配置一致的自动验收说明，知道 `rubrics.md` 由宿主管理、最终验收如何运行；关闭配置时则明确说明未启用，不给 Worker 注入这项 Coordinator 专属保证。

原生循环仍负责并行工具的前台屏障、取消后结果配对和结束前收件箱检查。详细的结构体、函数及原生边界见[代码架构](architecture.md)与[工具 API](tool-api.md)。
