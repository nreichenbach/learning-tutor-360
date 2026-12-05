import { Fragment } from "react";

const bullet = /^\s*[-*+•]\s+(.+)$/;
const numbered = /^\s*(\d+)\.\s+(.+)$/;

type Block =
  | { kind: "paragraph" | "bullets"; lines: string[] }
  | { kind: "numbered"; lines: string[]; start: number };

function blocksFrom(text: string) {
  const blocks: Block[] = [];
  let current: Block | undefined;
  for (const raw of text.split(/\r?\n/)) {
    if (!raw.trim()) {
      current = undefined;
      continue;
    }
    const item = raw.match(bullet);
    const number = raw.match(numbered);
    const line = (item?.[1] ?? number?.[2] ?? raw).trim();
    const block: Block = item ? { kind: "bullets", lines: [line] }
      : number ? { kind: "numbered", lines: [line], start: Number(number[1]) }
      : { kind: "paragraph", lines: [line] };
    if (current?.kind === block.kind) {
      current.lines.push(line);
    } else {
      blocks.push(block);
      current = block;
    }
  }
  return blocks;
}

function emphasized(text: string) {
  return text.split(/(\*\*[^*\n]+\*\*)/).map((part, index) => {
    if (index % 2) return <strong key={index}>{part.slice(2, -2)}</strong>;
    return <Fragment key={index}>{part.split(/(\b\d+(?:[.,]\d+)?\s+(?:minutes?|min)\b)/i)
      .map((value, position) => position % 2 ? <strong key={position}>{value}</strong> : value)}</Fragment>;
  });
}

function structuredLine(line: string) {
  const separator = line.indexOf(" · ");
  if (separator < 0 || separator > 20 || line.includes("**")) return emphasized(line);
  return <><strong>{line.slice(0, separator)}</strong>{emphasized(line.slice(separator))}</>;
}

export function TutorAnswer({ text, lines }: { text: string; lines: readonly string[] }) {
  return <div className="tutor-answer">
    <span className="sr-only">Tuteur. </span>
    {blocksFrom(text).map((block, index) => {
      if (block.kind === "paragraph") return <p key={index}>{emphasized(block.lines.join("\n"))}</p>;
      const items = block.lines.map((line, position) => <li key={position}>{emphasized(line)}</li>);
      if (block.kind === "numbered") return <ol key={index} start={block.start}>{items}</ol>;
      return <ul key={index}>{items}</ul>;
    })}
    {lines.length > 0 && <ul>{lines.map((line, position) => <li key={position}>{structuredLine(line)}</li>)}</ul>}
  </div>;
}
