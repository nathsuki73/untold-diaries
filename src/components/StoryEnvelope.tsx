import FadeImage from "@/components/FadeImage";

export default function StoryEnvelope() {
  return (
    <FadeImage
      src="/kit/sealed-letter.webp"
      width={360}
      height={288}
      sizes="(max-width: 320px) 64px, (max-width: 680px) 20vw, 136px"
      alt=""
      className="pointer-events-none h-auto w-[clamp(4rem,20vw,8.5rem)] shrink-0 select-none"
    />
  );
}
