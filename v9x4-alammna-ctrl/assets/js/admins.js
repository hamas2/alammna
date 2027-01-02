import { CONFIG, sha256Hex } from './config.js?v=20270102d';
import { readJsonFile, saveJsonFile } from './github-api.js?v=20270102d';

export const ADMINS_FILE_PATH = 'v9x4-alammna-ctrl/data/admins.json';
export const DEVICES_FILE_PATH = 'v9x4-alammna-ctrl/data/admin_devices.json';
const ADMINS_STORAGE_KEY = 'alammna_active_admin_session';
const DEVICE_ID_STORAGE_KEY = 'alammna_device_fp_id';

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

export function getOrCreateDeviceId() {
  let id = '';
  try {
    id = localStorage.getItem(DEVICE_ID_STORAGE_KEY) || '';
  } catch {}
  if (!id) {
    id = sessionStorage.getItem(DEVICE_ID_STORAGE_KEY) || '';
  }
  if (!id) {
    id = 'dev_' + Math.random().toString(36).slice(2, 10) + '_' + Date.now().toString(36);
    try { localStorage.setItem(DEVICE_ID_STORAGE_KEY, id); } catch {}
    sessionStorage.setItem(DEVICE_ID_STORAGE_KEY, id);
  }
  return id;
}

function detectBrowserAndOS() {
  const ua = navigator.userAgent || '';
  let os = 'غير معروف';
  if (/Android/i.test(ua)) os = 'Android';
  else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Mac OS X/i.test(ua)) os = 'macOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  let browser = 'متصفح آخر';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/OPR\//i.test(ua)) browser = 'Opera';
  else if (/Chrome\//i.test(ua)) browser = 'Chrome';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Safari\//i.test(ua)) browser = 'Safari';

  return { os, browser };
}

async function detectIncognito() {
  try {
    if (navigator.storage && navigator.storage.estimate) {
      const { quota } = await navigator.storage.estimate();
      // Private/Incognito tabs typically report a much smaller temporary quota (< 120MB)
      if (quota && quota < 120 * 1024 * 1024) return true;
    }
  } catch {}
  return false;
}

async function fetchPublicIp() {
  try {
    const res = await fetch('https://api.ipify.org?format=json', { cache: 'no-store' });
    if (res.ok) {
      const d = await res.json();
      return d.ip || '';
    }
  } catch {}
  return '';
}

export async function collectDeviceInfo() {
  const deviceId = getOrCreateDeviceId();
  const { os, browser } = detectBrowserAndOS();
  const [isIncognito, ip] = await Promise.all([detectIncognito(), fetchPublicIp()]);
  return {
    deviceId,
    os,
    browser,
    isIncognito,
    ip: ip || 'غير متاح',
    screen: `${window.screen?.width || 0}x${window.screen?.height || 0}`,
    lang: navigator.language || 'ar',
    tz: Intl.DateTimeFormat().resolvedOptions().timeZone || ''
  };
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
  await saveJsonFile(ADMINS_FILE_PATH, { version: 1, payload }, 'Update admin permissions vault');
}

export async function fetchAdminDevices() {
  try {
    const raw = await readJsonFile(DEVICES_FILE_PATH);
    if (raw && typeof raw.payload === 'string') {
      const parsed = JSON.parse(xorDecode(raw.payload));
      return Array.isArray(parsed.devices) ? parsed.devices : [];
    }
    return Array.isArray(raw?.devices) ? raw.devices : [];
  } catch {
    return [];
  }
}

export async function saveAdminDevices(devices) {
  const payload = xorEncode(JSON.stringify({ devices, updatedAt: Date.now() }));
  await saveJsonFile(DEVICES_FILE_PATH, { version: 1, payload }, 'Update admin devices tracker');
}

export async function registerDeviceSession(session) {
  if (!session) return { blocked: false };
  const info = await collectDeviceInfo();
  const devices = await fetchAdminDevices();
  const now = Date.now();
  const existingIdx = devices.findIndex(
    (d) => d.deviceId === info.deviceId && d.adminId === session.id
  );

  if (existingIdx !== -1) {
    const existing = devices[existingIdx];
    if (existing.blocked && !session.isSuper) {
      return {
        blocked: true,
        blockMessage: existing.blockMessage || 'تم حظر هذا الجهاز من الوصول للوحة التحكم.'
      };
    }
    devices[existingIdx] = {
      ...existing,
      ...info,
      adminId: session.id,
      adminName: session.name,
      isSuper: Boolean(session.isSuper),
      lastSeen: now
    };
  } else {
    devices.unshift({
      ...info,
      adminId: session.id,
      adminName: session.name,
      isSuper: Boolean(session.isSuper),
      firstSeen: now,
      lastSeen: now,
      blocked: false,
      blockMessage: ''
    });
  }

  // Keep latest 100 device records
  await saveAdminDevices(devices.slice(0, 100)).catch(() => {});
  return { blocked: false };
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
  const deviceId = getOrCreateDeviceId();
  const [admins, devices] = await Promise.all([fetchAdminsList(), fetchAdminDevices()]);

  const found = admins.find((a) => a.id === currentSession.id);
  if (!found) return { status: 'deleted' };

  const dev = devices.find((d) => d.deviceId === deviceId && d.adminId === currentSession.id);
  if (dev && dev.blocked) {
    return {
      status: 'restricted',
      session: {
        ...currentSession,
        restricted: true,
        restrictionMessage: dev.blockMessage || 'تم حظر هذا الجهاز من قبل المشرف الأساسي.'
      }
    };
  }
  if (!dev) {
    // Device was kicked/deleted by Super Admin
    return { status: 'kicked' };
  }

  // Update lastSeen heartbeat silently
  dev.lastSeen = Date.now();
  saveAdminDevices(devices).catch(() => {});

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
