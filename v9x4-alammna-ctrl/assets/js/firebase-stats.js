import { CONFIG } from './config.js?v=20270102b';

let dailyChart = null;
let weeklyChart = null;
let activityChart = null;
let ratingsChart = null;
let cachedStats = null;
let cachedReviews = [];

function getBaghdadDateKey(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Baghdad',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(date);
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

export async function loadFirebaseStats(daysRange = 14) {
  const [statsRes, reviewsRes] = await Promise.all([
    fetch(`${CONFIG.FIREBASE_DB_URL}/stats.json`, { cache: 'no-store' }),
    fetch(`${CONFIG.FIREBASE_DB_URL}/app_reviews.json`, { cache: 'no-store' }).catch(() => null)
  ]);

  if (!statsRes.ok) throw new Error(`Firebase HTTP ${statsRes.status}`);
  const stats = (await statsRes.json()) || {};
  cachedStats = stats;

  const dailyMap = stats.daily || {};
  const weeklyMap = stats.weekly || {};
  const total = Number(stats.total || 0);

  const todayKey = getBaghdadDateKey();
  const yesterdayKey = getBaghdadDateKey(new Date(Date.now() - 86400000));
  const todayVal = Number(dailyMap[todayKey] || 0);
  const yesterdayVal = Number(dailyMap[yesterdayKey] || 0);

  const last7Sum = getLastNDaysKeys(7).reduce((s, k) => s + Number(dailyMap[k] || 0), 0);
  const last30Sum = getLastNDaysKeys(30).reduce((s, k) => s + Number(dailyMap[k] || 0), 0);

  // Estimate active users (daily pulse + 7d retention factor + 30d cohort)
  const estActive24h = Math.max(todayVal, Math.round(last7Sum * 0.42));
  const estActive7d = Math.round(last7Sum + Math.max(0, last30Sum - last7Sum) * 0.25);

  const weekKeys = Object.keys(weeklyMap).sort();
  const latestWeekKey = weekKeys.length ? weekKeys[weekKeys.length - 1] : '—';
  const prevWeekKey = weekKeys.length > 1 ? weekKeys[weekKeys.length - 2] : null;
  const latestWeekVal = Number(weeklyMap[latestWeekKey] || 0);
  const prevWeekVal = prevWeekKey ? Number(weeklyMap[prevWeekKey] || 0) : 0;

  // Peak day overall
  let peakDay = '—';
  let peakVal = 0;
  Object.entries(dailyMap).forEach(([k, v]) => {
    if (Number(v) > peakVal) {
      peakVal = Number(v);
      peakDay = k;
    }
  });

  // Update KPIs
  document.getElementById('kpi-total').textContent = fmt(total);
  document.getElementById('kpi-active').textContent = `${fmt(estActive24h)}`;
  document.getElementById('kpi-active-sub').textContent = `أسبوعي نشط ~ ${fmt(estActive7d)} جهاز`;
  document.getElementById('kpi-today').textContent = fmt(todayVal);

  const dayDiff = todayVal - yesterdayVal;
  const dayPct = yesterdayVal > 0 ? Math.round((dayDiff / yesterdayVal) * 100) : 0;
  document.getElementById('kpi-growth-day').textContent =
    `أمس: ${fmt(yesterdayVal)} (${dayDiff >= 0 ? '+' : ''}${dayPct}%)`;

  document.getElementById('kpi-week').textContent = fmt(latestWeekVal);
  document.getElementById('kpi-peak-day').textContent = `أعلى يوم: ${peakDay} (${fmt(peakVal)})`;

  if (stats.lastUpdated) {
    const dt = new Date(stats.lastUpdated);
    document.getElementById('kpi-last-updated').textContent =
      'آخر نبضة: ' + dt.toLocaleString('ar-IQ', { timeZone: 'Asia/Baghdad', hour12: true });
  }

  if (prevWeekVal > 0) {
    const wPct = Math.round(((latestWeekVal - prevWeekVal) / prevWeekVal) * 100);
    document.getElementById('weekly-momentum-label').textContent =
      `الأسبوع السابق: ${fmt(prevWeekVal)} (${wPct >= 0 ? '+' : ''}${wPct}%)`;
  }

  // Reviews
  cachedReviews = [];
  if (reviewsRes && reviewsRes.ok) {
    const revObj = (await reviewsRes.json()) || {};
    cachedReviews = Object.values(revObj)
      .filter((r) => r && typeof r === 'object')
      .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  }

  const rated = cachedReviews.filter((r) => typeof r.rating === 'number');
  const avg = rated.length
    ? (rated.reduce((s, r) => s + r.rating, 0) / rated.length).toFixed(1)
    : '—';
  const revChip = document.getElementById('chip-reviews');
  if (revChip) {
    revChip.textContent = `التقييمات: ${fmt(cachedReviews.length)} (${avg}★)`;
    revChip.className = 'status-chip ok';
  }
  document.getElementById('reviews-summary-label').textContent =
    `إجمالي ${fmt(cachedReviews.length)} تقييم • المتوسط ${avg} / 5`;

  renderDailyAndWeekly(stats, daysRange);
  renderActivityChart(total, estActive24h, last7Sum, last30Sum);
  renderRatingsChart(rated);
  renderRecentReviews(cachedReviews.slice(0, 9));
  return stats;
}

export function updateDailyChartRange(days) {
  if (cachedStats) renderDailyAndWeekly(cachedStats, days);
}

function renderDailyAndWeekly(stats, daysRange) {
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
  const weekKeys = Object.keys(weeklyMap).sort().slice(-12);
  const weekValues = weekKeys.map((k) => Number(weeklyMap[k] || 0));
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
      labels: ['نشط 24 ساعة', 'تثبيتات 7 أيام', 'تثبيتات 30 يوم', 'قاعدة قديمة'],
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
      plugins: {
        legend: {
          position: 'bottom',
          labels: { color: '#cbd5e1', boxWidth: 12, padding: 12 }
        }
      }
    }
  });
}

function renderRatingsChart(rated) {
  if (typeof window.Chart === 'undefined') return;
  const ctx = document.getElementById('ratings-chart');
  if (!ctx) return;
  if (ratingsChart) ratingsChart.destroy();

  const counts = [5, 4, 3, 2, 1].map((star) => rated.filter((r) => Math.round(r.rating) === star).length);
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
    options: {
      ...baseChartOpts(),
      indexAxis: 'y'
    }
  });
}

function renderRecentReviews(list) {
  const container = document.getElementById('recent-reviews-list');
  if (!container) return;
  container.innerHTML = '';
  if (!list.length) {
    container.innerHTML = '<div class="empty-state">لا توجد تقييمات مسجلة.</div>';
    return;
  }
  list.forEach((r) => {
    const card = document.createElement('article');
    card.className = 'review-card';
    const top = document.createElement('div');
    top.className = 'xtream-card-head';
    const name = document.createElement('strong');
    name.textContent = r.name || 'مستخدم';
    const stars = document.createElement('span');
    stars.className = 'xtream-badge';
    stars.textContent = `${r.rating || 5} ★`;
    top.append(name, stars);

    const comment = document.createElement('p');
    comment.className = 'panel-desc';
    comment.textContent = r.comment || 'بدون تعليق';

    card.append(top, comment);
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
