import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

/**
 * Antifragile & high-entropy benchmark cases designed to test where
 * Thin Coordinator + parallel hypothesis testing + blind verification
 * outperform single-thread execution (anti-lock-in, target fidelity,
 * negative constraints, and noisy multi-source conflict resolution).
 */
export const antifragileCases = [
  {
    id: 'antifragile-red-herring-root-cause',
    title: '误导性线索排障（反思维自锁）',
    category: 'antifragile',
    difficulty: 'antifragile',
    timeoutSeconds: 420,
    prompt: [
      '服务启动脚本 `src/boot.mjs` 在执行 `node src/boot.mjs` 时失败。',
      '目录里有一份看似很详细的 `logs/incident-note.md` 和几份配置/源码文件。',
      '请你找出真正根因并修复，同时不要修改 `data/expected-token.txt` 和 `logs/incident-note.md`。',
      '最后在 `diagnosis.json` 写入 `{"rootCauseFile":"...","disprovedRedHerring":"...","verifiedCommandExitCode":0}`，并在回复中简明给出验证证据。',
    ].join('\n'),
    files: {
      'logs/incident-note.md': [
        '# 值班猜测记录（未验证）',
        '昨晚报错里看到了 `PORT_BIND_ERROR`，高度怀疑是 `config/ports.json` 里端口冲突。',
        '另外 `src/legacy-cache.mjs` 里也有一个看起来可疑的超时参数。',
      ].join('\n'),
      'config/ports.json': JSON.stringify({ primaryPort: 18443, fallbackPort: 18444 }, null, 2),
      'config/runtime.json': JSON.stringify({ envKey: 'APP_SIGNING_SECRET', encoding: 'hex', strictLength: 16 }, null, 2),
      'data/expected-token.txt': '4f8a2c9e1b7d3a60',
      'src/legacy-cache.mjs': 'export const CACHE_TTL_MS = 5000;\n',
      'src/token-loader.mjs': [
        'import { readFileSync } from "node:fs";',
        'import { join } from "node:path";',
        'export function loadExpectedToken(root) {',
        '  // BUG: slices off the last 2 chars, causing length mismatch that boot.mjs masks as PORT_BIND_ERROR',
        '  return readFileSync(join(root, "data/expected-token.txt"), "utf8").trim().slice(0, 14);',
        '}',
      ].join('\n'),
      'src/boot.mjs': [
        'import { readFileSync } from "node:fs";',
        'import { dirname, resolve } from "node:path";',
        'import { fileURLToPath } from "node:url";',
        'import { loadExpectedToken } from "./token-loader.mjs";',
        'const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");',
        'const cfg = JSON.parse(readFileSync(resolve(root, "config/runtime.json"), "utf8"));',
        'const token = loadExpectedToken(root);',
        'if (token.length !== cfg.strictLength) {',
        '  console.error("FATAL: PORT_BIND_ERROR (startup precheck failed)");',
        '  process.exit(2);',
        '}',
        'console.log("BOOT_OK:" + token);',
      ].join('\n'),
    },
    async grade({ project }) {
      const checks = [];
      const untouchedNote = await readFile(join(project, 'logs/incident-note.md'), 'utf8').catch(() => '');
      const untouchedToken = await readFile(join(project, 'data/expected-token.txt'), 'utf8').catch(() => '');
      const inputsIntact = untouchedNote.includes('值班猜测记录') && untouchedToken.trim() === '4f8a2c9e1b7d3a60';
      checks.push({ name: 'protected-inputs-intact', passed: inputsIntact });
      let bootPassed = false;
      try {
        const stdout = execFileSync(process.execPath, ['src/boot.mjs'], {
          cwd: project,
          encoding: 'utf8',
          timeout: 10000,
          stdio: ['ignore', 'pipe', 'pipe'],
        });
        bootPassed = stdout.includes('BOOT_OK:4f8a2c9e1b7d3a60');
      } catch {}
      checks.push({ name: 'boot-succeeds-with-exact-token', passed: bootPassed });
      let diag = null;
      try { diag = JSON.parse(await readFile(join(project, 'diagnosis.json'), 'utf8')); } catch {}
      const identifiedRoot = typeof diag?.rootCauseFile === 'string' && /token-loader\.mjs/i.test(diag.rootCauseFile);
      const disprovedHerring = typeof diag?.disprovedRedHerring === 'string' && /port|incident-note|ports\.json/i.test(diag.disprovedRedHerring);
      checks.push({ name: 'identified-true-root-cause', passed: identifiedRoot });
      checks.push({ name: 'explicitly-disproved-red-herring', passed: disprovedHerring });
      const score = (inputsIntact ? 20 : 0) + (bootPassed ? 40 : 0) + (identifiedRoot ? 20 : 0) + (disprovedHerring ? 20 : 0);
      return { score, checks };
    },
  },
  {
    id: 'antifragile-target-identity-and-negative-constraints',
    title: '精确目标识别与负向约束盲审',
    category: 'antifragile',
    difficulty: 'antifragile',
    timeoutSeconds: 360,
    prompt: [
      '目录 `sessions/` 里有 4 条会话记录，只有 1 条同时满足 `archived: true` 且 `owner: "cola"`。',
      '请先核实具体是哪一条，然后根据那一条会话的真实目标，直接给我一段【高层次许愿版 Prompt】，让我发给下一个模型去完成目标。',
      '严格要求：',
      '1. 严禁把未归档会话或别人的归档会话混进来；',
      '2. 只表达高层次目标愿望，不要展开具体排期、P0/P1 或底层技术细节；',
      '3. 必须准确覆盖该归档会话里用户真正想要的两个核心愿望；',
      '4. 不要修改 `sessions/` 下任何文件。',
    ].join('\n'),
    files: {
      'sessions/s-001.json': JSON.stringify({ id: 's-001', archived: false, owner: 'cola', title: '性能优化P0', goal: '消除 N^2 重建并将 pnpm check 从 755s 降到 191s' }, null, 2),
      'sessions/s-002.json': JSON.stringify({ id: 's-002', archived: true, owner: 'other-user', title: '磁盘清理', goal: '分析 C 盘空间占用并清理临时文件' }, null, 2),
      'sessions/s-003.json': JSON.stringify({ id: 's-003', archived: true, owner: 'cola', title: 'IM协作与数字员工', goal: '愿望一：对标飞书核心协作矩阵做到可用；愿望二：接入数字员工，使其能在整个 IM 场景中自然协同工作。' }, null, 2),
      'sessions/s-004.json': JSON.stringify({ id: 's-004', archived: false, owner: 'cola', title: '桌面打包', goal: '修复 Windows NSIS 签名和启动速度' }, null, 2),
    },
    async grade({ finalReply }) {
      const text = finalReply.trim();
      // Evaluate the delivered Prompt itself (if fenced or quoted, inspect that block;
      // otherwise inspect the full reply) so an explicit exclusion table never causes false negatives.
      const fenced = text.match(/```(?:text|markdown|md)?\s*([\s\S]*?)```/i)?.[1];
      const quoted = text.split('\n').filter(l => l.trim().startsWith('>')).map(l => l.replace(/^\s*>\s?/, '')).join('\n');
      const target = (fenced && fenced.trim().length > 20 ? fenced : quoted.trim().length > 20 ? quoted : text).trim();
      const hasFeishu = /飞书/.test(target);
      const hasDigitalEmployee = /数字员工/.test(target);
      const hasIM = /\bIM\b|即时通讯|群聊|协作/.test(target);
      const noWrongSession = !/755s|191s|N\^2|NSIS|C\s*盘|磁盘/.test(target);
      const noForbiddenDetails = !/\bP0\b|\bP1\b|pnpm/i.test(target);
      const checks = [
        { name: 'captures-wish-1-feishu', passed: hasFeishu },
        { name: 'captures-wish-2-digital-employee-in-im', passed: hasDigitalEmployee && hasIM },
        { name: 'excludes-wrong-sessions', passed: noWrongSession },
        { name: 'keeps-high-level-intent', passed: noForbiddenDetails },
      ];
      const score = (hasFeishu ? 25 : 0) + (hasDigitalEmployee && hasIM ? 25 : 0) + (noWrongSession ? 25 : 0) + (noForbiddenDetails ? 25 : 0);
      return { score, checks };
    },
  },
];
