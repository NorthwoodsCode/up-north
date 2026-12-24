// Ported from OLD .github/scripts/push-checks.mjs: waits for the in-flight push run of the same commit before a publish continues.
import {appendFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';

// A manual release may share an overlapping push check. Older results and
// pull-request merge commits are never substituted for this release.
export async function checkSource({repo, branch, sha, read, wait = sleep, workflow = 'check.yml'}) {
  const actions = '/repos/' + repo + '/actions';
  const query = new URLSearchParams({event: 'push', branch, head_sha: sha});
  const matches = (run) => run.event === 'push' && run.head_sha === sha && run.head_branch === branch &&
    run.head_repository?.full_name === repo;
  let push;
  // The dispatch can become visible a few seconds before its push.
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) {
      await wait(3000);
    }
    const {workflow_runs: runs} = await read(actions + '/workflows/' + workflow + '/runs?' + query);
    push = runs.find((r) => matches(r) && r.status !== 'completed');
    if (push) {
      break;
    }
  }
  if (!push) {
    return 'fresh';
  }
  console.log('Following push checks for ' + sha + ' at ' + push.html_url);
  const id = push.id;
  while (push.status !== 'completed') {
    await wait(10000);
    push = await read(actions + '/runs/' + id);
    if (push.id !== id || !matches(push)) {
      throw new Error('Push run or revision changed while waiting');
    }
  }
  if (push.conclusion !== 'success') {
    throw new Error('Push checks ended with ' + push.conclusion);
  }
  return 'push';
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const {GITHUB_REPOSITORY: repo, GITHUB_REF_NAME: branch, GITHUB_SHA: sha, GITHUB_OUTPUT, GH_TOKEN} = process.env;
  const apiUrl = process.env.GITHUB_API_URL || 'https://api.github.com';
  const workflow = process.env.WORKFLOW_FILE || 'check.yml';
  const read = async (path) => {
    const response = await fetch(apiUrl + path, {
      headers: {Authorization: 'Bearer ' + GH_TOKEN, Accept: 'application/vnd.github+json'},
      signal: AbortSignal.timeout(30000)
    });
    if (!response.ok) {
      throw new Error('GitHub Actions returned HTTP ' + response.status);
    }
    return response.json();
  };
  const source = await checkSource({repo, branch, sha, read, workflow});
  console.log('Check source: ' + source);
  if (GITHUB_OUTPUT) {
    appendFileSync(GITHUB_OUTPUT, 'source=' + source + '\n');
  }
}
