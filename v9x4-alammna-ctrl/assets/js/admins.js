import { CONFIG, sha256Hex } from './config.js?v=20270102b';
import { readJsonFile, saveJsonFile } from './github-api.js?v=20270102b';

export const ADMINS_FILE_PATH = 'v9x4-alammna-ctrl/data/admins.json';
const ADMINS_STORAGE_KEY = 'alammna_active_admin_session';

export const PERMISSION_DEFS = [
  { key: 'stats', label: 'قسم الإحصائيات والرسوم' },
  { key: 'ads', label: 'قسم الإعلانات' },
  { key: 'ads_toggle', label: 'تشغيل / إيقاف الإعلانات' },
  { key: 'ads_advanced', label: 'إعدادات الشبكات والبنرات' },
  { key: 'xtream', label: 'قسم الإكستريمات' },
  { key: 'xtream_edit', label: 'تعديل الإكستريمات' },
  { key: 'xtream_add', label: 'إضافة إكستريم جديد' },
  { key: 'playlists_edit', label: 'إدارة الباقات (playlists)' },
  { key: 'control', label: 'قسم التحكم والصيانة' },
  { key: 'control_killswitch', label: 'غلق / تشغيل التطبيق' },
  { key: 'control_maintenance', label: 'وضع الصيانة' },
  { key: 'control_demo', label: 'الوضع التجريبي (Demo)' },
  { key: 'control_update', label: 'إرسال تحديث التطبيق' },
  { key: 'extras', label: 'قسم المزيد والإضافات' },
  { key: 'extras_telegram', label: 'نافذة التيليجرام' },
  { key: 'extras_promo', label: 'البانر الترويجي' },
  { key: 'extras_codes', label: 'أكواد التفعيل' },
  { key: 'extras_vip', label: 'قنوات VIP' },
  { key: 'extras_dns', label: 'سيرفرات DNS' },
  { key: 'settings', label: 'إعدادات مفتاح GitHub' }
];

export function defaultPermissions(value = true) {
  const perms = {};
  PERMISSION_DEFS.forEach((p) => {
    perms[p.key] = value;
  });
  return perms;
}

function xorEncode(str) {
  const bytes = new TextEncoder().encode(str);
  const out = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) {
    out[i] = bytes[i] ^ 0x3b;
  }
  let bin = '';
  for (let i = 0; i < out.length; i++) bin += String.fromCharCode(out[i]);
  return btoa(bin);
}

function xorDecode(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i) ^ 0x3b;
  }
  return new TextDecoder('utf-8').decode(bytes);
}

export async function fetchAdminsList() {
  try {
    const raw = await readJsonFile(ADMINS_FILE_PATH);
    if (raw && typeof raw.payload === 'string') {
      const parsed = JSON.parse(xorDecode(raw.payload));
      return Array.isArray(parsed.admins) ? parsed.admins : [];
    }
    return Array.isArray(raw?.admins) ? raw.admins : [];
  } catch {
    return [];
  }
}

export async function saveAdminsList(admins) {
  const payload = xorEncode(JSON.stringify({ admins, updatedAt: Date.now() }));
  await saveJsonFile(
    ADMINS_FILE_PATH,
    { version: 1, payload },
    'Update admin permissions vault'
  );
}

export async function authenticateAdmin(inputCode) {
  const clean = (inputCode || '').trim();
  if (!clean) return { ok: false };

  const hash = await sha256Hex(clean);
  if (hash === CONFIG.VAULT_CODE_HASH) {
    return {
      ok: true,
      session: {
        id: 'super',
        name: 'المشرف الأساسي',
        isSuper: true,
        restricted: false,
        restrictionMessage: '',
        permissions: defaultPermissions(true)
      }
    };
  }

  const admins = await fetchAdminsList();
  const match = admins.find((a) => a.codeHash === hash || a.code === clean);
  if (!match) return { ok: false };

  return {
    ok: true,
    session: {
      id: match.id,
      name: match.name,
      isSuper: false,
      restricted: Boolean(match.restricted),
      restrictionMessage: match.restrictionMessage || 'تم تقييد حسابك من قبل المشرف الأساسي.',
      permissions: { ...defaultPermissions(false), ...(match.permissions || {}) }
    }
  };
}

export function getSavedAdminSession() {
  const raw =
    sessionStorage.getItem(ADMINS_STORAGE_KEY) ||
    localStorage.getItem(ADMINS_STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function saveAdminSession(session, remember) {
  const raw = JSON.stringify(session);
  sessionStorage.setItem(ADMINS_STORAGE_KEY, raw);
  if (remember) localStorage.setItem(ADMINS_STORAGE_KEY, raw);
  else localStorage.removeItem(ADMINS_STORAGE_KEY);
}

export function clearAdminSession() {
  sessionStorage.removeItem(ADMINS_STORAGE_KEY);
  localStorage.removeItem(ADMINS_STORAGE_KEY);
}

export async function refreshSubAdminSession(currentSession) {
  if (!currentSession || currentSession.isSuper) return { status: 'ok', session: currentSession };
  const admins = await fetchAdminsList();
  const found = admins.find((a) => a.id === currentSession.id);
  if (!found) {
    return { status: 'deleted' };
  }
  const updated = {
    id: found.id,
    name: found.name,
    isSuper: false,
    restricted: Boolean(found.restricted),
    restrictionMessage: found.restrictionMessage || 'تم تقييد حسابك من قبل المشرف الأساسي.',
    permissions: { ...defaultPermissions(false), ...(found.permissions || {}) }
  };
  return { status: updated.restricted ? 'restricted' : 'ok', session: updated };
}
