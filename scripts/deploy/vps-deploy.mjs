import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const serverRoot = '/var/www/luozhe-studio';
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

function run(command, args, options = {}) {
  try {
    execFileSync(command, args, { stdio: 'inherit', ...options });
  } catch (error) {
    process.exit(error.status ?? 1);
  }
}

function releaseScript(fillRelease) {
  return [
    `mkdir -p ${serverRoot}/releases`,
    `release=${serverRoot}/releases/$(date -u +%Y%m%dT%H%M%SZ)`,
    'mkdir "$release"',
    ...fillRelease,
    'chmod -R a+rX "$release"',
    `ln -sfn "$release" ${serverRoot}/current`,
    'echo "Live release: $release"',
    '# Keep the live release and the one before it for rollbacks.',
    `cd ${serverRoot}/releases`,
    'current=$(basename "$(readlink ../current)")',
    'for old in $(ls -1 | sort | head -n -2); do',
    '  [ "$old" = "$current" ] || rm -rf -- "$old"',
    'done',
  ].join('\n');
}

function uploadDist() {
  const remoteArchive = '/tmp/luozhe-studio-site.tgz';
  const remoteScript = [
    'set -eu',
    releaseScript([`tar -xzf ${remoteArchive} -C "$release"`, `rm ${remoteArchive}`]),
  ].join('\n');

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
}

function buildOnServer() {
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
  if (git('status', '--porcelain')) {
    console.error('Commit and push local changes before deploying from GitHub.');
    process.exit(1);
  }
  const remoteScript = [
    'set -eu',
    'repository=$1',
    'commit=$2',
    `source=${serverRoot}/source`,
    'if [ ! -d "$source/.git" ]; then git clone --quiet --no-checkout "$repository" "$source"; fi',
    'cd "$source"',
    'git fetch --quiet origin',
    'if ! git cat-file -e "$commit^{commit}" 2>/dev/null; then',
    '  echo "Commit $commit is not on GitHub yet. Push it first." >&2',
    '  exit 1',
    'fi',
    'git checkout --quiet --detach "$commit"',
    '# Reuse node_modules when the lockfile is unchanged.',
    'if [ "$(sha256sum package-lock.json)" != "$(cat .package-lock.sha256 2>/dev/null)" ]; then',
    '  npm ci',
    '  sha256sum package-lock.json > .package-lock.sha256',
    'fi',
    'npm run build',
    releaseScript(['cp -a dist/. "$release/"']),
  ].join('\n');
  run(
    'ssh',
    [
      ...identity,
      ...sshOptions,
      target,
      'bash -s',
      '--',
      git('remote', 'get-url', 'origin'),
      git('rev-parse', 'HEAD'),
    ],
    { stdio: ['pipe', 'inherit', 'inherit'], input: remoteScript },
  );
}

if (process.argv.includes('--remote')) buildOnServer();
else uploadDist();

console.log(`Deployed to http://${host}/`);
