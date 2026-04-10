import { checkRateLimit, recordRequest } from "./rate-limiter.js";

// Open the side panel when the toolbar icon is clicked
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });

const ANTHROPIC_API_URL = "https://api.anthropic.com/v1/messages";
const MODEL = "claude-haiku-4-5-20251001";
const MAX_TOKENS = 500;
const SYSTEM_PROMPT =
  "You are an email assistant. Write a professional, concise reply to the email thread provided. Output only the reply body text — no subject line, no greeting setup, just the reply content ready to send.";

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === "GENERATE_REPLY") {
    handleGenerateReply(message.thread, message.context)
      .then(sendResponse)
      .catch((err) => sendResponse({ error: err.message }));
    return true;
  }
});

async function handleGenerateReply(thread, context) {
  const stored = await chrome.storage.local.get("claude_api_key");
  const apiKey = stored["claude_api_key"];

  if (!apiKey) {
    return { error: "No API key configured. Open settings (⚙) to add your key." };
  }

  const rateLimitResult = await checkRateLimit();
  if (!rateLimitResult.allowed) {
    return {
      error: `Rate limit reached: 10 requests/hour. Try again in ${rateLimitResult.minutesUntilReset} minutes.`,
    };
  }

  await recordRequest();

  const truncatedThread = (thread || "").slice(0, 8000);
  const truncatedContext = (context || "").slice(0, 500);

  const userMessage = `Email thread:\n${truncatedThread}\n\nAdditional context from user: ${truncatedContext}\n\nWrite a reply.`;

  try {
    const response = await fetch(ANTHROPIC_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true",
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: MAX_TOKENS,
        system: SYSTEM_PROMPT,
        messages: [{ role: "user", content: userMessage }],
      }),
    });

    if (!response.ok) {
      const errorBody = await response.json().catch(() => ({}));
      const msg = errorBody?.error?.message || `API error: ${response.status}`;
      return { error: msg };
    }

    const data = await response.json();
    const replyText = data?.content?.[0]?.text || "";

    if (!replyText) {
      return { error: "Empty response from API" };
    }

    return { reply: replyText };
  } catch (err) {
    return { error: `Network error: ${err.message}` };
  }
}
