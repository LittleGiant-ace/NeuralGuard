/**
 * NeuralGuard — UI Renderer
 * Updates DOM elements based on analysis results.
 */

const UI = (() => {

  let trendChartInstance = null;

  function updateRiskCard(cardId, badgeId, subId, result) {
    if (!result) return;
    const card  = document.getElementById(cardId);
    const badge = document.getElementById(badgeId);
    const sub   = document.getElementById(subId);

    badge.textContent = result.level;
    badge.className   = 'risk-badge ' + result.level;
    sub.textContent   = `Score: ${result.score}/100 — ${result.forecast.split('.')[0]}`;

    // Card glow
    card.style.boxShadow = result.level === 'HIGH'
      ? '0 0 30px rgba(255,77,109,0.08)'
      : result.level === 'MEDIUM'
      ? '0 0 30px rgba(245,197,66,0.06)'
      : '0 0 30px rgba(34,217,138,0.06)';
  }

  function updateStreak(streak, logs) {
    document.getElementById('streakNum').textContent = streak;
    const bar = document.getElementById('streakBar');
    bar.innerHTML = '';
    const days = logs.slice(-7);
    days.forEach(l => {
      const d = document.createElement('div');
      d.className = 'streak-day ' + (l.habit ? 'done' : 'missed');
      d.title = l.date + ': ' + (l.habit ? 'Completed' : 'Missed');
      bar.appendChild(d);
    });
    // Pad to 7
    for (let i = days.length; i < 7; i++) {
      const d = document.createElement('div');
      d.className = 'streak-day';
      bar.appendChild(d);
    }
  }

  function updateBanner(burnout, habit) {
    const banner = document.getElementById('predictionBanner');
    const text   = document.getElementById('bannerText');

    if (!burnout && !habit) return;

    const highBurnout = burnout && burnout.level === 'HIGH';
    const highHabit   = habit && habit.level === 'HIGH';

    banner.classList.remove('danger','warning');
    if (highBurnout || highHabit) {
      banner.classList.add('danger');
      text.innerHTML = `<strong>⚠ Critical Pattern Detected:</strong> ${highBurnout ? burnout.forecast : ''} ${highHabit ? habit.forecast : ''}`;
    } else if ((burnout && burnout.level === 'MEDIUM') || (habit && habit.level === 'MEDIUM')) {
      banner.classList.add('warning');
      text.innerHTML = `<strong>◉ Early Warning:</strong> ${burnout?.forecast || habit?.forecast}`;
    } else {
      text.innerHTML = `<strong>◈ System Nominal:</strong> ${burnout?.forecast || 'Behavioral patterns are within healthy parameters.'}`;
    }
  }

  function updateAlerts(alertsData) {
    const container = document.getElementById('alertsList');
    container.innerHTML = '';
    if (!alertsData || alertsData.length === 0) {
      container.innerHTML = '<div class="alert-empty">No anomalies detected yet.</div>';
      return;
    }
    alertsData.forEach(a => {
      const div = document.createElement('div');
      div.className = 'alert-item ' + a.type;
      div.innerHTML = `<div class="alert-dot"></div><span>${a.text}</span>`;
      container.appendChild(div);
    });
  }

  function updateMiniCards(logs) {
    if (!logs || logs.length === 0) return;
    const moods    = logs.filter(l => l.mood).map(l => l.mood);
    const sleeps   = logs.filter(l => l.sleep).map(l => l.sleep);
    const habits   = logs.map(l => l.habit);
    const missed   = habits.filter(h => !h).length;
    const compRate = Math.round((habits.filter(h=>h).length / habits.length) * 100);

    document.getElementById('avgMood').textContent  = moods.length   ? (moods.reduce((a,b)=>a+b,0)/moods.length).toFixed(1) + '/5' : '—';
    document.getElementById('avgSleep').textContent = sleeps.length  ? (sleeps.reduce((a,b)=>a+b,0)/sleeps.length).toFixed(1) + 'h' : '—';
    document.getElementById('compRate').textContent = habits.length  ? compRate + '%' : '—';
    document.getElementById('missedDays').textContent = missed;
  }

  function renderTrendChart(logs) {
    const ctx = document.getElementById('trendChart').getContext('2d');
    if (trendChartInstance) trendChartInstance.destroy();

    const recent = logs.slice(-7);
    const labels = recent.map(l => {
      const d = new Date(l.date);
      return d.toLocaleDateString('en-US', { weekday:'short' });
    });

    trendChartInstance = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'Mood',
            data: recent.map(l => l.mood || null),
            borderColor: '#7c6aff',
            backgroundColor: 'rgba(124,106,255,0.08)',
            tension: 0.4,
            pointBackgroundColor: '#7c6aff',
            pointRadius: 4,
            fill: true,
          },
          {
            label: 'Sleep (h)',
            data: recent.map(l => l.sleep || null),
            borderColor: '#22d98a',
            backgroundColor: 'rgba(34,217,138,0.05)',
            tension: 0.4,
            pointBackgroundColor: '#22d98a',
            pointRadius: 4,
            fill: true,
          },
          {
            label: 'Energy',
            data: recent.map(l => l.energy ? l.energy / 2 : null), // scale to 5
            borderColor: '#f5c542',
            tension: 0.4,
            pointBackgroundColor: '#f5c542',
            pointRadius: 4,
            borderDash: [4,3],
          }
        ]
      },
      options: {
        responsive: true,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            labels: { color: '#8b90a0', font: { family: 'Space Mono', size: 10 }, boxWidth: 12 }
          },
          tooltip: {
            backgroundColor: '#1c2030',
            titleColor: '#e8eaf0',
            bodyColor: '#8b90a0',
            borderColor: 'rgba(255,255,255,0.1)',
            borderWidth: 1,
          }
        },
        scales: {
          x: { ticks: { color: '#555b6e', font: { family: 'Space Mono', size: 10 } }, grid: { color: 'rgba(255,255,255,0.03)' } },
          y: { ticks: { color: '#555b6e', font: { family: 'Space Mono', size: 10 } }, grid: { color: 'rgba(255,255,255,0.04)' }, min: 0, max: 12 }
        }
      }
    });
  }

  function renderHistory(logs) {
    const container = document.getElementById('historyList');
    container.innerHTML = '';
    if (!logs || logs.length === 0) {
      container.innerHTML = '<p style="color:var(--text3);font-size:12px;">No entries yet.</p>';
      return;
    }
    const sorted = [...logs].sort((a,b) => new Date(b.date) - new Date(a.date));
    sorted.forEach(l => {
      const d = document.createElement('div');
      d.className = 'history-item';
      d.innerHTML = `
        <div class="history-date">${new Date(l.date).toLocaleDateString('en-US', { weekday:'long', month:'short', day:'numeric' })}</div>
        <div class="history-row">
          <span class="history-tag">Mood: ${l.mood || '—'}/5</span>
          <span class="history-tag">Sleep: ${l.sleep || '—'}h</span>
          <span class="history-tag">Energy: ${l.energy || '—'}/10</span>
          <span class="history-tag ${l.habit ? 'done' : 'miss'}">${l.habit ? '✓ Habit Done' : '✗ Missed'}</span>
          ${l.time ? `<span class="history-tag">⏰ ${l.time}</span>` : ''}
        </div>`;
      container.appendChild(d);
    });
  }

  return { updateRiskCard, updateStreak, updateBanner, updateAlerts, updateMiniCards, renderTrendChart, renderHistory };

})();