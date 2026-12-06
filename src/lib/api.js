const API_BASE = "https://dev.mattr.art";

export const SHORT_HOST = new URL(API_BASE).host;

const getAuthHeaders = () => {
  const key = localStorage.getItem("api_key");
  return key ? { "X-Auth-Key": key } : {};
};

// Parses JSON when possible, falls back to plain text, and throws on HTTP errors.
async function request(path, { headers, ...options } = {}) {
  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: { ...getAuthHeaders(), ...headers },
    });
  } catch {
    const err = new Error("Couldn't reach the server. Check your connection.");
    err.status = 0;
    throw err;
  }
  const text = await res.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    // plain-text response
  }
  if (!res.ok) {
    const message =
      (data && (data.error || data.message)) || text || `Request failed (${res.status})`;
    const err = new Error(message);
    err.status = res.status;
    throw err;
  }
  return data ?? text;
}

export async function verifyApiKey(key) {
  try {
    const data = await request("/api/verify", {
      headers: key ? { "X-Auth-Key": key } : {},
    });
    return data?.valid === true;
  } catch (err) {
    if (err.status === 0) throw err;
    return false;
  }
}

export async function createUrl(url, customId = null) {
  return request("/api/create", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(customId ? { url, id: customId } : { url }),
  });
}

export async function listUrls(cursor = null, limit = 10) {
  const params = new URLSearchParams({ limit: String(limit) });
  if (cursor) params.set("cursor", cursor);
  const data = await request(`/api/read?${params}`);
  return data && typeof data === "object" ? data : { items: [] };
}

export async function getUrlData(urlId) {
  const data = await request(`/api/read/${encodeURIComponent(urlId)}`);
  if (!data || typeof data !== "object") throw new Error("Unexpected response");
  return data;
}

export async function deleteUrl(urlId) {
  return request(`/api/delete/${encodeURIComponent(urlId)}`, { method: "DELETE" });
}

export function getShortUrl(urlId) {
  return `${API_BASE}/${urlId}`;
}
