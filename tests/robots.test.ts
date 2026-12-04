import { describe, expect, it } from "vitest";
import robots from "@/app/robots";
import { site } from "@/lib/site";

type Group = { userAgent?: string | string[]; allow?: string | string[]; disallow?: string | string[] };

const list = (value: string | string[] | undefined): string[] => (value === undefined ? [] : Array.isArray(value) ? value : [value]);

const result = robots();
const groups: Group[] = Array.isArray(result.rules) ? result.rules : [result.rules];

/** Group for a crawler, as Google picks it: a group naming the bot replaces "*". */
function groupFor(agent: string): Group {
  const named = groups.find((g) => list(g.userAgent).some((ua) => ua.toLowerCase() === agent.toLowerCase()));
  const group = named ?? groups.find((g) => list(g.userAgent).includes("*"));
  if (!group) throw new Error(`no group for ${agent}`);
  return group;
}

/** Google's path pattern: `*` matches any run of characters, a trailing `$` anchors the end, otherwise a prefix. */
function matches(pattern: string, path: string): boolean {
  const anchored = pattern.endsWith("$");
  const body = anchored ? pattern.slice(0, -1) : pattern;
  const source = body
    .split("*")
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
    .join(".*");
  return new RegExp(`^${source}${anchored ? "$" : ""}`).test(path);
}

/** The longest matching rule wins; on a tie `Allow` wins; no matching rule means allowed. */
function allowed(agent: string, path: string): boolean {
  const group = groupFor(agent);
  const rules = [
    ...list(group.allow).map((pattern) => ({ pattern, allow: true })),
    ...list(group.disallow).map((pattern) => ({ pattern, allow: false })),
  ].filter((rule) => rule.pattern && matches(rule.pattern, path));
  if (rules.length === 0) return true;
  rules.sort((a, b) => b.pattern.length - a.pattern.length || Number(b.allow) - Number(a.allow));
  return rules[0].allow;
}

describe("robots.txt rules", () => {
  it("emits both groups, the sitemap and the host", () => {
    expect(result.rules).toEqual([
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/api/",
          "/admin",
          "/account",
          "/favorites",
          "/search",
          "/cart",
          "/checkout",
          "/*?_rsc",
          "/*&_rsc",
          "/*?category=",
          "/*&category=",
        ],
      },
      {
        userAgent: "Storebot-Google",
        allow: "/",
        disallow: ["/api/", "/admin", "/account", "/favorites", "/search"],
      },
    ]);
    expect(result.sitemap).toBe(`${site.url}/sitemap.xml`);
    expect(result.host).toBe(new URL(site.url).host);
  });
});

describe("robots.txt matching for *", () => {
  it.each([
    "/?_rsc=abc",
    "/catalog?_rsc=abc",
    "/catalog/kylymky-eva?page=2&_rsc=abc",
    "/product/x-123?_rsc",
    "/avto/ford/galaxy-1995?category=kylymky-eva",
    "/avto/ford/galaxy-1995?category=kylymky-eva&page=2",
    "/avto/ford/galaxy-1995?page=2&category=kylymky-eva",
    "/cart",
    "/checkout",
    "/search?q=x",
    "/api/products",
  ])("blocks %s", (path) => {
    expect(allowed("Googlebot", path)).toBe(false);
  });

  it.each([
    "/",
    "/catalog",
    "/catalog/kylymky-eva",
    "/catalog/kylymky-eva?page=2",
    "/avto/ford/galaxy-1995",
    "/avto/ford/galaxy-1995?page=2",
    "/product/kylymky-eva-chornyi-byd-s6-132417",
    "/brands/omsa-line",
    "/blog?topic=x",
    "/catalog/khrom-nakladky?sale=1",
    "/sitemap.xml",
    "/sitemap/3.xml",
    "/feeds/google.xml.gz",
    "/_next/static/chunks/app.js",
    "/icon.svg?icon.abc",
    "/catalog?subcategory=x",
  ])("allows %s", (path) => {
    expect(allowed("Googlebot", path)).toBe(true);
  });
});

describe("robots.txt matching for Storebot-Google", () => {
  it.each(["/cart", "/checkout", "/cart?_rsc=abc", "/avto/ford/galaxy-1995?category=x"])("allows %s", (path) => {
    expect(allowed("Storebot-Google", path)).toBe(true);
  });

  it.each(["/admin", "/api/products", "/account"])("blocks %s", (path) => {
    expect(allowed("Storebot-Google", path)).toBe(false);
  });
});
