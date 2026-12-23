import InfoPage, { Contact, Independence } from "@/components/InfoPage";

export const metadata = { title: "Privacy Policy", alternates: { canonical: "/privacy" } };

export default function Privacy() {
  return (
    <InfoPage title="Privacy Policy" art="journal">
      <section>
        <h2>What becomes public</h2>
        <p>The Untold Diaries team runs a public collection of anonymous stories. You can read and post without signing in. We do not currently request Google account data.</p>
        <p>When you share, we store and display your message, any sender or recipient names, tags and song you include. We assign a story ID so people can find and share it. Search engines and other readers may copy it. Details in a note can identify you even if you leave your name out.</p>
      </section>
      <section>
        <h2>How the site works</h2>
        <p>We process searches to return stories, tags and songs. For short sharing links we store a token, the story ID, creation time and a click count. Your browser saves your theme preference locally until you clear it.</p>
        <p>Our hosting and database providers process requests and store stories for us. Hosting services and Cloudflare Turnstile may process your IP address, browser details and request times to deliver the site and detect abuse. The verification token is checked when you submit.</p>
        <p>Spotify handles music searches and embedded playback. Loading artwork or a player can send your device and network information to Spotify, which may use cookies under its <a href="https://www.spotify.com/legal/privacy-policy/">privacy policy</a>.</p>
      </section>
      <section>
        <h2>Optional AI feedback</h2>
        <p>If you turn on feedback, we send draft text as you type to our server. Up to 1,000 characters per request may go to OpenRouter and a selected AI provider, even if you never publish. Their data practices may differ. Turn feedback off to stop future requests.</p>
      </section>
      <section>
        <h2>Storage and requests</h2>
        <p>Stories and sharing records have no automatic expiry. They can remain in our database until removed. We cannot recall copies saved by others. If you email us, we use your address and the details you send to review and respond to your request. Copies may remain in our mailbox.</p>
        <p>Email <Contact /> to ask about access, correction, objection or deletion. Include the story link when relevant. We may need more information to verify a request because authors can post without accounts.</p>
      </section>
      <Independence />
    </InfoPage>
  );
}
