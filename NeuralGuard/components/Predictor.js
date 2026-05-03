/**
 * NeuralGuard — Prediction Engine
 * Converts raw behavioral logs into risk scores with explainability.
 */

const Predictor = (() => {

  /**
   * Calculates burnout risk score (0–100) from logs array.
   * Returns { score, level, factors, summary, forecast }
   */
  function calcBurnout(logs) {
    if (!logs || logs.length === 0) return null;

    let score = 0;
    const factors = [];

    // ── FACTOR 1: Average Mood (weight: 30pts)
    const moods = logs.filter(l => l.mood).map(l => l.mood);
    if (moods.length > 0) {
      const avgMood = moods.reduce((a,b) => a+b, 0) / moods.length;
      if (avgMood <= 2) {
        score += 30;
        factors.push({ icon:'😞', label:'Critically low mood', detail:`Avg mood: ${avgMood.toFixed(1)}/5`, weight:'neg', pts:30 });
      } else if (avgMood <= 3) {
        score += 16;
        factors.push({ icon:'😕', label:'Below-average mood', detail:`Avg mood: ${avgMood.toFixed(1)}/5`, weight:'neu', pts:16 });
      } else if (avgMood >= 4.5) {
        score -= 5;
        factors.push({ icon:'😄', label:'High mood detected', detail:`Avg mood: ${avgMood.toFixed(1)}/5`, weight:'pos', pts:-5 });
      }

      // Mood decline trend
      if (moods.length >= 3) {
        const recent = moods.slice(-3);
        const isDecline = recent[2] < recent[1] && recent[1] < recent[0];
        if (isDecline) {
          score += 15;
          factors.push({ icon:'📉', label:'Mood decline trend', detail:`Falling ${recent[0]}→${recent[1]}→${recent[2]}`, weight:'neg', pts:15 });
        }
      }
    }

    // ── FACTOR 2: Sleep quality (weight: 25pts)
    const sleeps = logs.filter(l => l.sleep).map(l => l.sleep);
    if (sleeps.length > 0) {
      const avgSleep = sleeps.reduce((a,b) => a+b, 0) / sleeps.length;
      const lowSleepDays = sleeps.filter(s => s < 6).length;
      if (avgSleep < 5.5) {
        score += 25;
        factors.push({ icon:'😴', label:'Severe sleep deficit', detail:`Avg sleep: ${avgSleep.toFixed(1)}h — critical threshold`, weight:'neg', pts:25 });
      } else if (avgSleep < 6.5) {
        score += 14;
        factors.push({ icon:'💤', label:'Insufficient sleep', detail:`Avg sleep: ${avgSleep.toFixed(1)}h (recommended: 7–9h)`, weight:'neu', pts:14 });
      }
      if (lowSleepDays >= 3) {
        score += 12;
        factors.push({ icon:'⚠️', label:'Repeated sleep deprivation', detail:`${lowSleepDays} nights under 6h in logged period`, weight:'neg', pts:12 });
      }
    }

    // ── FACTOR 3: Energy levels (weight: 20pts)
    const energies = logs.filter(l => l.energy).map(l => l.energy);
    if (energies.length > 0) {
      const avgEnergy = energies.reduce((a,b) => a+b, 0) / energies.length;
      if (avgEnergy <= 3) {
        score += 20;
        factors.push({ icon:'🔋', label:'Chronically low energy', detail:`Avg energy: ${avgEnergy.toFixed(1)}/10`, weight:'neg', pts:20 });
      } else if (avgEnergy <= 5) {
        score += 10;
        factors.push({ icon:'🔋', label:'Below-average energy', detail:`Avg energy: ${avgEnergy.toFixed(1)}/10`, weight:'neu', pts:10 });
      }
    }

    // ── FACTOR 4: Activity timing variance (weight: 10pts)
    const times = logs.filter(l => l.time).map(l => {
      const [h,m] = l.time.split(':').map(Number);
      return h * 60 + m;
    });
    if (times.length >= 3) {
      const meanTime = times.reduce((a,b) => a+b, 0) / times.length;
      const variance = times.reduce((acc, t) => acc + Math.pow(t - meanTime, 2), 0) / times.length;
      const stdDev = Math.sqrt(variance);
      if (stdDev > 120) {
        score += 10;
        factors.push({ icon:'🕐', label:'Highly irregular schedule', detail:`Activity timing varies by ±${Math.round(stdDev/60)}h`, weight:'neg', pts:10 });
      } else if (stdDev > 60) {
        score += 5;
        factors.push({ icon:'🕐', label:'Moderate schedule inconsistency', detail:`Activity timing varies by ±${Math.round(stdDev/60)}h`, weight:'neu', pts:5 });
      }
    }

    // Clamp score
    score = Math.max(0, Math.min(100, score));
    const level = score >= 70 ? 'HIGH' : score >= 40 ? 'MEDIUM' : 'LOW';

    // Forecast message
    let forecast = '';
    if (level === 'HIGH') forecast = 'Burnout threshold likely breached within 2–3 days if patterns persist.';
    else if (level === 'MEDIUM') forecast = 'Burnout window: 5–7 days. Corrective action can prevent escalation.';
    else forecast = 'Behavioral patterns are stable. Maintain current routines.';

    // Natural language summary
    const causes = factors.filter(f => f.weight === 'neg').map(f => f.label.toLowerCase());
    let summary = '';
    if (causes.length === 0) {
      summary = 'No significant burnout indicators detected. Your behavioral patterns suggest good mental resilience. Keep it up.';
    } else {
      summary = `Risk elevated due to: ${causes.join(', ')}. These patterns collectively suggest your system is under sustained stress — intervention is recommended.`;
    }

    return { score, level, factors, summary, forecast };
  }

  /**
   * Calculates habit failure risk (0–100) from logs.
   */
  function calcHabit(logs) {
    if (!logs || logs.length === 0) return null;

    let score = 0;
    const factors = [];

    // ── FACTOR 1: Missed days (weight: 35pts)
    const missedDays = logs.filter(l => !l.habit).length;
    const missedRatio = missedDays / logs.length;
    if (missedRatio >= 0.6) {
      score += 35;
      factors.push({ icon:'❌', label:'High miss rate', detail:`Missed ${missedDays}/${logs.length} days (${Math.round(missedRatio*100)}%)`, weight:'neg', pts:35 });
    } else if (missedRatio >= 0.3) {
      score += 20;
      factors.push({ icon:'⚠️', label:'Moderate miss rate', detail:`Missed ${missedDays}/${logs.length} days (${Math.round(missedRatio*100)}%)`, weight:'neu', pts:20 });
    } else if (missedRatio === 0) {
      score -= 10;
      factors.push({ icon:'🏆', label:'Perfect completion rate', detail:`No missed days in logged period`, weight:'pos', pts:-10 });
    }

    // ── FACTOR 2: Current streak (weight: 25pts)
    const streak = calcStreak(logs);
    if (streak === 0) {
      score += 25;
      factors.push({ icon:'💔', label:'Streak broken', detail:'No active consecutive streak', weight:'neg', pts:25 });
    } else if (streak <= 2) {
      score += 10;
      factors.push({ icon:'🔗', label:'Weak streak', detail:`Current streak: ${streak} day(s)`, weight:'neu', pts:10 });
    } else if (streak >= 5) {
      score -= 10;
      factors.push({ icon:'🔥', label:'Strong streak active', detail:`Current streak: ${streak} days`, weight:'pos', pts:-10 });
    }

    // ── FACTOR 3: Recent pattern (last 3 days)
    if (logs.length >= 3) {
      const recent = logs.slice(-3);
      const recentMisses = recent.filter(l => !l.habit).length;
      if (recentMisses >= 2) {
        score += 20;
        factors.push({ icon:'📉', label:'Behavioral anomaly detected', detail:`Missed ${recentMisses}/3 most recent days`, weight:'neg', pts:20 });
      }
    }

    // ── FACTOR 4: Mood correlation
    const recentMoods = logs.slice(-3).filter(l => l.mood).map(l => l.mood);
    if (recentMoods.length > 0) {
      const recentAvg = recentMoods.reduce((a,b) => a+b, 0) / recentMoods.length;
      if (recentAvg <= 2.5) {
        score += 10;
        factors.push({ icon:'🧠', label:'Low mood reducing motivation', detail:`Recent avg mood: ${recentAvg.toFixed(1)}/5 — correlated with habit dropout`, weight:'neg', pts:10 });
      }
    }

    score = Math.max(0, Math.min(100, score));
    const level = score >= 70 ? 'HIGH' : score >= 40 ? 'MEDIUM' : 'LOW';

    let forecast = '';
    if (level === 'HIGH') forecast = 'Pattern suggests habit abandonment within 24–48h without intervention.';
    else if (level === 'MEDIUM') forecast = 'Habit at risk — sustained 3-day inconsistency may break the loop.';
    else forecast = 'Habit formation appears stable. Consistency is compounding.';

    const causes = factors.filter(f => f.weight === 'neg').map(f => f.label.toLowerCase());
    let summary = '';
    if (causes.length === 0) {
      summary = 'Habit execution is strong. Your streak and completion rate indicate a well-formed behavioral loop.';
    } else {
      summary = `Failure probability elevated by: ${causes.join(', ')}. Addressing these factors early prevents habit collapse.`;
    }

    return { score, level, factors, summary, forecast };
  }

  /**
   * Calculate current consecutive streak from logs.
   */
  function calcStreak(logs) {
    if (!logs || logs.length === 0) return 0;
    const sorted = [...logs].sort((a,b) => new Date(a.date) - new Date(b.date));
    let streak = 0;
    for (let i = sorted.length - 1; i >= 0; i--) {
      if (sorted[i].habit) streak++;
      else break;
    }
    return streak;
  }

  /**
   * Generate dashboard-level alerts from both analyses.
   */
  function generateAlerts(burnout, habit, logs) {
    const alerts = [];
    if (!burnout && !habit) return alerts;

    if (burnout && burnout.level === 'HIGH') {
      alerts.push({ type:'danger', text:'Critical burnout risk detected. Multiple stress indicators are converging.' });
    }
    if (habit && habit.level === 'HIGH') {
      alerts.push({ type:'danger', text:'Habit failure imminent. Streak at risk — take action today.' });
    }
    if (burnout && burnout.level === 'MEDIUM') {
      alerts.push({ type:'warn', text:'Early burnout signal. Monitor mood and sleep closely over the next 48h.' });
    }
    if (habit && habit.level === 'MEDIUM') {
      alerts.push({ type:'warn', text:'Habit consistency dropping. Consider reducing friction in your routine.' });
    }

    // Sleep-specific alert
    const recentSleep = logs.slice(-2).filter(l => l.sleep < 6);
    if (recentSleep.length >= 2) {
      alerts.push({ type:'warn', text:'Pattern detected: 2 consecutive nights under 6h sleep. Recovery window is narrowing.' });
    }

    // Mood-specific
    const moodSeries = logs.filter(l => l.mood).map(l => l.mood);
    if (moodSeries.length >= 3) {
      const last3 = moodSeries.slice(-3);
      if (last3.every((v, i, a) => i === 0 || v < a[i-1])) {
        alerts.push({ type:'warn', text:'Behavioral anomaly: mood in continuous decline for 3+ days.' });
      }
    }

    if (alerts.length === 0) {
      alerts.push({ type:'info', text:'System nominal. No anomalies detected in current behavioral window.' });
    }

    return alerts;
  }

  return { calcBurnout, calcHabit, calcStreak, generateAlerts };

})();