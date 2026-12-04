import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ContactWays } from "@/components/info/ContactWays";
import { hasDirectContact, MESSENGER_KEYS, orCallUs, site, socialLinks, type SiteContacts } from "@/lib/site";

const NONE: SiteContacts = {
  phone: null,
  email: null,
  socials: { telegram: null, viber: null, instagram: null, facebook: null },
};
const ALL: SiteContacts = {
  phone: { label: "+38 (044) 123-45-67", href: "tel:+380441234567" },
  email: "shop@example.com",
  socials: {
    telegram: "https://t.me/example",
    viber: "viber://chat?number=%2B380441234567",
    instagram: "https://www.instagram.com/example",
    facebook: "https://www.facebook.com/example",
  },
};

/** Rendered phrase as plain text */
function waysText(contacts: SiteContacts): string {
  return renderToStaticMarkup(createElement(ContactWays, { contacts })).replace(/<[^>]+>/g, "");
}

describe("socialLinks", () => {
  it("returns nothing while no link is set", () => {
    expect(socialLinks(undefined, NONE.socials)).toEqual([]);
    expect(socialLinks(MESSENGER_KEYS, NONE.socials)).toEqual([]);
  });

  it("returns the set links in order, marking web profiles as external", () => {
    expect(socialLinks(undefined, ALL.socials)).toEqual([
      { name: "telegram", label: "Telegram", href: "https://t.me/example", external: true },
      { name: "viber", label: "Viber", href: "viber://chat?number=%2B380441234567", external: false },
      { name: "instagram", label: "Instagram", href: "https://www.instagram.com/example", external: true },
      { name: "facebook", label: "Facebook", href: "https://www.facebook.com/example", external: true },
    ]);
  });

  it("keeps only the requested names and skips the unset ones", () => {
    const socials = { ...NONE.socials, viber: "viber://chat?number=%2B380441234567", instagram: "https://ig.example" };
    expect(socialLinks(MESSENGER_KEYS, socials).map((link) => link.name)).toEqual(["viber"]);
  });

  it("defaults to site.socials", () => {
    const set = Object.entries(site.socials)
      .filter(([, href]) => href)
      .map(([name]) => name);
    expect(socialLinks().map((link) => link.name)).toEqual(set);
  });
});

describe("hasDirectContact", () => {
  it("is false with nothing set and true as soon as one channel is set", () => {
    expect(hasDirectContact(NONE)).toBe(false);
    expect(hasDirectContact(ALL)).toBe(true);
    expect(hasDirectContact({ ...NONE, phone: ALL.phone })).toBe(true);
    expect(hasDirectContact({ ...NONE, email: "shop@example.com" })).toBe(true);
    expect(hasDirectContact({ ...NONE, socials: { ...NONE.socials, facebook: "https://fb.example" } })).toBe(true);
  });
});

describe("orCallUs", () => {
  it("adds the phone only when it is set", () => {
    expect(orCallUs(null)).toBe("");
    expect(orCallUs(ALL.phone)).toBe(" або зателефонуйте +38 (044) 123-45-67");
  });
});

describe("ContactWays", () => {
  it("points to the form and the call-back while nothing is published", () => {
    expect(waysText(NONE)).toBe("через форму на сторінці «Контакти» або замовте зворотний дзвінок");
  });

  it("lists the published channels before the form", () => {
    expect(waysText(ALL)).toBe(
      "за телефоном +38 (044) 123-45-67, електронною поштою shop@example.com, у Telegram чи Viber або через форму на сторінці «Контакти»",
    );
    expect(waysText({ ...NONE, phone: ALL.phone })).toBe(
      "за телефоном +38 (044) 123-45-67 або через форму на сторінці «Контакти»",
    );
  });

  it("links the form on /kontakty", () => {
    expect(renderToStaticMarkup(createElement(ContactWays, { contacts: NONE }))).toContain('href="/kontakty#forma"');
  });
});
