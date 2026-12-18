const JarvisSettings = (() => {
  function applyTheme() {
    const meta = JarvisStorage.getMeta();
    document.documentElement.setAttribute("data-theme", meta.theme || "cosmic-dark");
    if (meta.accent) {
      document.documentElement.style.setProperty("--accent-primary", meta.accent);
    }
  }

  function downloadFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function exportJSONBackup() {
    const json = JarvisStorage.exportJSON();
    const stamp = JarvisTasks.toDateKey();
    downloadFile(`jarvis-2-backup-${stamp}.json`, json, "application/json");
  }

  function exportCSVReport() {
    const csv = JarvisStorage.exportCSV();
    const stamp = JarvisTasks.toDateKey();
    downloadFile(`jarvis-2-records-${stamp}.csv`, csv, "text/csv;charset=utf-8;");
  }

  function isBackupDue() {
    const meta = JarvisStorage.getMeta();
    const days = Number(meta.backupReminderDays) || 7;
    if (!meta.lastBackupAt) {
      const records = JarvisStorage.getDailyRecords();
      return Object.keys(records).length >= 3;
    }
    const diffDays = (Date.now() - new Date(meta.lastBackupAt).getTime()) / 86400000;
    return diffDays >= days;
  }

  return {
    applyTheme,
    exportJSONBackup,
    exportCSVReport,
    isBackupDue
  };
})();
