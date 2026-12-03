import { describe, expect, it } from "vitest";
import { decodeEntities, parseHtmlMeta } from "@/lib/server/html-meta";
import { assertSafeUrl, isPublicIp, UnsafeUrlError } from "@/lib/server/net";

describe("SSRF guard", () => {
  it.each([
    "http://localhost/",
    "http://127.0.0.1/",
    "http://10.0.0.5/",
    "http://192.168.1.1/",
    "http://172.16.0.1/",
    "http://169.254.169.254/latest/meta-data/",
    "http://[::1]/",
    "http://[::ffff:127.0.0.1]/",
    "http://[fd00::1]/",
    "http://0.0.0.0/",
    "http://100.64.0.1/",
    "http://printer.local/",
    "http://db.internal/",
    "ftp://example.com/",
    "file:///etc/passwd",
    "https://user:pass@example.com/",
    "https://example.com:8080/",
    "http://intranet/",
  ])("rejects %s", (url) => {
    expect(() => assertSafeUrl(url)).toThrow(UnsafeUrlError);
  });
  it("accepts public URLs", () => {
    expect(assertSafeUrl("https://www.awwwards.com/").hostname).toBe("www.awwwards.com");
    expect(assertSafeUrl("http://8.8.8.8/").hostname).toBe("8.8.8.8");
  });
  it("classifies IPs", () => {
    expect(isPublicIp("8.8.8.8")).toBe(true);
    expect(isPublicIp("2606:4700::1111")).toBe(true);
    expect(isPublicIp("::ffff:10.0.0.1")).toBe(false);
    expect(isPublicIp("not-an-ip")).toBe(false);
  });
});

describe("HTML meta extraction", () => {
  const html = `<!doctype html><html lang="he"><head>
    <title>Fallback &amp; title</title>
    <meta property="og:title" content="Beui &#8211; Animated">
    <meta name="description" content='Copy &quot;paste&quot; components'>
    <meta property="og:image" content="/og.png">
    <link rel="icon" href="/favicon.ico"><link rel="icon" type="image/png" href="/icon.png">
    <link rel="canonical" href="https://beui.dev/">
    <meta property="og:image:alt" content="javascript:alert(1)">
  </head><body><meta property="og:title" content="IGNORED BODY"></body></html>`;
  it("reads og/meta tags, decodes entities, resolves relative URLs", () => {
    const m = parseHtmlMeta(html, "https://beui.dev/x");
    expect(m.title).toBe("Beui – Animated");
    expect(m.description).toBe('Copy "paste" components');
    expect(m.image).toBe("https://beui.dev/og.png");
    expect(m.icon).toBe("https://beui.dev/icon.png");
    expect(m.canonical).toBe("https://beui.dev/");
    expect(m.lang).toBe("he");
  });
  it("drops non-http URLs", () => {
    const m = parseHtmlMeta(`<head><meta property="og:image" content="javascript:alert(1)"></head>`, "https://a.dev");
    expect(m.image).toBeNull();
  });
  it("decodes numeric entities safely", () => {
    expect(decodeEntities("&#x5e9;&#1500;&#0;&amp;")).toBe("של&");
  });
});
