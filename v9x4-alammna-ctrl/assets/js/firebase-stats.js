import { CONFIG } from './config.js';

let dailyChart = null;
let weeklyChart = null;
let cachedStats = null;

function getBaghdadDateKey(date = new Date()) {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Baghdad',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
  return fmt.format(date);
}

function getLastNDaysKeys(days) {
  const keys = [];
  const now = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 86400000);
    keys.push(getBaghdadDateKey(d));
  }
  return keys;
}

function formatNumber(val) {
  return Number(val || 0).toLocaleString('en-US');
}

export async function loadFirebaseStats(daysRange = 14) {
  const [statsRes, reviewsRes] = await Promise.all([
    fetch(`${CONFIG.FIREBASE_DB_URL}/stats.json`, { cache: 'no-store' }),
    fetch(`${CONFIG.FIREBASE_DB_URL}/app_reviews.json`, { cache: 'no-store' }).catch(() => null)
  ]);

  if (!statsRes.ok) {
    throw new Error(`Firebase HTTP ${statsRes.status}`);
  }

  const stats = (await statsRes.json()) || {};
  cachedStats = stats;

  const todayKey = getBaghdadDateKey();
  const dailyMap = stats.daily || {};
  const weeklyMap = stats.weekly || {};
  const weekKeys = Object.keys(weeklyMap).sort();
  const latestWeekKey = weekKeys.length ? weekKeys[weekKeys.length - 1] : '—';

  document.getElementById('kpi-total').textContent = formatNumber(stats.total || 0);
  document.getElementById('kpi-today').textContent = formatNumber(dailyMap[todayKey] || 0);
  document.getElementById('kpi-today-date').textContent = todayKey;
  document.getElementById('kpi-week').textContent = formatNumber(weeklyMap[latestWeekKey] || 0);
  document.getElementById('kpi-week-key').textContent = latestWeekKey;

  if (stats.lastUpdated) {
    const dt = new Date(stats.lastUpdated);
    document.getElementById('kpi-last-updated').textContent =
      'آخر تحديث: ' +
      dt.toLocaleString('ar-IQ', { timeZone: 'Asia/Baghdad', hour12: true });
  }

  if (reviewsRes && reviewsRes.ok) {
    const reviewsObj = (await reviewsRes.json()) || {};
    const list = Object.values(reviewsObj).filter((r) => r && typeof r === 'object');
    document.getElementById('kpi-reviews').textContent = formatNumber(list.length);
    const rated = list.filter((r) => typeof r.rating === 'number');
    if (rated.length) {
      const avg = (rated.reduce((s, r) => s + r.rating, 0) / rated.length).toFixed(1);
      document.getElementById('kpi-reviews-avg').textContent = `متوسط التقييم: ${avg} / 5`;
    }
  }

  renderCharts(stats, daysRange);
  return stats;
}

export function updateDailyChartRange(days) {
  if (cachedStats) {
    renderCharts(cachedStats, days);
  }
}

function renderCharts(stats, daysRange) {
  if (typeof window.Chart === 'undefined') return;

  const dailyMap = stats.daily || {};
  const dayKeys = getLastNDaysKeys(daysRange);
  const dayValues = dayKeys.map((k) => Number(dailyMap[k] || 0));
  const dayLabels = dayKeys.map((k) => k.slice(5)); // MM-DD

  const dailyCtx = document.getElementById('daily-chart');
  if (dailyCtx) {
    if (dailyChart) dailyChart.destroy();
    dailyChart = new window.Chart(dailyCtx, {
      type: 'line',
      data: {
        labels: dayLabels,
        datasets: [
          {
            label: 'التثبيتات اليومية',
            data: dayValues,
            borderColor: '#38bdf8',
            backgroundColor: 'rgba(56, 189, 248, 0.16)',
            borderWidth: 2.5,
            tension: 0.35,
            fill: true,
            pointRadius: 3,
            pointHoverRadius: 5
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false }
        },
        scales: {
          x: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#94a3b8' } },
          y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.06)' }, ticks: { color: '#94a3b8' } }
        }
      }
    });
  }

  const weeklyMap = stats.weekly || {};
  const weekKeys = Object.keys(weeklyMap).sort().slice(-10);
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
            label: 'التثبيتات الأسبوعية',
            data: weekValues,
            backgroundColor: 'rgba(239, 68, 68, 0.72)',
            borderColor: '#ef4444',
            borderWidth: 1,
            borderRadius: 6
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false }
        },
        scales: {
          x: { grid: { display: false }, ticks: { color: '#94a3b8' } },
          y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.06)' }, ticks: { color: '#94a3b8' } }
        }
      }
    });
  }
}
