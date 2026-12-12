import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('the packed marketplace plugin can sync and serve a project without an npm install', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'graph plugin '));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const root = join(dir, 'package');
  const cwd = join(dir, 'project');
  mkdirSync(cwd);
  const archive = execFileSync('npm', ['pack', '--silent', '--ignore-scripts', '--pack-destination', dir],
    { cwd: join(__dirname, '..'), encoding: 'utf8' }).trim();
  execFileSync('tar', ['-xzf', join(dir, archive)], { cwd: dir });
  const json = (file: string) => JSON.parse(readFileSync(join(root, file), 'utf8'));
  assert.equal(json('plugin.json').name, 'gsd-graph');
  assert.ok(existsSync(join(root, 'skills/gsd-graph/SKILL.md')));
  const store = join(cwd, '.gsd-graph');
  const command = json('hooks/hooks.json').hooks.SessionStart[0].hooks[0].command;
  const script = /^node "\$\{PLUGIN_ROOT\}\/(.+)"$/.exec(command)?.[1];
  assert.ok(script);
  const sync = () => execFileSync(process.execPath, [join(root, script)], { cwd });
  sync();
  assert.ok(!existsSync(store));
  mkdirSync(store);
  const config = (auto_update: boolean) => writeFileSync(join(store, 'config.json'),
    JSON.stringify({ enabled: true, auto_update, corpus: ['README.md'] }));
  writeFileSync(join(cwd, 'README.md'), '# Test\n\nGraph uses [[Marketplace Demo]].\n');
  config(false);
  sync();
  assert.ok(!existsSync(join(store, 'graph.v1.json')));
  config(true);
  sync();
  assert.ok(existsSync(join(store, 'graph.v1.json')));
  const server = json('mcp.json').mcpServers['gsd-graph'];
  const args = server.args.map((arg: string) => arg.replace('${PLUGIN_ROOT}', root));
  const requests = [
    { id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {},
      clientInfo: { name: 'graph-test', version: '1' } } },
    { method: 'notifications/initialized' },
    { id: 2, method: 'tools/call', params: { name: 'graph_query', arguments: { term: 'Marketplace Demo', dir: store } } },
  ];
  const output = execFileSync(server.command, args, { cwd: root, encoding: 'utf8',
    input: requests.map((r) => JSON.stringify({ jsonrpc: '2.0', ...r })).join('\n') + '\n', timeout: 15000 });
  const reply = output.trim().split('\n').map((line) => JSON.parse(line)).find((r) => r.id === 2);
  assert.match(reply.result.content[0].text, /README\.md/);
});
