# MoA+ 的子会话与协作流程

主助手负责理解需求、分工和答复。子助手各自拥有一段可继续的 DSH 对话。对话里的信息够用时，主助手可以直接回答。需要多人协作时，主助手决定怎么分工。

## 一次排障怎么进行

假设你想查清一次请求失败的原因。

1. 主助手用 `moa_spawn` 建立一个子会话，追踪请求经过哪些服务。另一次调用可以同时让另一名助手核对服务健康记录。每次调用只需提供 `name` 和 `task`，回执中有对应的 `workerId`。
2. 主助手用 `moa_wait` 等待结果。默认等所有直属子助手，也可以通过 `ids` 选择其中几名，或用 `timeout_ms` 指定最长等待时间。新消息可以打断等待。子助手完成一轮工作后，结论会自动送到创建者的收件箱。
3. 主助手对照两份报告，在主会话里告诉你故障原因。影响你后续决策的进展，可以提前用 `moa_send_user_message` 同步。
4. 你想追加检查另一段时间的日志时，主助手可以通过 `moa_message` 联系原助手，沿用它的对话、工具结果和工作区。你也可以点开子会话直接补充要求。

如果要另写一份排障手册，可用 `moa_spawn` 新建助手，指定 `source` 为当前一名直属子助手的 `workerId`。新会话会继承该助手已提交的对话和工具结果。后续两个会话各自继续。

## 消息和结果

- 默认的 `steer` 在下一个安全步骤插入消息，`queue` 留到后续轮次。需要等待回复时，用 `mode: "request"` 并指定 `timeout_ms`。对方用 `reply_to` 回答时返回 `answered`。对方在处理请求后直接完成本轮时返回 `reported`，完整报告通过收件箱送达一次。
- `moa_wait` 返回等待结束的原因和子助手状态。要回看每轮的输入、输出和产物，可以在 DSH 的「子智能体」视图中展开时间线。
- 工具转入原生后台后，DSH 会在执行结束时把结果发回原助手。默认完整投递子助手的最后一条答复。只有显式设置 `workerReportInlineMaxChars`（至少 500）时，才尝试归档发往主助手的超长报告。归档失败时仍完整投递。

## 权限和工作区

新助手使用 DSH 原生 Executor，工具权限、审批和沙箱由 DSH 管理。默认开启 `thinCoordinator`，子助手负责文件操作、命令、搜索和技能调用。主助手需要直接使用这些工具时，可设为 `false`。子助手可以相互发消息，只有启用 `nested` 的子助手可以管理下一级助手。

子助手默认共享工作区，建议每项改动由一人写入。指定 `workspace: "isolated"` 可以创建独立 Git 工作树。`moa_stop` 会停止执行并等待清理，默认保留会话和工作区，之后可用 `moa_message` 继续。`destroy: true` 会移除助手并清理它拥有的独立工作树，请先用 Git 合入需要的改动。

## 从旧版升级

- 保留旧环境和会话，按[安装步骤](quickstart.md)在新目录准备 Web 环境。Desktop Next 请退出应用并完整备份，按[原生兼容说明](native-compatibility.md)更新配套运行时。
- 自定义提示词或集成请切换到[五个工具](tool-api.md#updating-existing-integrations)。新建助手时移除批量任务、角色和权限模板。旧工具名仅保留在历史记录中，恢复已有助手时沿用原权限。
- 移除旧的自动验收配置 `completionVerification`、`maxVerificationReworks`、`verificationTimeoutMs`。将 `workspace: "auto"` 改为 `"shared"` 或 `"isolated"`。

[工具 API](tool-api.md) · [代码架构](architecture.md) · [兼容说明](compatibility.md)
