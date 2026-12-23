import Image from "@/components/FadeImage";
import type { ReactNode } from "react";
import { contact } from "@/lib/team";

export function Contact() {
  return <a href={`mailto:${contact}`}>{contact}</a>;
}

export function Independence() {
  return (
    <section>
      <h2>Independent community</h2>
      <p>Untold Diaries is an independent project. We have no official affiliation with the schools, groups or organizations mentioned here. Each story reflects its author’s views alone. A name, tag or song does not imply endorsement by our team, anyone named, an artist or an organization.</p>
    </section>
  );
}

export default function InfoPage({ title, art, children }: { title: string; art: string; children: ReactNode }) {
  return (
    <main id="main" className="info-page mx-auto max-w-3xl px-5 py-12 sm:px-8 sm:py-20">
      <header className="page-intro">
        <div>
          <h1>{title}</h1>
          {title !== "Support" && <p>Last updated December 23, 2026</p>}
        </div>
        <Image src={`/kit/${art}.webp`} width={136} height={130} alt="" />
      </header>
      {children}
    </main>
  );
}
