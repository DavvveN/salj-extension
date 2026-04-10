const RATE_LIMIT_KEY = "request_timestamps";
const MAX_REQUESTS_PER_HOUR = 100;
const ONE_HOUR_MS = 60 * 60 * 1000;

export async function checkRateLimit() {
  const data = await chrome.storage.local.get(RATE_LIMIT_KEY);
  const timestamps = data[RATE_LIMIT_KEY] || [];
  const now = Date.now();
  const recentTimestamps = timestamps.filter((ts) => now - ts < ONE_HOUR_MS);

  if (recentTimestamps.length >= MAX_REQUESTS_PER_HOUR) {
    const oldest = Math.min(...recentTimestamps);
    const resetAt = oldest + ONE_HOUR_MS;
    const minutesUntilReset = Math.ceil((resetAt - now) / 60000);
    return { allowed: false, minutesUntilReset };
  }

  return { allowed: true, minutesUntilReset: 0 };
}

export async function recordRequest() {
  const data = await chrome.storage.local.get(RATE_LIMIT_KEY);
  const timestamps = data[RATE_LIMIT_KEY] || [];
  const now = Date.now();
  const recentTimestamps = timestamps.filter((ts) => now - ts < ONE_HOUR_MS);
  recentTimestamps.push(now);
  await chrome.storage.local.set({ [RATE_LIMIT_KEY]: recentTimestamps });
}

export async function getUsageCount() {
  const data = await chrome.storage.local.get(RATE_LIMIT_KEY);
  const timestamps = data[RATE_LIMIT_KEY] || [];
  const now = Date.now();
  return timestamps.filter((ts) => now - ts < ONE_HOUR_MS).length;
}

