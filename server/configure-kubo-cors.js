// Kubo blocks cross-origin RPC by default. Only needed for direct :5001 access.
import { spawn } from 'node:child_process';
import { access } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

const DEFAULT_REPO = './.ipfs';

function resolveRepoPath(repo) {
  return repo.startsWith('/') ? repo : join(process.cwd(), repo);
}

const CORS_SETTINGS = [
  ['API.HTTPHeaders.Access-Control-Allow-Origin', '["*"]'],
  ['API.HTTPHeaders.Access-Control-Allow-Methods', '["GET", "POST", "PUT", "DELETE"]'],
  ['API.HTTPHeaders.Access-Control-Allow-Headers', '["Authorization", "Content-Type"]'],
  ['API.HTTPHeaders.Access-Control-Expose-Headers', '["Location"]'],
];

function runIpfsConfig(repo, args) {
  return new Promise((resolve, reject) => {
    const child = spawn('ipfs', args, {
      env: { ...process.env, IPFS_PATH: repo },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let stderr = '';
    child.stderr?.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    child.once('error', reject);
    child.once('exit', (code) => {
      if (code === 0) {
        resolve();
        return;
      }
      reject(new Error(`ipfs ${args.join(' ')} failed: ${stderr.trim()}`));
    });
  });
}

async function repoExists(repo) {
  try {
    await access(join(repo, 'config'));
    return true;
  } catch {
    return false;
  }
}

export async function configureKuboCors(repoPath = DEFAULT_REPO) {
  const candidates = [
    repoPath ? resolveRepoPath(repoPath) : null,
    resolveRepoPath(DEFAULT_REPO),
    join(homedir(), '.ipfs'),
  ].filter(Boolean);

  const tried = new Set();
  const configured = [];

  for (const repo of candidates) {
    if (tried.has(repo)) {
      continue;
    }
    tried.add(repo);

    if (!(await repoExists(repo))) {
      continue;
    }

    for (const [key, value] of CORS_SETTINGS) {
      await runIpfsConfig(repo, ['config', '--json', key, value]);
    }

    configured.push(repo);
  }

  return configured.length > 0 ? configured : false;
}
