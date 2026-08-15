let currentFormat = "HH:mm:ss YYYY-MM-DD";

// Cache format preference from chrome.storage
chrome.storage.sync.get({ format: "HH:mm:ss YYYY-MM-DD" }, (items) => {
  if (items && items.format) currentFormat = items.format;
});

// Update format live if changed in popup settings
chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === "sync" && changes.format) {
    currentFormat = changes.format.newValue;
  }
});

// Keydown listener to capture Ctrl + Shift + ; (or Cmd + Shift + ;)
window.addEventListener('keydown', (e) => {
  const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
  const modifier = isMac ? e.metaKey : e.ctrlKey;

  // Intercept Ctrl + Shift + Semicolon (KeyCode 186 or Semicolon / ;)
  if (modifier && e.shiftKey && (e.key === ';' || e.code === 'Semicolon' || e.keyCode === 186)) {
    e.preventDefault();
    e.stopPropagation();

    const timestampText = getFormattedTimestamp(currentFormat);
    insertTimestampAtCursor(timestampText);
  }
}, true);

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

function insertTimestampAtCursor(timestampText) {
  const activeEl = document.activeElement || document.body;

  const isInputOrTextarea =
    activeEl.tagName === 'INPUT' ||
    activeEl.tagName === 'TEXTAREA' ||
    typeof activeEl.selectionStart === 'number';

  const isEditable = activeEl.isContentEditable || document.designMode === 'on';

  // Strategy 1: Standard input / textarea / editable (Notion, Slack, GitHub)
  if (isInputOrTextarea || isEditable) {
    let inserted = false;
    try {
      inserted = document.execCommand('insertText', false, timestampText);
    } catch (e) {
      inserted = false;
    }

    if (inserted) return;

    if (isInputOrTextarea) {
      const start = activeEl.selectionStart ?? activeEl.value.length;
      const end = activeEl.selectionEnd ?? activeEl.value.length;
      const val = activeEl.value || '';
      activeEl.value = val.slice(0, start) + timestampText + val.slice(end);
      activeEl.selectionStart = activeEl.selectionEnd = start + timestampText.length;
      activeEl.dispatchEvent(new Event('input', { bubbles: true }));
      activeEl.dispatchEvent(new Event('change', { bubbles: true }));
      return;
    }

    if (isEditable) {
      const selection = window.getSelection();
      if (selection && selection.rangeCount > 0) {
        const range = selection.getRangeAt(0);
        range.deleteContents();
        const textNode = document.createTextNode(timestampText);
        range.insertNode(textNode);
        range.setStartAfter(textNode);
        range.setEndAfter(textNode);
        selection.removeAllRanges();
        selection.addRange(range);
        activeEl.dispatchEvent(new Event('input', { bubbles: true }));
        return;
      }
    }
  }

  // Strategy 2: Canvas-based editors (iCloud Notes, Google Docs canvas)
  navigator.clipboard.writeText(timestampText).then(() => {
    let pasted = false;
    try {
      pasted = document.execCommand('paste');
    } catch (e) {
      pasted = false;
    }

    if (!pasted) {
      const dt = new DataTransfer();
      dt.setData('text/plain', timestampText);
      const pasteEvt = new ClipboardEvent('paste', {
        clipboardData: dt,
        bubbles: true,
        cancelable: true,
        composed: true
      });
      activeEl.dispatchEvent(pasteEvt);
    }
  }).catch(() => {});
}
