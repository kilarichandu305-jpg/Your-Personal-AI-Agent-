"use client";

import React from "react";

function renderInline(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      nodes.push(
        <strong key={match.index} className="font-semibold text-white">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      nodes.push(
        <em key={match.index} className="italic text-slate-200">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith("`") && token.endsWith("`")) {
      nodes.push(
        <code
          key={match.index}
          className="rounded-md border border-white/10 bg-white/10 px-1.5 py-0.5 font-mono text-[11px] font-medium text-sky-200"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

export function MarkdownText({ content }: { content: string }) {
  const lines = content.split("\n");
  const blocks: React.ReactNode[] = [];
  let listItems: Array<{ ordered: boolean; text: string }> = [];

  const flushList = (keyBase: number) => {
    if (listItems.length === 0) return;
    const isOrdered = listItems[0].ordered;
    if (isOrdered) {
      blocks.push(
        <ol
          key={`ol-${keyBase}`}
          className="my-2 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-slate-200 marker:font-semibold marker:text-sky-400"
        >
          {listItems.map((it, idx) => (
            <li key={idx}>{renderInline(it.text)}</li>
          ))}
        </ol>
      );
    } else {
      blocks.push(
        <ul
          key={`ul-${keyBase}`}
          className="my-2 space-y-1.5 pl-1 text-sm leading-relaxed text-slate-200"
        >
          {listItems.map((it, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-gradient-to-r from-sky-400 to-violet-400" />
              <span className="flex-1">{renderInline(it.text)}</span>
            </li>
          ))}
        </ul>
      );
    }
    listItems = [];
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(idx);
      return;
    }

    const headingMatch = line.match(/^#{1,3}\s+(.+)$/);
    if (headingMatch) {
      flushList(idx);
      blocks.push(
        <h4
          key={`h-${idx}`}
          className="mt-2.5 mb-1 font-display text-sm font-bold tracking-tight text-white"
        >
          {renderInline(headingMatch[1])}
        </h4>
      );
      return;
    }

    const bulletMatch = line.match(/^[-*•]\s+(.+)$/);
    if (bulletMatch) {
      if (listItems.length > 0 && listItems[0].ordered) flushList(idx);
      listItems.push({ ordered: false, text: bulletMatch[1] });
      return;
    }

    const numMatch = line.match(/^\d+\.\s+(.+)$/);
    if (numMatch) {
      if (listItems.length > 0 && !listItems[0].ordered) flushList(idx);
      listItems.push({ ordered: true, text: numMatch[1] });
      return;
    }

    flushList(idx);
    blocks.push(
      <p key={`p-${idx}`} className="my-1.5 text-sm leading-relaxed text-slate-200">
        {renderInline(line)}
      </p>
    );
  });

  flushList(lines.length);

  return <div className="space-y-0.5">{blocks}</div>;
}
