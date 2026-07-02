const form = document.getElementById("settingsForm");
const apiKeyInput = document.getElementById("apiKey");
const modelInput = document.getElementById("model");
const statusEl = document.getElementById("status");

chrome.storage.sync.get(["openaiApiKey", "model"], (settings) => {
  apiKeyInput.value = settings.openaiApiKey || "";
  modelInput.value = settings.model || "gpt-5.2";
});

form.addEventListener("submit", (event) => {
  event.preventDefault();

  chrome.storage.sync.set(
    {
      openaiApiKey: apiKeyInput.value.trim(),
      model: modelInput.value.trim() || "gpt-5.2"
    },
    () => {
      statusEl.textContent = "Saved. You can return to the popup and run an audit.";
    }
  );
});