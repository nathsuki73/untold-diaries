import { ArrowUpRight, Mail } from "lucide-react";
import InfoPage, { Contact } from "@/components/InfoPage";
import { credits } from "@/lib/team";

export const metadata = { title: "Support", alternates: { canonical: "/support" } };

export default function Support() {
  return (
    <InfoPage title="Support" art="sealed-letter">
      <section>
        <h2>Get in touch</h2>
        <p>Email <Contact /> for help with a story, a privacy question or a technical issue. You can also reach out to any of the five developers below.</p>
      </section>
      <section>
        <h2>Report a story or ask for removal</h2>
        <p>Copy the story link from your browser or the Share menu. Send it with a short explanation of what happened and what you’d like changed. Please leave out sensitive details, passwords and identity documents.</p>
      </section>
      <section>
        <h2>Something isn’t working?</h2>
        <p>Tell us which page you were on, your device and browser, and what happened. If you include a screenshot, cover any private information first.</p>
      </section>
      <section>
        <h2>Behind Untold Diaries</h2>
        <ul className="flex flex-wrap gap-x-6">
          {credits.map(({ name, href }) => {
            const email = href.startsWith("mailto:");
            const Icon = email ? Mail : ArrowUpRight;
            return (
              <li key={name}>
                <a
                  href={href}
                  target={email ? undefined : "_blank"}
                  rel={email ? undefined : "noopener noreferrer"}
                  className="inline-flex min-h-11 items-center gap-1"
                >
                  {name}
                  <span className="sr-only">{email ? " (email)" : " (portfolio)"}</span>
                  <Icon size={15} aria-hidden="true" />
                </a>
              </li>
            );
          })}
        </ul>
      </section>
    </InfoPage>
  );
}
