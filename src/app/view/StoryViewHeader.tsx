import StoryEnvelope from "@/components/StoryEnvelope";

export default function StoryViewHeader() {
  return (
    <header className="page-intro">
      <div className="min-w-0">
        <h1>Read a <em>story</em></h1>
        <p>A few words someone wanted to share.</p>
      </div>
      <StoryEnvelope />
    </header>
  );
}
