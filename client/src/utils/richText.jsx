import { Link } from "react-router-dom";

/**
 * The small markup staff can type for longer answers, without any HTML:
 * blank line = new paragraph, "- " = bullet, [words](/page) = link to a page on this site.
 * Text is always rendered by React, so nothing typed here can run as code.
 */
const LINK = /\[([^\]]+)\]\((\/(?![/\\])[^)\s]*|https:\/\/[^)\s]+)\)/g;

function inline(text, linkClass) {
  const parts = [];
  let last = 0;
  for (const match of text.matchAll(LINK)) {
    parts.push(text.slice(last, match.index));
    const [, words, href] = match;
    parts.push(
      href.startsWith("/") ? (
        <Link key={match.index} to={href} className={linkClass}>{words}</Link>
      ) : (
        <a key={match.index} href={href} className={linkClass} target="_blank" rel="noopener noreferrer">{words}</a>
      ),
    );
    last = match.index + match[0].length;
  }
  parts.push(text.slice(last));
  return parts;
}

export function RichText({ text = "", linkClass, listClass = "my-3 list-disc space-y-1 pl-5", paragraphClass = "mt-3" }) {
  const blocks = [];
  for (const chunk of text.split(/\n{2,}/)) {
    let list = null;
    let lines = [];
    const flush = () => {
      if (list) blocks.push({ list });
      if (lines.length) blocks.push({ text: lines.join("\n") });
      list = null;
      lines = [];
    };
    for (const line of chunk.split("\n")) {
      if (line.startsWith("- ")) {
        if (lines.length) flush();
        (list ??= []).push(line.slice(2));
      } else if (line.trim()) {
        if (list) flush();
        lines.push(line);
      }
    }
    flush();
  }
  return blocks.map((block, i) =>
    block.list ? (
      <ul key={i} className={listClass}>
        {block.list.map((item, n) => <li key={n}>{inline(item, linkClass)}</li>)}
      </ul>
    ) : (
      <p key={i} className={`whitespace-pre-line ${i ? paragraphClass : ""}`}>{inline(block.text, linkClass)}</p>
    ),
  );
}
