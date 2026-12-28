'use client';

import React from 'react';
import Link from 'next/link';

/**
 * Renders inline markdown (**bold**, *italic*, `code`, and safe internal [label](/path) links)
 * purely as React elements (never uses dangerouslySetInnerHTML).
 */
function renderInlineMarkdown(text: string): React.ReactNode[] {
  const tokenRe =
    /(\*\*[^*\n]+\*\*|`[^`\n]+`|\[[^\]\n]+\]\(\/[a-zA-Z0-9/_-]*\)|\*[^*\n]+\*)/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = tokenRe.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(
        <React.Fragment key={`t-${keyIdx++}`}>
          {text.slice(lastIndex, match.index)}
        </React.Fragment>,
      );
    }

    const tok = match[0];
    if (tok.startsWith('**') && tok.endsWith('**') && tok.length > 4) {
      parts.push(
        <strong key={`b-${keyIdx++}`} style={{ fontWeight: 700 }}>
          {tok.slice(2, -2)}
        </strong>,
      );
    } else if (tok.startsWith('`') && tok.endsWith('`') && tok.length > 2) {
      parts.push(
        <code
          key={`c-${keyIdx++}`}
          style={{
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            fontSize: '0.84em',
            padding: '0.1rem 0.36rem',
            borderRadius: '6px',
            background: 'rgba(var(--salmon-rgb), 0.12)',
            color: 'inherit',
          }}
        >
          {tok.slice(1, -1)}
        </code>,
      );
    } else if (tok.startsWith('[') && tok.includes('](/')) {
      const linkMatch = tok.match(/^\[([^\]\n]+)\]\((\/[a-zA-Z0-9/_-]*)\)$/);
      if (linkMatch) {
        parts.push(
          <Link
            key={`l-${keyIdx++}`}
            href={linkMatch[2]}
            style={{
              color: 'var(--salmon-ink)',
              fontWeight: 600,
              textDecoration: 'underline',
              textUnderlineOffset: '2px',
            }}
          >
            {linkMatch[1]}
          </Link>,
        );
      } else {
        parts.push(<React.Fragment key={`r-${keyIdx++}`}>{tok}</React.Fragment>);
      }
    } else if (tok.startsWith('*') && tok.endsWith('*') && tok.length > 2) {
      parts.push(<em key={`i-${keyIdx++}`}>{tok.slice(1, -1)}</em>);
    } else {
      parts.push(<React.Fragment key={`r-${keyIdx++}`}>{tok}</React.Fragment>);
    }

    lastIndex = match.index + tok.length;
  }

  if (lastIndex < text.length) {
    parts.push(<React.Fragment key={`e-${keyIdx++}`}>{text.slice(lastIndex)}</React.Fragment>);
  }

  return parts;
}

/**
 * Clean, XSS-safe Markdown renderer for Annie's chat bubbles:
 * supports headings (# / ## / ###), bullet & numbered lists, blockquotes,
 * dividers, bold, italic, inline code, and internal links.
 */
export default function AnnieMessageText({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  const lines = (text || '').replace(/\r\n/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];
  let ulBuffer: string[] = [];
  let olBuffer: string[] = [];
  let quoteBuffer: string[] = [];

  const flushLists = (keyPrefix: string) => {
    if (ulBuffer.length) {
      blocks.push(
        <ul
          key={`ul-${keyPrefix}`}
          style={{
            margin: '0.32rem 0 0.42rem 1.15rem',
            padding: 0,
            display: 'flex',
            flexDirection: 'column',
            gap: '0.22rem',
          }}
        >
          {ulBuffer.map((item, i) => (
            <li key={i}>{renderInlineMarkdown(item)}</li>
          ))}
        </ul>,
      );
      ulBuffer = [];
    }
    if (olBuffer.length) {
      blocks.push(
        <ol
          key={`ol-${keyPrefix}`}
          style={{
            margin: '0.32rem 0 0.42rem 1.25rem',
            padding: 0,
            display: 'flex',
            flexDirection: 'column',
            gap: '0.24rem',
          }}
        >
          {olBuffer.map((item, i) => (
            <li key={i}>{renderInlineMarkdown(item)}</li>
          ))}
        </ol>,
      );
      olBuffer = [];
    }
    if (quoteBuffer.length) {
      blocks.push(
        <blockquote
          key={`q-${keyPrefix}`}
          style={{
            margin: '0.36rem 0',
            padding: '0.36rem 0.68rem',
            borderLeft: '2.5px solid var(--salmon)',
            background: 'rgba(var(--salmon-rgb), 0.07)',
            borderRadius: '0 8px 8px 0',
            fontSize: '0.84rem',
          }}
        >
          {quoteBuffer.map((qLine, i) => (
            <div key={i}>{renderInlineMarkdown(qLine)}</div>
          ))}
        </blockquote>,
      );
      quoteBuffer = [];
    }
  };

  lines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();

    if (!trimmed) {
      flushLists(String(idx));
      return;
    }

    // Horizontal divider
    if (/^[-*_]{3,}$/.test(trimmed)) {
      flushLists(String(idx));
      blocks.push(
        <hr
          key={`hr-${idx}`}
          style={{
            border: 'none',
            borderTop: '1px solid rgba(var(--salmon-rgb), 0.22)',
            margin: '0.5rem 0',
          }}
        />,
      );
      return;
    }

    // Headings (#, ##, ###, ####)
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      flushLists(String(idx));
      const level = headingMatch[1].length;
      const content = headingMatch[2].trim();
      blocks.push(
        <div
          key={`h-${idx}`}
          style={{
            fontWeight: 700,
            fontSize: level <= 2 ? '0.98rem' : '0.92rem',
            lineHeight: 1.32,
            margin: blocks.length === 0 ? '0 0 0.35rem 0' : '0.6rem 0 0.3rem 0',
            color: 'inherit',
          }}
        >
          {renderInlineMarkdown(content)}
        </div>,
      );
      return;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      if (ulBuffer.length || olBuffer.length) flushLists(String(idx));
      quoteBuffer.push(trimmed.replace(/^>\s?/, ''));
      return;
    }

    // Unordered bullet list
    if (/^[-*•]\s+/.test(trimmed)) {
      if (olBuffer.length || quoteBuffer.length) flushLists(String(idx));
      ulBuffer.push(trimmed.replace(/^[-*•]\s+/, ''));
      return;
    }

    // Ordered numbered list
    if (/^\d+[.)]\s+/.test(trimmed)) {
      if (ulBuffer.length || quoteBuffer.length) flushLists(String(idx));
      olBuffer.push(trimmed.replace(/^\d+[.)]\s+/, ''));
      return;
    }

    flushLists(String(idx));
    blocks.push(
      <p
        key={`p-${idx}`}
        style={{
          margin: blocks.length === 0 ? '0 0 0.32rem 0' : '0.32rem 0',
        }}
      >
        {renderInlineMarkdown(trimmed)}
      </p>,
    );
  });

  flushLists('end');

  return <div className={className}>{blocks}</div>;
}
