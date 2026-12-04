/**
 * Store-wide settings. Contacts below are placeholders from the brandbook —
 * replace them with the real ones before launch.
 */
export const site = {
  name: "TuningWorld",
  tagline: "Автоаксесуари та тюнінг для вашого авто",
  description:
    "Інтернет-магазин автоаксесуарів і тюнінгу TuningWorld: дефлектори, килимки, хром-накладки та багажники на дах, підібрані під конкретну модель авто. Доставка по Україні за 1–3 дні.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://tuningworld.com.ua",
  domainLabel: "tuningworld.com.ua",
  phone: { label: "+38 (097) 123-45-67", href: "tel:+380971234567" },
  email: "info@autoflex.ua",
  schedule: [
    { days: "Пн–Пт", hours: "9:00–19:00" },
    { days: "Сб", hours: "10:00–16:00" },
    { days: "Нд", hours: "онлайн-замовлення" },
  ],
  scheduleShort: "Пн–Пт 9:00–19:00, Сб 10:00–16:00",
  city: "Україна, відправка зі складів постачальників",
  socials: {
    telegram: "https://t.me/autoflex_ua",
    viber: "viber://chat?number=%2B380971234567",
    instagram: "https://www.instagram.com/autoflex.ua",
    facebook: "https://www.facebook.com/autoflex.ua",
  },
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
