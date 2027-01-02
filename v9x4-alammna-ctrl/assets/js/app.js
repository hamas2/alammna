import {
  CONFIG,
  clearSavedGitHubToken,
  getActiveBranch,
  getGitHubToken,
  saveGitHubToken,
  setActiveBranch,
  verifyVaultCode
} from './config.js';
import {
  listRepoRootFiles,
  readJsonFile,
  saveJsonFile,
  testGitHubConnection
} from './github-api.js';
import { loadFirebaseStats, updateDailyChartRange } from './firebase-stats.js';

const SESSION_AUTH_KEY = 'alammna_vault_unlocked';

const state = {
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
  xtreamData: new Map()
};

const TAB_TITLES = {
  stats: ['الإحصائيات والرسوم البيانية', 'متابعة التثبيتات الحية من Firebase وحالة التطبيق'],
  ads: ['إدارة الإعلانات', 'تشغيل/إيقاف الإعلانات والتحكم بـ Smartlink و AdMob والبنرات'],
  xtream: ['الإكستريمات والباقات', 'تعديل ملفات al1..alN وإدارة ظهور الباقات في التطبيق'],
  update: ['إرسال تحديث للتطبيق', 'التحكم برقم الإصدار والتحديث الإجباري ورابط APK'],
  control: ['الصيانة وغلق التطبيق', 'إيقاف التطبيق الفوري، وضع الصيانة، والوضع التجريبي'],
  extras: ['تيليجرام، أكواد، VIP، DNS', 'إدارة نافذة التيليجرام والبانر الترويجي وأكواد التفعيل والسيرفرات'],
  settings: ['مفتاح GitHub والاتصال', 'تغيير التوكن أو الفرع واختبار صلاحيات النشر']
};

function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.remove();
  }, 4200);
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

function isUnlocked() {
  return (
    sessionStorage.getItem(SESSION_AUTH_KEY) === '1' ||
    localStorage.getItem(SESSION_AUTH_KEY) === '1'
  );
}

function setUnlocked(remember) {
  sessionStorage.setItem(SESSION_AUTH_KEY, '1');
  if (remember) localStorage.setItem(SESSION_AUTH_KEY, '1');
  else localStorage.removeItem(SESSION_AUTH_KEY);
}

function lockVault() {
  sessionStorage.removeItem(SESSION_AUTH_KEY);
  localStorage.removeItem(SESSION_AUTH_KEY);
  document.getElementById('app-shell').hidden = true;
  document.getElementById('auth-screen').hidden = false;
  document.getElementById('vault-code-input').value = '';
}

function switchTab(tabId) {
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tabId);
  });
  document.querySelectorAll('.tab-panel').forEach((panel) => {
    panel.hidden = panel.id !== `tab-${tabId}`;
  });
  const [title, sub] = TAB_TITLES[tabId] || ['لوحة التحكم', ''];
  document.getElementById('page-title').textContent = title;
  document.getElementById('page-subtitle').textContent = sub;
  closeMobileSidebar();
}

function openMobileSidebar() {
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('sidebar-backdrop');
  sidebar.classList.add('open');
  backdrop.hidden = false;
  document.getElementById('mobile-menu-btn').setAttribute('aria-expanded', 'true');
  document.body.style.overflow = 'hidden';
}

function closeMobileSidebar() {
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('sidebar-backdrop');
  sidebar.classList.remove('open');
  backdrop.hidden = true;
  document.getElementById('mobile-menu-btn').setAttribute('aria-expanded', 'false');
  document.body.style.overflow = '';
}

async function checkGitHubPill() {
  const pill = document.getElementById('github-status-pill');
  const txt = document.getElementById('github-status-text');
  pill.classList.remove('online', 'offline');
  txt.textContent = 'جاري فحص GitHub...';
  try {
    const info = await testGitHubConnection();
    pill.classList.add('online');
    txt.textContent = info.canPush ? `متصل: ${info.fullName}` : `قراءة فقط: ${info.fullName}`;
  } catch (err) {
    pill.classList.add('offline');
    txt.textContent = `غير متصل (${err.message})`;
  }
}

function updateStatusChips() {
  const setChip = (id, label, isOk, warn = false) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = label;
    el.className = 'status-chip ' + (warn ? 'warn' : isOk ? 'ok' : 'bad');
  };

  if (state.control) {
    setChip(
      'chip-app-control',
      state.control.enabled ? 'حالة التطبيق: يعمل' : 'حالة التطبيق: مغلق',
      state.control.enabled
    );
  }
  if (state.maintenance) {
    setChip(
      'chip-maintenance',
      state.maintenance.enabled ? 'الصيانة: مفعلة' : 'الصيانة: متوقفة',
      !state.maintenance.enabled,
      state.maintenance.enabled
    );
  }
  if (state.ads) {
    setChip(
      'chip-ads',
      state.ads.ads_enabled ? 'الإعلانات: مفعلة' : 'الإعلانات: متوقفة',
      state.ads.ads_enabled,
      !state.ads.ads_enabled
    );
  }
  if (state.update?.update) {
    const u = state.update.update;
    setChip(
      'chip-update',
      u.enabled ? `التحديث: v${u.version} (${u.force_update ? 'إجباري' : 'اختياري'})` : 'التحديث: متوقف',
      true,
      u.enabled && u.force_update
    );
  }
}

// ---------- HYDRATE FORMS ----------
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
  document.getElementById('ads-support-format').value = d.support_ad?.ad_format || 'smartlink';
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
    unity: {
      ...(prev.unity || {}),
      enabled: document.getElementById('ads-unity-enabled').checked,
      game_id: document.getElementById('ads-unity-game').value.trim()
    },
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
      ad_format: document.getElementById('ads-support-format').value,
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
    return {
      host: `${u.protocol}//${u.host}`,
      username: u.searchParams.get('username') || '',
      password: u.searchParams.get('password') || ''
    };
  } catch {
    return { host: '', username: '', password: '' };
  }
}

function renderXtreamList() {
  const container = document.getElementById('xtream-list');
  container.innerHTML = '';

  if (!state.xtreamFiles.length) {
    container.innerHTML = '<div class="empty-state">لا توجد ملفات al*.json في المستودع</div>';
    return;
  }

  state.xtreamFiles.forEach((filename) => {
    const data = state.xtreamData.get(filename) || {};
    const isStalker = (data.type || '').toLowerCase() === 'stalker';
    const parsed = parseXtreamParams(data.source || '');

    const card = document.createElement('article');
    card.className = 'xtream-card';

    const head = document.createElement('div');
    head.className = 'xtream-card-head';
    const badge = document.createElement('span');
    badge.className = 'xtream-badge';
    badge.textContent = filename;
    const typeLabel = document.createElement('span');
    typeLabel.className = 'muted-label';
    typeLabel.textContent = isStalker ? 'Stalker / MAC' : 'Xtream M3U';
    head.append(badge, typeLabel);
    card.appendChild(head);

    if (isStalker) {
      const portalField = createField('رابط البورتال (Portal)', data.portal || '', 'url');
      const macField = createField('عنوان MAC', data.mac || '', 'text');
      const enabledRow = createSwitchRow('تفعيل الباقة', data.enabled !== false);

      const saveBtn = document.createElement('button');
      saveBtn.type = 'button';
      saveBtn.className = 'btn btn-primary';
      saveBtn.textContent = `حفظ ${filename}`;
      saveBtn.addEventListener('click', async () => {
        setBusy(saveBtn, true);
        try {
          const updated = {
            ...data,
            portal: portalField.input.value.trim(),
            mac: macField.input.value.trim(),
            enabled: enabledRow.input.checked
          };
          await saveJsonFile(filename, updated, `Update ${filename} from dashboard`);
          state.xtreamData.set(filename, updated);
          showToast(`تم حفظ ${filename} بنجاح`, 'success');
        } catch (err) {
          showToast(err.message, 'error');
        } finally {
          setBusy(saveBtn, false);
        }
      });

      card.append(portalField.wrap, macField.wrap, enabledRow.wrap, saveBtn);
    } else {
      const sourceField = createField('الرابط الكامل (Source URL)', data.source || '', 'url');
      const hostField = createField('السيرفر (Host)', parsed.host, 'url');
      const userField = createField('اسم المستخدم (Username)', parsed.username, 'text');
      const passField = createField('كلمة المرور (Password)', parsed.password, 'text');

      const syncFullUrl = () => {
        const h = hostField.input.value.trim().replace(/\/+$/, '');
        const u = userField.input.value.trim();
        const p = passField.input.value.trim();
        if (h && u && p) {
          sourceField.input.value = `${h}/get.php?username=${encodeURIComponent(u)}&password=${encodeURIComponent(p)}&type=m3u_plus`;
        }
      };
      hostField.input.addEventListener('input', syncFullUrl);
      userField.input.addEventListener('input', syncFullUrl);
      passField.input.addEventListener('input', syncFullUrl);

      sourceField.input.addEventListener('input', () => {
        const p = parseXtreamParams(sourceField.input.value.trim());
        if (p.host) hostField.input.value = p.host;
        if (p.username) userField.input.value = p.username;
        if (p.password) passField.input.value = p.password;
      });

      const togglesRow = document.createElement('div');
      togglesRow.className = 'checks-inline';
      const liveChk = createPillCheck('مباشر', data.live !== false);
      const moviesChk = createPillCheck('أفلام', data.movies !== false);
      const seriesChk = createPillCheck('مسلسلات', data.series !== false);
      togglesRow.append(liveChk.wrap, moviesChk.wrap, seriesChk.wrap);

      const saveBtn = document.createElement('button');
      saveBtn.type = 'button';
      saveBtn.className = 'btn btn-primary';
      saveBtn.textContent = `حفظ ${filename}`;
      saveBtn.addEventListener('click', async () => {
        setBusy(saveBtn, true);
        try {
          const updated = {
            ...data,
            source: sourceField.input.value.trim(),
            live: liveChk.input.checked,
            movies: moviesChk.input.checked,
            series: seriesChk.input.checked
          };
          await saveJsonFile(filename, updated, `Update ${filename} from dashboard`);
          state.xtreamData.set(filename, updated);
          showToast(`تم حفظ ${filename} بنجاح`, 'success');
        } catch (err) {
          showToast(err.message, 'error');
        } finally {
          setBusy(saveBtn, false);
        }
      });

      card.append(
        hostField.wrap,
        userField.wrap,
        passField.wrap,
        sourceField.wrap,
        togglesRow,
        saveBtn
      );
    }

    container.appendChild(card);
  });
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

function createSwitchRow(labelText, checked) {
  const wrap = document.createElement('label');
  wrap.className = 'switch-card';
  const info = document.createElement('div');
  const strong = document.createElement('strong');
  strong.textContent = labelText;
  info.appendChild(strong);
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.className = 'toggle-switch';
  input.checked = Boolean(checked);
  wrap.append(info, input);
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

function renderPlaylists() {
  const container = document.getElementById('playlists-list');
  container.innerHTML = '';
  const list = state.playlists?.playlists || [];
  list.forEach((item, idx) => {
    const row = document.createElement('div');
    row.className = 'row-card';
    const inline = document.createElement('div');
    inline.className = 'inline-row';

    const idIn = document.createElement('input');
    idIn.value = item.id || '';
    idIn.dir = 'ltr';
    idIn.placeholder = 'ID (مثل al1)';

    const nameIn = document.createElement('input');
    nameIn.value = item.name || '';
    nameIn.placeholder = 'اسم الباقة';

    const fileIn = document.createElement('input');
    fileIn.value = item.file || item.builtin || '';
    fileIn.dir = 'ltr';
    fileIn.placeholder = 'الملف أو builtin';

    const enChk = createPillCheck('مفعلة', item.enabled !== false);

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn btn-danger';
    delBtn.textContent = 'حذف';
    delBtn.addEventListener('click', () => {
      list.splice(idx, 1);
      renderPlaylists();
    });

    idIn.addEventListener('input', () => { item.id = idIn.value.trim(); });
    nameIn.addEventListener('input', () => { item.name = nameIn.value; });
    fileIn.addEventListener('input', () => {
      if (item.builtin !== undefined && !fileIn.value.endsWith('.json')) {
        item.builtin = fileIn.value.trim();
      } else {
        delete item.builtin;
        item.file = fileIn.value.trim();
      }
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
  document.getElementById('upd-tg-title').value = u.telegram?.title || '';
  document.getElementById('upd-tg-btn').value = u.telegram?.button_text || '';
  document.getElementById('upd-tg-url').value = u.telegram?.url || '';
  document.getElementById('upd-tg-msg').value = u.telegram?.message || '';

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
    input.addEventListener('input', () => {
      features[idx] = input.value;
    });
    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn btn-danger';
    delBtn.textContent = 'حذف';
    delBtn.addEventListener('click', () => {
      features.splice(idx, 1);
      renderUpdateFeatures();
    });
    inline.append(input, delBtn);
    container.appendChild(inline);
  });
}

function collectUpdate() {
  const prev = state.update || {};
  const prevU = prev.update || {};
  return {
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
      telegram: {
        ...(prevU.telegram || {}),
        enabled: document.getElementById('upd-tg-enabled').checked,
        title: document.getElementById('upd-tg-title').value.trim(),
        message: document.getElementById('upd-tg-msg').value,
        button_text: document.getElementById('upd-tg-btn').value.trim(),
        url: document.getElementById('upd-tg-url').value.trim()
      }
    }
  };
}

function hydrateControlAndMaint() {
  const c = state.control || {};
  document.getElementById('ctrl-enabled').checked = c.enabled !== false;
  document.getElementById('ctrl-message').value = c.message || '';

  const s = state.appStatus || {};
  document.getElementById('status-enabled').checked = s.app_enabled !== false;
  document.getElementById('status-notice').value = s.notice_message || '';
  document.getElementById('status-interval').value = s.refresh_interval_minutes ?? 1;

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
  if (url && /^https?:\/\//i.test(url)) {
    img.src = url;
    img.hidden = false;
  } else {
    img.hidden = true;
  }
}

function renderCodesList() {
  const container = document.getElementById('codes-list');
  container.innerHTML = '';
  const list = state.codes?.codes || [];
  list.forEach((item, idx) => {
    const row = document.createElement('div');
    row.className = 'row-card';
    const inline = document.createElement('div');
    inline.className = 'inline-row';

    const codeIn = document.createElement('input');
    codeIn.value = item.code || '';
    codeIn.dir = 'ltr';
    codeIn.placeholder = 'الكود';

    const nameIn = document.createElement('input');
    nameIn.value = item.name || '';
    nameIn.placeholder = 'الوصف';

    const plsIn = document.createElement('input');
    plsIn.value = Array.isArray(item.playlists) ? item.playlists.join(', ') : '*';
    plsIn.dir = 'ltr';
    plsIn.placeholder = '* أو builtin_1, al1';

    const enChk = createPillCheck('مفعل', item.enabled !== false);

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn btn-danger';
    delBtn.textContent = 'حذف';
    delBtn.addEventListener('click', () => {
      list.splice(idx, 1);
      renderCodesList();
    });

    codeIn.addEventListener('input', () => { item.code = codeIn.value.trim(); });
    nameIn.addEventListener('input', () => { item.name = nameIn.value; });
    plsIn.addEventListener('input', () => {
      item.playlists = plsIn.value.split(',').map((s) => s.trim()).filter(Boolean);
    });
    enChk.input.addEventListener('change', () => { item.enabled = enChk.input.checked; });

    inline.append(codeIn, nameIn, plsIn, enChk.wrap, delBtn);
    row.appendChild(inline);
    container.appendChild(row);
  });
}

function renderVipList() {
  const container = document.getElementById('vip-list');
  container.innerHTML = '';
  const list = state.vip?.channels || [];
  list.forEach((ch, idx) => {
    const row = document.createElement('div');
    row.className = 'row-card';
    const inline = document.createElement('div');
    inline.className = 'inline-row';

    const nameIn = document.createElement('input');
    nameIn.value = ch.name || '';
    nameIn.placeholder = 'اسم القناة';

    const urlIn = document.createElement('input');
    urlIn.value = ch.url || '';
    urlIn.dir = 'ltr';
    urlIn.placeholder = 'رابط الفيديو / البث';

    const enChk = createPillCheck('مفعلة', ch.enabled !== false);
    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn btn-danger';
    delBtn.textContent = 'حذف';
    delBtn.addEventListener('click', () => {
      list.splice(idx, 1);
      renderVipList();
    });

    nameIn.addEventListener('input', () => { ch.name = nameIn.value; });
    urlIn.addEventListener('input', () => { ch.url = urlIn.value.trim(); });
    enChk.input.addEventListener('change', () => { ch.enabled = enChk.input.checked; });

    inline.append(nameIn, urlIn, enChk.wrap, delBtn);
    row.appendChild(inline);
    container.appendChild(row);
  });
}

function renderDnsList() {
  const container = document.getElementById('dns-list');
  container.innerHTML = '';
  const list = state.dns?.dns_system?.servers || [];
  list.forEach((srv, idx) => {
    const row = document.createElement('div');
    row.className = 'row-card';
    const inline = document.createElement('div');
    inline.className = 'inline-row';

    const nameIn = document.createElement('input');
    nameIn.value = srv.name || '';
    nameIn.placeholder = 'اسم السيرفر';

    const urlIn = document.createElement('input');
    urlIn.value = srv.url || '';
    urlIn.dir = 'ltr';
    urlIn.placeholder = 'http://...';

    const enChk = createPillCheck('مفعل', srv.enabled !== false);
    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn btn-danger';
    delBtn.textContent = 'حذف';
    delBtn.addEventListener('click', () => {
      list.splice(idx, 1);
      renderDnsList();
    });

    nameIn.addEventListener('input', () => { srv.name = nameIn.value; });
    urlIn.addEventListener('input', () => { srv.url = urlIn.value.trim(); });
    enChk.input.addEventListener('change', () => { srv.enabled = enChk.input.checked; });

    inline.append(nameIn, urlIn, enChk.wrap, delBtn);
    row.appendChild(inline);
    container.appendChild(row);
  });
}

// ---------- LOAD ALL DATA ----------
async function loadAllData() {
  checkGitHubPill();
  document.getElementById('cfg-gh-token').value = getGitHubToken();
  document.getElementById('cfg-gh-branch').value = getActiveBranch();

  const tasks = [
    loadFirebaseStats().catch((e) => showToast(`إحصائيات Firebase: ${e.message}`, 'error')),
    readJsonFile('ads.json').then((d) => { state.ads = d; hydrateAds(); }).catch((e) => showToast(e.message, 'error')),
    readJsonFile('playlists.json').then((d) => { state.playlists = d; renderPlaylists(); }).catch((e) => showToast(e.message, 'error')),
    readJsonFile('update.json').then((d) => { state.update = d; hydrateUpdate(); }).catch((e) => showToast(e.message, 'error')),
    readJsonFile('control.json').then((d) => { state.control = d; }).catch(() => {}),
    readJsonFile('app_status.json').then((d) => { state.appStatus = d; }).catch(() => {}),
    readJsonFile('maintenance.json').then((d) => { state.maintenance = d; }).catch(() => {}),
    readJsonFile('telegram.json').then((d) => { state.telegram = d; }).catch(() => {}),
    readJsonFile('promo.json').then((d) => { state.promo = d; }).catch(() => {}),
    readJsonFile('codes.json').then((d) => { state.codes = d; }).catch(() => {}),
    readJsonFile('vip.json').then((d) => { state.vip = d; }).catch(() => {}),
    readJsonFile('dns.json').then((d) => { state.dns = d; }).catch(() => {})
  ];

  // Discover all al*.json files dynamically
  const xtreamPromise = listRepoRootFiles()
    .then(async (entries) => {
      const alFiles = entries
        .filter((f) => f.type === 'file' && /^al\d+\.json$/i.test(f.name))
        .map((f) => f.name)
        .sort((a, b) => {
          const na = parseInt(a.match(/\d+/)[0], 10);
          const nb = parseInt(b.match(/\d+/)[0], 10);
          return na - nb;
        });
      state.xtreamFiles = alFiles;
      await Promise.all(
        alFiles.map(async (fn) => {
          try {
            const obj = await readJsonFile(fn);
            state.xtreamData.set(fn, obj);
          } catch {
            // skip unreadable file
          }
        })
      );
      renderXtreamList();
    })
    .catch((e) => showToast(e.message, 'error'));

  await Promise.all([...tasks, xtreamPromise]);
  hydrateControlAndMaint();
  hydrateExtras();
  updateStatusChips();
}

// ---------- EVENT BINDINGS ----------
function bindEvents() {
  // Auth form
  const authForm = document.getElementById('auth-form');
  const codeInput = document.getElementById('vault-code-input');
  const authErr = document.getElementById('auth-error');
  const authBtn = document.getElementById('auth-submit-btn');

  document.getElementById('toggle-code-vis').addEventListener('click', () => {
    codeInput.type = codeInput.type === 'password' ? 'text' : 'password';
  });

  authForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    authErr.hidden = true;
    setBusy(authBtn, true, 'جاري التحقق من الخزنة...');
    try {
      const ok = await verifyVaultCode(codeInput.value);
      if (!ok) {
        authErr.textContent = 'كود التفعيل غير صحيح.';
        authErr.hidden = false;
        return;
      }
      setUnlocked(document.getElementById('remember-session').checked);
      document.getElementById('auth-screen').hidden = true;
      document.getElementById('app-shell').hidden = false;
      showToast('تم فتح الخزنة بنجاح', 'success');
      loadAllData();
    } catch {
      authErr.textContent = 'حدث خطأ أثناء التحقق.';
      authErr.hidden = false;
    } finally {
      setBusy(authBtn, false);
    }
  });

  // Navigation & mobile drawer
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });
  document.getElementById('mobile-menu-btn').addEventListener('click', openMobileSidebar);
  document.getElementById('sidebar-close-btn').addEventListener('click', closeMobileSidebar);
  document.getElementById('sidebar-backdrop').addEventListener('click', closeMobileSidebar);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeMobileSidebar();
  });

  document.getElementById('logout-btn').addEventListener('click', lockVault);
  document.getElementById('refresh-all-btn').addEventListener('click', () => {
    showToast('جاري تحديث كافة البيانات...');
    loadAllData();
  });
  document.getElementById('quick-refresh-mobile').addEventListener('click', loadAllData);

  // Chart range segmented buttons
  document.querySelectorAll('.seg-btn[data-days]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.seg-btn[data-days]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      updateDailyChartRange(Number(btn.dataset.days) || 14);
    });
  });

  // Save Ads
  document.getElementById('save-ads-btn').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    setBusy(btn, true);
    try {
      const payload = collectAds();
      await saveJsonFile('ads.json', payload, 'Update ads.json from dashboard');
      state.ads = payload;
      updateStatusChips();
      showToast('تم حفظ ونشر إعدادات الإعلانات', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(btn, false);
    }
  });

  // Playlists add & save
  document.getElementById('add-playlist-row-btn').addEventListener('click', () => {
    if (!state.playlists) state.playlists = { playlists: [] };
    state.playlists.playlists.push({
      id: `al${state.xtreamFiles.length + 1}`,
      file: `al${state.xtreamFiles.length + 1}.json`,
      name: 'باقة جديدة',
      enabled: true
    });
    renderPlaylists();
  });

  document.getElementById('save-playlists-btn').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    setBusy(btn, true);
    try {
      await saveJsonFile('playlists.json', state.playlists, 'Update playlists.json from dashboard');
      showToast('تم حفظ الباقات بنجاح', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(btn, false);
    }
  });

  // Add Xtream modal
  const xtModal = document.getElementById('add-xtream-modal');
  document.getElementById('add-xtream-btn').addEventListener('click', () => {
    const nextNum = state.xtreamFiles.length + 1;
    document.getElementById('new-xt-filename').value = `al${nextNum}.json`;
    document.getElementById('new-xt-source').value = '';
    xtModal.showModal();
  });
  document.getElementById('close-xtream-modal').addEventListener('click', () => xtModal.close());
  document.getElementById('cancel-xtream-modal').addEventListener('click', () => xtModal.close());
  document.getElementById('add-xtream-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fn = document.getElementById('new-xt-filename').value.trim();
    const src = document.getElementById('new-xt-source').value.trim();
    if (!/^al\d+\.json$/i.test(fn)) {
      showToast('يجب أن يكون اسم الملف بصيغة al8.json مثلاً', 'error');
      return;
    }
    const payload = {
      source: src,
      live: true,
      movies: true,
      series: true,
      auto_detect: true,
      auto_update: true,
      read_group_title: true,
      read_tvg_name: true,
      read_tvg_logo: true,
      read_stream_url: true,
      detect_episodes: true,
      detect_seasons: true,
      preserve_urls: true,
      remove_duplicates: true
    };
    try {
      await saveJsonFile(fn, payload, `Add ${fn} from dashboard`);
      if (!state.xtreamFiles.includes(fn)) state.xtreamFiles.push(fn);
      state.xtreamData.set(fn, payload);
      renderXtreamList();
      xtModal.close();
      showToast(`تم إنشاء ${fn} بنجاح`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  // Update features & save
  document.getElementById('add-feature-btn').addEventListener('click', () => {
    if (!state.update) state.update = { update: { features: [] } };
    if (!state.update.update.features) state.update.update.features = [];
    state.update.update.features.push('');
    renderUpdateFeatures();
  });
  document.getElementById('save-update-btn').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    setBusy(btn, true);
    try {
      const payload = collectUpdate();
      await saveJsonFile('update.json', payload, 'Update update.json from dashboard');
      state.update = payload;
      updateStatusChips();
      showToast('تم حفظ ونشر التحديث بنجاح', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(btn, false);
    }
  });

  // Control, Status, Maintenance
  document.getElementById('save-control-btn').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    setBusy(btn, true);
    try {
      const payload = {
        enabled: document.getElementById('ctrl-enabled').checked,
        message: document.getElementById('ctrl-message').value.trim()
      };
      await saveJsonFile('control.json', payload, 'Update control.json from dashboard');
      state.control = payload;
      updateStatusChips();
      showToast('تم حفظ حالة التطبيق', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(btn, false);
    }
  });

  document.getElementById('save-status-btn').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    setBusy(btn, true);
    try {
      const payload = {
        ...(state.appStatus || {}),
        app_enabled: document.getElementById('status-enabled').checked,
        notice_message: document.getElementById('status-notice').value.trim(),
        refresh_interval_minutes: Number(document.getElementById('status-interval').value) || 1
      };
      await saveJsonFile('app_status.json', payload, 'Update app_status.json from dashboard');
      state.appStatus = payload;
      showToast('تم حفظ الوضع التجريبي بنجاح', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(btn, false);
    }
  });

  document.getElementById('save-maint-btn').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    setBusy(btn, true);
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
      await saveJsonFile('maintenance.json', payload, 'Update maintenance.json from dashboard');
      state.maintenance = payload;
      updateStatusChips();
      showToast('تم حفظ إعدادات الصيانة بنجاح', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(btn, false);
    }
  });

  // Extras: Telegram, Promo, Codes, VIP, DNS
  document.getElementById('save-tg-btn').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    setBusy(btn, true);
    try {
      const payload = {
        telegram_popup: {
          ...(state.telegram?.telegram_popup || {}),
          enabled: document.getElementById('tg-enabled').checked,
          title: document.getElementById('tg-title').value.trim(),
          channel_url: document.getElementById('tg-url').value.trim(),
          button_text: document.getElementById('tg-btn').value.trim(),
          later_button_text: document.getElementById('tg-later').value.trim(),
          show_interval_hours: Number(document.getElementById('tg-interval').value) || 24,
          message: document.getElementById('tg-msg').value
        }
      };
      await saveJsonFile('telegram.json', payload, 'Update telegram.json from dashboard');
      state.telegram = payload;
      showToast('تم حفظ نافذة التيليجرام', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(btn, false);
    }
  });

  document.getElementById('promo-image').addEventListener('input', (e) => {
    updatePromoPreview(e.target.value.trim());
  });
  document.getElementById('save-promo-btn').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    setBusy(btn, true);
    try {
      const payload = {
        enabled: document.getElementById('promo-enabled').checked,
        image: document.getElementById('promo-image').value.trim()
      };
      await saveJsonFile('promo.json', payload, 'Update promo.json from dashboard');
      state.promo = payload;
      showToast('تم حفظ البانر الترويجي', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(btn, false);
    }
  });

  document.getElementById('add-code-btn').addEventListener('click', () => {
    if (!state.codes) state.codes = { codes: [] };
    if (!state.codes.codes) state.codes.codes = [];
    state.codes.codes.push({ code: '', name: '', enabled: true, playlists: ['*'], expires_at: '' });
    renderCodesList();
  });
  document.getElementById('save-codes-btn').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    setBusy(btn, true);
    try {
      const payload = {
        ...(state.codes || {}),
        require_activation_code: document.getElementById('codes-required').checked,
        telegram_url: document.getElementById('codes-tg-url').value.trim(),
        expired_message: document.getElementById('codes-expired-msg').value.trim(),
        codes: state.codes?.codes || []
      };
      await saveJsonFile('codes.json', payload, 'Update codes.json from dashboard');
      state.codes = payload;
      showToast('تم حفظ أكواد التفعيل', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(btn, false);
    }
  });

  document.getElementById('add-vip-btn').addEventListener('click', () => {
    if (!state.vip) state.vip = { channels: [] };
    if (!state.vip.channels) state.vip.channels = [];
    const nextIdx = state.vip.channels.length + 1;
    state.vip.channels.push({ id: `vip${nextIdx}`, name: '', type: 'mp4', url: '', enabled: true, order: nextIdx });
    renderVipList();
  });
  document.getElementById('save-vip-btn').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    setBusy(btn, true);
    try {
      const payload = {
        ...(state.vip || {}),
        enabled: document.getElementById('vip-enabled').checked,
        name: document.getElementById('vip-name').value.trim(),
        channels: state.vip?.channels || []
      };
      await saveJsonFile('vip.json', payload, 'Update vip.json from dashboard');
      state.vip = payload;
      showToast('تم حفظ قنوات VIP', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(btn, false);
    }
  });

  document.getElementById('add-dns-btn').addEventListener('click', () => {
    if (!state.dns) state.dns = { dns_system: { servers: [] } };
    if (!state.dns.dns_system.servers) state.dns.dns_system.servers = [];
    const n = state.dns.dns_system.servers.length + 1;
    state.dns.dns_system.servers.push({ id: `server_${n}`, name: `Server ${n}`, url: '', enabled: true });
    renderDnsList();
  });
  document.getElementById('save-dns-btn').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    setBusy(btn, true);
    try {
      const payload = {
        dns_system: {
          ...(state.dns?.dns_system || {}),
          enabled: document.getElementById('dns-enabled').checked,
          parallel_check: document.getElementById('dns-parallel').checked,
          timeout: Number(document.getElementById('dns-timeout').value) || 8,
          servers: state.dns?.dns_system?.servers || []
        }
      };
      await saveJsonFile('dns.json', payload, 'Update dns.json from dashboard');
      state.dns = payload;
      showToast('تم حفظ سيرفرات DNS', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(btn, false);
    }
  });

  // Settings / GitHub token
  document.getElementById('save-token-btn').addEventListener('click', () => {
    saveGitHubToken(document.getElementById('cfg-gh-token').value);
    setActiveBranch(document.getElementById('cfg-gh-branch').value);
    showToast('تم حفظ المفتاح والفرع في المتصفح', 'success');
    checkGitHubPill();
  });
  document.getElementById('test-token-btn').addEventListener('click', async () => {
    try {
      const info = await testGitHubConnection();
      showToast(`الاتصال ناجح: ${info.fullName} (صلاحية النشر: ${info.canPush ? 'نعم' : 'لا'})`, 'success');
    } catch (err) {
      showToast(`فشل الاتصال: ${err.message}`, 'error');
    }
  });
  document.getElementById('reset-token-btn').addEventListener('click', () => {
    clearSavedGitHubToken();
    document.getElementById('cfg-gh-token').value = getGitHubToken();
    showToast('تمت استعادة المفتاح الافتراضي');
    checkGitHubPill();
  });
}

// ---------- BOOT ----------
bindEvents();
if (isUnlocked()) {
  document.getElementById('auth-screen').hidden = true;
  document.getElementById('app-shell').hidden = false;
  loadAllData();
}
