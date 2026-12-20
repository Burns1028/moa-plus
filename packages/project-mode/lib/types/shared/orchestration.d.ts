export declare const orchestrationPacks: {
    readonly "fan-out": {
        readonly title: "并行攻坚";
        readonly description: "把独立任务同时交给不同助手，合并成一份结果。";
        readonly prompt: "# MoA+ 协作方案：并行攻坚\n\n把可以独立完成的工作一次分派给不同助手并行处理。相互依赖的改动由同一人负责，每个文件只安排一人修改。\n汇总各自的结果和证据，检查衔接处。发现缺口时请原负责人补齐，最后交付一份完整结果。";
    };
    readonly "panel-team": {
        readonly title: "多方会审";
        readonly description: "从不同角度评估同一个选择，说明取舍。";
        readonly prompt: "# MoA+ 协作方案：多方会审\n\n先指定一名助手主持会审，再把同一问题和证据交给不同视角的评议者，以主持人的会话 ID 作为 reportTo。\n请每位评议者独立给出判断、依据和最强反例。主持人汇总共识与分歧，区分可以查证的事实和需要权衡的偏好。最后说明各选项适合什么情况。";
    };
    readonly "blackboard-team": {
        readonly title: "协同探索";
        readonly description: "沿不同线索探索，彼此分享能改变方向的发现。";
        readonly prompt: "# MoA+ 协作方案：协同探索\n\n先指定一名记录员，再让其他助手从不同线索出发，以记录员的会话 ID 作为 reportTo。\n记录员汇总已验证的事实、排除的方向和待查问题，把影响其他路线的发现及时发给相关助手。各助手据此调整路线。最后说明哪些证据支持结论，哪些问题仍待解决。";
    };
    readonly "critique-loop": {
        readonly title: "迭代精修";
        readonly description: "按目标改进同一份作品，必要时请另一位助手复核。";
        readonly prompt: "# MoA+ 协作方案：迭代精修\n\n先明确成果要达到的标准，由同一位作者负责初稿和修改。优先用已有证据和测试判断，仍有疑问时请另一位助手独立复核具体问题。\n把有依据的问题交回原作者修改。达到标准或缺少进一步改进的依据时，交付当前版本，说明改动和遗留问题。";
    };
    readonly "auto-orchestration": {
        readonly title: "统筹推进";
        readonly description: "按依赖关系安排先后，根据新证据调整计划。";
        readonly prompt: "# MoA+ 协作方案：统筹推进\n\n从最终目标倒推关键步骤。能直接回答的就直接回答，可以并行的同时分派，有依赖的等前一步给出证据再推进。\n让原负责人接着处理相关工作，根据新证据调整后续安排。最后对照最初目标交付结果，说明仍需用户决定的事项。";
    };
};
export type OrchestrationPackId = keyof typeof orchestrationPacks;
