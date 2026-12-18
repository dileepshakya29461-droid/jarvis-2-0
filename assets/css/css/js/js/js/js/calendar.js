const JarvisCalendar = (() => {
  const COLOR_MAP = {
    green: "rgba(34, 197, 94, 0.24)",
    yellow: "rgba(234, 179, 8, 0.24)",
    red: "rgba(239, 68, 68, 0.24)",
    grey: "rgba(148, 163, 184, 0.1)"
  };

  const BORDER_MAP = {
    green: "rgba(34, 197, 94, 0.65)",
    yellow: "rgba(234, 179, 8, 0.65)",
    red: "rgba(239, 68, 68, 0.65)",
    grey: "rgba(148, 163, 184, 0.2)"
  };

  function renderMonth(containerId, labelId, year, monthIndex, selectedDate, onSelectDate) {
    const grid = document.getElementById(containerId);
    const label = document.getElementById(labelId);
    if (!grid) return;

    const firstDay = new Date(year, monthIndex, 1);
    const lastDay = new Date(year, monthIndex + 1, 0);
    const startWeekday = firstDay.getDay();
    const totalDays = lastDay.getDate();

    if (label) {
      label.textContent = firstDay.toLocaleDateString("en-US", {
        month: "long",
        year: "numeric"
      });
    }

    const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const headerHtml = weekdays
      .map((w) => `<div style="text-align:center;font-size:0.75rem;color:var(--text-muted);padding:6px 0;">${w}</div>`)
      .join("");

    const blanks = Array.from({ length: startWeekday })
      .map(() => `<div style="min-height:54px;"></div>`)
      .join("");

    const daysHtml = Array.from({ length: totalDays }, (_, idx) => {
      const dayNum = idx + 1;
      const dateKey = JarvisTasks.toDateKey(new Date(year, monthIndex, dayNum));
      const stats = JarvisTasks.getDayStats(dateKey);
      const isSelected = dateKey === selectedDate;
      const pctText = stats.percentage !== null ? `${stats.percentage}%` : "—";

      return `
        <button
          type="button"
          data-date="${dateKey}"
          style="
            min-height:58px;
            border-radius:12px;
            background:${COLOR_MAP[stats.color]};
            border:1.5px solid ${isSelected ? "#ffffff" : BORDER_MAP[stats.color]};
            color:var(--text-primary);
            display:flex;
            flex-direction:column;
            align-items:center;
            justify-content:center;
            gap:2px;
            cursor:pointer;
            transition:transform 0.16s ease;
          "
        >
          <span style="font-size:0.86rem;font-weight:700;">${dayNum}</span>
          <span style="font-size:0.68rem;color:var(--text-secondary);">${pctText}</span>
        </button>
      `;
    }).join("");

    grid.innerHTML = `
      <div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px;">
        ${headerHtml}
        ${blanks}
        ${daysHtml}
      </div>
    `;

    grid.querySelectorAll("button[data-date]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (typeof onSelectDate === "function") {
          onSelectDate(btn.dataset.date);
        }
      });
    });
  }

  function renderHeatmap(containerId, days = 84, onSelectDate) {
    const el = document.getElementById(containerId);
    if (!el) return;

    const keys = JarvisAnalytics.getRangeKeys(days);
    const cells = keys
      .map((dateKey) => {
        const stats = JarvisTasks.getDayStats(dateKey);
        const title = `${dateKey}: ${stats.percentage !== null ? `${stats.percentage}% (${stats.completed}/${stats.total})` : "No record"}`;
        return `
          <button
            type="button"
            title="${title}"
            data-date="${dateKey}"
            style="
              width:100%;
              aspect-ratio:1/1;
              border-radius:5px;
              background:${COLOR_MAP[stats.color]};
              border:1px solid ${BORDER_MAP[stats.color]};
              cursor:pointer;
            "
          ></button>
        `;
      })
      .join("");

    el.innerHTML = `
      <div style="display:grid;grid-template-columns:repeat(14,minmax(0,1fr));gap:5px;">
        ${cells}
      </div>
    `;

    el.querySelectorAll("button[data-date]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (typeof onSelectDate === "function") {
          onSelectDate(btn.dataset.date);
        }
      });
    });
  }

  return {
    renderMonth,
    renderHeatmap
  };
})();
