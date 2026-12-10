#!/usr/bin/env node
/**
 * One-command Android release pipeline.
 *
 *   npm run android:sync     -> web build + `cap sync android` only
 *   npm run android:apk      -> ... + signed release APK
 *   npm run android:aab      -> ... + signed release AAB (Play Store)
 *   npm run android:release  -> ... + both APK and AAB
 *
 * Signing is read from android/keystore.properties (gitignored).
 */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const androidDir = path.join(root, 'android');
const isWindows = process.platform === 'win32';
const gradlew = isWindows ? 'gradlew.bat' : './gradlew';

const MODES = {
  sync: [],
  apk: [':app:assembleRelease'],
  aab: [':app:bundleRelease'],
  all: [':app:assembleRelease', ':app:bundleRelease'],
};

const mode = process.argv[2] ?? 'all';
if (!(mode in MODES)) {
  console.error(`Unknown mode "${mode}". Use one of: ${Object.keys(MODES).join(', ')}`);
  process.exit(1);
}

// Android Studio bundles a JDK; use it when JAVA_HOME is not configured globally.
if (!process.env.JAVA_HOME) {
  const candidates = isWindows
    ? ['C:\\Program Files\\Android\\Android Studio\\jbr']
    : ['/Applications/Android Studio.app/Contents/jbr/Contents/Home'];
  const jdk = candidates.find((p) => existsSync(path.join(p, 'bin', isWindows ? 'java.exe' : 'java')));
  if (jdk) {
    process.env.JAVA_HOME = jdk;
    console.log(`JAVA_HOME not set; using ${jdk}`);
  }
}

function quote(value) {
  return /[\s"]/.test(value) ? `"${value.replace(/"/g, '\\"')}"` : value;
}

function run(command, args, cwd) {
  console.log(`\n> ${command} ${args.join(' ')}\n  cwd: ${cwd}`);
  // Windows resolves npm/gradlew through cmd.exe; run the command line explicitly so Node's
  // shell:true + args deprecation (DEP0190) is avoided.
  const result = isWindows
    ? spawnSync(process.env.ComSpec ?? 'cmd.exe', ['/d', '/s', '/c', [command, ...args].map(quote).join(' ')], {
        cwd,
        stdio: 'inherit',
      })
    : spawnSync(command, args, { cwd, stdio: 'inherit' });
  if (result.error) {
    console.error(result.error.message);
    process.exit(1);
  }
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

const npm = isWindows ? 'npm.cmd' : 'npm';
const npx = isWindows ? 'npx.cmd' : 'npx';

// 1. Build the web app and copy it into the Android project.
run(npm, ['run', 'build'], root);
run(npx, ['cap', 'sync', 'android'], root);

// 2. Build the native release artifacts.
if (MODES[mode].length > 0) {
  if (!existsSync(path.join(androidDir, 'keystore.properties'))) {
    console.warn('\n[warning] android/keystore.properties not found - the release will be UNSIGNED.');
  }
  run(gradlew, [...MODES[mode], '--console=plain'], androidDir);
}

if (mode !== 'sync') {
  console.log('\nOutputs:');
  if (mode !== 'aab') {
    console.log(`  APK: ${path.join(androidDir, 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk')}`);
  }
  if (mode !== 'apk') {
    console.log(`  AAB: ${path.join(androidDir, 'app', 'build', 'outputs', 'bundle', 'release', 'app-release.aab')}`);
  }
}
