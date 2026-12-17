import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const isDryRun = process.argv.includes('--dry-run');

const childEnv = {
  ...process.env,
  WRANGLER_HIDE_BANNER: 'true',
  WRANGLER_SEND_METRICS: 'false',
};

function runOrExit(cmd, args) {
  const result = spawnSync(cmd, args, {
    cwd: repo,
    env: childEnv,
    stdio: 'inherit',
    encoding: 'utf8',
    shell: process.platform === 'win32',
  });
  if (result.error) {
    console.error(`Failed to run ${cmd} ${args.join(' ')}:`, result.error.message);
    process.exit(1);
  }
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

function hasLocalWranglerOAuth() {
  const home = process.env.HOME || os.homedir();
  const xdgConfig = process.env.XDG_CONFIG_HOME || path.join(home, '.config');
  const candidates = [
    path.join(xdgConfig, '.wrangler', 'config', 'default.toml'),
    path.join(home, '.wrangler', 'config', 'default.toml'),
    path.join(home, 'Library', 'Preferences', '.wrangler', 'config', 'default.toml'),
  ];
  return candidates.some((file) => existsSync(file));
}

runOrExit('npm', ['run', 'build']);
runOrExit('npm', ['run', 'prepare:assets']);

if (isDryRun) {
  runOrExit('npx', ['--no-install', 'wrangler', 'deploy', '--dry-run']);
  process.exit(0);
}

const hasApiToken = Boolean(childEnv.CLOUDFLARE_API_TOKEN && childEnv.CLOUDFLARE_API_TOKEN.trim());

if (!hasApiToken && !hasLocalWranglerOAuth()) {
  console.error(
    [
      '',
      'ERROR: Cloudflare authentication is not configured for this environment.',
      '',
      'Wrangler requires CLOUDFLARE_API_TOKEN as an Environment variable (not a proxy-only Network secret,',
      'because Wrangler checks process.env.CLOUDFLARE_API_TOKEN before making HTTP requests).',
      '',
      'To deploy directly from Antigravity Cloud / Remote Agents:',
      '  1. Create a Cloudflare API Token with "Account -> Workers Scripts -> Edit" on account e0e386d33a9be41c52eef1f4aedf6567.',
      '  2. In Antigravity, open Project Settings -> Environment -> Environment variables (or run /credentials in agy --remote-agent).',
      '  3. Add CLOUDFLARE_API_TOKEN=<your-token> and re-run "npm run deploy".',
      '',
    ].join('\n'),
  );
  process.exit(1);
}

runOrExit('npx', ['--no-install', 'wrangler', 'deploy']);
