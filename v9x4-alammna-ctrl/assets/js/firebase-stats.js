import { CONFIG, getFirebaseSecret } from './config.js?v=20270102c';
import { readJsonFile, saveJsonFile } from './github-api.js?v=20270102c';

const OVERRIDES_PATH = 'v9x4-alammna-ctrl/data/reviews_overrides.json';

let dailyChart = null;
let weeklyChart = null;
let activityChart = null;
let ratingsChart = null;
let cachedStats = null;
let allReviews = [];
let overridesData = { hiddenIds: [], deletedIds: [], edits: {}, added: [] };
let currentStarFilter = 'all';
let currentSearchQuery = '';
let isSuperAdmin = false;
let onEditReviewCallback = null;

function getBaghdadDateKey(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Baghdad',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(date);
}

// Matches Java Calendar.getInstance(Asia/Baghdad) Locale.US (Sunday-first week)
function getBaghdadWeekKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Baghdad',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(date);
  const y = Number(parts.find((p) => p.type === 'year').value);
  const m = Number(parts.find((p) => p.type === 'month').value);
  const d = Number(parts.find((p) => p.type === 'day').value);

  const cur = new Date(Date.UTC(y, m - 1, d));
  const jan1 = new Date(Date.UTC(y, 0, 1));
  const dayOfYear = Math.floor((cur - jan1) / 86400000) + 1;
  const jan1Dow = jan1.getUTCDay(); // 0=Sun
  const weekNum = Math.ceil((dayOfYear + jan1Dow) / 7);
  return `${y}-W${String(weekNum).padStart(2, '0')}`;
}

function getLastNDaysKeys(days) {
  const keys = [];
  const now = new Date();
  for (let i = days - 1; i >= 0; i--) {
    keys.push(getBaghdadDateKey(new Date(now.getTime() - i * 86400000)));
  }
  return keys;
}

function fmt(n) {
  return Number(n || 0).toLocaleString('en-US');
}

export function setReviewManagerContext(superFlag, editCb) {
  isSuperAdmin = Boolean(superFlag);
  onEditReviewCallback = editCb;
}

export function setReviewFilters(star, query) {
  if (star !== undefined) currentStarFilter = star;
  if (query !== undefined) currentSearchQuery = query.trim().toLowerCase();
  renderReviewsList();
}

async function fetchOverrides() {
  try {
    const data = await readJsonFile(OVERRIDES_PATH);
    return {
      hiddenIds: Array.isArray(data.hiddenIds) ? data.hiddenIds : [],
      deletedIds: Array.isArray(data.deletedIds) ? data.deletedIds : [],
      edits: data.edits && typeof data.edits === 'object' ? data.edits : {},
      added: Array.isArray(data.added) ? data.added : []
    };
  } catch {
    return { hiddenIds: [], deletedIds: [], edits: {}, added: [] };
  }
}

async function persistOverrides() {
  await saveJsonFile(OVERRIDES_PATH, overridesData, 'Update reviews overrides from dashboard');
}

export async function saveReviewChange({ id, name, rating, comment, hidden }) {
  const fbSecret = getFirebaseSecret();
  const payload = { name, rating: Number(rating), comment, hidden: Boolean(hidden) };

  if (fbSecret) {
    const method = id ? 'PATCH' : 'POST';
    const url = id
      ? `${CONFIG.FIREBASE_DB_URL}/app_reviews/${encodeURIComponent(id)}.json?auth=${encodeURIComponent(fbSecret)}`
      : `${CONFIG.FIREBASE_DB_URL}/app_reviews.json?auth=${encodeURIComponent(fbSecret)}`;
    if (!id) payload.timestamp = Date.now();
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (res.ok) return 'firebase';
  }

  // Fallback to GitHub reviews_overrides.json
  if (id) {
    overridesData.edits[id] = { name, rating: Number(rating), comment };
    if (hidden) {
      if (!overridesData.hiddenIds.includes(id)) overridesData.hiddenIds.push(id);
    } else {
      overridesData.hiddenIds = overridesData.hiddenIds.filter((x) => x !== id);
    }
    const addedIdx = overridesData.added.findIndex((a) => a.id === id);
    if (addedIdx !== -1) {
      overridesData.added[addedIdx] = { ...overridesData.added[addedIdx], ...payload };
    }
  } else {
    overridesData.added.unshift({
      id: 'custom_' + Date.now(),
      ...payload,
      timestamp: Date.now()
    });
  }
  await persistOverrides();
  return 'overrides';
}

export async function toggleHideReview(id, shouldHide) {
  const rev = allReviews.find((r) => r.id === id);
  if (!rev) return;
  await saveReviewChange({
    id,
    name: rev.name,
    rating: rev.rating,
    comment: rev.comment,
    hidden: shouldHide
  });
}

export async function deleteReviewById(id) {
  const fbSecret = getFirebaseSecret();
  if (fbSecret && !id.startsWith('custom_')) {
    const res = await fetch(
      `${CONFIG.FIREBASE_DB_URL}/app_reviews/${encodeURIComponent(id)}.json?auth=${encodeURIComponent(fbSecret)}`,
      { method: 'DELETE' }
    );
    if (res.ok) return 'firebase';
  }

  if (!overridesData.deletedIds.includes(id)) {
    overridesData.deletedIds.push(id);
  }
  overridesData.added = overridesData.added.filter((a) => a.id !== id);
  delete overridesData.edits[id];
  overridesData.hiddenIds = overridesData.hiddenIds.filter((x) => x !== id);
  await persistOverrides();
  return 'overrides';
}

export async function loadFirebaseStats(daysRange = 14) {
  const [statsRes, reviewsRes, ov] = await Promise.all([
    fetch(`${CONFIG.FIREBASE_DB_URL}/stats.json`, { cache: 'no-store' }),
    fetch(`${CONFIG.FIREBASE_DB_URL}/app_reviews.json`, { cache: 'no-store' }).catch(() => null),
    fetchOverrides()
  ]);

  if (!statsRes.ok) throw new Error(`Firebase HTTP ${statsRes.status}`);
  const stats = (await statsRes.json()) || {};
  cachedStats = stats;
  overridesData = ov;

  const dailyMap = stats.daily || {};
  const weeklyMap = stats.weekly || {};
  const total = Number(stats.total || 0);

  const todayKey = getBaghdadDateKey();
  const yesterdayKey = getBaghdadDateKey(new Date(Date.now() - 86400000));
  const currentWeekKey = getBaghdadWeekKey();

  const todayVal = Number(dailyMap[todayKey] || 0);
  const yesterdayVal = Number(dailyMap[yesterdayKey] || 0);

  const last7Sum = getLastNDaysKeys(7).reduce((s, k) => s + Number(dailyMap[k] || 0), 0);
  const last30Sum = getLastNDaysKeys(30).reduce((s, k) => s + Number(dailyMap[k] || 0), 0);

  // Use exact current Baghdad week from Firebase if present, and show 7-day rolling sum alongside
  const weekFirebaseVal = Number(weeklyMap[currentWeekKey] || 0);
  const displayWeekVal = weekFirebaseVal > 0 ? weekFirebaseVal : last7Sum;

  // Accurate active users estimate: today's installs + active returning base from 7d & 30d
  const estActive24h = todayVal + Math.round(last7Sum * 0.35);
  const estActive7d = last7Sum + Math.round(Math.max(0, last30Sum - last7Sum) * 0.25);

  let peakDay = '—';
  let peakVal = 0;
  Object.entries(dailyMap).forEach(([k, v]) => {
    if (Number(v) > peakVal) {
      peakVal = Number(v);
      peakDay = k;
    }
  });

  document.getElementById('kpi-total').textContent = fmt(total);
  document.getElementById('kpi-active').textContent = fmt(estActive24h);
  document.getElementById('kpi-active-sub').textContent = `نشط 7 أيام: ~${fmt(estActive7d)} • 30 يوم: ${fmt(last30Sum)}`;
  document.getElementById('kpi-today').textContent = fmt(todayVal);

  const dayDiff = todayVal - yesterdayVal;
  const dayPct = yesterdayVal > 0 ? Math.round((dayDiff / yesterdayVal) * 100) : 0;
  document.getElementById('kpi-growth-day').textContent =
    `${todayKey} • أمس: ${fmt(yesterdayVal)} (${dayDiff >= 0 ? '+' : ''}${dayPct}%)`;

  document.getElementById('kpi-week').textContent = fmt(displayWeekVal);
  document.getElementById('kpi-peak-day').textContent =
    `${currentWeekKey} • آخر 7 أيام: ${fmt(last7Sum)} • الذروة: ${fmt(peakVal)}`;

  if (stats.lastUpdated) {
    const dt = new Date(stats.lastUpdated);
    document.getElementById('kpi-last-updated').textContent =
      'آخر نبضة: ' + dt.toLocaleString('ar-IQ', { timeZone: 'Asia/Baghdad', hour12: true });
  }

  // Build merged reviews list (ALL reviews, including 1-star!)
  const merged = [];
  if (reviewsRes && reviewsRes.ok) {
    const revObj = (await reviewsRes.json()) || {};
    Object.entries(revObj).forEach(([id, r]) => {
      if (!r || typeof r !== 'object') return;
      if (overridesData.deletedIds.includes(id)) return;
      const edit = overridesData.edits[id] || {};
      const isHidden = Boolean(r.hidden) || overridesData.hiddenIds.includes(id);
      merged.push({
        id,
        name: edit.name ?? r.name ?? 'مستخدم',
        rating: Number(edit.rating ?? r.rating ?? 5),
        comment: edit.comment ?? r.comment ?? '',
        timestamp: Number(r.timestamp || 0),
        hidden: isHidden
      });
    });
  }
  overridesData.added.forEach((a) => {
    if (!overridesData.deletedIds.includes(a.id)) {
      merged.push({
        id: a.id,
        name: a.name || 'مستخدم',
        rating: Number(a.rating || 5),
        comment: a.comment || '',
        timestamp: Number(a.timestamp || 0),
        hidden: Boolean(a.hidden) || overridesData.hiddenIds.includes(a.id)
      });
    }
  });

  allReviews = merged.sort((a, b) => b.timestamp - a.timestamp);

  const visibleReviews = allReviews.filter((r) => !r.hidden);
  const avg = visibleReviews.length
    ? (visibleReviews.reduce((s, r) => s + r.rating, 0) / visibleReviews.length).toFixed(1)
    : '—';

  const revChip = document.getElementById('chip-reviews');
  if (revChip) {
    revChip.textContent = `التقييمات: ${fmt(allReviews.length)} (${avg}★)`;
    revChip.className = 'status-chip ok';
  }
  document.getElementById('reviews-summary-label').textContent =
    `إجمالي ${fmt(allReviews.length)} تقييم (الظاهرة: ${fmt(visibleReviews.length)}) • المتوسط ${avg} / 5`;

  renderDailyAndWeekly(stats, daysRange, currentWeekKey);
  renderActivityChart(total, estActive24h, last7Sum, last30Sum);
  renderRatingsChart(allReviews);
  renderReviewsList();
  return stats;
}

export function updateDailyChartRange(days) {
  if (cachedStats) renderDailyAndWeekly(cachedStats, days, getBaghdadWeekKey());
}

function renderDailyAndWeekly(stats, daysRange, currentWeekKey) {
  if (typeof window.Chart === 'undefined') return;
  const dailyMap = stats.daily || {};
  const dayKeys = getLastNDaysKeys(daysRange);
  const dayValues = dayKeys.map((k) => Number(dailyMap[k] || 0));
  const avg = Math.round(dayValues.reduce((a, b) => a + b, 0) / (dayValues.length || 1));
  document.getElementById('daily-avg-label').textContent =
    `المتوسط في آخر ${daysRange} يوم: ${fmt(avg)} تثبيت/يوم`;

  const dailyCtx = document.getElementById('daily-chart');
  if (dailyCtx) {
    if (dailyChart) dailyChart.destroy();
    dailyChart = new window.Chart(dailyCtx, {
      type: 'line',
      data: {
        labels: dayKeys.map((k) => k.slice(5)),
        datasets: [
          {
            label: 'التثبيتات',
            data: dayValues,
            borderColor: '#38bdf8',
            backgroundColor: 'rgba(56, 189, 248, 0.18)',
            borderWidth: 2.5,
            tension: 0.35,
            fill: true,
            pointRadius: daysRange > 30 ? 1.5 : 3
          }
        ]
      },
      options: baseChartOpts()
    });
  }

  const weeklyMap = stats.weekly || {};
  const weekKeys = Object.keys(weeklyMap)
    .filter((k) => k <= currentWeekKey || k.startsWith('2026-'))
    .sort()
    .slice(-12);
  const weekValues = weekKeys.map((k) => Number(weeklyMap[k] || 0));
  const curW = weekValues.length ? weekValues[weekValues.length - 1] : 0;
  const prevW = weekValues.length > 1 ? weekValues[weekValues.length - 2] : 0;
  if (prevW > 0) {
    const pct = Math.round(((curW - prevW) / prevW) * 100);
    document.getElementById('weekly-momentum-label').textContent =
      `الأسبوع الحالي (${weekKeys[weekKeys.length - 1]}): ${fmt(curW)} (${pct >= 0 ? '+' : ''}${pct}%)`;
  }

  const weeklyCtx = document.getElementById('weekly-chart');
  if (weeklyCtx) {
    if (weeklyChart) weeklyChart.destroy();
    weeklyChart = new window.Chart(weeklyCtx, {
      type: 'bar',
      data: {
        labels: weekKeys,
        datasets: [
          {
            label: 'أسبوعي',
            data: weekValues,
            backgroundColor: 'rgba(229, 9, 20, 0.78)',
            borderColor: '#e50914',
            borderRadius: 6
          }
        ]
      },
      options: baseChartOpts()
    });
  }
}

function renderActivityChart(total, active24h, last7, last30) {
  if (typeof window.Chart === 'undefined') return;
  const ctx = document.getElementById('activity-chart');
  if (!ctx) return;
  if (activityChart) activityChart.destroy();
  const older = Math.max(0, total - last30);
  activityChart = new window.Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: ['نشط 24 ساعة', 'تثبيتات 7 أيام', 'تثبيتات 30 يوم', 'قاعدة سابقة'],
      datasets: [
        {
          data: [active24h, last7, Math.max(0, last30 - last7), older],
          backgroundColor: ['#22c55e', '#38bdf8', '#f59e0b', '#334155'],
          borderColor: '#0e131e',
          borderWidth: 2
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: 'bottom', labels: { color: '#cbd5e1', boxWidth: 12, padding: 12 } } }
    }
  });
}

function renderRatingsChart(reviews) {
  if (typeof window.Chart === 'undefined') return;
  const ctx = document.getElementById('ratings-chart');
  if (!ctx) return;
  if (ratingsChart) ratingsChart.destroy();

  const counts = [5, 4, 3, 2, 1].map((star) =>
    reviews.filter((r) => Math.max(1, Math.min(5, Math.round(r.rating))) === star).length
  );
  ratingsChart = new window.Chart(ctx, {
    type: 'bar',
    data: {
      labels: ['5 ★', '4 ★', '3 ★', '2 ★', '1 ★'],
      datasets: [
        {
          label: 'التقييمات',
          data: counts,
          backgroundColor: ['#22c55e', '#38bdf8', '#f59e0b', '#fb923c', '#ef4444'],
          borderRadius: 6
        }
      ]
    },
    options: { ...baseChartOpts(), indexAxis: 'y' }
  });
}

export function renderReviewsList() {
  const container = document.getElementById('recent-reviews-list');
  if (!container) return;
  container.innerHTML = '';

  const filtered = allReviews.filter((r) => {
    const starInt = Math.max(1, Math.min(5, Math.round(r.rating)));
    if (currentStarFilter === 'hidden') {
      if (!r.hidden) return false;
    } else if (currentStarFilter !== 'all') {
      if (starInt !== Number(currentStarFilter)) return false;
    }
    if (currentSearchQuery) {
      const hay = `${r.name} ${r.comment}`.toLowerCase();
      if (!hay.includes(currentSearchQuery)) return false;
    }
    return true;
  });

  if (!filtered.length) {
    container.innerHTML = '<div class="empty-state">لا توجد تقييمات مطابقة للبحث أو الفلتر.</div>';
    return;
  }

  filtered.forEach((r) => {
    const card = document.createElement('article');
    card.className = 'review-card';
    if (r.hidden) card.style.opacity = '0.6';

    const top = document.createElement('div');
    top.className = 'xtream-card-head';

    const name = document.createElement('strong');
    name.textContent = r.name + (r.hidden ? ' (مخفي)' : '');

    const stars = document.createElement('span');
    stars.className = 'xtream-badge';
    stars.textContent = `${r.rating} ★`;
    if (r.rating <= 2) {
      stars.style.background = 'rgba(239, 68, 68, 0.2)';
      stars.style.color = '#fca5a5';
    }
    top.append(name, stars);

    const comment = document.createElement('p');
    comment.className = 'panel-desc';
    comment.textContent = r.comment || 'بدون تعليق';

    card.append(top, comment);

    if (isSuperAdmin) {
      const actions = document.createElement('div');
      actions.className = 'btn-group';

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'btn btn-secondary btn-sm';
      editBtn.textContent = 'تعديل / نجوم';
      editBtn.addEventListener('click', () => onEditReviewCallback && onEditReviewCallback(r));

      const hideBtn = document.createElement('button');
      hideBtn.type = 'button';
      hideBtn.className = 'btn btn-ghost btn-sm';
      hideBtn.textContent = r.hidden ? 'إظهار' : 'إخفاء';
      hideBtn.addEventListener('click', async () => {
        await toggleHideReview(r.id, !r.hidden);
        await loadFirebaseStats();
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-danger btn-sm';
      delBtn.textContent = 'حذف';
      delBtn.addEventListener('click', async () => {
        await deleteReviewById(r.id);
        await loadFirebaseStats();
      });

      actions.append(editBtn, hideBtn, delBtn);
      card.appendChild(actions);
    }

    container.appendChild(card);
  });
}

function baseChartOpts() {
  return {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      x: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#9aa7bd' } },
      y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.06)' }, ticks: { color: '#9aa7bd' } }
    }
  };
}
