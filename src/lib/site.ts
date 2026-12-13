/**
 * Store-wide settings. The shop's phone, email and social links are optional (null = not published);
 * every block that shows them hides itself, and the reader is pointed to the «Замовити дзвінок» call-back
 * and the contact form on /kontakty instead.
 */
export const site = {
  name: "TuningWorld",
  tagline: "Автоаксесуари та тюнінг для вашого авто",
  description:
    "Інтернет-магазин автоаксесуарів і тюнінгу TuningWorld: дефлектори, килимки, хром-накладки та багажники на дах, підібрані під конкретну модель авто. Доставка по Україні за 1–3 дні.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://tuningworld.com.ua",
  domainLabel: "tuningworld.com.ua",
  /**
   * Shop phone, e.g. { label: "+38 (0XX) XXX-XX-XX", href: "tel:+380XXXXXXXXX" }. null — not published:
   * the UI falls back to the call-back and contact forms.
   */
  phone: null as SitePhone | null,
  /** Shop email, e.g. "info@tuningworld.com.ua". null — not published (same fallback as the phone). */
  email: null as string | null,
  schedule: [
    { days: "Пн–Пт", hours: "9:00–19:00" },
    { days: "Сб", hours: "10:00–16:00" },
    { days: "Нд", hours: "онлайн-замовлення" },
  ],
  scheduleShort: "Пн–Пт 9:00–19:00, Сб 10:00–16:00",
  city: "Україна, відправка зі складів постачальників",
  /**
   * The shop's postal address, shown on /kontakty, in the footer and in the Organization structured data.
   * null — not published. It is an address for letters, not a shop or a pick-up point.
   */
  address: {
    postalCode: "46008",
    country: "Україна",
    city: "Тернопіль",
    street: "вулиця Торговиця, 15",
  } as SiteAddress | null,
  /**
   * Messenger and social links: full https URLs (e.g. "https://t.me/…", "https://www.instagram.com/…");
   * Viber may also be a deep link "viber://chat?number=%2B380XXXXXXXXX". null — not published: the icon
   * is hidden everywhere and the profile is not listed in the structured data.
   */
  socials: {
    telegram: null,
    viber: null,
    instagram: null,
    facebook: null,
  } as SiteSocials,
  /**
   * Free delivery threshold, UAH. 0 — delivery is always paid by the buyer at carrier rates
   * and the UI shows no free-delivery promises. Set e.g. 3000 to enable the promo line.
   */
  freeDeliveryFrom: 0 as number,
  /** Days a buyer has to return an item (Закон «Про захист прав споживачів») */
  returnDays: 14,
  /**
   * Delivery terms published to Google (Product / OnlineStore structured data). The shipping settings in
   * Google Merchant Center must say the same thing — Google compares them with the site.
   */
  delivery: {
    country: "UA",
    /** Business days from the order to dispatch from the supplier warehouse: [min, max] */
    handlingDays: [1, 3] as [number, number],
    /** Carrier transit days across Ukraine: [min, max] */
    transitDays: [1, 3] as [number, number],
    /**
     * Flat delivery price in UAH told to Google. null — the buyer pays the carrier tariff and no fixed
     * price is published (never put 0 here unless delivery really is free).
     */
    flatRateUah: null as number | null,
  },
  /**
   * Seller's legal details. null — they are not published: the shop is named as «інтернет-магазин
   * TuningWorld» and the «Реквізити продавця» blocks are hidden. Once a ФОП / ТОВ is registered, fill it
   * in and the seller block plus the legal name in the documents come back automatically.
   */
  legal: null as SellerLegal | null,
} as const;

/** Seller's legal entity as printed in the public offer, privacy policy, contacts and order printouts. */
export interface SellerLegal {
  /** Full legal name, e.g. «ФОП Шевченко Тарас Григорович» */
  entity: string;
  /** The same name in the genitive case, e.g. «ФОП Шевченка Тараса Григоровича»; falls back to entity */
  entityGenitive?: string;
  taxId?: string;
  address?: string;
  iban?: string;
}

/**
 * The seller's name for running text: the legal entity when set, otherwise the shop itself. The case
 * matters in Ukrainian («офертою інтернет-магазину …» vs «інтернет-магазин … збирає»); a legal name uses
 * entityGenitive in the genitive case when it is given, otherwise entity as is.
 */
export function sellerName(grammaticalCase: "nominative" | "genitive", legal: SellerLegal | null = site.legal): string {
  if (legal) return grammaticalCase === "genitive" ? (legal.entityGenitive ?? legal.entity) : legal.entity;
  return `${grammaticalCase === "genitive" ? "інтернет-магазину" : "інтернет-магазин"} ${site.name}`;
}

/** The shop's postal address */
export interface SiteAddress {
  postalCode: string;
  /** Country name as printed, e.g. «Україна» */
  country: string;
  /** e.g. «Тернопіль» */
  city: string;
  /** Street and building, e.g. «вулиця Торговиця, 15» */
  street: string;
}

/** The address on one line: «46008, Україна, Тернопіль, вулиця Торговиця, 15»; null while it is not published */
export function addressLine(address: SiteAddress | null = site.address): string | null {
  return address ? [address.postalCode, address.country, address.city, address.street].join(", ") : null;
}

/** The shop's phone: label as printed, href as dialled */
export interface SitePhone {
  /** e.g. «+38 (0XX) XXX-XX-XX» */
  label: string;
  /** e.g. «tel:+380XXXXXXXXX» */
  href: string;
}

export type SocialKey = "telegram" | "viber" | "instagram" | "facebook";

/** Messenger and social links; null — not published */
export type SiteSocials = Record<SocialKey, string | null>;

/** The contact fields the helpers below read; defaults to site, overridable for tests */
export interface SiteContacts {
  phone: SitePhone | null;
  email: string | null;
  socials: SiteSocials;
}

export interface SocialLink {
  name: SocialKey;
  label: string;
  href: string;
  /** A web profile that opens in a new tab, as opposed to an app deep link such as viber: */
  external: boolean;
}

const SOCIAL_LABELS: Record<SocialKey, string> = {
  telegram: "Telegram",
  viber: "Viber",
  instagram: "Instagram",
  facebook: "Facebook",
};

/** All social links in display order */
export const SOCIAL_KEYS: readonly SocialKey[] = ["telegram", "viber", "instagram", "facebook"];

/** Messengers a customer can write to directly — shown next to the phone */
export const MESSENGER_KEYS: readonly SocialKey[] = ["telegram", "viber"];

/** The social links that are set, in the given order; unset (null or empty) ones are skipped */
export function socialLinks(
  names: readonly SocialKey[] = SOCIAL_KEYS,
  socials: SiteSocials = site.socials,
): SocialLink[] {
  return names.flatMap((name) => {
    const href = socials[name];
    return href ? [{ name, label: SOCIAL_LABELS[name], href, external: /^https?:\/\//.test(href) }] : [];
  });
}

/** Whether any direct channel (phone, email, messenger or social link) is published */
export function hasDirectContact(contacts: SiteContacts = site): boolean {
  return Boolean(contacts.phone || contacts.email || socialLinks(SOCIAL_KEYS, contacts.socials).length);
}

/**
 * Tail for error messages that suggest calling: « або зателефонуйте +38 (…)» while a phone is published,
 * otherwise an empty string (the message then simply asks to try again).
 */
export function orCallUs(phone: SitePhone | null = site.phone): string {
  return phone ? ` або зателефонуйте ${phone.label}` : "";
}

export interface NavLink {
  label: string;
  href: string;
}

/** Slim bar above the header */
export const topNav: NavLink[] = [
  { label: "Оплата і доставка", href: "/oplata-i-dostavka" },
  { label: "Обмін та повернення", href: "/povernennia" },
  { label: "Гарантія", href: "/harantiia" },
  { label: "Співпраця", href: "/spivpratsia" },
  { label: "Блог", href: "/blog" },
  { label: "Контакти", href: "/kontakty" },
];

export const footerNav: { title: string; links: NavLink[] }[] = [
  {
    title: "Каталог",
    links: [
      { label: "Усі категорії", href: "/catalog" },
      { label: "Підбір за маркою авто", href: "/avto" },
      { label: "Виробники", href: "/brands" },
      { label: "Акції", href: "/aktsii" },
      { label: "Карта сайту", href: "/karta-saitu" },
    ],
  },
  {
    title: "Покупцям",
    links: [
      { label: "Оплата і доставка", href: "/oplata-i-dostavka" },
      { label: "Обмін та повернення", href: "/povernennia" },
      { label: "Гарантія", href: "/harantiia" },
      { label: "Договір оферти", href: "/dohovir-oferty" },
      { label: "Політика конфіденційності", href: "/polityka-konfidentsiinosti" },
    ],
  },
  {
    title: "Компанія",
    links: [
      { label: "Про TuningWorld", href: "/pro-nas" },
      { label: "Співпраця: СТО та опт", href: "/spivpratsia" },
      { label: "Блог", href: "/blog" },
      { label: "Контакти", href: "/kontakty" },
    ],
  },
];

/** Benefits bar from the brandbook («Приклад використання») */
export const benefits = [
  { icon: "delivery", title: "Доставка по Україні", text: "1–3 дні" },
  { icon: "support", title: "Підбір за моделлю", text: "аксесуари під ваше авто" },
  { icon: "warranty", title: "Повернення 14 днів", text: "товар належної якості" },
  { icon: "payment", title: "Оплата зручно", text: "готівка, карта, частинами" },
] as const;
