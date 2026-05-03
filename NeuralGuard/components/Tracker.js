/**
 * NeuralGuard — Data Tracker
 * Handles localStorage persistence, CRUD operations.
 */

const Tracker = (() => {

  const KEY = 'neuralguard_logs';
  const MAX_LOGS = 30; // keep rolling 30-day window

  function getLogs() {
    try {
      return JSON.parse(localStorage.getItem(KEY)) || [];
    } catch { return []; }
  }

  function saveLogs(logs) {
    localStorage.setItem(KEY, JSON.stringify(logs));
  }

  function addLog(entry) {
    const logs = getLogs();
    const today = getTodayStr();

    // Replace if already logged today
    const idx = logs.findIndex(l => l.date === today);
    if (idx !== -1) logs.splice(idx, 1);

    logs.push({ ...entry, date: today, ts: Date.now() });

    // Sort and trim
    logs.sort((a,b) => new Date(a.date) - new Date(b.date));
    if (logs.length > MAX_LOGS) logs.splice(0, logs.length - MAX_LOGS);

    saveLogs(logs);
    return logs;
  }

  function getRecentLogs(days = 7) {
    const logs = getLogs();
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);
    return logs.filter(l => new Date(l.date) >= cutoff);
  }

  function clearAll() {
    localStorage.removeItem(KEY);
  }

  function getTodayStr() {
    return new Date().toISOString().split('T')[0];
  }

  function alreadyLoggedToday() {
    return getLogs().some(l => l.date === getTodayStr());
  }

  return { getLogs, addLog, getRecentLogs, clearAll, alreadyLoggedToday };

})();