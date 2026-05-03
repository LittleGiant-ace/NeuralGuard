/**
 * NeuralGuard — Main Controller
 * Wires up all modules and handles global interactions.
 */

// ──── TAB NAVIGATION ────
document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-section').forEach(s => s.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('tab-' + btn.dataset.tab).classList.add('active');
    if (btn.dataset.tab === 'dashboard') refreshDashboard();
  });
});

// ──── SLIDER LABELS ────
function updateSliderLabel(inputId, labelId) {
  const input = document.getElementById(inputId);
  const label = document.getElementById(labelId);
  if (inputId === 'sleepInput') label.textContent = input.value + 'h';
  if (inputId === 'energyInput') label.textContent = input.value + '/10';
}

// ──── MOOD SELECTOR ────
let selectedMood = null;
document.querySelectorAll('.mood-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.mood-btn').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    selectedMood = parseInt(btn.dataset.val);
    document.getElementById('moodInput').value = selectedMood;
  });
});

// ──── HABIT TOGGLE ────
function setHabit(val) {
  document.getElementById('habitInput').value = val;
  document.getElementById('habitYes').className = 'toggle-btn' + (val  ? ' active' : '');
  document.getElementById('habitNo').className  = 'toggle-btn' + (!val ? ' active' : '');
}

// ──── LOG SUBMISSION ────
function submitLog() {
  const mood   = selectedMood;
  const sleep  = parseFloat(document.getElementById('sleepInput').value);
  const energy = parseInt(document.getElementById('energyInput').value);
  const habit  = document.getElementById('habitInput').value === 'true';
  const time   = document.getElementById('timeInput').value;
  const feedback = document.getElementById('logFeedback');

  if (!mood) {
    feedback.style.color = 'var(--red)';
    feedback.textContent = '⚠ Please select a mood level to continue.';
    return;
  }

  Tracker.addLog({ mood, sleep, energy, habit, time });

  feedback.style.color = 'var(--green)';
  feedback.textContent = Tracker.alreadyLoggedToday()
    ? '◈ Entry updated for today. Analysis refreshed.'
    : '◈ Entry logged. Analysis in progress...';

  // Reset form
  document.querySelectorAll('.mood-btn').forEach(b => b.classList.remove('selected'));
  selectedMood = null;

  setTimeout(() => { feedback.textContent = ''; }, 3000);

  refreshDashboard();
}

// ──── REFRESH DASHBOARD ────
function refreshDashboard() {
  const logs    = Tracker.getRecentLogs(7);
  const allLogs = Tracker.getLogs();

  const burnout = Predictor.calcBurnout(logs);
  const habit   = Predictor.calcHabit(logs);
  const streak  = Predictor.calcStreak(allLogs);
  const alerts  = Predictor.generateAlerts(burnout, habit, logs);

  UI.updateRiskCard('burnoutCard', 'burnoutBadge', 'burnoutSub', burnout);
  UI.updateRiskCard('habitCard',   'habitBadge',   'habitSub',   habit);
  UI.updateStreak(streak, allLogs);
  UI.updateBanner(burnout, habit);
  UI.updateAlerts(alerts);
  UI.updateMiniCards(logs);
  UI.renderHistory(allLogs);

  if (logs.length >= 1) UI.renderTrendChart(logs);
}

// ──── WHY MODAL ────
let _lastBurnout = null, _lastHabit = null;

function openWhyModal(type) {
  const logs    = Tracker.getRecentLogs(7);
  const burnout = Predictor.calcBurnout(logs);
  const habit   = Predictor.calcHabit(logs);

  const result = type === 'burnout' ? burnout : habit;
  const title  = type === 'burnout' ? 'Burnout Risk Analysis' : 'Habit Failure Risk Analysis';

  const modal    = document.getElementById('whyModal');
  const mTitle   = document.getElementById('modalTitle');
  const mScore   = document.getElementById('modalScoreBar');
  const mScoreN  = document.getElementById('modalScoreNum');
  const mFactors = document.getElementById('modalFactors');
  const mSummary = document.getElementById('modalSummary');

  if (!result) {
    mTitle.textContent = title;
    mFactors.innerHTML = '<p style="color:var(--text3);font-size:13px;">No data logged yet. Add at least one daily entry to see predictions.</p>';
    mSummary.textContent = '';
    mScore.style.width = '0%';
    mScoreN.textContent = '—';
    modal.classList.add('open');
    return;
  }

  mTitle.textContent = title;
  mScoreN.textContent = `${result.score}/100`;

  const color = result.level === 'HIGH' ? '#ff4d6d' : result.level === 'MEDIUM' ? '#f5c542' : '#22d98a';
  mScore.style.width = result.score + '%';
  mScore.style.background = color;

  // Render factors
  mFactors.innerHTML = '';
  result.factors.forEach(f => {
    const row = document.createElement('div');
    row.className = 'factor-row';
    row.innerHTML = `
      <span class="factor-icon">${f.icon}</span>
      <div class="factor-text">
        <strong>${f.label}</strong>
        ${f.detail}
      </div>
      <span class="factor-weight ${f.weight}">${f.pts > 0 ? '+' : ''}${f.pts} pts</span>`;
    mFactors.appendChild(row);
  });

  if (result.factors.length === 0) {
    mFactors.innerHTML = '<div class="factor-row" style="color:var(--text2);font-size:13px;">No risk factors detected. System is stable.</div>';
  }

  mSummary.textContent = result.summary;
  modal.classList.add('open');
}

function closeWhyModal(e) {
  if (!e || e.target === document.getElementById('whyModal') || !e.target) {
    document.getElementById('whyModal').classList.remove('open');
  }
}

// ──── HOW IT WORKS ACCORDION ────
function toggleHow(card) {
  card.classList.toggle('open');
}

// ──── CLEAR DATA ────
function clearData() {
  if (confirm('Reset all behavioral data? This cannot be undone.')) {
    Tracker.clearAll();
    refreshDashboard();
    document.getElementById('alertsList').innerHTML = '<div class="alert-empty">No anomalies detected yet.</div>';
    document.getElementById('streakNum').textContent = '0';
    document.getElementById('predictionBanner').className = 'prediction-banner';
    document.getElementById('bannerText').textContent = 'Awaiting behavioral data — log your first entry to begin analysis.';
    ['burnoutBadge','habitBadge'].forEach(id => {
      document.getElementById(id).textContent = '—';
      document.getElementById(id).className = 'risk-badge';
    });
    document.getElementById('burnoutSub').textContent = 'Log data to analyze';
    document.getElementById('habitSub').textContent   = 'Log data to analyze';
    ['avgMood','avgSleep','compRate','missedDays'].forEach(id => document.getElementById(id).textContent = '—');
  }
}

// ──── INIT ────
window.addEventListener('DOMContentLoaded', () => {
  refreshDashboard();

  // Seed demo data if completely empty for first-time users
  const logs = Tracker.getLogs();
  if (logs.length === 0) {
    const today = new Date();
    const seed = [
      { mood:4, sleep:7.5, energy:7, habit:true,  time:'08:00' },
      { mood:3, sleep:6.5, energy:5, habit:true,  time:'08:30' },
      { mood:3, sleep:5.5, energy:4, habit:false, time:'09:15' },
      { mood:2, sleep:5,   energy:3, habit:false, time:'10:00' },
      { mood:2, sleep:5,   energy:3, habit:true,  time:'09:45' },
    ];
    seed.forEach((entry, i) => {
      const d = new Date(today);
      d.setDate(d.getDate() - (seed.length - 1 - i));
      const dateStr = d.toISOString().split('T')[0];
      const logs = Tracker.getLogs();
      const already = logs.findIndex(l => l.date === dateStr);
      if (already !== -1) logs.splice(already, 1);
      const all = Tracker.getLogs();
      all.push({ ...entry, date: dateStr, ts: Date.now() });
      all.sort((a,b) => new Date(a.date) - new Date(b.date));
      localStorage.setItem('neuralguard_logs', JSON.stringify(all));
    });
    refreshDashboard();
  }
});

// Close modal on Escape
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeWhyModal();
});