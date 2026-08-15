document.addEventListener('DOMContentLoaded', () => {
  const formatSelect = document.getElementById('formatSelect');
  const previewText = document.getElementById('previewText');
  const shortcutKbd = document.getElementById('shortcutKbd');
  const changeShortcutBtn = document.getElementById('changeShortcutBtn');

  // Detect Mac OS for kbd label
  if (navigator.platform.toUpperCase().indexOf('MAC') >= 0) {
    shortcutKbd.textContent = 'Cmd';
  }

  // Load saved format preference
  chrome.storage.sync.get({ format: 'HH:mm:ss YYYY-MM-DD' }, (items) => {
    formatSelect.value = items.format;
    updatePreview();
  });

  // Update format on change
  formatSelect.addEventListener('change', () => {
    const newFormat = formatSelect.value;
    chrome.storage.sync.set({ format: newFormat }, () => {
      updatePreview();
    });
  });

  // Shortcut settings redirect
  changeShortcutBtn.addEventListener('click', () => {
    chrome.tabs.create({ url: 'chrome://extensions/shortcuts' });
  });

  function updatePreview() {
    const pattern = formatSelect.value;
    previewText.textContent = getFormattedTimestamp(pattern);
  }

  // Live timer for preview
  setInterval(updatePreview, 1000);

  function getFormattedTimestamp(formatPattern) {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');

    const year = d.getFullYear();
    const month = pad(d.getMonth() + 1);
    const day = pad(d.getDate());
    const hours = pad(d.getHours());
    const minutes = pad(d.getMinutes());
    const seconds = pad(d.getSeconds());

    switch (formatPattern) {
      case "HH:mm:ss YYYY-MM-DD":
        return `${hours}:${minutes}:${seconds} ${year}-${month}-${day}`;
      case "HH:mm YYYY-MM-DD":
        return `${hours}:${minutes} ${year}-${month}-${day}`;
      case "YYYY-MM-DD HH:mm:ss":
        return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
      case "YYYY-MM-DD":
        return `${year}-${month}-${day}`;
      case "HH:mm:ss":
        return `${hours}:${minutes}:${seconds}`;
      case "ISO":
        return d.toISOString();
      case "UNIX":
        return Math.floor(d.getTime() / 1000).toString();
      default:
        return `${hours}:${minutes}:${seconds} ${year}-${month}-${day}`;
    }
  }
});
