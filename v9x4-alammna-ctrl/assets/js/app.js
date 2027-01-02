import {
  clearSavedGitHubToken,
  getActiveBranch,
  getFirebaseSecret,
  getGitHubToken,
  saveFirebaseSecret,
  saveGitHubToken,
  setActiveBranch,
  sha256Hex
} from './config.js?v=20270102d';
import {
  PERMISSION_DEFS,
  authenticateAdmin,
  clearAdminSession,
  defaultPermissions,
  fetchAdminDevices,
  fetchAdminsList,
  getSavedAdminSession,
  refreshSubAdminSession,
  registerDeviceSession,
  saveAdminDevices,
  saveAdminSession,
  saveAdminsList
} from './admins.js?v=20270102d';
import {
  listRepoRootFiles,
  readJsonFile,
  saveJsonFile,
  testGitHubConnection
} from './github-api.js?v=20270102d';
import {
  loadFirebaseStats,
  saveReviewChange,
  setReviewFilters,
  setReviewManagerContext,
  updateDailyChartRange
} from './firebase-stats.js?v=20270102d';

const state = {
  session: null,
  admins: [],
  adminDevices: [],
  ads: null,
  playlists: null,
  update: null,
  control: null,
  appStatus: null,
  maintenance: null,
  telegram: null,
  promo: null,
  codes: null,
  vip: null,
  dns: null,
  xtreamFiles: [],
  xtreamData: new Map(),
  pollTimer: null
};

const TAB_TITLES = {
  stats: ['الإحصائيات والنشاط', 'تحليلات التثبيت والنشاط الحي من Firebase'],
  ads: ['إدارة الإعلانات', 'التحكم بالإعلانات والمزود والبنرات'],
  xtream: ['الإكستريمات والباقات', 'تعديل ملفات al1..alN وإدارة الباقات'],
  control: ['التحكم والصيانة والتحديث', 'غلق التطبيق، الصيانة، الوضع التجريبي، والتحديثات'],
  extras: ['المزيد والإعدادات', 'تيليجرام، بانر ترويجي، أكواد، VIP، DNS، و GitHub'],
  admins: ['إدارة الأدمنية والصلاحيات', 'تخصيص كامل للصلاحيات والتقييد والحذف الفوري']
};

function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => el.remove(), 4000);
}

function setBusy(btn, busy, busyText = 'جاري الحفظ...') {
  if (!btn) return;
  if (busy) {
    btn.dataset.origText = btn.textContent;
    btn.textContent = busyText;
    btn.disabled = true;
  } else {
    btn.textContent = btn.dataset.origText || btn.textContent;
    btn.disabled = false;
  }
}

function hasPerm(permKey) {
  if (!state.session) return false;
  if (state.session.isSuper) return true;
  return Boolean(state.session.permissions?.[permKey]);
}

function applyPermissions() {
  const s = state.session;
  if (!s) return;

  const badge = document.getElementById('admin-role-badge');
  badge.textContent = s.isSuper ? 'المشرف الأساسي' : s.name;
  badge.classList.toggle('super', Boolean(s.isSuper));

  // Super-only elements
  document.querySelectorAll('[data-super-only="true"]').forEach((el) => {
    el.hidden = !s.isSuper;
  });

  // Top-level & sub-permissions
  document.querySelectorAll('[data-perm]').forEach((el) => {
    if (el.classList.contains('tab-panel')) return; // handled by switchTab
    el.hidden = !hasPerm(el.dataset.perm);
  });
  document.querySelectorAll('[data-subperm]').forEach((el) => {
    el.hidden = !hasPerm(el.dataset.subperm);
  });

  // Ensure active tab is allowed
  const activeBtn = document.querySelector('.bnav-item.active');
  const firstAllowed = Array.from(document.querySelectorAll('.bnav-item')).find((b) => !b.hidden);
  if (activeBtn && activeBtn.hidden && firstAllowed) {
    switchTab(firstAllowed.dataset.tab);
  }
}

function showRestrictedScreen(message) {
  document.getElementById('auth-screen').hidden = true;
  document.getElementById('app-shell').hidden = true;
  document.getElementById('restricted-message-box').textContent =
    message || 'تم تقييد حسابك من قبل المشرف الأساسي.';
  document.getElementById('restricted-screen').hidden = false;
}

function logoutAll(reasonMsg = '') {
  if (state.pollTimer) {
    clearInterval(state.pollTimer);
    state.pollTimer = null;
  }
  state.session = null;
  clearAdminSession();
  document.getElementById('app-shell').hidden = true;
  document.getElementById('restricted-screen').hidden = true;
  document.getElementById('auth-screen').hidden = false;
  document.getElementById('vault-code-input').value = '';
  if (reasonMsg) showToast(reasonMsg, 'error');
}

function switchTab(tabId) {
  document.querySelectorAll('.bnav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tabId);
  });
  document.querySelectorAll('.tab-panel').forEach((panel) => {
    const isTarget = panel.id === `tab-${tabId}`;
    const allowed =
      panel.dataset.superOnly === 'true'
        ? Boolean(state.session?.isSuper)
        : !panel.dataset.perm || hasPerm(panel.dataset.perm);
    panel.hidden = !(isTarget && allowed);
  });
  const [title, sub] = TAB_TITLES[tabId] || ['لوحة التحكم', ''];
  document.getElementById('page-title').textContent = title;
  document.getElementById('page-subtitle').textContent = sub;
}

function initSubPills() {
  document.querySelectorAll('.sub-pills').forEach((group) => {
    const buttons = group.querySelectorAll('.sub-pill');
    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        buttons.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const section = group.closest('.tab-panel');
        section.querySelectorAll('.subview-panel').forEach((sv) => {
          sv.hidden = sv.id !== `subview-${btn.dataset.subview}`;
        });
      });
    });
  });
}

async function checkGitHubPill() {
  const pill = document.getElementById('github-status-pill');
  pill.classList.remove('online', 'offline');
  try {
    const info = await testGitHubConnection();
    pill.classList.add('online');
    pill.title = `متصل: ${info.fullName}`;
  } catch (err) {
    pill.classList.add('offline');
    pill.title = `غير متصل (${err.message})`;
  }
}

function updateStatusChips() {
  const setChip = (id, label, isOk, warn = false) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = label;
    el.className = 'status-chip ' + (warn ? 'warn' : isOk ? 'ok' : 'bad');
  };
  if (state.control) setChip('chip-app-control', state.control.enabled ? 'التطبيق: يعمل' : 'التطبيق: مغلق', state.control.enabled);
  if (state.maintenance) setChip('chip-maintenance', state.maintenance.enabled ? 'الصيانة: مفعلة' : 'الصيانة: متوقفة', !state.maintenance.enabled, state.maintenance.enabled);
  if (state.ads) setChip('chip-ads', state.ads.ads_enabled ? 'الإعلانات: مفعلة' : 'الإعلانات: متوقفة', state.ads.ads_enabled, !state.ads.ads_enabled);
  if (state.update?.update) {
    const u = state.update.update;
    setChip('chip-update', u.enabled ? `التحديث: v${u.version}` : 'التحديث: متوقف', true, u.enabled && u.force_update);
  }
}

// ---------- ADMINS MANAGEMENT ----------
function renderAdminsList() {
  const container = document.getElementById('admins-list');
  if (!container) return;
  container.innerHTML = '';

  if (!state.admins.length) {
    container.innerHTML = '<div class="empty-state">لا يوجد أدمنية مضافون بعد.</div>';
    return;
  }

  state.admins.forEach((adm) => {
    const card = document.createElement('article');
    card.className = 'xtream-card';

    const head = document.createElement('div');
    head.className = 'xtream-card-head';
    const title = document.createElement('strong');
    title.textContent = adm.name;
    const status = document.createElement('span');
    status.className = 'xtream-badge';
    status.textContent = adm.restricted ? 'مقيد' : 'نشط';
    if (adm.restricted) status.style.color = '#fca5a5';
    head.append(title, status);

    const devCount = state.adminDevices.filter((d) => d.adminId === adm.id).length;
    const onlineCount = state.adminDevices.filter((d) => d.adminId === adm.id && (Date.now() - (d.lastSeen || 0)) < 90000).length;
    const permCount = Object.values(adm.permissions || {}).filter(Boolean).length;
    const meta = document.createElement('div');
    meta.className = 'panel-desc';
    meta.textContent = `الكود: ${adm.code || '—'} • الصلاحيات: ${permCount}/${PERMISSION_DEFS.length} • الأجهزة: ${devCount} (متصل الآن: ${onlineCount})`;

    const actions = document.createElement('div');
    actions.className = 'btn-group';

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'btn btn-secondary btn-sm';
    editBtn.textContent = 'تخصيص / تقييد';
    editBtn.addEventListener('click', () => openAdminModal(adm));

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn btn-danger btn-sm';
    delBtn.textContent = 'حذف وطرد';
    delBtn.addEventListener('click', async () => {
      state.admins = state.admins.filter((a) => a.id !== adm.id);
      try {
        await saveAdminsList(state.admins);
        renderAdminsList();
        showToast(`تم حذف ${adm.name} وسيتم تسجيل خروجه فوراً`, 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    actions.append(editBtn, delBtn);
    card.append(head, meta, actions);
    container.appendChild(card);
  });
}

function renderAdminDevicesList() {
  const container = document.getElementById('admin-devices-list');
  const summaryEl = document.getElementById('devices-summary-label');
  if (!container) return;
  container.innerHTML = '';

  const devices = state.adminDevices || [];
  const onlineNow = devices.filter((d) => (Date.now() - (d.lastSeen || 0)) < 90000).length;
  const incognitoCount = devices.filter((d) => d.isIncognito).length;
  if (summaryEl) {
    summaryEl.textContent = `إجمالي الأجهزة المسجلة: ${devices.length} • متصل الآن: ${onlineNow} • متصفح مخفي: ${incognitoCount}`;
  }

  if (!devices.length) {
    container.innerHTML = '<div class="empty-state">لا توجد أجهزة مسجلة بعد.</div>';
    return;
  }

  devices.forEach((dev) => {
    const isOnline = (Date.now() - (dev.lastSeen || 0)) < 90000;
    const card = document.createElement('article');
    card.className = 'xtream-card';
    if (dev.blocked) card.style.borderColor = 'rgba(239, 68, 68, 0.55)';

    const head = document.createElement('div');
    head.className = 'xtream-card-head';
    const title = document.createElement('strong');
    title.textContent = `${dev.adminName || dev.adminId} (${dev.os} • ${dev.browser})`;
    const badge = document.createElement('span');
    badge.className = 'xtream-badge';
    badge.textContent = dev.blocked ? 'محظور' : isOnline ? 'متصل الآن' : 'غير متصل';
    if (dev.blocked) badge.style.color = '#fca5a5';
    else if (isOnline) badge.style.color = '#86efac';
    head.append(title, badge);

    const details = document.createElement('div');
    details.className = 'panel-desc';
    const lastStr = dev.lastSeen ? new Date(dev.lastSeen).toLocaleString('ar-IQ', { hour12: true }) : '—';
    details.innerHTML = `
      <div>الوضع: <strong>${dev.isIncognito ? 'متصفح مخفي / خاص 🕵️' : 'متصفح عادي'}</strong> • الشاشة: <bdi>${dev.screen || '—'}</bdi></div>
      <div>IP: <bdi>${dev.ip || '—'}</bdi> • المعرف: <bdi>${dev.deviceId}</bdi></div>
      <div>آخر نشاط: ${lastStr}</div>
      ${dev.blocked && dev.blockMessage ? `<div style="color:#fca5a5">سبب الحظر: ${dev.blockMessage}</div>` : ''}
    `;

    card.append(head, details);

    if (!dev.isSuper) {
      const actions = document.createElement('div');
      actions.className = 'btn-group';

      const blockBtn = document.createElement('button');
      blockBtn.type = 'button';
      blockBtn.className = dev.blocked ? 'btn btn-secondary btn-sm' : 'btn btn-danger btn-sm';
      blockBtn.textContent = dev.blocked ? 'فك الحظر' : 'حظر وتقييد الجهاز';
      blockBtn.addEventListener('click', async () => {
        if (dev.blocked) {
          dev.blocked = false;
          dev.blockMessage = '';
          await saveAdminDevices(state.adminDevices);
          renderAdminDevicesList();
          showToast('تم فك الحظر عن الجهاز', 'success');
        } else {
          document.getElementById('devblock-id').value = dev.deviceId;
          document.getElementById('devblock-admin-id').value = dev.adminId;
          document.getElementById('devblock-msg').value = 'تم حظر هذا الجهاز من الوصول للوحة التحكم.';
          document.getElementById('device-block-modal').showModal();
        }
      });

      const kickBtn = document.createElement('button');
      kickBtn.type = 'button';
      kickBtn.className = 'btn btn-ghost btn-sm';
      kickBtn.textContent = 'طرد وحذف الجلسة';
      kickBtn.addEventListener('click', async () => {
        state.adminDevices = state.adminDevices.filter(
          (x) => !(x.deviceId === dev.deviceId && x.adminId === dev.adminId)
        );
        await saveAdminDevices(state.adminDevices);
        renderAdminDevicesList();
        renderAdminsList();
        showToast('تم طرد الجهاز وسيتم تسجيل خروجه فوراً', 'success');
      });

      actions.append(blockBtn, kickBtn);
      card.appendChild(actions);
    }

    container.appendChild(card);
  });
}

function openAdminModal(adm = null) {
  const modal = document.getElementById('admin-modal');
  document.getElementById('adm-edit-id').value = adm ? adm.id : '';
  document.getElementById('adm-name').value = adm ? adm.name : '';
  document.getElementById('adm-code').value = adm ? adm.code || '' : '';
  document.getElementById('adm-restricted').checked = Boolean(adm?.restricted);
  document.getElementById('adm-restrict-msg').value = adm?.restrictionMessage || '';

  const grid = document.getElementById('adm-perms-grid');
  grid.innerHTML = '';
  const perms = adm?.permissions || defaultPermissions(false);
  PERMISSION_DEFS.forEach((def) => {
    const label = document.createElement('label');
    label.className = 'checkbox-pill';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.dataset.permKey = def.key;
    input.checked = Boolean(perms[def.key]);
    const span = document.createElement('span');
    span.textContent = def.label;
    label.append(input, span);
    grid.appendChild(label);
  });

  modal.showModal();
}

// ---------- HYDRATE FORMS (ADS, XTREAM, PLAYLISTS, CONTROL, UPDATE, EXTRAS) ----------
function hydrateAds() {
  const d = state.ads || {};
  document.getElementById('ads-enabled').checked = Boolean(d.ads_enabled);
  document.getElementById('ads-provider').value = d.provider || 'adsterra';
  document.getElementById('ads-refresh-min').value = d.refresh_interval_minutes ?? 5;
  document.getElementById('ads-smartlink-enabled').checked = Boolean(d.smartlink?.enabled);
  document.getElementById('ads-smartlink-url').value = d.smartlink?.url || '';
  document.getElementById('ads-smartlink-mode').value = d.smartlink?.open_mode || 'webview';
  document.getElementById('ads-vip-enabled').checked = Boolean(d.vip_dialog?.enabled);
  document.getElementById('ads-vip-format').value = d.vip_dialog?.ad_format || 'smartlink';
  document.getElementById('ads-vip-countdown').value = d.vip_dialog?.countdown_seconds ?? 12;
  document.getElementById('ads-vip-skip').checked = d.vip_dialog?.skip_enabled ?? true;
  for (let i = 1; i <= 4; i++) {
    document.getElementById(`ads-vip-list-${i}`).checked = Boolean(d.vip_dialog?.lists?.[String(i)]);
  }
  document.getElementById('ads-support-enabled').checked = Boolean(d.support_ad?.enabled);
  document.getElementById('ads-support-countdown').value = d.support_ad?.countdown_seconds ?? 10;

  const b = d.banners || {};
  document.getElementById('ads-banners-enabled').checked = Boolean(b.enabled);
  document.getElementById('ads-banner-pos').value = b.position || 'bottom';
  document.getElementById('ads-banner-tv').checked = Boolean(b.enabled_on_tv);
  document.getElementById('ads-banner-key').value = b.adsterra_banner_key || '';
  document.getElementById('ads-banner-host').value = b.adsterra_banner_host || '';
  document.getElementById('ads-banner-script').value = b.adsterra_banner_script_url || '';
  const p = b.placements || {};
  ['home', 'live', 'movies', 'series', 'details', 'login', 'settings'].forEach((k) => {
    document.getElementById(`ads-place-${k}`).checked = Boolean(p[k]);
  });
  const admob = d.admob || {};
  document.getElementById('ads-admob-enabled').checked = Boolean(admob.enabled);
  document.getElementById('ads-admob-app').value = admob.app_id || '';
  document.getElementById('ads-admob-banner').value = admob.banner_id || '';
  document.getElementById('ads-admob-native').value = admob.native_id || '';
  document.getElementById('ads-admob-rewarded').value = admob.rewarded_id || '';
  document.getElementById('ads-unity-enabled').checked = Boolean(d.unity?.enabled);
  document.getElementById('ads-unity-game').value = d.unity?.game_id || '';
}

function collectAds() {
  const prev = state.ads || {};
  return {
    ...prev,
    ads_enabled: document.getElementById('ads-enabled').checked,
    provider: document.getElementById('ads-provider').value,
    refresh_interval_minutes: Number(document.getElementById('ads-refresh-min').value) || 5,
    smartlink: {
      ...(prev.smartlink || {}),
      enabled: document.getElementById('ads-smartlink-enabled').checked,
      url: document.getElementById('ads-smartlink-url').value.trim(),
      open_mode: document.getElementById('ads-smartlink-mode').value
    },
    unity: { ...(prev.unity || {}), enabled: document.getElementById('ads-unity-enabled').checked, game_id: document.getElementById('ads-unity-game').value.trim() },
    admob: {
      ...(prev.admob || {}),
      enabled: document.getElementById('ads-admob-enabled').checked,
      app_id: document.getElementById('ads-admob-app').value.trim(),
      banner_id: document.getElementById('ads-admob-banner').value.trim(),
      native_id: document.getElementById('ads-admob-native').value.trim(),
      rewarded_id: document.getElementById('ads-admob-rewarded').value.trim()
    },
    vip_dialog: {
      ...(prev.vip_dialog || {}),
      enabled: document.getElementById('ads-vip-enabled').checked,
      ad_format: document.getElementById('ads-vip-format').value,
      countdown_seconds: Number(document.getElementById('ads-vip-countdown').value) || 0,
      skip_enabled: document.getElementById('ads-vip-skip').checked,
      lists: {
        '1': document.getElementById('ads-vip-list-1').checked,
        '2': document.getElementById('ads-vip-list-2').checked,
        '3': document.getElementById('ads-vip-list-3').checked,
        '4': document.getElementById('ads-vip-list-4').checked
      }
    },
    support_ad: {
      ...(prev.support_ad || {}),
      enabled: document.getElementById('ads-support-enabled').checked,
      countdown_seconds: Number(document.getElementById('ads-support-countdown').value) || 0
    },
    banners: {
      ...(prev.banners || {}),
      enabled: document.getElementById('ads-banners-enabled').checked,
      position: document.getElementById('ads-banner-pos').value,
      enabled_on_tv: document.getElementById('ads-banner-tv').checked,
      adsterra_banner_key: document.getElementById('ads-banner-key').value.trim(),
      adsterra_banner_host: document.getElementById('ads-banner-host').value.trim(),
      adsterra_banner_script_url: document.getElementById('ads-banner-script').value.trim(),
      placements: {
        home: document.getElementById('ads-place-home').checked,
        live: document.getElementById('ads-place-live').checked,
        movies: document.getElementById('ads-place-movies').checked,
        series: document.getElementById('ads-place-series').checked,
        details: document.getElementById('ads-place-details').checked,
        login: document.getElementById('ads-place-login').checked,
        settings: document.getElementById('ads-place-settings').checked
      }
    }
  };
}

function parseXtreamParams(urlStr) {
  try {
    const u = new URL(urlStr);
    return { host: `${u.protocol}//${u.host}`, username: u.searchParams.get('username') || '', password: u.searchParams.get('password') || '' };
  } catch {
    return { host: '', username: '', password: '' };
  }
}

function createField(labelText, value, type = 'text') {
  const wrap = document.createElement('div');
  wrap.className = 'field';
  const label = document.createElement('label');
  label.textContent = labelText;
  const input = document.createElement('input');
  input.type = type;
  input.dir = 'ltr';
  input.value = value;
  wrap.append(label, input);
  return { wrap, input };
}

function createPillCheck(labelText, checked) {
  const wrap = document.createElement('label');
  wrap.className = 'checkbox-pill';
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.checked = Boolean(checked);
  const span = document.createElement('span');
  span.textContent = labelText;
  wrap.append(input, span);
  return { wrap, input };
}

function renderXtreamList() {
  const container = document.getElementById('xtream-list');
  container.innerHTML = '';
  if (!state.xtreamFiles.length) {
    container.innerHTML = '<div class="empty-state">لا توجد ملفات إكستريم</div>';
    return;
  }

  state.xtreamFiles.forEach((filename) => {
    const data = state.xtreamData.get(filename) || {};
    const isStalker = (data.type || '').toLowerCase() === 'stalker';
    const parsed = parseXtreamParams(data.source || '');

    const card = document.createElement('details');
    card.className = 'more-accordion';
    const summary = document.createElement('summary');
    summary.innerHTML = `<span><bdi class="xtream-badge">${filename}</bdi> &nbsp; ${isStalker ? 'Stalker MAC' : (parsed.host || 'Xtream')}</span>`;
    card.appendChild(summary);

    const body = document.createElement('div');
    body.className = 'accordion-body form-grid single-col';

    if (isStalker) {
      const portalF = createField('رابط البورتال', data.portal || '', 'url');
      const macF = createField('عنوان MAC', data.mac || '', 'text');
      const saveBtn = document.createElement('button');
      saveBtn.type = 'button';
      saveBtn.className = 'btn btn-primary';
      saveBtn.textContent = `حفظ ${filename}`;
      saveBtn.hidden = !hasPerm('xtream_edit');
      saveBtn.addEventListener('click', async () => {
        setBusy(saveBtn, true);
        try {
          const updated = { ...data, portal: portalF.input.value.trim(), mac: macF.input.value.trim() };
          await saveJsonFile(filename, updated, `Update ${filename}`);
          state.xtreamData.set(filename, updated);
          showToast(`تم حفظ ${filename}`, 'success');
        } catch (err) {
          showToast(err.message, 'error');
        } finally {
          setBusy(saveBtn, false);
        }
      });
      body.append(portalF.wrap, macF.wrap, saveBtn);
    } else {
      const hostF = createField('السيرفر', parsed.host, 'url');
      const userF = createField('اليوزر', parsed.username, 'text');
      const passF = createField('الباسورد', parsed.password, 'text');
      const srcF = createField('الرابط الكامل', data.source || '', 'url');

      const syncUrl = () => {
        const h = hostF.input.value.trim().replace(/\/+$/, '');
        const u = userF.input.value.trim();
        const p = passF.input.value.trim();
        if (h && u && p) srcF.input.value = `${h}/get.php?username=${encodeURIComponent(u)}&password=${encodeURIComponent(p)}&type=m3u_plus`;
      };
      hostF.input.addEventListener('input', syncUrl);
      userF.input.addEventListener('input', syncUrl);
      passF.input.addEventListener('input', syncUrl);

      const checks = document.createElement('div');
      checks.className = 'checks-inline';
      const liveC = createPillCheck('مباشر', data.live !== false);
      const movC = createPillCheck('أفلام', data.movies !== false);
      const serC = createPillCheck('مسلسلات', data.series !== false);
      checks.append(liveC.wrap, movC.wrap, serC.wrap);

      const saveBtn = document.createElement('button');
      saveBtn.type = 'button';
      saveBtn.className = 'btn btn-primary';
      saveBtn.textContent = `حفظ ${filename}`;
      saveBtn.hidden = !hasPerm('xtream_edit');
      saveBtn.addEventListener('click', async () => {
        setBusy(saveBtn, true);
        try {
          const updated = { ...data, source: srcF.input.value.trim(), live: liveC.input.checked, movies: movC.input.checked, series: serC.input.checked };
          await saveJsonFile(filename, updated, `Update ${filename}`);
          state.xtreamData.set(filename, updated);
          showToast(`تم حفظ ${filename}`, 'success');
        } catch (err) {
          showToast(err.message, 'error');
        } finally {
          setBusy(saveBtn, false);
        }
      });

      body.append(hostF.wrap, userF.wrap, passF.wrap, srcF.wrap, checks, saveBtn);
    }
    card.appendChild(body);
    container.appendChild(card);
  });
}

function renderPlaylists() {
  const container = document.getElementById('playlists-list');
  container.innerHTML = '';
  const list = state.playlists?.playlists || [];
  list.forEach((item, idx) => {
    const row = document.createElement('div');
    row.className = 'row-card';
    const inline = document.createElement('div');
    inline.className = 'inline-row';
    const idIn = document.createElement('input'); idIn.value = item.id || ''; idIn.dir = 'ltr';
    const nameIn = document.createElement('input'); nameIn.value = item.name || '';
    const fileIn = document.createElement('input'); fileIn.value = item.file || item.builtin || ''; fileIn.dir = 'ltr';
    const enChk = createPillCheck('مفعلة', item.enabled !== false);
    const delBtn = document.createElement('button'); delBtn.type = 'button'; delBtn.className = 'btn btn-danger btn-sm'; delBtn.textContent = 'حذف';
    delBtn.addEventListener('click', () => { list.splice(idx, 1); renderPlaylists(); });

    idIn.addEventListener('input', () => { item.id = idIn.value.trim(); });
    nameIn.addEventListener('input', () => { item.name = nameIn.value; });
    fileIn.addEventListener('input', () => {
      if (item.builtin !== undefined && !fileIn.value.endsWith('.json')) item.builtin = fileIn.value.trim();
      else { delete item.builtin; item.file = fileIn.value.trim(); }
    });
    enChk.input.addEventListener('change', () => { item.enabled = enChk.input.checked; });
    inline.append(idIn, nameIn, fileIn, enChk.wrap, delBtn);
    row.appendChild(inline);
    container.appendChild(row);
  });
}

function hydrateUpdate() {
  const u = state.update?.update || {};
  document.getElementById('upd-enabled').checked = Boolean(u.enabled);
  document.getElementById('upd-force').checked = Boolean(u.force_update);
  document.getElementById('upd-later').checked = Boolean(u.show_later);
  document.getElementById('upd-version').value = u.version || '';
  document.getElementById('upd-code').value = u.versionCode ?? 1;
  document.getElementById('upd-title').value = u.title || '';
  document.getElementById('upd-url').value = u.download_url || '';
  document.getElementById('upd-btn').value = u.button_text || '';
  document.getElementById('upd-message').value = u.message || '';
  document.getElementById('upd-tg-enabled').checked = Boolean(u.telegram?.enabled);
  document.getElementById('upd-tg-url').value = u.telegram?.url || '';
  renderUpdateFeatures();
}

function renderUpdateFeatures() {
  const container = document.getElementById('upd-features-list');
  container.innerHTML = '';
  const features = state.update?.update?.features || [];
  features.forEach((feat, idx) => {
    const inline = document.createElement('div');
    inline.className = 'inline-row';
    const input = document.createElement('input');
    input.value = feat;
    input.addEventListener('input', () => { features[idx] = input.value; });
    const delBtn = document.createElement('button');
    delBtn.type = 'button'; delBtn.className = 'btn btn-danger btn-sm'; delBtn.textContent = 'حذف';
    delBtn.addEventListener('click', () => { features.splice(idx, 1); renderUpdateFeatures(); });
    inline.append(input, delBtn);
    container.appendChild(inline);
  });
}

function hydrateControlAndMaint() {
  const c = state.control || {};
  document.getElementById('ctrl-enabled').checked = c.enabled !== false;
  document.getElementById('ctrl-message').value = c.message || '';
  const s = state.appStatus || {};
  document.getElementById('status-enabled').checked = s.app_enabled !== false;
  document.getElementById('status-notice').value = s.notice_message || '';
  const m = state.maintenance || {};
  document.getElementById('maint-enabled').checked = Boolean(m.enabled);
  document.getElementById('maint-qr').checked = m.show_qr !== false;
  document.getElementById('maint-title').value = m.title || '';
  document.getElementById('maint-tg-url').value = m.telegram_url || '';
  document.getElementById('maint-tg-btn').value = m.telegram_button_text || '';
  document.getElementById('maint-retry-btn').value = m.retry_button_text || '';
  document.getElementById('maint-message').value = m.message || '';
  document.getElementById('maint-qr-caption').value = m.qr_caption || '';
}

function hydrateExtras() {
  const tg = state.telegram?.telegram_popup || {};
  document.getElementById('tg-enabled').checked = Boolean(tg.enabled);
  document.getElementById('tg-title').value = tg.title || '';
  document.getElementById('tg-url').value = tg.channel_url || '';
  document.getElementById('tg-btn').value = tg.button_text || '';
  document.getElementById('tg-later').value = tg.later_button_text || '';
  document.getElementById('tg-interval').value = tg.show_interval_hours ?? 24;
  document.getElementById('tg-msg').value = tg.message || '';

  const pr = state.promo || {};
  document.getElementById('promo-enabled').checked = Boolean(pr.enabled);
  document.getElementById('promo-image').value = pr.image || '';
  updatePromoPreview(pr.image);

  const cd = state.codes || {};
  document.getElementById('codes-required').checked = Boolean(cd.require_activation_code);
  document.getElementById('codes-tg-url').value = cd.telegram_url || '';
  document.getElementById('codes-expired-msg').value = cd.expired_message || '';
  renderCodesList();

  const vp = state.vip || {};
  document.getElementById('vip-enabled').checked = Boolean(vp.enabled);
  document.getElementById('vip-name').value = vp.name || '';
  renderVipList();

  const dn = state.dns?.dns_system || {};
  document.getElementById('dns-enabled').checked = Boolean(dn.enabled);
  document.getElementById('dns-parallel').checked = Boolean(dn.parallel_check);
  document.getElementById('dns-timeout').value = dn.timeout ?? 8;
  renderDnsList();
}

function updatePromoPreview(url) {
  const img = document.getElementById('promo-preview-img');
  if (url && /^https?:\/\//i.test(url)) { img.src = url; img.hidden = false; }
  else img.hidden = true;
}

function renderCodesList() {
  const container = document.getElementById('codes-list');
  container.innerHTML = '';
  const list = state.codes?.codes || [];
  list.forEach((item, idx) => {
    const row = document.createElement('div'); row.className = 'row-card';
    const inline = document.createElement('div'); inline.className = 'inline-row';
    const codeIn = document.createElement('input'); codeIn.value = item.code || ''; codeIn.dir = 'ltr';
    const nameIn = document.createElement('input'); nameIn.value = item.name || '';
    const plsIn = document.createElement('input'); plsIn.value = Array.isArray(item.playlists) ? item.playlists.join(', ') : '*'; plsIn.dir = 'ltr';
    const enChk = createPillCheck('مفعل', item.enabled !== false);
    const delBtn = document.createElement('button'); delBtn.type = 'button'; delBtn.className = 'btn btn-danger btn-sm'; delBtn.textContent = 'حذف';
    delBtn.addEventListener('click', () => { list.splice(idx, 1); renderCodesList(); });
    codeIn.addEventListener('input', () => { item.code = codeIn.value.trim(); });
    nameIn.addEventListener('input', () => { item.name = nameIn.value; });
    plsIn.addEventListener('input', () => { item.playlists = plsIn.value.split(',').map((s) => s.trim()).filter(Boolean); });
    enChk.input.addEventListener('change', () => { item.enabled = enChk.input.checked; });
    inline.append(codeIn, nameIn, plsIn, enChk.wrap, delBtn);
    row.appendChild(inline); container.appendChild(row);
  });
}

function renderVipList() {
  const container = document.getElementById('vip-list'); container.innerHTML = '';
  const list = state.vip?.channels || [];
  list.forEach((ch, idx) => {
    const row = document.createElement('div'); row.className = 'row-card';
    const inline = document.createElement('div'); inline.className = 'inline-row';
    const nameIn = document.createElement('input'); nameIn.value = ch.name || '';
    const urlIn = document.createElement('input'); urlIn.value = ch.url || ''; urlIn.dir = 'ltr';
    const enChk = createPillCheck('مفعلة', ch.enabled !== false);
    const delBtn = document.createElement('button'); delBtn.type = 'button'; delBtn.className = 'btn btn-danger btn-sm'; delBtn.textContent = 'حذف';
    delBtn.addEventListener('click', () => { list.splice(idx, 1); renderVipList(); });
    nameIn.addEventListener('input', () => { ch.name = nameIn.value; });
    urlIn.addEventListener('input', () => { ch.url = urlIn.value.trim(); });
    enChk.input.addEventListener('change', () => { ch.enabled = enChk.input.checked; });
    inline.append(nameIn, urlIn, enChk.wrap, delBtn);
    row.appendChild(inline); container.appendChild(row);
  });
}

function renderDnsList() {
  const container = document.getElementById('dns-list'); container.innerHTML = '';
  const list = state.dns?.dns_system?.servers || [];
  list.forEach((srv, idx) => {
    const row = document.createElement('div'); row.className = 'row-card';
    const inline = document.createElement('div'); inline.className = 'inline-row';
    const nameIn = document.createElement('input'); nameIn.value = srv.name || '';
    const urlIn = document.createElement('input'); urlIn.value = srv.url || ''; urlIn.dir = 'ltr';
    const enChk = createPillCheck('مفعل', srv.enabled !== false);
    const delBtn = document.createElement('button'); delBtn.type = 'button'; delBtn.className = 'btn btn-danger btn-sm'; delBtn.textContent = 'حذف';
    delBtn.addEventListener('click', () => { list.splice(idx, 1); renderDnsList(); });
    nameIn.addEventListener('input', () => { srv.name = nameIn.value; });
    urlIn.addEventListener('input', () => { srv.url = urlIn.value.trim(); });
    enChk.input.addEventListener('change', () => { srv.enabled = enChk.input.checked; });
    inline.append(nameIn, urlIn, enChk.wrap, delBtn);
    row.appendChild(inline); container.appendChild(row);
  });
}

// ---------- LOAD DATA & POLLING ----------
async function loadAllData() {
  checkGitHubPill();
  document.getElementById('cfg-gh-token').value = getGitHubToken();
  document.getElementById('cfg-gh-branch').value = getActiveBranch();
  const fbInput = document.getElementById('cfg-fb-secret');
  if (fbInput) fbInput.value = getFirebaseSecret();

  const tasks = [
    loadFirebaseStats().catch((e) => showToast(`Firebase: ${e.message}`, 'error')),
    readJsonFile('ads.json').then((d) => { state.ads = d; hydrateAds(); }).catch(() => {}),
    readJsonFile('playlists.json').then((d) => { state.playlists = d; renderPlaylists(); }).catch(() => {}),
    readJsonFile('update.json').then((d) => { state.update = d; hydrateUpdate(); }).catch(() => {}),
    readJsonFile('control.json').then((d) => { state.control = d; }).catch(() => {}),
    readJsonFile('app_status.json').then((d) => { state.appStatus = d; }).catch(() => {}),
    readJsonFile('maintenance.json').then((d) => { state.maintenance = d; }).catch(() => {}),
    readJsonFile('telegram.json').then((d) => { state.telegram = d; }).catch(() => {}),
    readJsonFile('promo.json').then((d) => { state.promo = d; }).catch(() => {}),
    readJsonFile('codes.json').then((d) => { state.codes = d; }).catch(() => {}),
    readJsonFile('vip.json').then((d) => { state.vip = d; }).catch(() => {}),
    readJsonFile('dns.json').then((d) => { state.dns = d; }).catch(() => {})
  ];

  if (state.session?.isSuper) {
    tasks.push(
      Promise.all([fetchAdminsList(), fetchAdminDevices()]).then(([list, devs]) => {
        state.admins = list;
        state.adminDevices = devs;
        renderAdminsList();
        renderAdminDevicesList();
      })
    );
  }

  const xtreamPromise = listRepoRootFiles()
    .then(async (entries) => {
      const alFiles = entries
        .filter((f) => f.type === 'file' && /^al\d+\.json$/i.test(f.name))
        .map((f) => f.name)
        .sort((a, b) => parseInt(a.match(/\d+/)[0], 10) - parseInt(b.match(/\d+/)[0], 10));
      state.xtreamFiles = alFiles;
      await Promise.all(alFiles.map(async (fn) => {
        try { state.xtreamData.set(fn, await readJsonFile(fn)); } catch {}
      }));
      renderXtreamList();
    })
    .catch(() => {});

  await Promise.all([...tasks, xtreamPromise]);
  hydrateControlAndMaint();
  hydrateExtras();
  updateStatusChips();
}

function startAdminHeartbeat() {
  if (state.pollTimer) clearInterval(state.pollTimer);
  if (!state.session || state.session.isSuper) return;

  state.pollTimer = setInterval(async () => {
    const check = await refreshSubAdminSession(state.session);
    if (check.status === 'deleted' || check.status === 'kicked') {
      logoutAll(check.status === 'kicked' ? 'تم طرد هذا الجهاز من قبل المشرف الأساسي.' : 'تم حذف حسابك من قبل المشرف الأساسي.');
      return;
    }
    if (check.status === 'restricted') {
      state.session = check.session;
      showRestrictedScreen(check.session.restrictionMessage);
      return;
    }
    state.session = check.session;
    saveAdminSession(check.session, true);
    applyPermissions();
  }, 20000);
}

async function enterApp(session, remember = true) {
  state.session = session;
  saveAdminSession(session, remember);

  const devCheck = await registerDeviceSession(session).catch(() => ({ blocked: false }));
  if (devCheck.blocked && !session.isSuper) {
    showRestrictedScreen(devCheck.blockMessage);
    startAdminHeartbeat();
    return;
  }

  if (session.restricted && !session.isSuper) {
    showRestrictedScreen(session.restrictionMessage);
    startAdminHeartbeat();
    return;
  }

  document.getElementById('auth-screen').hidden = true;
  document.getElementById('restricted-screen').hidden = true;
  document.getElementById('app-shell').hidden = false;
  setReviewManagerContext(session.isSuper, openReviewModal);
  applyPermissions();
  loadAllData();
  startAdminHeartbeat();
}

function openReviewModal(rev = null) {
  const modal = document.getElementById('review-modal');
  document.getElementById('review-modal-title').textContent = rev ? 'تعديل التقييم' : 'إضافة تقييم جديد';
  document.getElementById('rev-edit-id').value = rev ? rev.id : '';
  document.getElementById('rev-name').value = rev ? rev.name : '';
  document.getElementById('rev-rating').value = rev ? String(Math.max(1, Math.min(5, Math.round(rev.rating)))) : '5';
  document.getElementById('rev-comment').value = rev ? rev.comment : '';
  document.getElementById('rev-hidden').checked = Boolean(rev?.hidden);
  modal.showModal();
}

// ---------- EVENTS ----------
function bindEvents() {
  initSubPills();
  const codeInput = document.getElementById('vault-code-input');
  const authErr = document.getElementById('auth-error');
  const authBtn = document.getElementById('auth-submit-btn');

  document.getElementById('toggle-code-vis').addEventListener('click', () => {
    codeInput.type = codeInput.type === 'password' ? 'text' : 'password';
  });

  document.getElementById('auth-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    authErr.hidden = true;
    setBusy(authBtn, true, 'جاري التحقق...');
    try {
      const res = await authenticateAdmin(codeInput.value);
      if (!res.ok) {
        authErr.textContent = 'كود الدخول غير صحيح.';
        authErr.hidden = false;
        return;
      }
      enterApp(res.session, document.getElementById('remember-session').checked);
    } catch {
      authErr.textContent = 'تعذر التحقق من الكود.';
      authErr.hidden = false;
    } finally {
      setBusy(authBtn, false);
    }
  });

  document.getElementById('logout-btn').addEventListener('click', () => logoutAll('تم تسجيل الخروج بنجاح'));
  document.getElementById('restricted-logout-btn').addEventListener('click', () => logoutAll());
  document.getElementById('refresh-all-btn').addEventListener('click', () => {
    showToast('جاري تحديث البيانات...');
    loadAllData();
  });

  document.querySelectorAll('.bnav-item').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  document.querySelectorAll('.seg-btn[data-days]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.seg-btn[data-days]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      updateDailyChartRange(Number(btn.dataset.days) || 14);
    });
  });

  // Device block modal & refresh devices
  const devModal = document.getElementById('device-block-modal');
  document.getElementById('close-devblock-modal').addEventListener('click', () => devModal.close());
  document.getElementById('cancel-devblock-modal').addEventListener('click', () => devModal.close());
  document.getElementById('refresh-devices-btn').addEventListener('click', async () => {
    state.adminDevices = await fetchAdminDevices();
    renderAdminDevicesList();
    renderAdminsList();
    showToast('تم تحديث قائمة الأجهزة', 'success');
  });
  document.getElementById('device-block-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const devId = document.getElementById('devblock-id').value;
    const admId = document.getElementById('devblock-admin-id').value;
    const msg = document.getElementById('devblock-msg').value.trim();
    const target = state.adminDevices.find((d) => d.deviceId === devId && d.adminId === admId);
    if (target) {
      target.blocked = true;
      target.blockMessage = msg;
      await saveAdminDevices(state.adminDevices);
      renderAdminDevicesList();
      showToast('تم حظر الجهاز وتقييده بنجاح', 'success');
    }
    devModal.close();
  });

  // Admin modal
  const admModal = document.getElementById('admin-modal');
  document.getElementById('open-add-admin-btn').addEventListener('click', () => openAdminModal(null));
  document.getElementById('close-admin-modal').addEventListener('click', () => admModal.close());
  document.getElementById('cancel-admin-modal').addEventListener('click', () => admModal.close());
  document.getElementById('admin-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('save-admin-btn');
    setBusy(btn, true);
    try {
      const editId = document.getElementById('adm-edit-id').value;
      const name = document.getElementById('adm-name').value.trim();
      const code = document.getElementById('adm-code').value.trim();
      const restricted = document.getElementById('adm-restricted').checked;
      const restrictionMessage = document.getElementById('adm-restrict-msg').value.trim();

      const perms = {};
      document.querySelectorAll('#adm-perms-grid input[data-perm-key]').forEach((inp) => {
        perms[inp.dataset.permKey] = inp.checked;
      });

      const codeHash = await sha256Hex(code);
      if (editId) {
        const idx = state.admins.findIndex((a) => a.id === editId);
        if (idx !== -1) {
          state.admins[idx] = { ...state.admins[idx], name, code, codeHash, restricted, restrictionMessage, permissions: perms };
        }
      } else {
        state.admins.push({ id: 'adm_' + Date.now(), name, code, codeHash, restricted, restrictionMessage, permissions: perms });
      }

      await saveAdminsList(state.admins);
      renderAdminsList();
      admModal.close();
      showToast('تم حفظ بيانات الأدمن وصلاحياته', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(btn, false);
    }
  });

  // Save Ads
  document.getElementById('save-ads-btn').addEventListener('click', async (e) => {
    const btn = e.currentTarget; setBusy(btn, true);
    try {
      const payload = collectAds();
      await saveJsonFile('ads.json', payload, 'Update ads.json from dashboard');
      state.ads = payload; updateStatusChips();
      showToast('تم حفظ الإعلانات', 'success');
    } catch (err) { showToast(err.message, 'error'); } finally { setBusy(btn, false); }
  });

  // Playlists
  document.getElementById('add-playlist-row-btn').addEventListener('click', () => {
    if (!state.playlists) state.playlists = { playlists: [] };
    state.playlists.playlists.push({ id: `al${state.xtreamFiles.length + 1}`, file: `al${state.xtreamFiles.length + 1}.json`, name: 'باقة جديدة', enabled: true });
    renderPlaylists();
  });
  document.getElementById('save-playlists-btn').addEventListener('click', async (e) => {
    const btn = e.currentTarget; setBusy(btn, true);
    try { await saveJsonFile('playlists.json', state.playlists, 'Update playlists.json'); showToast('تم حفظ الباقات', 'success'); }
    catch (err) { showToast(err.message, 'error'); } finally { setBusy(btn, false); }
  });

  // Add Xtream modal
  const xtModal = document.getElementById('add-xtream-modal');
  document.getElementById('add-xtream-btn').addEventListener('click', () => {
    document.getElementById('new-xt-filename').value = `al${state.xtreamFiles.length + 1}.json`;
    document.getElementById('new-xt-source').value = '';
    xtModal.showModal();
  });
  document.getElementById('close-xtream-modal').addEventListener('click', () => xtModal.close());
  document.getElementById('cancel-xtream-modal').addEventListener('click', () => xtModal.close());
  document.getElementById('add-xtream-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fn = document.getElementById('new-xt-filename').value.trim();
    const src = document.getElementById('new-xt-source').value.trim();
    if (!/^al\d+\.json$/i.test(fn)) { showToast('صيغة الاسم مثل al8.json', 'error'); return; }
    const payload = { source: src, live: true, movies: true, series: true, auto_detect: true, auto_update: true, read_group_title: true, read_tvg_name: true, read_tvg_logo: true, read_stream_url: true, detect_episodes: true, detect_seasons: true, preserve_urls: true, remove_duplicates: true };
    try {
      await saveJsonFile(fn, payload, `Add ${fn}`);
      if (!state.xtreamFiles.includes(fn)) state.xtreamFiles.push(fn);
      state.xtreamData.set(fn, payload); renderXtreamList(); xtModal.close();
      showToast(`تم إنشاء ${fn}`, 'success');
    } catch (err) { showToast(err.message, 'error'); }
  });

  // Update
  document.getElementById('add-feature-btn').addEventListener('click', () => {
    if (!state.update) state.update = { update: { features: [] } };
    if (!state.update.update.features) state.update.update.features = [];
    state.update.update.features.push(''); renderUpdateFeatures();
  });
  document.getElementById('save-update-btn').addEventListener('click', async (e) => {
    const btn = e.currentTarget; setBusy(btn, true);
    try {
      const prev = state.update || {}; const prevU = prev.update || {};
      const payload = {
        ...prev,
        update: {
          ...prevU,
          enabled: document.getElementById('upd-enabled').checked,
          force_update: document.getElementById('upd-force').checked,
          show_later: document.getElementById('upd-later').checked,
          cancelable: !document.getElementById('upd-force').checked,
          version: document.getElementById('upd-version').value.trim(),
          versionCode: Number(document.getElementById('upd-code').value) || 1,
          title: document.getElementById('upd-title').value.trim(),
          message: document.getElementById('upd-message').value,
          download_url: document.getElementById('upd-url').value.trim(),
          button_text: document.getElementById('upd-btn').value.trim(),
          features: (prevU.features || []).map((s) => s.trim()).filter(Boolean),
          telegram: { ...(prevU.telegram || {}), enabled: document.getElementById('upd-tg-enabled').checked, url: document.getElementById('upd-tg-url').value.trim() }
        }
      };
      await saveJsonFile('update.json', payload, 'Update update.json');
      state.update = payload; updateStatusChips(); showToast('تم نشر التحديث', 'success');
    } catch (err) { showToast(err.message, 'error'); } finally { setBusy(btn, false); }
  });

  // Control, Status, Maintenance
  document.getElementById('save-control-btn').addEventListener('click', async (e) => {
    const btn = e.currentTarget; setBusy(btn, true);
    try {
      const payload = { enabled: document.getElementById('ctrl-enabled').checked, message: document.getElementById('ctrl-message').value.trim() };
      await saveJsonFile('control.json', payload, 'Update control.json');
      state.control = payload; updateStatusChips(); showToast('تم حفظ حالة التطبيق', 'success');
    } catch (err) { showToast(err.message, 'error'); } finally { setBusy(btn, false); }
  });
  document.getElementById('save-status-btn').addEventListener('click', async (e) => {
    const btn = e.currentTarget; setBusy(btn, true);
    try {
      const payload = { ...(state.appStatus || {}), app_enabled: document.getElementById('status-enabled').checked, notice_message: document.getElementById('status-notice').value.trim() };
      await saveJsonFile('app_status.json', payload, 'Update app_status.json');
      state.appStatus = payload; showToast('تم حفظ الوضع التجريبي', 'success');
    } catch (err) { showToast(err.message, 'error'); } finally { setBusy(btn, false); }
  });
  document.getElementById('save-maint-btn').addEventListener('click', async (e) => {
    const btn = e.currentTarget; setBusy(btn, true);
    try {
      const payload = {
        ...(state.maintenance || {}),
        enabled: document.getElementById('maint-enabled').checked,
        show_qr: document.getElementById('maint-qr').checked,
        title: document.getElementById('maint-title').value.trim(),
        message: document.getElementById('maint-message').value,
        telegram_url: document.getElementById('maint-tg-url').value.trim(),
        telegram_button_text: document.getElementById('maint-tg-btn').value.trim(),
        retry_button_text: document.getElementById('maint-retry-btn').value.trim(),
        qr_caption: document.getElementById('maint-qr-caption').value.trim()
      };
      await saveJsonFile('maintenance.json', payload, 'Update maintenance.json');
      state.maintenance = payload; updateStatusChips(); showToast('تم حفظ الصيانة', 'success');
    } catch (err) { showToast(err.message, 'error'); } finally { setBusy(btn, false); }
  });

  // Extras
  document.getElementById('save-tg-btn').addEventListener('click', async (e) => {
    const btn = e.currentTarget; setBusy(btn, true);
    try {
      const payload = { telegram_popup: { ...(state.telegram?.telegram_popup || {}), enabled: document.getElementById('tg-enabled').checked, title: document.getElementById('tg-title').value.trim(), channel_url: document.getElementById('tg-url').value.trim(), button_text: document.getElementById('tg-btn').value.trim(), later_button_text: document.getElementById('tg-later').value.trim(), show_interval_hours: Number(document.getElementById('tg-interval').value) || 24, message: document.getElementById('tg-msg').value } };
      await saveJsonFile('telegram.json', payload, 'Update telegram.json');
      state.telegram = payload; showToast('تم حفظ التيليجرام', 'success');
    } catch (err) { showToast(err.message, 'error'); } finally { setBusy(btn, false); }
  });
  document.getElementById('promo-image').addEventListener('input', (e) => updatePromoPreview(e.target.value.trim()));
  document.getElementById('save-promo-btn').addEventListener('click', async (e) => {
    const btn = e.currentTarget; setBusy(btn, true);
    try {
      const payload = { enabled: document.getElementById('promo-enabled').checked, image: document.getElementById('promo-image').value.trim() };
      await saveJsonFile('promo.json', payload, 'Update promo.json');
      state.promo = payload; showToast('تم حفظ البانر', 'success');
    } catch (err) { showToast(err.message, 'error'); } finally { setBusy(btn, false); }
  });

  document.getElementById('add-code-btn').addEventListener('click', () => {
    if (!state.codes) state.codes = { codes: [] };
    if (!state.codes.codes) state.codes.codes = [];
    state.codes.codes.push({ code: '', name: '', enabled: true, playlists: ['*'], expires_at: '' }); renderCodesList();
  });
  document.getElementById('save-codes-btn').addEventListener('click', async (e) => {
    const btn = e.currentTarget; setBusy(btn, true);
    try {
      const payload = { ...(state.codes || {}), require_activation_code: document.getElementById('codes-required').checked, telegram_url: document.getElementById('codes-tg-url').value.trim(), expired_message: document.getElementById('codes-expired-msg').value.trim(), codes: state.codes?.codes || [] };
      await saveJsonFile('codes.json', payload, 'Update codes.json');
      state.codes = payload; showToast('تم حفظ الأكواد', 'success');
    } catch (err) { showToast(err.message, 'error'); } finally { setBusy(btn, false); }
  });

  document.getElementById('add-vip-btn').addEventListener('click', () => {
    if (!state.vip) state.vip = { channels: [] };
    if (!state.vip.channels) state.vip.channels = [];
    const n = state.vip.channels.length + 1;
    state.vip.channels.push({ id: `vip${n}`, name: '', type: 'mp4', url: '', enabled: true, order: n }); renderVipList();
  });
  document.getElementById('save-vip-btn').addEventListener('click', async (e) => {
    const btn = e.currentTarget; setBusy(btn, true);
    try {
      const payload = { ...(state.vip || {}), enabled: document.getElementById('vip-enabled').checked, name: document.getElementById('vip-name').value.trim(), channels: state.vip?.channels || [] };
      await saveJsonFile('vip.json', payload, 'Update vip.json');
      state.vip = payload; showToast('تم حفظ VIP', 'success');
    } catch (err) { showToast(err.message, 'error'); } finally { setBusy(btn, false); }
  });

  document.getElementById('add-dns-btn').addEventListener('click', () => {
    if (!state.dns) state.dns = { dns_system: { servers: [] } };
    if (!state.dns.dns_system.servers) state.dns.dns_system.servers = [];
    const n = state.dns.dns_system.servers.length + 1;
    state.dns.dns_system.servers.push({ id: `server_${n}`, name: `Server ${n}`, url: '', enabled: true }); renderDnsList();
  });
  document.getElementById('save-dns-btn').addEventListener('click', async (e) => {
    const btn = e.currentTarget; setBusy(btn, true);
    try {
      const payload = { dns_system: { ...(state.dns?.dns_system || {}), enabled: document.getElementById('dns-enabled').checked, parallel_check: document.getElementById('dns-parallel').checked, timeout: Number(document.getElementById('dns-timeout').value) || 8, servers: state.dns?.dns_system?.servers || [] } };
      await saveJsonFile('dns.json', payload, 'Update dns.json');
      state.dns = payload; showToast('تم حفظ DNS', 'success');
    } catch (err) { showToast(err.message, 'error'); } finally { setBusy(btn, false); }
  });

  // Review Filter, Search & Modal
  document.querySelectorAll('#reviews-star-filter .sub-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#reviews-star-filter .sub-pill').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      setReviewFilters(btn.dataset.star, undefined);
    });
  });
  document.getElementById('reviews-search-input').addEventListener('input', (e) => {
    setReviewFilters(undefined, e.target.value);
  });
  const revModal = document.getElementById('review-modal');
  document.getElementById('open-add-review-btn').addEventListener('click', () => openReviewModal(null));
  document.getElementById('close-review-modal').addEventListener('click', () => revModal.close());
  document.getElementById('cancel-review-modal').addEventListener('click', () => revModal.close());
  document.getElementById('review-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('save-review-btn');
    setBusy(btn, true);
    try {
      const mode = await saveReviewChange({
        id: document.getElementById('rev-edit-id').value,
        name: document.getElementById('rev-name').value.trim(),
        rating: Number(document.getElementById('rev-rating').value),
        comment: document.getElementById('rev-comment').value.trim(),
        hidden: document.getElementById('rev-hidden').checked
      });
      revModal.close();
      await loadFirebaseStats();
      showToast(mode === 'firebase' ? 'تم تحديث التقييم في Firebase مباشرة' : 'تم حفظ تعديل التقييم', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(btn, false);
    }
  });

  // GitHub & Firebase Settings + Backup Export
  document.getElementById('save-token-btn').addEventListener('click', () => {
    saveGitHubToken(document.getElementById('cfg-gh-token').value);
    setActiveBranch(document.getElementById('cfg-gh-branch').value);
    saveFirebaseSecret(document.getElementById('cfg-fb-secret').value);
    showToast('تم حفظ الإعدادات في المتصفح', 'success');
    checkGitHubPill();
  });
  document.getElementById('export-backup-btn').addEventListener('click', () => {
    const bundle = {
      exportedAt: new Date().toISOString(),
      ads: state.ads,
      playlists: state.playlists,
      update: state.update,
      control: state.control,
      app_status: state.appStatus,
      maintenance: state.maintenance,
      telegram: state.telegram,
      promo: state.promo,
      codes: state.codes,
      vip: state.vip,
      dns: state.dns,
      xtream: Object.fromEntries(state.xtreamData)
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `alammna-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    showToast('تم تنزيل النسخة الاحتياطية', 'success');
  });
  document.getElementById('test-token-btn').addEventListener('click', async () => {
    try { const info = await testGitHubConnection(); showToast(`متصل: ${info.fullName}`, 'success'); }
    catch (err) { showToast(`فشل: ${err.message}`, 'error'); }
  });
  document.getElementById('reset-token-btn').addEventListener('click', () => {
    clearSavedGitHubToken();
    document.getElementById('cfg-gh-token').value = getGitHubToken();
    showToast('تمت استعادة المفتاح الافتراضي'); checkGitHubPill();
  });
}

// ---------- BOOT ----------
bindEvents();
const existing = getSavedAdminSession();
if (existing) {
  enterApp(existing, true);
}
