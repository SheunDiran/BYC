import React, { useEffect, useMemo, useRef } from 'react';

export interface SpokenLineChunk {
  index: number;
  start: number;
  end: number;
  text: string;
}

/**
 * Splits a verbatim paragraph into natural spoken lines / sentences while
 * preserving 100% of characters, spaces, and punctuation identically.
 */
export function splitIntoSpokenLines(text: string): SpokenLineChunk[] {
  if (!text) return [{ index: 0, start: 0, end: 0, text: '' }];

  const chunks: SpokenLineChunk[] = [];
  const sentenceRegex = /[^.!?]+(?:[.!?]+["”’)]*(?:\s+|$)|$)/g;
  const rawSentences: Array<{ start: number; end: number; text: string }> = [];

  let match: RegExpExecArray | null;
  while ((match = sentenceRegex.exec(text)) !== null) {
    if (!match[0]) break;
    rawSentences.push({
      start: match.index,
      end: match.index + match[0].length,
      text: match[0],
    });
  }

  if (rawSentences.length === 0) {
    return [{ index: 0, start: 0, end: text.length, text }];
  }

  const pushChunk = (start: number, end: number) => {
    if (end <= start) return;
    chunks.push({
      index: chunks.length,
      start,
      end,
      text: text.slice(start, end),
    });
  };

  for (const sent of rawSentences) {
    if (sent.text.length <= 115) {
      pushChunk(sent.start, sent.end);
      continue;
    }

    let cursor = sent.start;
    while (cursor < sent.end) {
      const remaining = sent.end - cursor;
      if (remaining <= 115) {
        pushChunk(cursor, sent.end);
        break;
      }

      const slice = text.slice(cursor, cursor + 110);
      let breakRel = -1;
      const clauseMatches = [...slice.matchAll(/[;:,—]\s+/g)];
      for (let i = clauseMatches.length - 1; i >= 0; i -= 1) {
        const idx = (clauseMatches[i].index ?? 0) + clauseMatches[i][0].length;
        if (idx >= 38) {
          breakRel = idx;
          break;
        }
      }
      if (breakRel < 0) {
        const spaceIdx = slice.lastIndexOf(' ', 102);
        breakRel = spaceIdx >= 40 ? spaceIdx + 1 : 95;
      }

      const nextCursor = Math.min(sent.end, cursor + breakRel);
      pushChunk(cursor, nextCursor);
      cursor = nextCursor;
    }
  }

  return chunks;
}

export function getActiveChunkAndWordRange(
  text: string,
  chunks: SpokenLineChunk[],
  charIndex: number
): {
  activeChunkIdx: number;
  wordStart: number;
  wordEnd: number;
} {
  if (!text || chunks.length === 0) {
    return { activeChunkIdx: 0, wordStart: 0, wordEnd: 0 };
  }

  const clampedChar = Math.max(0, Math.min(Math.max(0, text.length - 1), charIndex));
  let activeChunkIdx = chunks.findIndex(
    (c) => clampedChar >= c.start && clampedChar < c.end
  );
  if (activeChunkIdx < 0) activeChunkIdx = chunks.length - 1;

  let wordStart = clampedChar;
  while (wordStart > 0 && !/\s/.test(text[wordStart - 1])) {
    wordStart -= 1;
  }
  let wordEnd = clampedChar;
  while (wordEnd < text.length && !/\s/.test(text[wordEnd])) {
    wordEnd += 1;
  }
  if (wordStart === wordEnd && clampedChar < text.length) {
    let nextWs = clampedChar;
    while (nextWs < text.length && /\s/.test(text[nextWs])) {
      nextWs += 1;
    }
    if (nextWs < text.length) {
      wordStart = nextWs;
      wordEnd = nextWs;
      while (wordEnd < text.length && !/\s/.test(text[wordEnd])) {
        wordEnd += 1;
      }
    }
  }

  return { activeChunkIdx, wordStart, wordEnd };
}

export function getFollowAlongStatus(text: string, charIndex: number) {
  const chunks = splitIntoSpokenLines(text);
  const { activeChunkIdx, wordStart, wordEnd } = getActiveChunkAndWordRange(
    text,
    chunks,
    charIndex
  );
  const activeChunk = chunks[activeChunkIdx];
  const relWordStart = activeChunk
    ? Math.max(0, Math.min(activeChunk.text.length, wordStart - activeChunk.start))
    : 0;
  const relWordEnd = activeChunk
    ? Math.max(relWordStart, Math.min(activeChunk.text.length, wordEnd - activeChunk.start))
    : 0;

  return {
    chunks,
    totalChunks: chunks.length,
    activeChunkIdx,
    activeChunk,
    relWordStart,
    relWordEnd,
  };
}

interface FollowAlongTextProps {
  text: string;
  isActive: boolean;
  isPlaying: boolean;
  charIndex: number;
  surface?: 'light' | 'dark';
  lineByLineLayout?: boolean;
  autoScrollActiveLine?: boolean;
  className?: string;
}

export const FollowAlongText: React.FC<FollowAlongTextProps> = ({
  text,
  isActive,
  isPlaying,
  charIndex,
  surface = 'light',
  lineByLineLayout = false,
  autoScrollActiveLine = true,
  className = '',
}) => {
  const chunks = useMemo(() => splitIntoSpokenLines(text), [text]);
  const activeLineRef = useRef<HTMLSpanElement | null>(null);
  const lastScrolledChunkRef = useRef<number>(-1);

  const { activeChunkIdx, wordStart, wordEnd } = useMemo(
    () => getActiveChunkAndWordRange(text, chunks, charIndex),
    [text, chunks, charIndex]
  );

  useEffect(() => {
    if (!isActive || !isPlaying || !autoScrollActiveLine) {
      lastScrolledChunkRef.current = -1;
      return;
    }
    if (lastScrolledChunkRef.current === activeChunkIdx) return;
    lastScrolledChunkRef.current = activeChunkIdx;

    const el = activeLineRef.current;
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeChunkIdx, autoScrollActiveLine, isActive, isPlaying]);

  if (!isActive) {
    return <span className={className}>{text}</span>;
  }

  return (
    <span className={className}>
      {chunks.map((chunk, idx) => {
        const isCurrentLine = idx === activeChunkIdx;
        const isPastLine = idx < activeChunkIdx;

        if (isCurrentLine) {
          const relWordStart = Math.max(0, Math.min(chunk.text.length, wordStart - chunk.start));
          const relWordEnd = Math.max(
            relWordStart,
            Math.min(chunk.text.length, wordEnd - chunk.start)
          );

          const spokenPart = chunk.text.slice(0, relWordStart);
          const activeWord = chunk.text.slice(relWordStart, relWordEnd);
          const upcomingPart = chunk.text.slice(relWordEnd);

          const lineHighlightClass =
            surface === 'dark'
              ? 'bg-[#0F4938]/95 text-[#FFFFFF] border-l-[3px] border-[#FDE047] pl-3 pr-2 py-1 rounded-r-lg shadow-[0_6px_24px_rgba(16,185,129,0.22)]'
              : 'bg-[#D1FAE5]/90 text-[#052E24] border-l-[3px] border-[#0F766E] pl-3 pr-2 py-1 rounded-r-lg shadow-[0_4px_16px_rgba(15,118,110,0.08)]';

          const wordSpotlightClass =
            surface === 'dark'
              ? 'bg-[#FDE047] text-[#051B15] font-semibold rounded-[4px] px-1 py-0.5 shadow-[0_0_16px_rgba(253,224,71,0.48)] underline decoration-[#FF6B4A] decoration-2 underline-offset-2'
              : 'bg-[#FEF08A] text-[#052E24] font-semibold rounded-[4px] px-1 shadow-[0_0_0_2px_rgba(250,204,21,0.35)] underline decoration-[#0F766E] decoration-2 underline-offset-2';

          const spokenLinePartClass =
            surface === 'dark' ? 'text-[#A7F3D0] font-medium' : 'text-[#047857] font-medium';

          return (
            <span
              key={chunk.index}
              ref={activeLineRef}
              data-active-spoken-line="true"
              className={`${
                lineByLineLayout ? 'block my-2' : 'inline box-decoration-clone'
              } transition-all duration-150 ${lineHighlightClass}`}
            >
              {spokenPart && <span className={spokenLinePartClass}>{spokenPart}</span>}
              {activeWord && <mark className={wordSpotlightClass}>{activeWord}</mark>}
              {upcomingPart}
            </span>
          );
        }

        const inactiveLineClass =
          surface === 'dark'
            ? isPastLine
              ? 'border-l-2 border-[#34D399]/35 pl-3 text-[#A7F3D0]/85'
              : 'border-l-2 border-transparent pl-3 text-[#CBD5E1]/75'
            : isPastLine
              ? 'border-l-2 border-[#0F766E]/35 pl-3 text-[#065F46]/85'
              : 'border-l-2 border-transparent pl-3 text-[#57534E]/80';

        return (
          <span
            key={chunk.index}
            className={`${
              lineByLineLayout ? 'block my-1.5' : 'inline'
            } transition-all duration-200 ${inactiveLineClass}`}
          >
            {chunk.text}
          </span>
        );
      })}
    </span>
  );
};
