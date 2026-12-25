import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createWebHubServer } from '../Scripts/webui/serve_web_hub.mjs';
import { runSuiteConsoleCli } from '../Scripts/cli/suite_console.mjs';

let server;
let baseUrl = '';

beforeAll(async () => {
  server = createWebHubServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

afterAll(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
});

describe('Web Admin Console (/admin/) & Suite TUI', () => {
  it('serves /admin/ with COOP/COEP headers', async () => {
    const res = await fetch(`${baseUrl}/admin/`);
    expect(res.status).toBe(200);
    expect(res.headers.get('cross-origin-opener-policy')).toBe('same-origin');
    expect(res.headers.get('cross-origin-embedder-policy')).toBe('require-corp');
    const html = await res.text();
    expect(html).toContain('ABDSynths Admin Console');
  });

  it('lists and reads recursive .md and .canvas files and blocks traversal', async () => {
    const listRes = await fetch(`${baseUrl}/api/docs`);
    expect(listRes.status).toBe(200);
    const listJson = await listRes.json();
    const paths = (listJson.files || []).map((f) => f.path);
    expect(paths).toContain('00_GRAFO_ARQUITECTURA.canvas');
    expect(paths).toContain('factory/00_SYNTH_FACTORY.canvas');
    expect(paths).toContain('00_MAPA_DOCUMENTACION_OBSIDIAN.md');

    const cvRes = await fetch(`${baseUrl}/api/docs?file=00_GRAFO_ARQUITECTURA.canvas`);
    expect(cvRes.status).toBe(200);
    const cvJson = await cvRes.json();
    expect(cvJson.ext).toBe('canvas');
    expect(JSON.parse(cvJson.content).nodes.length).toBeGreaterThan(5);

    const badRes = await fetch(`${baseUrl}/api/docs?file=../package.json`);
    expect(badRes.status).toBe(404);
  });

  it('supports scope=synths (20 instruments) and TUI --check', async () => {
    const audRes = await fetch(`${baseUrl}/api/audit?scope=synths&minSeverity=high`);
    expect(audRes.status).toBe(200);
    const audJson = await audRes.json();
    expect(audJson.reposScanned).toBe(20);
    expect(audJson.totalFindings).toBe(0);

    const logs = [];
    const code = await runSuiteConsoleCli(['--check'], { log: (m) => logs.push(m), error: (m) => logs.push(m) });
    expect(code).toBe(0);
    expect(logs[0]).toContain('[console] OK');
  }, 20000);

  it('serves real standalone icons (canonical & legacy) and 404 when missing', async () => {
    const r50 = await fetch(`${baseUrl}/icon/ABDRD50`);
    expect(r50.status).toBe(200);
    expect(r50.headers.get('content-type')).toContain('image/png');

    const rNeu = await fetch(`${baseUrl}/icon/ABDNeural`);
    expect(rNeu.status).toBe(200);

    const rLab = await fetch(`${baseUrl}/icon/ABDAudioLab`);
    expect(rLab.status).toBe(200);
    expect(rLab.headers.get('content-type')).toContain('image/png');

    const rNmm = await fetch(`${baseUrl}/icon/ABDNeuModMakr`);
    expect(rNmm.status).toBe(200);
    expect(rNmm.headers.get('content-type')).toContain('image/png');

    const rUnk = await fetch(`${baseUrl}/icon/UnknownRepo`);
    expect(rUnk.status).toBe(404);

    const prevJs = await fetch(`${baseUrl}/admin/icon_preview.js`);
    expect(prevJs.status).toBe(200);
    const hubHtml = await (await fetch(`${baseUrl}/`)).text();
    expect(hubHtml).toContain('data-preview-icon=');
  });
});
