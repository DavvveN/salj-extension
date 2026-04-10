function stripHtml(html) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  return doc.body.textContent || "";
}

function scrapeEmailThread() {
  const threadItems = document.querySelectorAll('[role="listitem"]');
  if (!threadItems.length) {
    return { thread: "", error: "No email thread found" };
  }

  const parts = [];
  for (const item of threadItems) {
    const senderEl =
      item.querySelector("[email]") ||
      item.querySelector(".gD") ||
      item.querySelector('[data-hovercard-id]');
    const sender = senderEl
      ? senderEl.getAttribute("name") ||
        senderEl.getAttribute("email") ||
        senderEl.textContent.trim()
      : "Unknown Sender";

    const bodyEl =
      item.querySelector(".a3s") ||
      item.querySelector('[data-message-id] .ii.gt') ||
      item.querySelector(".ii.gt div");

    if (!bodyEl) continue;

    // Reading innerHTML from Gmail's existing DOM only — immediately sanitized below, never re-injected
    const rawHtml = bodyEl.innerHTML || "";
    const bodyText = stripHtml(rawHtml)
      .replace(/\s+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();

    if (bodyText) {
      parts.push(`From: ${sender.trim()}\n${bodyText}`);
    }
  }

  if (!parts.length) {
    return { thread: "", error: "Could not extract email content" };
  }

  const thread = parts.join("\n---\n").slice(0, 8000);
  return { thread, error: null };
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === "GET_THREAD") {
    try {
      const result = scrapeEmailThread();
      sendResponse(result);
    } catch (err) {
      sendResponse({ thread: "", error: err.message });
    }
    return true;
  }

  if (message.type === "INSERT_REPLY") {
    try {
      const composeBox = document.querySelector(
        '[role="textbox"][aria-label*="Message Body"]'
      );
      if (!composeBox) {
        sendResponse({ success: false, error: "Compose box not found. Please open a reply first." });
        return true;
      }
      composeBox.focus();
      composeBox.textContent = message.text;
      composeBox.dispatchEvent(new Event("input", { bubbles: true }));
      sendResponse({ success: true });
    } catch (err) {
      sendResponse({ success: false, error: err.message });
    }
    return true;
  }
});
