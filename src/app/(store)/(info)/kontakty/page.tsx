import type { Metadata } from "next";
import { Clock, Mail, MapPin, MessageCircle, PhoneCall, Truck } from "lucide-react";
import { SocialIcon } from "@/components/icons";
import { InfoCallout, InfoHeader, InfoSection, SellerDetails } from "@/components/info/InfoContent";
import { LeadForm } from "@/components/forms/LeadForm";
import { CallbackButton } from "@/components/layout/CallbackButton";
import { JsonLd } from "@/components/seo/JsonLd";
import { ORGANIZATION_ID, organizationJsonLd } from "@/lib/seo/structured-data";
import { addressLine, hasDirectContact, MESSENGER_KEYS, site, socialLinks } from "@/lib/site";

// All published profiles for the card row; only Telegram / Viber count as messengers in the copy
const socials = socialLinks();
const messengers = socialLinks(MESSENGER_KEYS);
const address = addressLine();

/** «a, b та c» / «a, b або c» */
function joinList(items: string[], last: string): string {
  return items.length > 1 ? `${items.slice(0, -1).join(", ")} ${last} ${items[items.length - 1]}` : items.join("");
}

// The page copy names only the channels that are published
const channelNames = [
  site.phone ? "телефон" : "зворотний дзвінок",
  ...(site.email ? ["електронна пошта"] : []),
  ...(messengers.length ? ["месенджери"] : []),
  ...(socials.length > messengers.length ? ["соцмережі"] : []),
  "форма зв’язку",
  ...(address ? ["адреса"] : []),
  "графік роботи",
];

const writeTo = [...(site.email ? ["на пошту"] : []), ...(messengers.length ? ["в месенджер"] : [])];
const leadWays = joinList(
  [
    site.phone ? "зателефонуйте" : "замовте зворотний дзвінок",
    ...(writeTo.length ? [`напишіть ${writeTo.join(" чи ")}`] : []),
    "залиште повідомлення у формі",
  ],
  "або",
);
const lead = `${leadWays.charAt(0).toUpperCase()}${leadWays.slice(1)} — допоможемо з підбором, наявністю та оформленням замовлення.`;

export const metadata: Metadata = {
  title: "Контакти",
  description: `Зв’язатися з TuningWorld: ${joinList(channelNames, "та")}. Магазин працює онлайн і відправляє автоаксесуари по всій Україні.`,
  alternates: { canonical: "/kontakty" },
};

const jsonLd = [
  organizationJsonLd(),
  {
    "@context": "https://schema.org",
    "@type": "ContactPage",
    name: `Контакти — ${site.name}`,
    url: `${site.url}/kontakty`,
    inLanguage: "uk-UA",
    about: { "@id": ORGANIZATION_ID },
    mainEntity: { "@id": ORGANIZATION_ID },
  },
];

export default function KontaktyPage() {
  return (
    <article className="space-y-10 lg:space-y-12">
      <JsonLd data={jsonLd} />

      <InfoHeader
        title="Контакти"
        lead={lead}
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] lg:gap-10">
        <section aria-label="Способи зв’язку" className="card divide-y divide-line-soft">
          {hasDirectContact() ? null : (
            <p className="p-5 text-[15px] leading-relaxed text-ink-2">
              Магазин працює онлайн, тож найшвидше зв’язатися з нами можна через сайт: залиште повідомлення у формі або
              замовте зворотний дзвінок — менеджер передзвонить у робочі години.
            </p>
          )}

          {site.phone ? (
            <div className="flex items-start gap-3.5 p-5">
              <PhoneCall aria-hidden className="mt-0.5 size-5 shrink-0 text-brand-700" strokeWidth={1.75} />
              <div className="min-w-0">
                <p className="text-sm text-ink-3">Телефон</p>
                <a href={site.phone.href} className="link text-lg font-semibold">
                  {site.phone.label}
                </a>
                <p className="mt-0.5 text-sm text-ink-3">{site.scheduleShort}</p>
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-3.5 p-5">
              <PhoneCall aria-hidden className="mt-0.5 size-5 shrink-0 text-brand-700" strokeWidth={1.75} />
              <div className="min-w-0">
                <p className="text-sm text-ink-3">Зворотний дзвінок</p>
                <CallbackButton className="link text-lg font-semibold">Замовити дзвінок</CallbackButton>
                <p className="mt-0.5 text-sm text-ink-3">{site.scheduleShort}</p>
              </div>
            </div>
          )}

          {site.email ? (
            <div className="flex items-start gap-3.5 p-5">
              <Mail aria-hidden className="mt-0.5 size-5 shrink-0 text-brand-700" strokeWidth={1.75} />
              <div className="min-w-0">
                <p className="text-sm text-ink-3">Електронна пошта</p>
                <a href={`mailto:${site.email}`} className="link font-semibold break-all">
                  {site.email}
                </a>
              </div>
            </div>
          ) : null}

          {socials.length ? (
            <div className="flex items-start gap-3.5 p-5">
              <MessageCircle aria-hidden className="mt-0.5 size-5 shrink-0 text-brand-700" strokeWidth={1.75} />
              <div className="min-w-0">
                <p className="text-sm text-ink-3">Месенджери та соцмережі</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {socials.map((item) => (
                    <a
                      key={item.name}
                      href={item.href}
                      {...(item.external ? { target: "_blank", rel: "noreferrer" } : {})}
                      aria-label={item.label}
                      className="inline-flex size-11 items-center justify-center rounded-btn border border-line-soft text-brand-700 transition-colors hover:border-brand-300 hover:bg-brand-50 [&>svg]:size-5"
                    >
                      <SocialIcon name={item.name} />
                    </a>
                  ))}
                </div>
              </div>
            </div>
          ) : null}

          {address ? (
            <div className="flex items-start gap-3.5 p-5">
              <MapPin aria-hidden className="mt-0.5 size-5 shrink-0 text-brand-700" strokeWidth={1.75} />
              <div className="min-w-0">
                <p className="text-sm text-ink-3">Адреса</p>
                <address className="mt-0.5 text-[15px] font-medium text-ink not-italic">{address}</address>
              </div>
            </div>
          ) : null}

          <div className="flex items-start gap-3.5 p-5">
            <Clock aria-hidden className="mt-0.5 size-5 shrink-0 text-brand-700" strokeWidth={1.75} />
            <div className="min-w-0">
              <p className="text-sm text-ink-3">Графік роботи</p>
              <dl className="mt-1.5 grid gap-1 text-[15px]">
                {site.schedule.map((row) => (
                  <div key={row.days} className="flex gap-2">
                    <dt className="w-16 shrink-0 text-ink-3">{row.days}</dt>
                    <dd className="font-medium text-ink">{row.hours}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </section>

        <section id="forma" aria-label="Форма зв’язку" className="card scroll-mt-28 p-5 sm:p-6">
          <h2 className="text-lg font-bold text-ink">Напишіть нам</h2>
          <p className="mt-1 text-sm text-ink-3">Залиште повідомлення — відповімо в робочі години.</p>
          <LeadForm
            className="mt-4"
            kind="question"
            name="optional"
            comment="required"
            commentPrefix="Контактна форма"
            commentLabel="Повідомлення"
            commentPlaceholder="Ваше запитання, назва товару або артикул"
            submitLabel="Надіслати повідомлення"
            successTitle="Повідомлення надіслано"
            successText="Дякуємо! Ми відповімо найближчим часом у робочі години."
          />
        </section>
      </div>

      <InfoCallout icon={<Truck aria-hidden strokeWidth={1.75} />} title="Ми працюємо онлайн">
        TuningWorld не має фізичного магазину й самовивозу. Замовлення відправляємо зі складу постачальника по всій
        Україні Новою Поштою та Укрпоштою.
      </InfoCallout>

      {site.legal ? (
        <InfoSection id="rekvizyty" title="Реквізити продавця">
          <SellerDetails />
        </InfoSection>
      ) : null}
    </article>
  );
}
