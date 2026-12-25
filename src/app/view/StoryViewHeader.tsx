import FadeImage from "@/components/FadeImage";

export default function StoryViewHeader() {
  return (
    <header className="page-intro">
      <h1 className="min-w-0">Read a <em>story</em></h1>
      <FadeImage
        src="/kit/sealed-letter.webp"
        width={360}
        height={288}
        sizes="(max-width: 320px) 64px, (max-width: 680px) 20vw, 136px"
        alt=""
        className="pointer-events-none select-none"
      />
    </header>
  );
}
