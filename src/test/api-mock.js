import { vi } from "vitest";
import { clearAccessToken, setAccessToken } from "@/lib/auth-api";

// Mocks window.fetch with a routing table, so tests exercise the real API client
// (src/lib/auth-api.js) against canned responses written from the backend contract.
//
//   const api = mockApi({
//     "GET /api/v1/auth/me": { status: 200, body: {...} },
//     "POST /api/v1/auth/password/change": (req) => ({ status: 400, body: { detail: "..." } }),
//   });
//   api.calls("POST /api/v1/auth/password/change") -> [{ url, method, headers, body }]
//
// A handler may be an object, a function (req) => object, or an array consumed one per call
// (the last entry repeats). Unmatched requests fail the test loudly.
export function mockApi(routes = {}) {
  const table = { ...routes };
  const log = [];
  const fn = vi.fn(async (url, init = {}) => {
    const method = (init.method ?? "GET").toUpperCase();
    const path = String(url).replace(/^https?:\/\/[^/]+/, "").split("?")[0];
    const key = `${method} ${path}`;
    let entry = table[key];
    if (entry === undefined) throw new Error(`Unmocked request: ${key}`);
    const req = {
      url: String(url),
      method,
      headers: init.headers ?? {},
      body: typeof init.body === "string" ? JSON.parse(init.body) : init.body,
    };
    log.push({ key, ...req });
    if (Array.isArray(entry)) entry = entry.length > 1 ? entry.shift() : entry[0];
    const res = typeof entry === "function" ? await entry(req) : entry;
    if (res?.networkError) throw new TypeError("Failed to fetch");
    const status = res.status ?? 200;
    return {
      ok: status >= 200 && status < 300,
      status,
      json: async () => {
        if (res.body === undefined) throw new SyntaxError("no body");
        return res.body;
      },
    };
  });
  vi.stubGlobal("fetch", fn);
  return {
    fn,
    set(key, entry) {
      table[key] = entry;
    },
    calls(key) {
      return log.filter((c) => c.key === key);
    },
    all: () => log,
  };
}

export function loggedIn() {
  setAccessToken("test-access-token");
}

export function resetSession() {
  clearAccessToken();
}

// Replaces XMLHttpRequest (used by src/lib/upload.js for progress) with a scriptable fake.
//   const xhr = mockUploads((req) => ({ status: 201, body: {...}, progress: [0.5] }));
//   xhr.requests -> [{ method, url, headers, file, form }]
// The handler may also return a promise, or { networkError: true }.
export function mockUploads(handler) {
  const requests = [];
  class FakeXHR {
    constructor() {
      this.upload = {};
      this.headers = {};
    }
    open(method, url) {
      this.method = method;
      this.url = String(url).replace(/^https?:\/\/[^/]+/, "");
    }
    setRequestHeader(k, v) {
      this.headers[k] = v;
    }
    abort() {
      this.onabort?.();
    }
    send(form) {
      const req = { method: this.method, url: this.url, headers: this.headers, form, file: form.get("file") ?? form.get("files") };
      requests.push(req);
      Promise.resolve(handler(req)).then((res) => {
        if (res.networkError) return this.onerror?.();
        for (const p of res.progress ?? []) this.upload.onprogress?.({ lengthComputable: true, loaded: p * 100, total: 100 });
        this.status = res.status ?? 200;
        this.responseText = res.body === undefined ? "" : JSON.stringify(res.body);
        this.onload?.();
      });
    }
  }
  vi.stubGlobal("XMLHttpRequest", FakeXHR);
  return { requests };
}

export function imageFile(name = "photo.jpg", type = "image/jpeg", size = 1024) {
  const file = new File(["x"], name, { type });
  Object.defineProperty(file, "size", { value: size });
  return file;
}

export const ARTIST_ME = {
  id: "u-1",
  email: "elena@example.com",
  full_name: "Elena Frost",
  avatar_url: null,
  is_admin: false,
  artist_status: "approved",
  artist_profile_id: "ap-1",
  must_change_password: false,
};

export const BUYER_ME = { ...ARTIST_ME, id: "u-2", artist_status: "none", artist_profile_id: null };
