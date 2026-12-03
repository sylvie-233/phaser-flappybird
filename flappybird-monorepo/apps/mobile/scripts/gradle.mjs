#!/usr/bin/env node
/**
 * 跨平台调用 Android Gradle Wrapper：
 * - Windows 使用 gradlew.bat（经 shell 解析）
 * - macOS / Linux 使用 ./gradlew
 *
 * 用法：node scripts/gradle.mjs assembleDebug
 * 之所以不在 package.json 里直接写 `cd android && gradlew ...`，
 * 是因为同一条命令无法同时兼容 Windows 与 Unix 的 wrapper 名称。
 */
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const androidDir = fileURLToPath(new URL('../android/', import.meta.url));
const isWindows = process.platform === 'win32';
const command = isWindows ? 'gradlew.bat' : './gradlew';
const args = process.argv.slice(2);

if (args.length === 0) {
  console.error('用法：node scripts/gradle.mjs <gradle 任务>，例如 assembleDebug / assembleRelease');
  process.exit(1);
}

const result = spawnSync(command, args, {
  cwd: androidDir,
  stdio: 'inherit',
  shell: isWindows,
});

process.exit(result.status ?? 1);
