import { Fragment, type ReactNode } from "react";
import Link from "next/link";
import { MESSENGER_KEYS, site, socialLinks, type SiteContacts } from "@/lib/site";

/** The contact form on /kontakty — the fallback whenever no direct channel is published */
export const CONTACT_FORM_HREF = "/kontakty#forma";

/**
 * How to reach the shop, worded to continue «Зв’яжіться з нами …» in running text (documents, FAQ-like
 * steps). Lists the published phone, email and messengers and always the form on /kontakty; when the
 * form is the only channel it adds the call-back request, e.g.
 *   «за телефоном +38 (…), у Telegram або через форму на сторінці «Контакти»»
 *   «через форму на сторінці «Контакти» або замовте зворотний дзвінок»
 * Server-safe: plain links only (the call-back modal is a client island with a <dialog>, which cannot sit
 * inside a <p>), the «Замовити дзвінок» button itself is in the header and footer of every page.
 */
export function ContactWays({ contacts = site }: { contacts?: SiteContacts }) {
  const parts: ReactNode[] = [];

  if (contacts.phone) {
    parts.push(
      <>
        за телефоном{" "}
        <a href={contacts.phone.href} className="tabular whitespace-nowrap">
          {contacts.phone.label}
        </a>
      </>,
    );
  }
  if (contacts.email) {
    parts.push(
      <>
        електронною поштою <a href={`mailto:${contacts.email}`}>{contacts.email}</a>
      </>,
    );
  }
  const messengers = socialLinks(MESSENGER_KEYS, contacts.socials);
  if (messengers.length) {
    parts.push(
      <>
        у{" "}
        {messengers.map((link, index) => (
          <Fragment key={link.name}>
            {index ? " чи " : null}
            <a href={link.href} {...(link.external ? { target: "_blank", rel: "noreferrer" } : {})}>
              {link.label}
            </a>
          </Fragment>
        ))}
      </>,
    );
  }
  parts.push(
    <>
      через форму на сторінці <Link href={CONTACT_FORM_HREF}>«Контакти»</Link>
    </>,
  );
  if (parts.length === 1) parts.push(<>замовте зворотний дзвінок</>);

  return (
    <>
      {parts.map((part, index) => (
        <Fragment key={index}>
          {index === 0 ? null : index === parts.length - 1 ? " або " : ", "}
          {part}
        </Fragment>
      ))}
    </>
  );
}
