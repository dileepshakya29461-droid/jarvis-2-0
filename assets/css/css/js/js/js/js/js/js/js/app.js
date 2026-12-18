(() => {
  const state = {
    view: "dashboard",
    selectedDate: JarvisTasks.toDateKey(),
    calYear: new Date().getFullYear(),
    calMonth: new Date().getMonth(),
    graphMode: "7d",
    reportPeriod: "weekly",
    categoryFilter: "ALL",
    searchQuery: "",
    pendingFailTaskId: null
  };

  function showToast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => el.classList.remove("show"), 2600);
  }

  function setView(viewName) {
    state.view = viewName;
    document.querySelectorAll(".view-section").forEach((sec) => {
      sec.classList.toggle("active", sec.dataset.view === viewName);
    });
    document.querySelectorAll(".nav-btn[data-nav]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.nav === viewName);
    });
    renderAll();
  }

  function renderTopbar() {
    const dateEl = document.getElementById("topbarDate");
    const dt = JarvisTasks.parseDateKey(state.selectedDate);
    if (dateEl) {
      dateEl.textContent = `Tracking Date: ${dt.toLocaleDateString("en-IN", {
        weekday: "long",
        day: "numeric",
        month: "short",
        year: "numeric"
      })}`;
    }
    const picker = document.getElementById("datePicker");
    if (picker) picker.value = state.selectedDate;
  }

  function renderDashboard() {
    const stats = JarvisTasks.getDayStats(state.selectedDate);
    const streaks = JarvisAnalytics.computeStreaks(state.selectedDate);
    const weekly = JarvisAnalytics.computeConsistencyForKeys(
      JarvisAnalytics.getRangeKeys(7, state.selectedDate)
    );
    const monthly = JarvisAnalytics.computeConsistencyForKeys(
      JarvisAnalytics.getRangeKeys(30, state.selectedDate)
    );

    const pct = stats.percentage !== null ? stats.percentage : 0;
    const ring = document.getElementById("progressRingCircle");
    if (ring) {
      const circumference = 2 * Math.PI * 52;
      const offset = circumference - (pct / 100) * circumference;
      ring.style.strokeDasharray = `${circumference}`;
      ring.style.strokeDashoffset = `${offset}`;
    }

    const setText = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };

    setText("ringPct", stats.percentage !== null ? `${stats.percentage}%` : "—");
    setText("dashTotal", stats.total);
    setText("dashDone", stats.completed);
    setText("dashMissed", stats.incomplete);
    setText("dashCompStreak", `${streaks.completionCurrent}d`);
    setText("dashCompBest", `Best: ${streaks.completionBest}d`);
    setText("dashTrackStreak", `${streaks.trackingCurrent}d`);
    setText("dashTrackBest", `Best: ${streaks.trackingBest}d`);
    setText("dashWeeklyAvg", weekly.average !== null ? `${weekly.average}%` : "No data");
    setText("dashMonthlyAvg", monthly.average !== null ? `${monthly.average}%` : "No data");

    const fill = document.getElementById("weeklyBarFill");
    if (fill) fill.style.width = `${weekly.average || 0}%`;

    const msgEl = document.getElementById("motivationalMsg");
    if (msgEl) {
      if (stats.total === 0) msgEl.textContent = "Add your commitments for today and keep your promise.";
      else if (stats.completed === stats.total) msgEl.textContent = "All promises honored today. Discipline compounds.";
      else if (stats.incomplete > 0) msgEl.textContent = "Honesty first: log why each missed task happened.";
      else msgEl.textContent = "Stay locked in — finish the remaining commitments.";
    }

    const banner = document.getElementById("backupReminderBanner");
    if (banner) {
      banner.style.display = JarvisSettings.isBackupDue() ? "flex" : "none";
    }

    renderDailyTaskList("dashTaskList", true);
    JarvisCalendar.renderHeatmap("dashHeatmap", 84, (dateKey) => {
      state.selectedDate = dateKey;
      setView("tasks");
    });
  }

  function renderDailyTaskList(containerId, compact = false) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const day = JarvisTasks.ensureDailyTasks(state.selectedDate);
    let items = Object.values(day.tasks || {});

    if (state.categoryFilter !== "ALL") {
      items = items.filter((t) => t.category === state.categoryFilter);
    }
    if (state.searchQuery.trim()) {
      const q = state.searchQuery.trim().toLowerCase();
      items = items.filter((t) => t.title.toLowerCase().includes(q));
    }

    if (!items.length) {
      container.innerHTML = `<div class="empty-state">No commitments match this date or filter yet.</div>`;
      return;
    }

    container.innerHTML = items
      .map((t) => {
        const statusBadge =
          t.status === "complete"
            ? `<span class="badge" style="background:rgba(34,197,94,0.16);color:#86efac;border-color:rgba(34,197,94,0.4);">COMPLETE</span>`
            : t.status === "incomplete"
            ? `<span class="badge" style="background:rgba(239,68,68,0.16);color:#fca5a5;border-color:rgba(239,68,68,0.4);">NOT COMPLETE</span>`
            : `<span class="badge">PENDING</span>`;

        const reasonNote =
          t.status === "incomplete"
            ? `<div style="font-size:0.8rem;color:#fca5a5;margin-top:4px;">Reason: ${escapeHtml(t.reason === "Other" && t.customReason ? t.customReason : t.reason)}</div>`
            : "";

        return `
          <div class="glass-card" style="padding:14px 16px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;">
            <div>
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <strong>${escapeHtml(t.title)}</strong>
                <span class="badge">${escapeHtml(t.category)}</span>
                <span class="badge" style="opacity:0.8;">${t.type === "onetime" ? "One-Time" : "Recurring"}</span>
                ${statusBadge}
              </div>
              ${reasonNote}
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button class="btn btn-success" data-action="complete" data-id="${t.id}">Complete</button>
              ${compact ? "" : `<button class="btn btn-danger" data-action="incomplete" data-id="${t.id}">Not Complete</button>`}
              ${compact ? `<button class="btn" data-action="incomplete" data-id="${t.id}">Reason / Miss</button>` : ""}
            </div>
          </div>
        `;
      })
      .join("");

    container.querySelectorAll("button[data-action]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.id;
        const action = btn.dataset.action;
        if (action === "complete") {
          JarvisTasks.setTaskStatus(state.selectedDate, id, "complete");
          showToast("Marked COMPLETE");
          renderAll();
        } else {
          openFailModal(id);
        }
      });
    });
  }

  function renderRecurringManager() {
    const container = document.getElementById("recurringList");
    if (!container) return;

    const tasks = JarvisStorage.getRecurringTasks().filter((t) => !t.deletedAt);
    if (!tasks.length) {
      container.innerHTML = `<div class="empty-state">No permanent/recurring commitments added yet.</div>`;
      return;
    }

    container.innerHTML = tasks
      .map(
        (t) => `
          <div class="glass-card" style="padding:14px 16px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;">
            <div>
              <strong>${escapeHtml(t.title)}</strong>
              <div class="muted" style="font-size:0.82rem;margin-top:3px;">
                ${escapeHtml(t.category)} • ${t.repeatType} • Since ${t.startDate} ${t.paused ? "• PAUSED" : "• ACTIVE"}
              </div>
            </div>
            <div style="display:flex;gap:8px;">
              <button class="btn" data-rec-toggle="${t.id}">${t.paused ? "Resume" : "Pause"}</button>
              <button class="btn btn-danger" data-rec-del="${t.id}">Delete</button>
            </div>
          </div>
        `
      )
      .join("");

    container.querySelectorAll("[data-rec-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        JarvisTasks.togglePauseRecurringTask(btn.dataset.recToggle, state.selectedDate);
        showToast("Recurring commitment updated");
        renderAll();
      });
    });

    container.querySelectorAll("[data-rec-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!confirm("Delete this recurring commitment? Past history will stay intact.")) return;
        JarvisTasks.deleteRecurringTask(btn.dataset.recDel, state.selectedDate);
        showToast("Removed from future dates");
        renderAll();
      });
    });
  }

  function renderAnalyticsAndReports() {
    JarvisReports.renderConsistencyChart("consistencyChart", state.graphMode, (dateKey) => {
      if (/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
        state.selectedDate = dateKey;
        setView("tasks");
      }
    });

    const graphData = JarvisAnalytics.getGraphSeries(state.graphMode);
    const setText = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };
    setText("graphAvg", graphData.average !== null ? `${graphData.average}%` : "—");
    setText("graphBest", graphData.bestDay ? `${graphData.bestDay.date} (${graphData.bestDay.percentage}%)` : "—");
    setText("graphLowest", graphData.lowestDay ? `${graphData.lowestDay.date} (${graphData.lowestDay.percentage}%)` : "—");
    setText("graphTrend", graphData.trend || "Steady");

    const rep = JarvisReports.buildPeriodSummary(state.reportPeriod);
    const repBox = document.getElementById("reportSummaryBox");
    if (repBox) {
      repBox.innerHTML = `
        <div class="grid-4">
          <div><div class="kpi-label">Total Tasks</div><div class="kpi-value">${rep.totalTasks}</div></div>
          <div><div class="kpi-label">Completed</div><div class="kpi-value">${rep.completedTasks}</div></div>
          <div><div class="kpi-label">Incomplete</div><div class="kpi-value">${rep.incompleteTasks}</div></div>
          <div><div class="kpi-label">Completion Rate</div><div class="kpi-value">${rep.rate !== null ? `${rep.rate}%` : "—"}</div></div>
        </div>
        <div class="muted" style="margin-top:12px;font-size:0.88rem;">${escapeHtml(rep.deltaText)}</div>
      `;
    }

    const perf = JarvisAnalytics.getTaskPerformance();
    const perfBox = document.getElementById("taskPerfList");
    if (perfBox) {
      perfBox.innerHTML = perf.length
        ? perf
            .map(
              (p) => `
                <div class="glass-card" style="padding:12px 14px;">
                  <div style="display:flex;justify-content:space-between;gap:8px;">
                    <strong>${escapeHtml(p.title)}</strong>
                    <span class="badge">${p.rate !== null ? `${p.rate}%` : "No data"}</span>
                  </div>
                  <div class="muted" style="font-size:0.82rem;margin-top:4px;">
                    Applicable: ${p.applicable} • Completed: ${p.completed} • Missed: ${p.missed}
                  </div>
                </div>
              `
            )
            .join("")
        : `<div class="empty-state">No task performance history yet.</div>`;
    }

    const self = JarvisAnalytics.getSelfAnalysis();
    const selfBox = document.getElementById("selfAnalysisBox");
    if (selfBox) {
      selfBox.innerHTML = `
        <p><strong>Most Common Failure Reason:</strong> ${self.topReason ? `${escapeHtml(self.topReason.reason)} (${self.topReason.count})` : "None recorded"}</p>
        <p style="margin-top:8px;"><strong>Total Missed Commitments:</strong> ${self.totalFailures}</p>
        <div style="margin-top:12px;">
          ${
            self.missedTasks.length
              ? self.missedTasks.slice(0, 5).map((m) => `<span class="badge" style="margin:3px;">${escapeHtml(m.title)}: ${m.count}</span>`).join("")
              : `<span class="muted">No missed tasks yet.</span>`
          }
        </div>
      `;
    }

    const badgeBox = document.getElementById("achievementsList");
    if (badgeBox) {
      badgeBox.innerHTML = JarvisAnalytics.getAchievements()
        .map(
          (a) => `
            <div class="glass-card" style="padding:14px;opacity:${a.unlocked ? "1" : "0.52"};border-color:${a.unlocked ? "rgba(20,184,166,0.55)" : "var(--border)"};">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong>${escapeHtml(a.title)}</strong>
                <span class="badge">${a.unlocked ? "UNLOCKED" : "LOCKED"}</span>
              </div>
              <div class="muted" style="font-size:0.82rem;margin-top:6px;">${escapeHtml(a.desc)}</div>
            </div>
          `
        )
        .join("");
    }
  }

  function renderJournalAndSettings() {
    const day = JarvisTasks.getDayRecord(state.selectedDate);
    const r = day.reflection || {};
    const setVal = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.value = v || "";
    };
    setVal("refWentWell", r.wentWell);
    setVal("refImprove", r.improve);
    setVal("refLearned", r.learned);
    setVal("refBetterTomorrow", r.betterTomorrow);
    setVal("dailyNotes", day.notes);

    const meta = JarvisStorage.getMeta();
    const themeSel = document.getElementById("themeSelect");
    if (themeSel) themeSel.value = meta.theme || "cosmic-dark";

    const catBox = document.getElementById("categoryList");
    if (catBox) {
      catBox.innerHTML = JarvisStorage.getCategories()
        .map((c) => `<span class="badge" style="margin:3px;">${escapeHtml(c)}</span>`)
        .join("");
    }

    const filterSel = document.getElementById("categoryFilter");
    if (filterSel) {
      const cats = JarvisStorage.getCategories();
      filterSel.innerHTML = `<option value="ALL">All Categories</option>` + cats.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
      filterSel.value = state.categoryFilter;
    }

    const recCat = document.getElementById("recCategory");
    const onceCat = document.getElementById("onceCategory");
    const optionsHtml = JarvisStorage.getCategories().map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
    if (recCat) recCat.innerHTML = optionsHtml;
    if (onceCat) onceCat.innerHTML = optionsHtml;
  }

  function openFailModal(taskId) {
    state.pendingFailTaskId = taskId;
    const modal = document.getElementById("failModal");
    const sel = document.getElementById("failReasonSelect");
    const custom = document.getElementById("failCustomInput");
    if (sel) {
      sel.innerHTML = JarvisTasks.FAILURE_REASONS.map((r) => `<option value="${r}">${r}</option>`).join("");
      sel.value = "Lack of Focus";
    }
    if (custom) {
      custom.value = "";
      custom.style.display = "none";
    }
    if (modal) modal.classList.add("open");
  }

  function closeFailModal() {
    state.pendingFailTaskId = null;
    const modal = document.getElementById("failModal");
    if (modal) modal.classList.remove("open");
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderAll() {
    renderTopbar();
    renderJournalAndSettings();
    renderDashboard();
    renderDailyTaskList("tasksViewList", false);
    renderRecurringManager();
    JarvisCalendar.renderMonth("calendarGrid", "calendarMonthLabel", state.calYear, state.calMonth, state.selectedDate, (dateKey) => {
      state.selectedDate = dateKey;
      renderAll();
      showToast(`Selected ${dateKey}`);
    });
    renderAnalyticsAndReports();
  }

  function bindEvents() {
    document.querySelectorAll(".nav-btn[data-nav]").forEach((btn) => {
      btn.addEventListener("click", () => setView(btn.dataset.nav));
    });

    document.getElementById("datePicker")?.addEventListener("change", (e) => {
      if (e.target.value) {
        state.selectedDate = e.target.value;
        renderAll();
      }
    });

    document.getElementById("categoryFilter")?.addEventListener("change", (e) => {
      state.categoryFilter = e.target.value;
      renderDailyTaskList("tasksViewList", false);
      renderDailyTaskList("dashTaskList", true);
    });

    document.getElementById("taskSearch")?.addEventListener("input", (e) => {
      state.searchQuery = e.target.value;
      renderDailyTaskList("tasksViewList", false);
    });

    document.getElementById("addRecurringForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const title = document.getElementById("recTitle").value.trim();
      const category = document.getElementById("recCategory").value;
      const repeatType = document.getElementById("recRepeatType").value;
      const startDate = document.getElementById("recStartDate").value || state.selectedDate;
      const weekdays = [...document.querySelectorAll(".rec-weekday:checked")].map((cb) => Number(cb.value));
      if (!title) return;
      JarvisTasks.addRecurringTask({ title, category, repeatType, weekdays, startDate });
      e.target.reset();
      showToast("Permanent commitment added");
      renderAll();
    });

    document.getElementById("addOneTimeForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const title = document.getElementById("onceTitle").value.trim();
      const category = document.getElementById("onceCategory").value;
      const date = document.getElementById("onceDate").value || state.selectedDate;
      if (!title) return;
      JarvisTasks.addOneTimeTask({ title, category, date });
      e.target.reset();
      showToast("One-time commitment added");
      renderAll();
    });

    document.getElementById("failReasonSelect")?.addEventListener("change", (e) => {
      const custom = document.getElementById("failCustomInput");
      if (custom) custom.style.display = e.target.value === "Other" ? "block" : "none";
    });

    document.getElementById("confirmFailBtn")?.addEventListener("click", () => {
      if (!state.pendingFailTaskId) return;
      const reason = document.getElementById("failReasonSelect").value;
      const customReason = document.getElementById("failCustomInput").value;
      try {
        JarvisTasks.setTaskStatus(state.selectedDate, state.pendingFailTaskId, "incomplete", reason, customReason);
        closeFailModal();
        showToast("Reason logged honestly");
        renderAll();
      } catch (err) {
        showToast(err.message);
      }
    });

    document.getElementById("cancelFailBtn")?.addEventListener("click", closeFailModal);

    document.getElementById("prevMonthBtn")?.addEventListener("click", () => {
      state.calMonth -= 1;
      if (state.calMonth < 0) {
        state.calMonth = 11;
        state.calYear -= 1;
      }
      renderAll();
    });

    document.getElementById("nextMonthBtn")?.addEventListener("click", () => {
      state.calMonth += 1;
      if (state.calMonth > 11) {
        state.calMonth = 0;
        state.calYear += 1;
      }
      renderAll();
    });

    document.querySelectorAll("[data-graph-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.graphMode = btn.dataset.graphMode;
        renderAnalyticsAndReports();
      });
    });

    document.querySelectorAll("[data-report-period]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.reportPeriod = btn.dataset.reportPeriod;
        renderAnalyticsAndReports();
      });
    });

    document.getElementById("saveReflectionBtn")?.addEventListener("click", () => {
      JarvisTasks.saveReflection(
        state.selectedDate,
        {
          wentWell: document.getElementById("refWentWell").value,
          improve: docu
