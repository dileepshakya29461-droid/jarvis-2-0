const JarvisTasks = (() => {
  const FAILURE_REASONS = [
    "Lack of Focus",
    "Laziness",
    "Distraction",
    "Family Work",
    "Health Issue",
    "Other"
  ];

  function toDateKey(dateObj = new Date()) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, "0");
    const d = String(dateObj.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function parseDateKey(dateKey) {
    const [y, m, d] = String(dateKey).split("-").map(Number);
    return new Date(y, (m || 1) - 1, d || 1);
  }

  function diffDays(startKey, targetKey) {
    const a = parseDateKey(startKey);
    const b = parseDateKey(targetKey);
    const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
    const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
    return Math.floor((utcB - utcA) / 86400000);
  }

  function uid(prefix = "t") {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function addRecurringTask({ title, category, repeatType = "daily", weekdays = [], customInterval = 2, startDate }) {
    const tasks = JarvisStorage.getRecurringTasks();
    const task = {
      id: uid("rec"),
      title: String(title).trim(),
      category: category || "Study",
      repeatType,
      weekdays: Array.isArray(weekdays) ? weekdays.map(Number) : [],
      customInterval: Math.max(2, Number(customInterval) || 2),
      startDate: startDate || toDateKey(),
      paused: false,
      pausedRanges: [],
      deletedAt: null,
      createdAt: new Date().toISOString()
    };
    tasks.push(task);
    JarvisStorage.setRecurringTasks(tasks);
    return task;
  }

  function updateRecurringTask(id, patch) {
    const tasks = JarvisStorage.getRecurringTasks();
    const next = tasks.map((t) => (t.id === id ? { ...t, ...patch } : t));
    JarvisStorage.setRecurringTasks(next);
  }

  function togglePauseRecurringTask(id, dateKey = toDateKey()) {
    const tasks = JarvisStorage.getRecurringTasks();
    const next = tasks.map((t) => {
      if (t.id !== id) return t;
      const ranges = Array.isArray(t.pausedRanges) ? [...t.pausedRanges] : [];
      if (!t.paused) {
        ranges.push({ from: dateKey, to: null });
        return { ...t, paused: true, pausedRanges: ranges };
      } else {
        const last = ranges[ranges.length - 1];
        if (last && last.to === null) {
          last.to = dateKey;
        }
        return { ...t, paused: false, pausedRanges: ranges };
      }
    });
    JarvisStorage.setRecurringTasks(next);
  }

  function deleteRecurringTask(id, dateKey = toDateKey()) {
    updateRecurringTask(id, { deletedAt: dateKey, paused: true });
  }

  function isRecurringApplicableOn(task, dateKey) {
    if (!task || !task.title) return false;
    if (task.deletedAt && dateKey >= task.deletedAt) return false;
    if (dateKey < task.startDate) return false;

    const ranges = Array.isArray(task.pausedRanges) ? task.pausedRanges : [];
    const inPausedRange = ranges.some((r) => {
      if (!r || !r.from) return false;
      if (r.to === null) return dateKey >= r.from && task.paused;
      return dateKey >= r.from && dateKey < r.to;
    });
    if (inPausedRange) return false;

    const dayOfWeek = parseDateKey(dateKey).getDay();
    if (task.repeatType === "daily") return true;
    if (task.repeatType === "weekdays") return task.weekdays.includes(dayOfWeek);
    if (task.repeatType === "custom") {
      const days = diffDays(task.startDate, dateKey);
      return days >= 0 && days % Math.max(2, Number(task.customInterval) || 2) === 0;
    }
    return true;
  }

  function addOneTimeTask({ title, category, date }) {
    const tasks = JarvisStorage.getOneTimeTasks();
    const task = {
      id: uid("once"),
      title: String(title).trim(),
      category: category || "Personal",
      date: date || toDateKey(),
      createdAt: new Date().toISOString()
    };
    tasks.push(task);
    JarvisStorage.setOneTimeTasks(tasks);
    return task;
  }

  function removeOneTimeTask(id) {
    const tasks = JarvisStorage.getOneTimeTasks().filter((t) => t.id !== id);
    JarvisStorage.setOneTimeTasks(tasks);
  }

  function getDayRecord(dateKey) {
    const records = JarvisStorage.getDailyRecords();
    return records[dateKey] || {
      date: dateKey,
      tasks: {},
      reflection: {
        wentWell: "",
        improve: "",
        learned: "",
        betterTomorrow: ""
      },
      notes: "",
      updatedAt: null
    };
  }

  function ensureDailyTasks(dateKey) {
    const records = JarvisStorage.getDailyRecords();
    const day = getDayRecord(dateKey);
    const existing = { ...(day.tasks || {}) };

    const recurring = JarvisStorage.getRecurringTasks();
    const applicableRec = recurring.filter((t) => isRecurringApplicableOn(t, dateKey));
    const onetime = JarvisStorage.getOneTimeTasks().filter((t) => t.date === dateKey);

    const mergedTasks = {};

    applicableRec.forEach((t) => {
      const prev = existing[t.id];
      mergedTasks[t.id] = {
        id: t.id,
        title: t.title,
        category: t.category,
        type: "recurring",
        status: prev ? prev.status : "pending",
        reason: prev ? prev.reason || "" : "",
        customReason: prev ? prev.customReason || "" : ""
      };
    });

    onetime.forEach((t) => {
      const prev = existing[t.id];
      mergedTasks[t.id] = {
        id: t.id,
        title: t.title,
        category: t.category,
        type: "onetime",
        status: prev ? prev.status : "pending",
        reason: prev ? prev.reason || "" : "",
        customReason: prev ? prev.customReason || "" : ""
      };
    });

    const nextDay = {
      ...day,
      date: dateKey,
      tasks: mergedTasks
    };

    records[dateKey] = nextDay;
    JarvisStorage.setDailyRecords(records);
    return nextDay;
  }

  function setTaskStatus(dateKey, taskId, status, reason = "", customReason = "") {
    if (status === "incomplete") {
      const finalReason = String(reason || "").trim();
      const finalCustom = String(customReason || "").trim();
      if (!finalReason) {
        throw new Error("Please select a reason for NOT COMPLETE.");
      }
      if (finalReason === "Other" && !finalCustom) {
        throw new Error("Please enter a custom reason.");
      }
    }

    const day = ensureDailyTasks(dateKey);
    if (!day.tasks[taskId]) return day;

    day.tasks[taskId] = {
      ...day.tasks[taskId],
      status,
      reason: status === "incomplete" ? reason : "",
      customReason: status === "incomplete" && reason === "Other" ? customReason : ""
    };
    day.updatedAt = new Date().toISOString();

    const records = JarvisStorage.getDailyRecords();
    records[dateKey] = day;
    JarvisStorage.setDailyRecords(records);
    return day;
  }

  function saveReflection(dateKey, reflection, notes = "") {
    const day = ensureDailyTasks(dateKey);
    day.reflection = {
      wentWell: String(reflection.wentWell || "").trim(),
      improve: String(reflection.improve || "").trim(),
      learned: String(reflection.learned || "").trim(),
      betterTomorrow: String(reflection.betterTomorrow || "").trim()
    };
    day.notes = String(notes || "").trim();
    day.updatedAt = new Date().toISOString();

    const records = JarvisStorage.getDailyRecords();
    records[dateKey] = day;
    JarvisStorage.setDailyRecords(records);
    return day;
  }

  function getDayStats(dateKey) {
    const day = ensureDailyTasks(dateKey);
    const items = Object.values(day.tasks || {});
    const total = items.length;
    const completed = items.filter((t) => t.status === "complete").length;
    const incomplete = items.filter((t) => t.status === "incomplete").length;
    const pending = total - completed - incomplete;
    const hasRecord = items.some((t) => t.status === "complete" || t.status === "incomplete");
    const percentage = total > 0 ? Math.round((completed / total) * 100) : null;

    let color = "grey";
    if (total === 0 || !hasRecord) {
      color = "grey";
    } else if (completed === total) {
      color = "green";
    } else if (completed > 0) {
      color = "yellow";
    } else {
      color = "red";
    }

    return { total, completed, incomplete, pending, hasRecord, percentage, color };
  }

  return {
    FAILURE_REASONS,
    toDateKey,
    parseDateKey,
    diffDays,
    addRecurringTask,
    updateRecurringTask,
    togglePauseRecurringTask,
    deleteRecurringTask,
    isRecurringApplicableOn,
    addOneTimeTask,
    removeOneTimeTask,
    getDayRecord,
    ensureDailyTasks,
    setTaskStatus,
    saveReflection,
    getDayStats
  };
})();
