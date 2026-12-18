const JarvisStorage = (() => {
  const KEYS = {
    meta: "jarvis2_meta",
    categories: "jarvis2_categories",
    recurring: "jarvis2_recurring_tasks",
    onetime: "jarvis2_onetime_tasks",
    records: "jarvis2_daily_records",
    goals: "jarvis2_goals"
  };

  const DEFAULT_CATEGORIES = [
    "Study",
    "Shorthand",
    "GS & Revision",
    "Exercise",
    "Reading",
    "Personal"
  ];

  const DEFAULT_META = {
    version: "2.0.0",
    theme: "cosmic-dark",
    accent: "#06b6d4",
    lastBackupAt: null,
    backupReminderDays: 7,
    createdAt: new Date().toISOString()
  };

  function safeParse(raw, fallback) {
    if (!raw) return fallback;
    try {
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  }

  function init() {
    if (!localStorage.getItem(KEYS.meta)) {
      localStorage.setItem(KEYS.meta, JSON.stringify(DEFAULT_META));
    }
    if (!localStorage.getItem(KEYS.categories)) {
      localStorage.setItem(KEYS.categories, JSON.stringify(DEFAULT_CATEGORIES));
    }
    if (!localStorage.getItem(KEYS.recurring)) {
      localStorage.setItem(KEYS.recurring, JSON.stringify([]));
    }
    if (!localStorage.getItem(KEYS.onetime)) {
      localStorage.setItem(KEYS.onetime, JSON.stringify([]));
    }
    if (!localStorage.getItem(KEYS.records)) {
      localStorage.setItem(KEYS.records, JSON.stringify({}));
    }
    if (!localStorage.getItem(KEYS.goals)) {
      localStorage.setItem(KEYS.goals, JSON.stringify([]));
    }
  }

  function getMeta() {
    return { ...DEFAULT_META, ...safeParse(localStorage.getItem(KEYS.meta), {}) };
  }

  function setMeta(nextMeta) {
    const merged = { ...getMeta(), ...nextMeta };
    localStorage.setItem(KEYS.meta, JSON.stringify(merged));
    return merged;
  }

  function getCategories() {
    const list = safeParse(localStorage.getItem(KEYS.categories), DEFAULT_CATEGORIES);
    return Array.isArray(list) && list.length ? list : [...DEFAULT_CATEGORIES];
  }

  function setCategories(list) {
    const clean = [...new Set(list.map((c) => String(c).trim()).filter(Boolean))];
    localStorage.setItem(KEYS.categories, JSON.stringify(clean.length ? clean : DEFAULT_CATEGORIES));
    return getCategories();
  }

  function getRecurringTasks() {
    const list = safeParse(localStorage.getItem(KEYS.recurring), []);
    return Array.isArray(list) ? list : [];
  }

  function setRecurringTasks(tasks) {
    localStorage.setItem(KEYS.recurring, JSON.stringify(tasks));
  }

  function getOneTimeTasks() {
    const list = safeParse(localStorage.getItem(KEYS.onetime), []);
    return Array.isArray(list) ? list : [];
  }

  function setOneTimeTasks(tasks) {
    localStorage.setItem(KEYS.onetime, JSON.stringify(tasks));
  }

  function getDailyRecords() {
    const rec = safeParse(localStorage.getItem(KEYS.records), {});
    return rec && typeof rec === "object" && !Array.isArray(rec) ? rec : {};
  }

  function setDailyRecords(records) {
    localStorage.setItem(KEYS.records, JSON.stringify(records));
  }

  function getGoals() {
    const list = safeParse(localStorage.getItem(KEYS.goals), []);
    return Array.isArray(list) ? list : [];
  }

  function setGoals(goals) {
    localStorage.setItem(KEYS.goals, JSON.stringify(goals));
  }

  function exportJSON() {
    const payload = {
      app: "Jarvis 2.0",
      exportedAt: new Date().toISOString(),
      meta: getMeta(),
      categories: getCategories(),
      recurringTasks: getRecurringTasks(),
      oneTimeTasks: getOneTimeTasks(),
      dailyRecords: getDailyRecords(),
      goals: getGoals()
    };
    setMeta({ lastBackupAt: payload.exportedAt });
    return JSON.stringify(payload, null, 2);
  }

  function importJSON(rawText) {
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== "object" || parsed.app !== "Jarvis 2.0") {
      throw new Error("Invalid Jarvis 2.0 backup file.");
    }
    if (parsed.meta) setMeta(parsed.meta);
    if (Array.isArray(parsed.categories)) setCategories(parsed.categories);
    if (Array.isArray(parsed.recurringTasks)) setRecurringTasks(parsed.recurringTasks);
    if (Array.isArray(parsed.oneTimeTasks)) setOneTimeTasks(parsed.oneTimeTasks);
    if (parsed.dailyRecords && typeof parsed.dailyRecords === "object") {
      setDailyRecords(parsed.dailyRecords);
    }
    if (Array.isArray(parsed.goals)) setGoals(parsed.goals);
    return true;
  }

  function exportCSV() {
    const records = getDailyRecords();
    const dates = Object.keys(records).sort();
    const rows = [
      ["Date", "Task Title", "Category", "Type", "Status", "Reason", "Notes"]
    ];

    dates.forEach((date) => {
      const day = records[date] || {};
      const entries = Object.values(day.tasks || {});
      const note = String(day.notes || "").replace(/"/g, '""');
      if (!entries.length) {
        rows.push([date, "", "", "", "NO_TASKS", "", `"${note}"`]);
        return;
      }
      entries.forEach((t) => {
        const reason = t.customReason || t.reason || "";
        rows.push([
          date,
          `"${String(t.title || "").replace(/"/g, '""')}"`,
          `"${String(t.category || "").replace(/"/g, '""')}"`,
          t.type || "recurring",
          t.status || "pending",
          `"${String(reason).replace(/"/g, '""')}"`,
          `"${note}"`
        ]);
      });
    });

    return rows.map((r) => r.join(",")).join("\n");
  }

  function clearAllJarvis2Data() {
    Object.values(KEYS).forEach((k) => localStorage.removeItem(k));
    init();
  }

  return {
    KEYS,
    init,
    getMeta,
    setMeta,
    getCategories,
    setCategories,
    getRecurringTasks,
    setRecurringTasks,
    getOneTimeTasks,
    setOneTimeTasks,
    getDailyRecords,
    setDailyRecords,
    getGoals,
    setGoals,
    exportJSON,
    importJSON,
    exportCSV,
    clearAllJarvis2Data
  };
})();
