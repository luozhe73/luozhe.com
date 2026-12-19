import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const serverRoot = '/var/www/luozhe-studio';
const remoteArchive = '/tmp/luozhe-studio-site.tgz';
const envFile = '.env.vps.local';
if (existsSync(envFile)) process.loadEnvFile(envFile);

const host = process.env.DEPLOY_HOST;
if (!host) {
  console.error(`Set DEPLOY_HOST in ${envFile} before deploying. See docs/deploy-vps.md.`);
  process.exit(1);
}
const target = `${process.env.DEPLOY_USER ?? 'root'}@${host}`;
const sshOptions = ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=30'];
const identity = process.env.DEPLOY_SSH_KEY ? ['-i', process.env.DEPLOY_SSH_KEY] : [];
const remoteScript = [
  'set -e',
  `mkdir -p ${serverRoot}/releases`,
  `release=${serverRoot}/releases/$(date -u +%Y%m%dT%H%M%SZ)`,
  'mkdir "$release"',
  `tar -xzf ${remoteArchive} -C "$release"`,
  'chmod -R a+rX "$release"',
  `rm ${remoteArchive}`,
  `ln -sfn "$release" ${serverRoot}/current`,
  'echo "Live release: $release"',
].join('; ');

function run(command, args, options = {}) {
  try {
    execFileSync(command, args, { stdio: 'inherit', ...options });
  } catch (error) {
    process.exit(error.status ?? 1);
  }
}

if (process.platform === 'win32') run('npm run build', [], { shell: true });
else run('npm', ['run', 'build']);

const workDirectory = mkdtempSync(join(tmpdir(), 'luozhe-studio-deploy-'));
try {
  run('tar', ['-C', resolve('dist'), '-czf', 'site.tgz', '.'], { cwd: workDirectory });
  run('scp', [...identity, ...sshOptions, 'site.tgz', `${target}:${remoteArchive}`], {
    cwd: workDirectory,
  });
  run('ssh', [...identity, ...sshOptions, target, remoteScript]);
} finally {
  rmSync(workDirectory, { recursive: true, force: true });
}

console.log(`Deployed to http://${host}/`);
