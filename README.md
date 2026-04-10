# Gmail AI Reply Assistant

A Chrome extension that reads the open Gmail thread and generates a professional reply draft using the Claude AI API. Replies are generated in a sidebar — no page reloads, no context switching.

## What it does

- Automatically reads the current email thread in Gmail
- Lets you add context or instructions before generating
- Choose a tone: Professional, Casual, Firm, or Friendly
- Generates a reply draft via the Claude Haiku model (fast and cheap)
- One-click insert into Gmail's compose box

## Setup

### 1. Clone the repo

```bash
git clone <this-repo>
cd gmail-ai-reply
```

### 2. Get a Claude API key

Visit [console.anthropic.com](https://console.anthropic.com) and create an API key. You will need credits — new accounts receive free trial credits.

### 3. Load the extension in Chrome

1. Open Chrome and navigate to `chrome://extensions`
2. Enable **Developer mode** (top-right toggle)
3. Click **Load unpacked**
4. Select the `gmail-ai-reply/` folder

The extension icon will appear in your toolbar.

### 4. Enter your API key

1. Navigate to [mail.google.com](https://mail.google.com)
2. Click the extension icon to open the sidebar
3. Click the **⚙** gear icon
4. Paste your Claude API key and click **Save Key**

Your key is stored in Chrome's local storage, encrypted by Chrome, and never sent anywhere except directly to `api.anthropic.com`.

## Security

**Never commit your API key.**

The `.gitignore` in this repo blocks common patterns (`*.env`, `*API_KEY*`, `*ANTHROPIC*`), but the safest rule is: never type your key in a source file. The extension stores it in `chrome.storage.local` which is sandboxed to this extension only.

The extension uses a strict Content Security Policy — no inline scripts, no external scripts, only connections to `api.anthropic.com`.

## Rate limiting

The extension enforces a client-side limit of **10 requests per hour**. Timestamps are stored in `chrome.storage.local`. If you hit the limit, the sidebar shows exactly how many minutes remain before the oldest request expires.

This limit is a safety guard against accidental runaway usage. It does not replace any server-side limits Anthropic applies.

## Model selection

The extension uses `claude-haiku-4-5-20251001` by default — the fastest and cheapest Claude model, well-suited for short reply generation.

To switch to a more capable model, edit `background.js`:

```js
// Current (fast, cheap):
const MODEL = "claude-haiku-4-5-20251001";

// More capable, higher cost:
const MODEL = "claude-sonnet-4-6";
```

See [Anthropic's model overview](https://docs.anthropic.com/en/docs/about-claude/models) for the latest model IDs and pricing.

## File overview

| File | Purpose |
|------|---------|
| `manifest.json` | Extension config, permissions, CSP |
| `background.js` | Service worker — holds API key, calls Claude API |
| `content.js` | Runs in Gmail — scrapes thread, inserts reply |
| `sidebar.html` | Sidebar UI markup |
| `sidebar.css` | Sidebar styles |
| `sidebar.js` | Sidebar interaction logic |
| `rate-limiter.js` | Client-side rate limiting (10 req/hour) |
| `icons/icon128.png` | Extension icon |
