import { richParagraphs } from "../../lib/content";

export function Rich({ text, className }: { text: string; className?: string }) {
  return <>{richParagraphs(text).map((parts, index) => (
    <p key={index} className={className}>
      {parts.map((part, position) => part.italic ? <em key={position}>{part.text}</em> : part.text)}
    </p>
  ))}</>;
}
