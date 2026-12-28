'use client';

import React from 'react';

function renderInlineBold(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

/**
 * Safely renders lightweight formatting (paragraphs, bullet lists, **bold**)
 * purely as React elements without dangerouslySetInnerHTML.
 */
export default function AnnieMessageText({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  const lines = (text || '').split('\n');
  const blocks: React.ReactNode[] = [];
  let bulletBuffer: string[] = [];

  const flushBullets = (keyPrefix: string) => {
    if (!bulletBuffer.length) return;
    blocks.push(
      <ul key={`ul-${keyPrefix}`} style={{ margin: '0.35rem 0 0.35rem 1.15rem', padding: 0 }}>
        {bulletBuffer.map((item, i) => (
          <li key={i} style={{ marginBottom: '0.2rem' }}>
            {renderInlineBold(item)}
          </li>
        ))}
      </ul>,
    );
    bulletBuffer = [];
  };

  lines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      flushBullets(String(idx));
      return;
    }
    if (/^[-*•]\s+/.test(trimmed)) {
      bulletBuffer.push(trimmed.replace(/^[-*•]\s+/, ''));
      return;
    }
    flushBullets(String(idx));
    blocks.push(
      <p key={`p-${idx}`} style={{ margin: idx === 0 ? '0 0 0.32rem 0' : '0.32rem 0' }}>
        {renderInlineBold(trimmed)}
      </p>,
    );
  });

  flushBullets('end');

  return <div className={className}>{blocks}</div>;
}
