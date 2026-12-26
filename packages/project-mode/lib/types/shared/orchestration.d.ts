export declare const orchestrationPacks: {
    readonly "fan-out": {
        readonly title: "并行攻坚";
        readonly description: "把独立任务同时交给不同助手，合并成一份结果。";
        readonly prompt: "# MoA+ 协作方案：并行攻坚\n\n把能独立交付的工作分给不同助手并行处理，说明各自负责的结果。需要修改同一份材料时，先约定修改范围和衔接顺序。\n汇总各自的结果和证据，检查衔接处。发现缺口时请原负责人补齐，最后交付一份完整结果。";
    };
    readonly "panel-team": {
        readonly title: "多方会审";
        readonly description: "从不同角度评估同一个选择，说明取舍。";
        readonly prompt: "# MoA+ 协作方案：多方会审\n\n先请一名助手主持会审，明确需要做的选择和判断标准。再请评议者从不同角度审视同一份材料，用主持人的会话 ID 作为 reportTo。\n请每位评议者独立给出判断、依据和最强反例。主持人汇总共识与分歧，区分可以查证的事实和需要权衡的偏好。最后说明各选项适合什么情况。";
    };
    readonly "blackboard-team": {
        readonly title: "协同探索";
        readonly description: "沿不同线索探索，彼此分享能改变方向的发现。";
        readonly prompt: "# MoA+ 协作方案：协同探索\n\n先请一名助手担任记录员，整理目前的线索。再请其他助手分别调查有价值的方向，用记录员的会话 ID 作为 reportTo。\n记录员汇总已验证的事实、排除的方向和待查问题，把影响其他路线的发现及时发给相关助手。各助手据此调整路线。最后说明哪些证据支持结论，哪些问题仍待解决。";
    };
    readonly "critique-loop": {
        readonly title: "迭代精修";
        readonly description: "按目标改进同一份作品，必要时请另一位助手复核。";
        readonly prompt: "# MoA+ 协作方案：迭代精修\n\n先明确成果要达到的标准，由同一位作者负责初稿和修改。优先用已有证据和测试判断，仍有疑问时请另一位助手独立复核具体问题。\n把具体反馈交回原作者修改。达到标准时交付成果。若还缺材料或判断依据，说明已完成的部分和仍需解决的问题。";
    };
    readonly "auto-orchestration": {
        readonly title: "统筹推进";
        readonly description: "按依赖关系安排先后，根据新证据调整计划。";
        readonly prompt: "# MoA+ 协作方案：统筹推进\n\n明确用户要拿到的结果和验收标准。证据充分时直接回答。能独立推进的工作并行处理，有依赖的工作根据前一步的结果继续。\n让原负责人接着处理相关工作，根据新证据调整后续安排。最后对照最初目标交付结果，说明仍需用户决定的事项。";
    };
};
export type OrchestrationPackId = keyof typeof orchestrationPacks;
