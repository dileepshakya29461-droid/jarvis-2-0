const JarvisAnalytics = (() => {
  function getRangeKeys(days, endDateKey = JarvisTasks.toDateKey()) {
    const end = JarvisTasks.parseDateKey(endDateKey);
    const keys = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(end);
      d.setDate(end.getDate() - i);
      keys.push(JarvisTasks.toDateKey(d));
    }
    return keys;
  }

  function computeStreaks(upToDateKey = JarvisTasks.toDateKey()) {
    const records = JarvisStorage.getDailyRecords();
    const dates = Object.keys(records).sort();
    if (!dates.length) {
      return {
        completionCurrent: 0,
        completionBest: 0,
        trackingCurrent: 0,
        trackingBest: 0
      };
    }

    const start = JarvisTasks.parseDateKey(dates[0]);
    const end = JarvisTasks.parseDateKey(upToDateKey);
    const totalSpan = Math.max(1, JarvisTasks.diffDays(dates[0], upToDateKey) + 1);

    let completionCurrent = 0;
    let completionBest = 0;
    let completionRun = 0;

    let trackingCurrent = 0;
    let trackingBest = 0;
    let trackingRun = 0;

    const series = [];
    for (let i = 0; i < totalSpan; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      const key = JarvisTasks.toDateKey(d);
      const stats = JarvisTasks.getDayStats(key);
      series.push({ date: key, stats });

      if (stats.total > 0 && stats.completed === stats.total) {
        completionRun += 1;
        completionBest = Math.max(completionBest, completionRun);
      } else if (stats.total > 0) {
        completionRun = 0;
      }

      if (stats.hasRecord) {
        trackingRun += 1;
        trackingBest = Math.max(trackingBest, trackingRun);
      } else if (stats.total > 0) {
        trackingRun = 0;
      }
    }

    for (let i = series.length - 1; i >= 0; i--) {
      const { stats } = series[i];
      if (stats.total === 0) continue;
      if (stats.completed === stats.total) {
        completionCurrent += 1;
      } else {
        break;
      }
    }

    for (let i = series.length - 1; i >= 0; i--) {
      const { stats } = series[i];
      if (stats.total === 0) continue;
      if (stats.hasRecord) {
        trackingCurrent += 1;
      } else {
        break;
      }
    }

    return {
      completionCurrent,
      completionBest,
      trackingCurrent,
      trackingBest
    };
  }

  function computeConsistencyForKeys(keys) {
    let totalTasks = 0;
    let completedTasks = 0;
    let incompleteTasks = 0;
    let activeDays = 0;
    const points = [];

    keys.forEach((date) => {
      const stats = JarvisTasks.getDayStats(date);
      totalTasks += stats.total;
      completedTasks += stats.completed;
      incompleteTasks += stats.incomplete;
      if (stats.total > 0 && stats.hasRecord) activeDays += 1;

      points.push({
        date,
        percentage: stats.total > 0 && stats.hasRecord ? stats.percentage : null,
        stats
      });
    });

    const validPoints = points.filter((p) => p.percentage !== null);
    const avg = validPoints.length
      ? Math.round(validPoints.reduce((acc, p) => acc + p.percentage, 0) / validPoints.length)
      : null;

    let bestDay = null;
    let lowestDay = null;
    validPoints.forEach((p) => {
      if (!bestDay || p.percentage > bestDay.percentage) bestDay = p;
      if (!lowestDay || p.percentage < lowestDay.percentage) lowestDay = p;
    });

    const half = Math.floor(validPoints.length / 2);
    let trend = "Steady";
    if (validPoints.length >= 4 && half > 0) {
      const firstAvg = validPoints.slice(0, half).reduce((a, b) => a + b.percentage, 0) / half;
      const secondAvg = validPoints.slice(half).reduce((a, b) => a + b.percentage, 0) / (validPoints.length - half);
      if (secondAvg - firstAvg >= 8) trend = "Improving";
      else if (firstAvg - secondAvg >= 8) trend = "Declining";
    }

    return {
      totalTasks,
      completedTasks,
      incompleteTasks,
      activeDays,
      average: avg,
      bestDay,
      lowestDay,
      trend,
      points
    };
  }

  function getGraphSeries(mode = "7d") {
    const today = JarvisTasks.toDateKey();
    if (mode === "7d") return computeConsistencyForKeys(getRangeKeys(7, today));
    if (mode === "30d") return computeConsistencyForKeys(getRangeKeys(30, today));

    const records = JarvisStorage.getDailyRecords();
    const dates = Object.keys(records).sort();
    if (!dates.length) {
      return { average: null, bestDay: null, lowestDay: null, trend: "Steady", points: [] };
    }

    if (mode === "overall") {
      return computeConsistencyForKeys(getRangeKeys(Math.min(180, JarvisTasks.diffDays(dates[0], today) + 1), today));
    }

    const buckets = {};
    dates.forEach((date) => {
      const stats = JarvisTasks.getDayStats(date);
      if (stats.total === 0 || !stats.hasRecord) return;
      let key = date.slice(0, 7);
      if (mode === "yearly") key = date.slice(0, 4);
      if (mode === "weekly") {
        const dt = JarvisTasks.parseDateKey(date);
        const day = dt.getDay();
        const diff = dt.getDate() - day + (day === 0 ? -6 : 1);
        const monday = new Date(dt.setDate(diff));
        key = JarvisTasks.toDateKey(monday);
      }
      if (!buckets[key]) buckets[key] = { total: 0, completed: 0, date: key };
      buckets[key].total += stats.total;
      buckets[key].completed += stats.completed;
    });

    const points = Object.keys(buckets).sort().map((k) => {
      const b = buckets[k];
      const pct = b.total > 0 ? Math.round((b.completed / b.total) * 100) : null;
      return {
        date: k,
        percentage: pct,
        stats: { total: b.total, completed: b.completed, incomplete: b.total - b.completed, hasRecord: true }
      };
    });

    const avg = points.length
      ? Math.round(points.reduce((a, p) => a + p.percentage, 0) / points.length)
      : null;

    return {
      average: avg,
      bestDay: points.length ? [...points].sort((a, b) => b.percentage - a.percentage)[0] : null,
      lowestDay: points.length ? [...points].sort((a, b) => a.percentage - b.percentage)[0] : null,
      trend: "Measured",
      points
    };
  }

  function getTaskPerformance() {
    const recurring = JarvisStorage.getRecurringTasks();
    const records = JarvisStorage.getDailyRecords();
    const dates = Object.keys(records).sort();

    return recurring.map((task) => {
      let applicable = 0;
      let completed = 0;
      let missed = 0;
      const recent = [];

      dates.forEach((date) => {
        const day = records[date];
        const entry = day && day.tasks ? day.tasks[task.id] : null;
        if (!entry) return;
        applicable += 1;
        if (entry.status === "complete") completed += 1;
        if (entry.status === "incomplete") missed += 1;
        recent.push({ date, status: entry.status, reason: entry.customReason || entry.reason || "" });
      });

      const rate = applicable > 0 ? Math.round((completed / applicable) * 100) : null;
      return {
        id: task.id,
        title: task.title,
        category: task.category,
        paused: Boolean(task.paused),
        deleted: Boolean(task.deletedAt),
        applicable,
        completed,
        missed,
        rate,
        recent: recent.slice(-7)
      };
    });
  }

  function getSelfAnalysis() {
    const records = JarvisStorage.getDailyRecords();
    const reasonCounts = {};
    const missedTaskCounts = {};
    let totalFailures = 0;

    Object.values(records).forEach((day) => {
      Object.values(day.tasks || {}).forEach((t) => {
        if (t.status === "incomplete") {
          totalFailures += 1;
          const label = t.reason === "Other" && t.customReason ? `Other: ${t.customReason}` : (t.reason || "Unspecified");
          reasonCounts[label] = (reasonCounts[label] || 0) + 1;
          missedTaskCounts[t.title] = (missedTaskCounts[t.title] || 0) + 1;
        }
      });
    });

    const reasons = Object.entries(reasonCounts)
      .map(([reason, count]) => ({ reason, count }))
      .sort((a, b) => b.count - a.count);

    const missedTasks = Object.entries(missedTaskCounts)
      .map(([title, count]) => ({ title, count }))
      .sort((a, b) => b.count - a.count);

    return {
      totalFailures,
      topReason: reasons[0] || null,
      reasons,
      missedTasks
    };
  }

  function getAchievements() {
    const records = JarvisStorage.getDailyRecords();
    const streaks = computeStreaks();
    let totalCompleted = 0;
    let daysWithFullCompletion = 0;
    const monthTotals = {};

    Object.entries(records).forEach(([date, day]) => {
      const items = Object.values(day.tasks || {});
      const done = items.filter((t) => t.status === "complete").length;
      totalCompleted += done;
      if (items.length > 0 && done === items.length) {
        daysWithFullCompletion += 1;
        const ym = date.slice(0, 7);
        monthTotals[ym] = (monthTotals[ym] || 0) + 1;
      }
    });

    const maxMonthDays = Math.max(0, ...Object.values(monthTotals));

    return [
      { id: "first-day", title: "First Day Completed", desc: "Complete all tasks on at least 1 day", unlocked: daysWithFullCompletion >= 1 },
      { id: "track-7", title: "7 Days Tracking Streak", desc: "Record daily accountability honestly for 7 days", unlocked: streaks.trackingBest >= 7 },
      { id: "comp-7", title: "7 Days Completion Streak", desc: "100% completion for 7 consecutive days", unlocked: streaks.completionBest >= 7 },
      { id: "cons-30", title: "30 Days Consistency", desc: "Reach 30 full-completion days", unlocked: daysWithFullCompletion >= 30 },
      { id: "tasks-100", title: "100 Tasks Completed", desc: "Honest completion of 100 total tasks", unlocked: totalCompleted >= 100 },
      { id: "month-champ", title: "Monthly Consistency Champion", desc: "25+ full days in a single month", unlocked: maxMonthDays >= 25 },
      { id: "best-14", title: "Personal Best", desc: "Hit a 14+ day completion streak", unlocked: streaks.completionBest >= 14 }
    ];
  }

  return {
    getRangeKeys,
    computeStreaks,
    computeConsistencyForKeys,
    getGraphSeries,
    getTaskPerformance,
    getSelfAnalysis,
    getAchievements
  };
})();
