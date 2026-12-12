'use strict';

const { execFileSync } = require('node:child_process');
const { existsSync, readFileSync } = require('node:fs');
const { join } = require('node:path');

// Use the same working directory as the stdio server. Unconfigured projects stay untouched.
const config = join(process.cwd(), '.gsd-graph', 'config.json');
if (existsSync(config)) {
  const { enabled, auto_update } = JSON.parse(readFileSync(config, 'utf8'));
  if (enabled === true && auto_update === true) {
    execFileSync(process.execPath, [join(__dirname, '..', 'bin', 'gsd-graph.js'), 'sync'], {
      stdio: ['ignore', 'ignore', 'inherit'],
    });
  }
}
