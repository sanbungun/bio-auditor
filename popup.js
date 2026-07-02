const auditButton = document.getElementById("auditButton");
const copyButton = document.getElementById("copyButton");
const optionsButton = document.getElementById("optionsButton");
const statusEl = document.getElementById("status");
const resultEl = document.getElementById("result");
const summaryEl = document.getElementById("summary");
const scoreValue = document.getElementById("scoreValue");
const logicValue = document.getElementById("logicValue");
const partsValue = document.getElementById("partsValue");
const pageLabel = document.getElementById("pageLabel");

let latestJson = "";

init();

async function init() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.title) {
    pageLabel.textContent = tab.title;
  }
}

optionsButton.addEventListener("click", () => {
  chrome.runtime.openOptionsPage();
});

copyButton.addEventListener("click", async () => {
  if (!latestJson) return;

  await navigator.clipboard.writeText(latestJson);
  setStatus("Copied the audit JSON.");
});

auditButton.addEventListener("click", async () => {
  setBusy(true);
  clearResult();

  try {
    setStatus("Reading visible page text...");

    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) {
      throw new Error("No active tab found.");
    }

    await ensureContentScript(tab.id);

    const scraped = await chrome.tabs.sendMessage(tab.id, {
      type: "SCRAPE_VISIBLE_TEXT"
    });

    if (!scraped?.text) {
      throw new Error("No visible page text found.");
    }

    setStatus("Auditing genetic construct logic...");

    const response = await chrome.runtime.sendMessage({
      type: "RUN_AUDIT",
      pageText: scraped.text
    });

    if (!response?.ok) {
      throw new Error(response?.error || "Audit failed.");
    }

    showAudit(response.audit);
    setStatus("Audit complete.");
  } catch (error) {
    setStatus(error.message || String(error));
    resultEl.textContent = "";
  } finally {
    setBusy(false);
  }
});

async function ensureContentScript(tabId) {
  try {
    await chrome.tabs.sendMessage(tabId, { type: "SCRAPE_VISIBLE_TEXT" });
  } catch {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ["content-script.js"]
    });
  }
}

function showAudit(audit) {
  latestJson = JSON.stringify(audit, null, 2);
  resultEl.textContent = latestJson;
  copyButton.disabled = false;

  summaryEl.hidden = false;
  scoreValue.textContent = String(audit.audit_score ?? "--");
  logicValue.textContent = audit.circuit_logic_valid ? "Valid" : "Flagged";
  partsValue.textContent = String(audit.detected_parts?.length ?? 0);
}

function clearResult() {
  latestJson = "";
  resultEl.textContent = "";
  copyButton.disabled = true;
  summaryEl.hidden = true;
}

function setBusy(isBusy) {
  auditButton.disabled = isBusy;
  auditButton.textContent = isBusy ? "Analyzing..." : "Analyze page";
}

function setStatus(message) {
  statusEl.textContent = message;
}