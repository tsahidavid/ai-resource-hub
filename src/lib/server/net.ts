import "server-only";
import dns from "node:dns";
import net from "node:net";
import ipaddr from "ipaddr.js";
import { Agent, ProxyAgent, fetch as undiciFetch, type Dispatcher } from "undici";

/**
 * SSRF-hardened outbound fetch for link previews and link checks.
 *
 * Threats handled:
 *  - private / loopback / link-local / metadata IPs (169.254.169.254) — by IP literal
 *    AND by the address actually dialed (DNS-rebinding safe: validation happens in
 *    the socket's lookup, so the checked IP is the connected IP)
 *  - redirects to internal hosts — every hop is re-validated, max 4 hops
 *  - non-http(s) schemes, credentials in URL, non-standard ports
 *  - slow-loris / huge bodies — total timeout + byte cap, body streamed and cut
 *
 * All content fetched here is untrusted: callers only extract plain strings and
 * http(s) URLs from it, never render or execute it.
 */

export class UnsafeUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeUrlError";
  }
}

const ALLOWED_PORTS = new Set(["", "80", "443"]);
const BLOCKED_HOST_SUFFIXES = [".local", ".localhost", ".internal", ".lan", ".home", ".corp", ".intranet"];

export function isPublicIp(address: string): boolean {
  if (!ipaddr.isValid(address)) return false;
  const parsed = ipaddr.process(address); // unwraps ::ffff:a.b.c.d
  return parsed.range() === "unicast";
}

export function assertSafeUrl(input: string): URL {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    throw new UnsafeUrlError("כתובת לא תקינה");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new UnsafeUrlError("רק http/https נתמכים");
  if (url.username || url.password) throw new UnsafeUrlError("כתובת עם פרטי התחברות אינה מותרת");
  if (!ALLOWED_PORTS.has(url.port)) throw new UnsafeUrlError("פורט לא סטנדרטי אינו מותר");
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!host || host === "localhost" || BLOCKED_HOST_SUFFIXES.some((s) => host.endsWith(s))) {
    throw new UnsafeUrlError("כתובת פנימית אינה מותרת");
  }
  if (net.isIP(host)) {
    if (!isPublicIp(host)) throw new UnsafeUrlError("כתובת IP פנימית אינה מותרת");
  } else if (!host.includes(".")) {
    throw new UnsafeUrlError("שם מארח לא תקין");
  }
  return url;
}

/** dns.lookup replacement that refuses to hand a non-public address to the socket. */
function safeLookup(
  hostname: string,
  options: dns.LookupOptions,
  callback: (err: NodeJS.ErrnoException | null, address: string | dns.LookupAddress[], family?: number) => void,
) {
  dns.lookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err, "", 0);
    const list = addresses as dns.LookupAddress[];
    const bad = list.find((a) => !isPublicIp(a.address));
    if (bad || list.length === 0) {
      return callback(Object.assign(new Error("Blocked non-public address"), { code: "EBLOCKED" }), "", 0);
    }
    if (options.all) return callback(null, list);
    callback(null, list[0].address, list[0].family);
  });
}

let dispatcher: Dispatcher | undefined;
function getDispatcher(): Dispatcher {
  if (dispatcher) return dispatcher;
  // Development sandboxes sometimes force egress through a proxy. The proxy then
  // resolves DNS, so rebinding protection degrades to the URL checks above.
  // Never enabled in production unless explicitly configured.
  const proxy =
    process.env.HUB_OUTBOUND_PROXY ||
    (process.env.NODE_ENV !== "production" ? process.env.HTTPS_PROXY || process.env.https_proxy : undefined);
  dispatcher = proxy
    ? new ProxyAgent({ uri: proxy, headersTimeout: 8000, bodyTimeout: 8000 })
    : new Agent({ connect: { lookup: safeLookup, timeout: 5000 }, headersTimeout: 8000, bodyTimeout: 8000 });
  return dispatcher;
}

export interface SafeResponse {
  status: number;
  finalUrl: string;
  redirected: boolean;
  contentType: string;
  body: string;
  truncated: boolean;
}

export interface SafeFetchOptions {
  method?: "GET" | "HEAD";
  maxBytes?: number;
  timeoutMs?: number;
  maxRedirects?: number;
  accept?: string;
  /** Stop reading once this marker appears (e.g. "</head>") */
  stopAt?: string;
}

const USER_AGENT = "Mozilla/5.0 (compatible; AIResourceHub/1.0; +link-preview)";

export async function safeFetch(input: string, opts: SafeFetchOptions = {}): Promise<SafeResponse> {
  const { method = "GET", maxBytes = 1_000_000, timeoutMs = 9000, maxRedirects = 4, accept, stopAt } = opts;
  const signal = AbortSignal.timeout(timeoutMs);
  let current = assertSafeUrl(input);
  let redirected = false;

  for (let hop = 0; hop <= maxRedirects; hop++) {
    const res = await undiciFetch(current, {
      method,
      redirect: "manual",
      signal,
      dispatcher: getDispatcher(),
      headers: {
        "user-agent": USER_AGENT,
        accept: accept ?? "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5",
        "accept-language": "he,en;q=0.8",
      },
    });

    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      await res.body?.cancel();
      if (hop === maxRedirects) throw new UnsafeUrlError("יותר מדי הפניות");
      current = assertSafeUrl(new URL(res.headers.get("location")!, current).toString());
      redirected = true;
      continue;
    }

    const contentType = res.headers.get("content-type") ?? "";
    let body = "";
    let truncated = false;
    if (method === "GET" && res.body) {
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let bytes = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        body += decoder.decode(value, { stream: true });
        if (bytes >= maxBytes || (stopAt && body.includes(stopAt))) {
          truncated = bytes >= maxBytes;
          await reader.cancel();
          break;
        }
      }
    }
    return { status: res.status, finalUrl: current.toString(), redirected, contentType, body, truncated };
  }
  throw new UnsafeUrlError("יותר מדי הפניות");
}
