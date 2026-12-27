import { afterEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { AddressInfo } from 'node:net';
import { getProvider } from '../providers';
import { validateCustomModel } from '../schemaValidator';
import { archiveContainsModelPatch, inspectWindowsEnvironment } from '../../scripts/windows-doctor.mjs';

const tempDirs: string[] = [];
const servers: http.Server[] = [];

function makeAsarBytes(headerObj: Record<string, unknown>): Buffer {
  const headerJson = Buffer.from(JSON.stringify(headerObj), 'utf8');
  const headerSize = headerJson.length;
  const prefix = Buffer.alloc(16);
  prefix.writeUInt32LE(4, 0);
  prefix.writeUInt32LE(headerSize + 8, 4);
  prefix.writeUInt32LE(headerSize + 4, 8);
  prefix.writeUInt32LE(headerSize, 12);
  return Buffer.concat([prefix, headerJson]);
}

afterEach(async () => {
  await Promise.all(
    servers.splice(0).map(
      (server) =>
        new Promise<void>((resolve) => {
          server.close(() => resolve());
          server.closeAllConnections();
        }),
    ),
  );
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('Gemini Web 0-Token Bridge provider preset', () => {
  it('registers keyless gemini-web preset pointing at 127.0.0.1:8781', () => {
    const p = getProvider('gemini-web');
    expect(p).toBeDefined();
    expect(p?.defaultUrl).toBe('http://127.0.0.1:8781/v1/chat/completions');
    expect(p?.apiFormat).toBe('openai');
    expect(p?.keyRequired).toBe(false);

    const validation = validateCustomModel({
      name: 'models/gemini-web-auto',
      provider: 'gemini-web',
      externalModelName: 'gemini-web-auto',
      apiUrl: 'http://127.0.0.1:8781/v1/chat/completions',
      apiFormat: 'openai',
      apiKey: '',
    });
    expect(validation.valid).toBe(true);
  });
});

describe('Windows 1-Click Doctor helper', () => {
  it('detects patched vs unpatched app.asar headers without modifying files', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-win-doctor-'));
    tempDirs.push(dir);
    const patchedFile = path.join(dir, 'patched.asar');
    const pristineFile = path.join(dir, 'pristine.asar');

    fs.writeFileSync(
      patchedFile,
      makeAsarBytes({
        files: { dist: { files: { modelPatch: { files: { 'desktop.js': { size: 1, offset: '0' } } } } } },
      }),
    );
    fs.writeFileSync(pristineFile, makeAsarBytes({ files: { dist: { files: { 'main.js': { size: 1, offset: '0' } } } } }));

    expect(archiveContainsModelPatch(patchedFile)).toBe(true);
    expect(archiveContainsModelPatch(pristineFile)).toBe(false);
  });

  it('probes optional gemini-web-bridge health and reports missing installations safely', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-win-doctor-'));
    tempDirs.push(dir);
    const server = http.createServer((_req, res) => {
      res.setHeader('Content-Type', 'application/json');
      res.end('{"ok":true,"service":"gemini-web-openai-bridge"}');
    });
    servers.push(server);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

    const report = await inspectWindowsEnvironment({
      standaloneResources: path.join(dir, 'absent-standalone'),
      ideResources: path.join(dir, 'absent-ide'),
      models: path.join(dir, 'absent-models.json'),
      proxyUrl: url,
      gatewayUrl: url,
      geminiWebUrl: url,
    });

    expect(report.healthy).toBe(true);
    expect(report.standalone.status).toBe('not_installed');
    expect(report.ide.installed).toBe(false);
    expect(report.checks).toContainEqual(expect.objectContaining({ name: 'gemini-web-bridge', status: 'ok' }));
  });
});
