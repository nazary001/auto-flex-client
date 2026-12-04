import Link from "next/link";
import { Mail, MessageSquareText, PhoneCall } from "lucide-react";
import { buttonClass } from "@/components/ui/Button";
import { SocialIcon } from "@/components/icons";
import { CallbackButton } from "@/components/layout/CallbackButton";
import { cn } from "@/lib/cn";
import { MESSENGER_KEYS, site, socialLinks } from "@/lib/site";
import { CONTACT_FORM_HREF } from "./ContactWays";

/**
 * Closing contact block for the information pages: the direct phone link and messengers when they are
 * published, otherwise the «Замовити дзвінок» call-back and a link to the contact form; then the schedule.
 */
export function InfoContactCard({ className }: { className?: string }) {
  const messengers = socialLinks(MESSENGER_KEYS);

  return (
    <section
      aria-label="Зв’язатися з нами"
      className={cn("bg-stripes-navy relative isolate overflow-hidden rounded-card p-6 text-white sm:p-8", className)}
    >
      <span aria-hidden className="halftone absolute -right-6 -bottom-8 -z-10 size-52 text-brand-400" />
      <div className="max-w-md">
        <p className="text-lg font-bold">Залишилися запитання?</p>
        <p className="mt-1.5 text-sm text-white/70">
          {site.phone
            ? `Зателефонуйте${messengers.length ? " або напишіть у месенджер" : ""}`
            : `Замовте зворотний дзвінок${messengers.length ? ", напишіть у месенджер або" : " або напишіть нам"} через форму на сторінці «Контакти»`}{" "}
          — підкажемо з підбором, наявністю та оформленням замовлення.
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          {site.phone ? (
            <a href={site.phone.href} className={buttonClass({ variant: "light" })}>
              <PhoneCall aria-hidden className="size-[18px]" strokeWidth={1.75} />
              {site.phone.label}
            </a>
          ) : (
            <>
              <CallbackButton className={buttonClass({ variant: "light" })}>
                <PhoneCall aria-hidden className="size-[18px]" strokeWidth={1.75} />
                Замовити дзвінок
              </CallbackButton>
              <Link
                href={CONTACT_FORM_HREF}
                className="inline-flex h-11 items-center gap-2.5 rounded-btn bg-white/10 px-5 text-[15px] font-semibold text-white transition-colors hover:bg-white/20"
              >
                <MessageSquareText aria-hidden className="size-[18px]" strokeWidth={1.75} />
                Написати нам
              </Link>
            </>
          )}
          {messengers.length ? (
            <div className="flex gap-2">
              {messengers.map((link) => (
                <a
                  key={link.name}
                  href={link.href}
                  {...(link.external ? { target: "_blank", rel: "noreferrer" } : {})}
                  aria-label={`Написати ${link.name === "viber" ? "у" : "в"} ${link.label}`}
                  className="inline-flex size-11 items-center justify-center rounded-btn bg-white/10 text-white transition-colors hover:bg-white/20 [&>svg]:size-5"
                >
                  <SocialIcon name={link.name} />
                </a>
              ))}
            </div>
          ) : null}
        </div>

        <dl className="mt-6 grid gap-1.5 text-sm">
          {site.schedule.map((row) => (
            <div key={row.days} className="flex gap-2">
              <dt className="w-16 shrink-0 text-white/60">{row.days}</dt>
              <dd className="font-medium text-white/90">{row.hours}</dd>
            </div>
          ))}
        </dl>

        {site.email ? (
          <p className="mt-4 text-sm">
            <a
              href={`mailto:${site.email}`}
              className="inline-flex items-center gap-2 text-white/90 underline-offset-2 hover:underline"
            >
              <Mail aria-hidden className="size-4 text-brand-300" strokeWidth={1.75} />
              {site.email}
            </a>
          </p>
        ) : null}
      </div>
    </section>
  );
}
