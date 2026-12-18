const JarvisReports = (() => {
  function renderConsistencyChart(containerId, mode = "7d", onPointClick) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const data = JarvisAnalytics.getGraphSeries(mode);
    const points = data.points || [];

    if (!points.length) {
      container.innerHTML = `<div class="empty-state">No accountability data recorded for this view yet.</div>`;
      return;
    }

    const width = 760;
    const height = 230;
    const padL = 42;
    const padR = 20;
    const padT = 18;
    const padB = 34;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;

    const coords = points.map((pt, i) => {
      const x = points.length === 1 ? padL + plotW / 2 : padL + (i / (points.length - 1)) * plotW;
      const y = pt.percentage === null ? null : padT + plotH - (pt.percentage / 100) * plotH;
      return { ...pt, x, y };
    });

    const segments = [];
    let currentSeg = [];
    coords.forEach((c) => {
      if (c.y !== null) {
        currentSeg.push(c);
      } else if (currentSeg.length) {
        segments.push(currentSeg);
        currentSeg = [];
      }
    });
    if (currentSeg.length) segments.push(currentSeg);

    const pathsSvg = segments
      .map((seg) => {
        const d = seg.map((p, idx) => `${idx === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
        return `<path d="${d}" fill="none" stroke="url(#lineGrad)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />`;
      })
      .join("");

    const dotsSvg = coords
      .map((c) => {
        if (c.y === null) {
          return `<circle cx="${c.x.toFixed(1)}" cy="${(padT + plotH).toFixed(1)}" r="3.5" fill="rgba(148,163,184,0.35)" data-date="${c.date}" style="cursor:pointer;" />`;
        }
        return `
          <g data-date="${c.date}" style="cursor:pointer;">
            <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="5.5" fill="#06b6d4" stroke="#070b14" stroke-width="2" />
            <title>${c.date}: ${c.percentage}% (${c.stats.completed}/${c.stats.total})</title>
          </g>
        `;
      })
      .join("");

    const labelsSvg = coords
      .filter((_, i) => points.length <= 12 || i % Math.ceil(points.length / 8) === 0 || i === points.length - 1)
      .map((c) => {
        const shortLabel = c.date.slice(5);
        return `<text x="${c.x.toFixed(1)}" y="${height - 8}" text-anchor="middle" fill="#94a3b8" font-size="11">${shortLabel}</text>`;
      })
      .join("");

    const gridLines = [0, 50, 100]
      .map((val) => {
        const y = padT + plotH - (val / 100) * plotH;
        return `
          <line x1="${padL}" y1="${y}" x2="${width - padR}" y2="${y}" stroke="rgba(148,163,184,0.14)" stroke-dasharray="4 4" />
          <text x="${padL - 8}" y="${y + 4}" text-anchor="end" fill="#64748b" font-size="11">${val}%</text>
        `;
      })
      .join("");

    container.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" style="width:100%;height:auto;display:block;">
        <defs>
          <linearGradient id="lineGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#8b5cf6" />
            <stop offset="50%" stop-color="#06b6d4" />
            <stop offset="100%" stop-color="#14b8a6" />
          </linearGradient>
        </defs>
        ${gridLines}
        ${pathsSvg}
        ${dotsSvg}
        ${labelsSvg}
      </svg>
    `;

    container.querySelectorAll("[data-date]").forEach((el) => {
      el.addEventListener("click", () => {
        if (typeof onPointClick === "function") {
          onPointClick(el.dataset.date);
        }
      });
    });
  }

  function buildPeriodSummary(period = "weekly") {
    const today = JarvisTasks.toDateKey();
    const daysMap = { weekly: 7, monthly: 30, yearly: 365, overall: 730 };
    const span = daysMap[period] || 7;

    const currentKeys = JarvisAnalytics.getRangeKeys(span, today);
    const current = JarvisAnalytics.computeConsistencyForKeys(currentKeys);

    const prevEndDate = new Date(JarvisTasks.parseDateKey(today));
    prevEndDate.setDate(prevEndDate.getDate() - span);
    const prevEndKey = JarvisTasks.toDateKey(prevEndDate);
    const prevKeys = JarvisAnalytics.getRangeKeys(span, prevEndKey);
    const previous = JarvisAnalytics.computeConsistencyForKeys(prevKeys);

    const rate = current.totalTasks > 0
      ? Math.round((current.completedTasks / current.totalTasks) * 100)
      : null;

    let deltaText = "No prior baseline";
    if (rate !== null && previous.totalTasks > 0) {
      const prevRate = Math.round((previous.completedTasks / previous.totalTasks) * 100);
      const diff = rate - prevRate;
      deltaText = diff >= 0 ? `+${diff}% vs previous period` : `${diff}% vs previous period`;
    }

    return {
      period,
      totalTasks: current.totalTasks,
      completedTasks: current.completedTasks,
      incompleteTasks: current.incompleteTasks,
      rate,
      bestDay: current.bestDay,
      lowestDay: current.lowestDay,
      deltaText
    };
  }

  return {
    renderConsistencyChart,
    buildPeriodSummary
  };
})();
