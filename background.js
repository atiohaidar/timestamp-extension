chrome.commands.onCommand.addListener((command) => {
  if (command === "insert-timestamp") {
    chrome.storage.sync.get({ format: "HH:mm:ss YYYY-MM-DD" }, (items) => {
      const formattedText = getFormattedTimestamp(items.format);
      
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (!tabs || !tabs[0] || !tabs[0].id) return;

        const url = tabs[0].url || "";
        if (
          url.startsWith("chrome://") ||
          url.startsWith("edge://") ||
          url.startsWith("about:") ||
          url.startsWith("chrome-extension://")
        ) {
          return;
        }

        chrome.scripting.executeScript({
          target: { tabId: tabs[0].id, allFrames: true },
          func: insertTimestampAtCursor,
          args: [formattedText]
        }).catch((err) => console.error("Timestamp insertion error:", err));
      });
    });
  }
});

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
  // Only target the focused frame
  if (document.hidden) return;

  const activeEl = document.activeElement || document.body;

  const isInputOrTextarea =
    activeEl.tagName === 'INPUT' ||
    activeEl.tagName === 'TEXTAREA' ||
    typeof activeEl.selectionStart === 'number';

  const isEditable = activeEl.isContentEditable || document.designMode === 'on';

  // Strategy 1: Standard input / textarea / editable (Notion, Slack, standard forms)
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

  // Strategy 2: Canvas-based editors (iCloud Notes, Google Docs canvas mode, Figma, Canvas)
  // Copy to clipboard & trigger synthetic Clipboard paste event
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
