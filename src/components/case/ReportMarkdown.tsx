import React from 'react';

function renderInline(text: string): React.ReactNode {
  const parts: React.ReactNode[] = [];
  const regex = /\*\*([^*]+)\*\*|\*([^*]+)\*/g;
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    if (match[1] !== undefined) {
      parts.push(
        <strong key={match.index} className="font-semibold text-cream/90">
          {match[1]}
        </strong>
      );
    } else {
      parts.push(
        <em key={match.index} className="italic">
          {match[2]}
        </em>
      );
    }
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts.length === 1 ? parts[0] : <>{parts}</>;
}

export default function ReportMarkdown({ content }: { content: string }) {
  const lines = content.split('\n');
  const nodes: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (line.startsWith('### ')) {
      nodes.push(
        <p key={i} className="mb-0.5 mt-3 font-semibold text-cream/85">
          {renderInline(line.slice(4))}
        </p>
      );
    } else if (line.startsWith('## ')) {
      nodes.push(
        <p key={i} className="mb-1 mt-4 text-base font-bold text-cream/90">
          {renderInline(line.slice(3))}
        </p>
      );
    } else if (line.startsWith('# ')) {
      nodes.push(
        <p key={i} className="mb-1 mt-4 text-base font-bold text-cream/95">
          {renderInline(line.slice(2))}
        </p>
      );
    } else if (/^[-*] /.test(line)) {
      const items: React.ReactNode[] = [];
      while (i < lines.length && /^[-*] /.test(lines[i])) {
        items.push(<li key={i}>{renderInline(lines[i].slice(2))}</li>);
        i++;
      }
      nodes.push(
        <ul key={`ul-${i}`} className="my-1.5 list-disc space-y-0.5 pl-5">
          {items}
        </ul>
      );
      continue;
    } else if (/^\d+\. /.test(line)) {
      const items: React.ReactNode[] = [];
      while (i < lines.length && /^\d+\. /.test(lines[i])) {
        items.push(<li key={i}>{renderInline(lines[i].replace(/^\d+\. /, ''))}</li>);
        i++;
      }
      nodes.push(
        <ol key={`ol-${i}`} className="my-1.5 list-decimal space-y-0.5 pl-5">
          {items}
        </ol>
      );
      continue;
    } else if (line.trim() !== '') {
      nodes.push(
        <p key={i} className="mb-1.5">
          {renderInline(line)}
        </p>
      );
    }
    i++;
  }

  return <div className="text-sm leading-relaxed text-cream/70">{nodes}</div>;
}
