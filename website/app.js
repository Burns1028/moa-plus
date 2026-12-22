"use strict";

// This is an illustrative conversation, not a live agent or model connection.
const translations = {
  zh: {
    skip: "跳到正文",
    navigation: "主导航",
    navWhy: "协作理念",
    navHow: "如何协作",
    navStart: "开始使用",
    heroEyebrow: "Mixture of Agents · 为 DSH 而生",
    heroLine1: "一个目标。",
    heroLine2: "多个头脑。",
    heroLine3: "新的可能。",
    heroDescription:
      "在 DeepSeek Harness 里，让子助手并行处理不同任务。你可以直接向其中一位补充要求，最后在主会话里看结论。",
    tryRuntime: "体验运行时",
    viewSource: "探索源代码",
    heroRelease: "稳定版 v0.4.1 · 基于 DSH 原生运行时",
    stageTag: "一支团队，在对话中协作",
    illustration: "协作示意",
    coordinatorRole: "保持全局判断",
    branchLabel: "独立的执行上下文",
    sharedWorkspace: "共享工作区",
    networkDescription:
      "主助手同时分派三项任务。Reader 查本地代码中的排序逻辑，Executor 复现问题，Researcher 查阅在线 API 文档。",
    demoSteps: "协作示意步骤",
    step1: "分工",
    step2: "交流",
    step3: "查看",
    step4: "同步",
    replay: "重新播放协作示意",
    heroBottom: "独立思考。共同前进。",
    scroll: "看看团队背后的思路",
    whyEyebrow: "为什么需要协作",
    whyHeading1: "更多 Agent 是数量。",
    whyHeading2: "更好的协作才是目标。",
    whyLede:
      "长程任务不断消耗上下文、判断力与注意力。MoA+ 为它们留出各自的空间。",
    principle1Title: "始终看得见目标。",
    principle1Body:
      "每位子助手在自己的会话里查资料、做实验。主助手汇总各方发现，给你一份答复。",
    principle1Foot: "局部上下文 · 全局判断",
    principle2Title: "给不同意见留个位置。",
    principle2Body:
      "可以让新助手独立判断，也可以从已有会话开出分支，比较不同解释背后的证据。",
    principle2Foot: "独立视角 · 共同目标",
    principle3Title: "沿着上次的进展继续。",
    principle3Body:
      "把后续工作交给原来的子助手。打开它的时间线，就能按轮查看之前的要求、回答和文件。",
    principle3Foot: "同一位子助手 · 多轮协作",
    toolkitEyebrow: "简洁的工具，开放的协作方式",
    toolkitHeading: "六个工具。\n把协作\n交给主助手。",
    toolkitLede:
      "Reader 只读检索本地文件、查看文本和图片。Editor 用文件工具读写本地材料。Researcher 只读检索网页和文件。Executor 在 DSH 授权范围内运行命令、修改文件和测试改动。",
    readToolContract: "阅读工具契约",
    toolDispatch: "用任务名说清要查什么、做什么，再按所需工具选择角色。独立任务可以并行。",
    toolBranch: "为新分支指定任务，按所需工具选择角色。分支会沿用原会话已提交的历史。",
    toolMessage: "与同伴直接交流。即时引导、排队指令，或请求明确回复。",
    toolUpdate: "任务进行中，主助手可以在主会话里告诉你重要进展。",
    toolObserve: "查看状态和指定的对话历史，或等待协作有新进展。",
    toolStop: "停止当前任务。可以保留子会话供后续使用，也可以交给它新的任务。",
    timelineEyebrow: "子助手时间线",
    timelineHeading1: "主会话看结论。",
    timelineHeading2: "子会话看过程。",
    timelineLede:
      "打开子助手，按轮查看输入、输出和文件。你可以直接给它补充要求，它的新结果默认会自动汇报给主助手。",
    exploreArchitecture: "探索协作架构",
    timelineWorker: "Executor · 第 2 轮",
    timelineStatus: "已完成",
    inputTitle: "输入",
    timelineInput: "核对导出时是否保留了重复行和它们原来的位置。",
    outputTitle: "输出",
    timelineOutput: "样本中的 B、A、B 现在按原顺序导出为 B、A、B。回归测试通过。",
    artifactsTitle: "产物",
    timelineFooter: "导出任务示例",
    reviewEyebrow: "按需独立核查",
    reviewHeading: "另一双眼睛，\n检查真实的证据。",
    reviewBody:
      "需要复核时，主助手可以把「对照原始样本检查导出结果」交给 Reader，也可以请 Executor 运行回归测试。",
    reviewLink: "了解各角色",
    watchEyebrow: "真实工作，有迹可循",
    watchHeading: "看一场对话，\n如何成为一次交付。",
    watchBody:
      "两名子助手一起开发命令行工具。用户在其中一个子会话里调整了要求，看看它们如何同步修改代码和文档。",
    reproduce: "用 v0.4.1 试做同一任务",
    watchVideo: "在 GitHub 观看 v0.2.0 任务回放",
    filmLabel: "来自历史记录",
    filmTitle: "一支团队。一个任务。下一步。",
    filmDisclosure:
      "这段 60 秒剪辑回放了 v0.2.0 的真实任务，画面里展示的是当时的工具。",
    startEyebrow: "和团队一起构建",
    startHeading1: "从一个值得思考的",
    startHeading2: "难题开始。",
    startLede: "带上你的模型、工作区，还有那个想弄明白的问题。",
    getOnGithub: "在 GitHub 获取 v0.4.1",
    releaseLabel: "稳定版",
    installTitle: "安装 MoA+ v0.4.1",
    installRequirements: "需要 Node 24.9+、npm 和 Git。",
    installCompatibility:
      "以下命令安装六个协调工具和配套的 DSH 0.2.1-rc.3 Web 运行环境。",
    installIsolation:
      "请在仓库外选择新的空目录。启动器会把 Web 环境与桌面应用分开安装。",
    firstRunGuide: "首次运行与回滚指南",
    installationCommands: "安装命令",
    copy: "复制命令",
    installAfter: "确认 doctor 自检通过后，启动 Web 版并配置模型。在新会话里发送首条消息前，点亮 MoA+。",
    lookingForRelease: "从 v0.3.x 升级？",
    olderVersion: "请保留旧环境，方便查看原有会话。",
    olderInstructions: "查看升级指南 ↗",
    footerTagline: "让智慧，在协作中生长。",
    backTop: "回到顶部",
    footerDisclosure: "非官方 DeepSeek Harness 插件。以 MIT 协议开源。",
    footerDocs: "文档 ↗",
    footerIssues: "反馈 ↗",
    composerHint: "新会话的第一条消息前选择",
  },
  en: {},
};

const demos = {
  en: [
    {
      tool: "moa_dispatch",
      title: "Split the investigation.",
      from: "Coordinator → team",
      avatar: "C",
      message:
        "“Why did the export reorder rows? Trace the sort, reproduce the bug and check the API docs.”",
      detail:
        "The Coordinator picks a role for each task. All three can start at once.",
      statuses: ["Tracing the sort", "Reproducing it", "Reading API docs"],
    },
    {
      tool: "moa_message",
      title: "Let the team talk.",
      from: "Executor ↔ Reader",
      avatar: "E",
      message:
        "“Where does the order change?” → “In export.js, just before it writes the CSV.”",
      detail:
        "The Reader points to the extra sort. The Executor removes it and reruns the export.",
      statuses: ["Found the sort", "Fixing export", "Checking tests"],
    },
    {
      tool: "moa_observe",
      title: "Spot a missing case.",
      from: "Researcher → Coordinator",
      avatar: "R",
      message:
        "“The API promises input order even for repeated rows. Our test only covers unique rows.”",
      detail:
        "The Coordinator checks the API requirement in the Researcher’s chat and asks the Executor to test duplicates.",
      statuses: ["Found the sort", "Fix ready", "Found a gap"],
    },
    {
      tool: "moa_send_user_message",
      title: "Keep the user informed.",
      from: "Coordinator → you",
      avatar: "C",
      message:
        "“The export now preserves row order. We’re checking duplicate rows before handing it back.”",
      detail:
        "The Coordinator shares the finding in the main chat. You can follow the remaining test in the Executor’s conversation.",
      statuses: ["Found the sort", "Testing repeats", "Report sent"],
    },
  ],
  zh: [
    {
      tool: "moa_dispatch",
      title: "把问题分开查。",
      from: "主助手 → 团队",
      avatar: "C",
      message: "“为什么导出后行的顺序变了？分别查排序逻辑、复现问题、查阅 API 文档。”",
      detail: "主助手为每项任务选择合适的角色，三项工作可以同时开始。",
      statuses: ["查排序逻辑", "复现问题", "查 API 文档"],
    },
    {
      tool: "moa_message",
      title: "让子助手直接交流。",
      from: "Executor ↔ Reader",
      avatar: "E",
      message: "“顺序是在哪儿变的？” → “在 export.js 里，就在写入 CSV 之前。”",
      detail: "Reader 指出多余的排序操作，Executor 删掉这一步，重新运行导出。",
      statuses: ["已定位排序", "修复导出", "查测试用例"],
    },
    {
      tool: "moa_observe",
      title: "发现漏测的情况。",
      from: "Researcher → 主助手",
      avatar: "R",
      message: "“API 文档要求重复行也保留输入顺序。现有测试只覆盖了没有重复行的情况。”",
      detail: "主助手在 Researcher 的会话里核对文档要求，请 Executor 补测重复行。",
      statuses: ["已定位排序", "修复就绪", "发现遗漏"],
    },
    {
      tool: "moa_send_user_message",
      title: "把重要进展告诉你。",
      from: "主助手 → 你",
      avatar: "C",
      message: "“导出已能保留原顺序。我们正在补测重复行，确认后交付。”",
      detail: "主助手把关键进展发到主会话。想看测试细节，可以打开 Executor 的子会话。",
      statuses: ["已定位排序", "补测重复行", "已汇报"],
    },
  ],
};

const textElements = [...document.querySelectorAll("[data-i18n]")];
for (const element of textElements) {
  translations.en[element.dataset.i18n] = [...element.childNodes]
    .map((node) => (node.nodeName === "BR" ? "\n" : node.textContent))
    .join("");
}
const ariaElements = [...document.querySelectorAll("[data-i18n-aria]")];
for (const element of ariaElements)
  translations.en[element.dataset.i18nAria] =
    element.getAttribute("aria-label");

let language = "en";
let currentStep = 0;
let replayTimer;
let copyTimer;
const stage = document.querySelector(".collaboration-stage");
const steps = [...document.querySelectorAll("[data-demo-step]")];
const languageButton = document.getElementById("language-toggle");
const copyButton = document.getElementById("copy-install");

function setText(element, value) {
  const lines = value.split("\n");
  const content = [];
  lines.forEach((line, index) => {
    if (index) content.push(document.createElement("br"));
    content.push(document.createTextNode(line));
  });
  element.replaceChildren(...content);
}

function showStep(index, announce = false) {
  currentStep = index;
  const demo = demos[language][index];
  stage.dataset.step = String(index);
  document.getElementById("demo-tool").textContent = demo.tool;
  document.querySelector("[data-demo-title]").textContent = demo.title;
  document.getElementById("message-routing").textContent = demo.from;
  document.getElementById("message-avatar").textContent = demo.avatar;
  document.getElementById("demo-message").textContent = demo.message;
  document.getElementById("demo-explanation").textContent = demo.detail;
  document.querySelector(".demo-counter").textContent = `0${index + 1} / 04`;
  document
    .querySelectorAll("[data-worker-status]")
    .forEach((element, worker) => {
      element.textContent = demo.statuses[worker];
    });
  steps.forEach((button, step) => {
    button.classList.toggle("is-active", step === index);
    button.setAttribute("aria-pressed", String(step === index));
    button.setAttribute(
      "aria-label",
      language === "zh"
        ? `步骤 ${step + 1}：${demos.zh[step].title}`
        : `Step ${step + 1}: ${demos.en[step].title}`,
    );
  });
  if (announce)
    document.getElementById("demo-announcement").textContent =
      `${index + 1} / 4. ${demo.title} ${demo.from}. ${demo.message} ${demo.detail}`;
}

function stopReplay() {
  window.clearTimeout(replayTimer);
  replayTimer = undefined;
}

function setLanguage(nextLanguage) {
  language = nextLanguage;
  document.documentElement.lang = language === "zh" ? "zh-CN" : "en";
  textElements.forEach((element) =>
    setText(element, translations[language][element.dataset.i18n]),
  );
  ariaElements.forEach((element) =>
    element.setAttribute(
      "aria-label",
      translations[language][element.dataset.i18nAria],
    ),
  );
  languageButton.firstChild.textContent = language === "zh" ? "EN " : "简中 ";
  languageButton.lang = language === "zh" ? "en" : "zh-CN";
  languageButton.setAttribute(
    "aria-label",
    language === "zh" ? "Switch to English" : "切换到简体中文",
  );
  document.title =
    language === "zh"
      ? "MoA+ v0.4.1 — DeepSeek Harness 多智能体协作插件"
      : "MoA+ v0.4.1 — Multi-agent collaboration for DeepSeek Harness";
  document.getElementById("copy-status").textContent = "";
  document.getElementById("demo-announcement").textContent = "";
  window.clearTimeout(copyTimer);
  showStep(currentStep);
  try {
    localStorage.setItem("moa-language", language);
  } catch {
    /* Language still works without local storage. */
  }
}

languageButton.addEventListener("click", () =>
  setLanguage(language === "en" ? "zh" : "en"),
);
steps.forEach((button) =>
  button.addEventListener("click", () => {
    stopReplay();
    showStep(Number(button.dataset.demoStep), true);
  }),
);

document.getElementById("replay-demo").addEventListener("click", () => {
  stopReplay();
  showStep(0, true);
  const nextStep = () => {
    if (currentStep < 3) {
      showStep(currentStep + 1, true);
      replayTimer = window.setTimeout(nextStep, 4500);
    }
  };
  replayTimer = window.setTimeout(nextStep, 4500);
});

async function copyCommands() {
  const commands = document.getElementById("install-commands").textContent;
  let copied = false;
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(commands);
      copied = true;
    } catch {
      /* Use the selection-based clipboard fallback below. */
    }
  }
  if (!copied) {
    const textarea = document.createElement("textarea");
    textarea.value = commands;
    textarea.readOnly = true;
    textarea.style.cssText = "position:fixed;left:-9999px;top:0";
    document.body.append(textarea);
    textarea.select();
    try {
      copied = document.execCommand("copy");
    } catch {
      copied = false;
    }
    textarea.remove();
    copyButton.focus({ preventScroll: true });
  }
  const status = document.getElementById("copy-status");
  if (copied) {
    const label = language === "zh" ? "已复制" : "Copied!";
    copyButton.querySelector("span").textContent = label;
    status.textContent =
      language === "zh"
        ? "安装命令已复制到剪贴板。"
        : "Installation commands copied to clipboard.";
  } else {
    const code = document.getElementById("install-commands");
    const range = document.createRange();
    range.selectNodeContents(code);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    code.parentElement.focus({ preventScroll: true });
    const message =
      language === "zh" ? "已选中，请按 ⌘/Ctrl+C" : "Selected — press ⌘/Ctrl+C";
    copyButton.querySelector("span").textContent = message;
    status.textContent = message;
  }
  window.clearTimeout(copyTimer);
  copyTimer = window.setTimeout(() => {
    copyButton.querySelector("span").textContent = translations[language].copy;
  }, 3500);
}
copyButton.addEventListener("click", copyCommands);

try {
  if (localStorage.getItem("moa-language") === "zh") setLanguage("zh");
} catch {
  /* Default to English when storage is unavailable. */
}
showStep(0);
