import Link from "next/link";
import InfoPage, { Contact, Independence } from "@/components/InfoPage";

export const metadata = { title: "Terms & Conditions", alternates: { canonical: "/terms" } };

export default function Terms() {
  return (
    <InfoPage title="Terms & Conditions" art="quill">
      <section>
        <h2>Using Untold Diaries</h2>
        <p>By using Untold Diaries, you agree to these terms. Stories are public and may appear in searches, shared images and links. Read our <Link href="/privacy">Privacy Policy</Link> before submitting.</p>
      </section>
      <Independence />
      <section>
        <h2>Your words and permissions</h2>
        <p>You keep the rights to your writing. By posting, you give us non-exclusive, royalty-free permission to store, format, display and share your story worldwide through this service, including link previews and share cards. Only post content you have the right to share.</p>
        <p>You are responsible for what you submit. Do not expose personal information, impersonate someone, threaten or harass others, post unlawful material, infringe rights, spam the site or interfere with its operation.</p>
      </section>
      <section>
        <h2>Reading and reporting</h2>
        <p>We do not verify authors’ identities or the accuracy of their stories. We may remove content or restrict access to address abuse, rights violations or safety concerns. Email <Contact /> with the story link to report an issue or request removal. Copies shared elsewhere may remain.</p>
      </section>
      <section>
        <h2>Music and other services</h2>
        <p>Spotify controls playback and availability. Music rights stay with their owners. Optional AI feedback can be inaccurate and is not professional advice. Third-party services have their own terms.</p>
      </section>
      <section>
        <h2>Changes</h2>
        <p>Features and availability may change. Keep a personal copy of any writing you want to save. We’ll publish revised terms here with an updated date.</p>
      </section>
    </InfoPage>
  );
}
