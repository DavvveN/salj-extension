const RATE_LIMIT_KEY = "request_timestamps";
const MAX_REQUESTS_PER_HOUR = 10;
const ONE_HOUR_MS = 60 * 60 * 1000;

// DOM refs
const settingsToggle = document.getElementById("settings-toggle");
const settingsSection = document.getElementById("settings-section");
const apiKeyInput = document.getElementById("api-key-input");
const saveKeyBtn = document.getElementById("save-key-btn");
const refreshBtn = document.getElementById("refresh-btn");
const threadTextarea = document.getElementById("thread-textarea");
const contextTextarea = document.getElementById("context-textarea");
const toneSelect = document.getElementById("tone-select");
const generateBtn = document.getElementById("generate-btn");
const rateCounter = document.getElementById("rate-counter");
const outputSection = document.getElementById("output-section");
const replyTextarea = document.getElementById("reply-textarea");
const copyBtn = document.getElementById("copy-btn");
const insertBtn = document.getElementById("insert-btn");
const regenerateBtn = document.getElementById("regenerate-btn");
const statusArea = document.getElementById("status-area");

function showStatus(message, type = "info") {
  statusArea.textContent = message;
  statusArea.className = `status-area ${type}`;
  statusArea.hidden = false;
  if (type === "success") {
    setTimeout(() => {
      statusArea.hidden = true;
    }, 3000);
  }
}

function hideStatus() {
  statusArea.hidden = true;
}

async function getUsageCount() {
  const data = await chrome.storage.local.get(RATE_LIMIT_KEY);
  const timestamps = data[RATE_LIMIT_KEY] || [];
  const now = Date.now();
  return timestamps.filter((ts) => now - ts < ONE_HOUR_MS).length;
}

async function updateRateCounter() {
  const count = await getUsageCount();
  rateCounter.textContent = `${count} / ${MAX_REQUESTS_PER_HOUR} requests used this hour`;
}

async function getActiveTabId() {
  const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (!tabs.length || !tabs[0].id) return null;
  return tabs[0].id;
}

async function loadThread() {
  threadTextarea.value = "Scraping thread…";
  hideStatus();

  const tabId = await getActiveTabId();
  if (!tabId) {
    threadTextarea.value = "";
    showStatus("Could not find active Gmail tab.", "error");
    return;
  }

  chrome.tabs.sendMessage(tabId, { type: "GET_THREAD" }, (response) => {
    if (chrome.runtime.lastError) {
      threadTextarea.value = "";
      showStatus(
        "Could not connect to Gmail. Make sure you have a Gmail tab open with an email selected.",
        "error"
      );
      return;
    }

    if (!response || response.error) {
      threadTextarea.value = "";
      showStatus(response?.error || "No thread found.", "error");
      return;
    }

    threadTextarea.value = response.thread || "";
    if (!response.thread) {
      showStatus("No email thread detected. Open an email in Gmail first.", "info");
    }
  });
}

async function generateReply() {
  hideStatus();

  const stored = await chrome.storage.local.get("claude_api_key");
  if (!stored["claude_api_key"]) {
    showStatus("No API key configured. Click ⚙ to add your Claude API key.", "error");
    return;
  }

  const thread = threadTextarea.value.trim();
  if (!thread) {
    showStatus("No email thread to reply to. Click Refresh to load the current thread.", "error");
    return;
  }

  const tone = toneSelect.value;
  const userContext = contextTextarea.value.slice(0, 500);
  const contextWithTone = `Tone: ${tone}.${userContext ? " " + userContext : ""}`;

  generateBtn.classList.add("loading");
  generateBtn.disabled = true;

  chrome.runtime.sendMessage(
    { type: "GENERATE_REPLY", thread, context: contextWithTone },
    async (response) => {
      generateBtn.classList.remove("loading");
      generateBtn.disabled = false;

      if (chrome.runtime.lastError) {
        showStatus("Extension error: " + chrome.runtime.lastError.message, "error");
        return;
      }

      if (!response || response.error) {
        showStatus(response?.error || "Unknown error occurred.", "error");
        return;
      }

      replyTextarea.value = response.reply;
      outputSection.hidden = false;
      await updateRateCounter();
    }
  );
}

// Event listeners

settingsToggle.addEventListener("click", () => {
  settingsSection.hidden = !settingsSection.hidden;
  if (!settingsSection.hidden) {
    chrome.storage.local.get("claude_api_key", (data) => {
      if (data["claude_api_key"]) {
        apiKeyInput.value = data["claude_api_key"];
      }
    });
  }
});

saveKeyBtn.addEventListener("click", () => {
  const key = apiKeyInput.value.trim();
  if (!key) {
    showStatus("Please enter an API key.", "error");
    return;
  }
  chrome.storage.local.set({ claude_api_key: key }, () => {
    showStatus("API key saved.", "success");
    settingsSection.hidden = true;
  });
});

refreshBtn.addEventListener("click", loadThread);

generateBtn.addEventListener("click", generateReply);
regenerateBtn.addEventListener("click", generateReply);

copyBtn.addEventListener("click", () => {
  const text = replyTextarea.value;
  if (!text) return;
  navigator.clipboard.writeText(text).then(() => {
    const label = copyBtn.querySelector(".btn-label");
    const original = label.textContent;
    label.textContent = "Copied!";
    setTimeout(() => {
      label.textContent = original;
    }, 2000);
  });
});

insertBtn.addEventListener("click", async () => {
  const text = replyTextarea.value;
  if (!text) return;

  const tabId = await getActiveTabId();
  if (!tabId) {
    showStatus("Could not find active Gmail tab.", "error");
    return;
  }

  chrome.tabs.sendMessage(tabId, { type: "INSERT_REPLY", text }, (response) => {
    if (chrome.runtime.lastError) {
      showStatus("Could not insert reply: " + chrome.runtime.lastError.message, "error");
      return;
    }
    if (!response?.success) {
      showStatus(response?.error || "Could not insert reply into Gmail.", "error");
      return;
    }
    showStatus("Reply inserted into Gmail compose box.", "success");
  });
});

// Init
loadThread();
updateRateCounter();
