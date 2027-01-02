import { CONFIG, getActiveBranch, getGitHubToken } from './config.js?v=20270102b';

const shaCache = new Map();

function encodeUtf8Base64(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function decodeUtf8Base64(b64) {
  const clean = (b64 || '').replace(/\s+/g, '');
  const bin = atob(clean);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder('utf-8').decode(bytes);
}

function apiHeaders() {
  const token = getGitHubToken();
  return {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28'
  };
}

function repoUrl(path = '') {
  const clean = path.replace(/^\/+/, '');
  return `https://api.github.com/repos/${CONFIG.GITHUB_OWNER}/${CONFIG.GITHUB_REPO}/contents/${clean}`;
}

export async function testGitHubConnection() {
  const res = await fetch(
    `https://api.github.com/repos/${CONFIG.GITHUB_OWNER}/${CONFIG.GITHUB_REPO}`,
    { headers: apiHeaders(), cache: 'no-store' }
  );
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const info = await res.json();
  return {
    fullName: info.full_name,
    canPush: Boolean(info.permissions?.push)
  };
}

export async function listRepoRootFiles() {
  const branch = encodeURIComponent(getActiveBranch());
  const res = await fetch(`${repoUrl('')}?ref=${branch}`, {
    headers: apiHeaders(),
    cache: 'no-store'
  });
  if (!res.ok) {
    throw new Error(`فشل جلب قائمة الملفات (HTTP ${res.status})`);
  }
  return res.json();
}

export async function readJsonFile(path) {
  const branch = encodeURIComponent(getActiveBranch());
  const res = await fetch(`${repoUrl(path)}?ref=${branch}`, {
    headers: apiHeaders(),
    cache: 'no-store'
  });
  if (!res.ok) {
    throw new Error(`تعذر قراءة ${path} (HTTP ${res.status})`);
  }
  const meta = await res.json();
  shaCache.set(path, meta.sha);
  const text = decodeUtf8Base64(meta.content);
  return JSON.parse(text);
}

export async function saveJsonFile(path, dataObj, commitMessage) {
  const branch = getActiveBranch();
  const formatted = JSON.stringify(dataObj, null, 2) + '\n';
  const encoded = encodeUtf8Base64(formatted);

  const attemptPut = async (sha) => {
    const body = {
      message: commitMessage || `Update ${path} from Alammna+ dashboard`,
      content: encoded,
      branch
    };
    if (sha) body.sha = sha;

    return fetch(repoUrl(path), {
      method: 'PUT',
      headers: {
        ...apiHeaders(),
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    });
  };

  let sha = shaCache.get(path);
  let res = await attemptPut(sha);

  // Refresh SHA automatically if stale (409 conflict)
  if (res.status === 409 || res.status === 422) {
    const check = await fetch(`${repoUrl(path)}?ref=${encodeURIComponent(branch)}`, {
      headers: apiHeaders(),
      cache: 'no-store'
    });
    if (check.ok) {
      const meta = await check.json();
      sha = meta.sha;
      res = await attemptPut(sha);
    }
  }

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.message || `فشل حفظ ${path} (HTTP ${res.status})`);
  }

  const out = await res.json();
  if (out.content?.sha) {
    shaCache.set(path, out.content.sha);
  }
  return out;
}
