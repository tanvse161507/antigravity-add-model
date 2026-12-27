#!/usr/bin/env node
/**
 * Windows 1-Click Doctor & optional Repatch helper (read-only by default).
 * Detects Standalone Antigravity & Antigravity IDE installs, inspects app.asar
 * patch state, probes the optional Gemini Web 0-Token Bridge (127.0.0.1:8781),
 * and only runs deploy.mjs when `--repatch` is explicitly provided.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { diagnose } from './doctor.mjs';
import { preflight } from './deploy.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HEADER_LIMIT = 64 * 1024 * 1024;

/** Read app.asar JSON header without mutating files or relying on Electron's asar fs. */
export function archiveContainsModelPatch(archivePath) {
  let fd;
  try {
    fd = fs.openSync(archivePath, 'r');
    const prefix = Buffer.alloc(16);
    if (fs.readSync(fd, prefix, 0, 16, 0) !== 16) return false;
    const headerLen = prefix.readUInt32LE(12);
    if (headerLen <= 0 || headerLen > HEADER_LIMIT) return false;
    const headerBuf = Buffer.alloc(headerLen);
    if (fs.readSync(fd, headerBuf, 0, headerLen, 16) !== headerLen) return false;
    const parsed = JSON.parse(headerBuf.toString('utf8'));
    return Boolean(parsed?.files?.dist?.files?.modelPatch?.files?.['desktop.js']);
  } catch {
    return false;
  } finally {
    if (fd !== undefined) {
      try {
        fs.closeSync(fd);
      } catch {
        // Ignore close errors
      }
    }
  }
}

export function resolveDefaultWindowsResources(env = process.env) {
  const localAppData = env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
  return {
    standaloneResources: path.join(localAppData, 'Programs', 'antigravity', 'resources'),
    ideResources: path.join(localAppData, 'Programs', 'Antigravity IDE', 'resources'),
  };
}

/**
 * Inspect Windows Antigravity installation and addon services strictly read-only.
 * Status values: 'patched' | 'needs_repatch' | 'not_installed' | 'unsupported'
 */
export async function inspectWindowsEnvironment(options = {}) {
  const defaults = resolveDefaultWindowsResources(options.env);
  const dist = options.dist || path.join(ROOT, 'dist');
  const standaloneResources = options.standaloneResources || defaults.standaloneResources;
  const ideResources = options.ideResources || defaults.ideResources;
  const geminiWebUrl = options.geminiWebUrl ?? 'http://127.0.0.1:8781';

  const report = await diagnose({
    dist,
    models: options.models,
    proxyUrl: options.proxyUrl,
    gatewayUrl: options.gatewayUrl,
    geminiWebUrl,
  });

  const archivePath = path.join(standaloneResources, 'app.asar');
  let standalone = {
    status: 'not_installed',
    resources: standaloneResources,
    patched: false,
    version: null,
    message: 'Standalone Antigravity app.asar not found.',
  };

  if (fs.existsSync(archivePath)) {
    const patched = archiveContainsModelPatch(archivePath);
    try {
      const info = preflight({ resources: standaloneResources, dist });
      standalone = {
        status: patched ? 'patched' : 'needs_repatch',
        resources: standaloneResources,
        patched,
        version: info.version || null,
        message: patched
          ? 'Standalone Antigravity is patched and ready.'
          : 'Patch missing (likely removed by an Antigravity auto-update). Run `npm run win:repatch`.',
      };
    } catch (error) {
      standalone = {
        status: patched ? 'patched' : 'unsupported',
        resources: standaloneResources,
        patched,
        version: null,
        message: error instanceof Error ? error.message : String(error),
      };
    }
  }

  const ideInstalled = fs.existsSync(path.join(ideResources, 'app', 'package.json'));
  return {
    healthy: report.healthy && standalone.status !== 'unsupported',
    standalone,
    ide: {
      installed: ideInstalled,
      resources: ideResources,
    },
    checks: report.checks,
  };
}

function formatReport(result) {
  const lines = [
    '=== Antigravity Add-Model — Windows Doctor (v2.3.0) ===',
    `[STANDALONE] ${result.standalone.status.toUpperCase()}: ${result.standalone.message}`,
    `             Path: ${result.standalone.resources}`,
    `[IDE]        ${result.ide.installed ? 'DETECTED' : 'NOT_FOUND'}: ${result.ide.resources}`,
    '--- Service & Config Checks ---',
    ...result.checks.map((c) => `[${c.status.toUpperCase()}] ${c.name}: ${c.message}`),
  ];
  if (result.standalone.status === 'needs_repatch') {
    lines.push(
      '',
      'Gợi ý / Tip: Đóng hoàn toàn Antigravity rồi chạy `npm run win:repatch` (hoặc `windows-doctor.cmd --repatch`) để vá lại.',
    );
  }
  return lines.join('\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = process.argv.slice(2);
  let jsonOutput = false;
  let repatch = false;
  const options = {};
  try {
    for (let i = 0; i < args.length; i++) {
      const arg = args[i];
      if (arg === '--json') jsonOutput = true;
      else if (arg === '--repatch') repatch = true;
      else if (arg === '--resources' && args[i + 1]) options.standaloneResources = args[++i];
      else if (arg === '--gemini-web-url' && args[i + 1]) options.geminiWebUrl = args[++i];
      else throw new Error('Usage: node scripts/windows-doctor.mjs [--json] [--repatch] [--resources PATH] [--gemini-web-url URL]');
    }
    const result = await inspectWindowsEnvironment(options);
    console.log(jsonOutput ? JSON.stringify(result, null, 2) : formatReport(result));
    if (repatch) {
      if (result.standalone.status === 'not_installed') {
        throw new Error('Cannot repatch: Standalone Antigravity installation not found.');
      }
      if (result.standalone.status === 'unsupported') {
        throw new Error(`Cannot repatch unsupported installation: ${result.standalone.message}`);
      }
      const deployScript = path.join(ROOT, 'scripts', 'deploy.mjs');
      const deployArgs = [deployScript, '--resources', result.standalone.resources];
      execFileSync(process.execPath, deployArgs, { stdio: 'inherit' });
    }
    process.exitCode = result.healthy ? 0 : 1;
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
