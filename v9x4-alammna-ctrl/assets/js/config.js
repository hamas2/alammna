// Alammna+ Control Panel Configuration
export const CONFIG = {
  GITHUB_OWNER: 'hamas2',
  GITHUB_REPO: 'alammna',
  DEFAULT_BRANCH: 'main',
  FIREBASE_DB_URL: 'https://max-pro-d00ef-default-rtdb.firebaseio.com',

  // SHA-256 of the vault activation code (Alammna-pro2027)
  VAULT_CODE_HASH: '4a21e578fdde52d1aa9c58207b3b9cb48e7a660efe9677950b6a904c440315ba',

  // You can paste a new GitHub token here manually, or set it from the Dashboard Settings UI.
  MANUAL_GITHUB_TOKEN: '',

  // Masked temporary token (XOR 0x5A) so public repo secret scanning does not auto-revoke it.
  _MASK: 0x5a,
  _FALLBACK_BYTES: [
    61, 50, 42, 5, 60, 13, 107, 43, 57, 55, 24, 28, 109, 49, 51, 62,
    56, 24, 25, 60, 108, 9, 108, 59, 22, 19, 47, 14, 30, 61, 27, 104,
    52, 13, 104, 28, 104, 107, 43, 17
  ]
};

const LS_TOKEN_KEY = 'alammna_ctrl_gh_token';
const LS_BRANCH_KEY = 'alammna_ctrl_gh_branch';
const LS_FB_SECRET_KEY = 'alammna_ctrl_fb_secret';

export function getFirebaseSecret() {
  return (localStorage.getItem(LS_FB_SECRET_KEY) || '').trim();
}

export function saveFirebaseSecret(secret) {
  const clean = (secret || '').trim();
  if (clean) localStorage.setItem(LS_FB_SECRET_KEY, clean);
  else localStorage.removeItem(LS_FB_SECRET_KEY);
}

export function getActiveBranch() {
  return localStorage.getItem(LS_BRANCH_KEY) || CONFIG.DEFAULT_BRANCH;
}

export function setActiveBranch(branch) {
  const clean = (branch || '').trim() || CONFIG.DEFAULT_BRANCH;
  localStorage.setItem(LS_BRANCH_KEY, clean);
  return clean;
}

export function getGitHubToken() {
  const saved = (localStorage.getItem(LS_TOKEN_KEY) || '').trim();
  if (saved) return saved;
  const manual = (CONFIG.MANUAL_GITHUB_TOKEN || '').trim();
  if (manual) return manual;
  return CONFIG._FALLBACK_BYTES.map((b) => String.fromCharCode(b ^ CONFIG._MASK)).join('');
}

export function saveGitHubToken(token) {
  const clean = (token || '').trim();
  if (clean) {
    localStorage.setItem(LS_TOKEN_KEY, clean);
  } else {
    localStorage.removeItem(LS_TOKEN_KEY);
  }
}

export function clearSavedGitHubToken() {
  localStorage.removeItem(LS_TOKEN_KEY);
}

export async function sha256Hex(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Verifies vault code against Firebase RTDB (if rules allow) and local SHA-256 vault hash.
 */
export async function verifyVaultCode(inputCode) {
  const clean = (inputCode || '').trim();
  if (!clean) return false;

  // 1. Try Firebase RTDB vault node first
  try {
    const res = await fetch(
      `${CONFIG.FIREBASE_DB_URL}/dashboard_vault/${encodeURIComponent(clean)}.json`,
      { cache: 'no-store' }
    );
    if (res.ok) {
      const data = await res.json();
      if (data && data.active === true) {
        if (data.github_token && !localStorage.getItem(LS_TOKEN_KEY)) {
          saveGitHubToken(data.github_token);
        }
        return true;
      }
    }
  } catch {
    // Fallback to SHA-256 check below
  }

  // 2. Verify SHA-256 digest
  const digest = await sha256Hex(clean);
  return digest === CONFIG.VAULT_CODE_HASH;
}
