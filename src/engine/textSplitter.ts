import type { CarouselSlide, Locale } from '../types/studio';

function createSlideId(index: number): string {
  return `split-${Date.now().toString(36)}-${index}`;
}

export interface SplitResult {
  slides: CarouselSlide[];
  truncatedCount: number;
}

export function splitTextToSlides(
  rawText: string,
  locale: Locale,
  maxSlides: number,
): SplitResult {
  const cleaned = rawText
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (cleaned.length === 0) {
    return { slides: [], truncatedCount: 0 };
  }

  const rawParagraphs = rawText
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

  // Merge single-line bullet lists or split dense paragraphs cleanly
  const chunks: string[] = [];
  if (rawParagraphs.length >= 2) {
    for (const para of rawParagraphs) {
      chunks.push(para);
    }
  } else {
    // Line-by-line fallback when user pasted bullets or single-newline text
    const singleLines = cleaned.map((line) => line.replace(/^([-*•]|\d+[.)])\s+/, '').trim());
    for (const line of singleLines) {
      if (line.length <= 160) {
        chunks.push(line);
      } else {
        const sentences = line.match(/[^.!?。！？]+[.!?。！？]*/g) ?? [line];
        let buffer = '';
        for (const s of sentences) {
          if ((buffer + ' ' + s).trim().length > 150 && buffer) {
            chunks.push(buffer.trim());
            buffer = s.trim();
          } else {
            buffer = (buffer + ' ' + s).trim();
          }
        }
        if (buffer) chunks.push(buffer);
      }
    }
  }

  const built: CarouselSlide[] = [];
  const totalChunks = chunks.length;

  const first = chunks[0] ?? '';
  const firstLines = first.split('\n').map((l) => l.trim()).filter(Boolean);
  const coverTitle = firstLines[0] ?? (locale === 'ko' ? '핵심 요약' : 'Key Takeaways');
  const coverBody = firstLines.slice(1).join('\n');

  built.push({
    id: createSlideId(0),
    eyebrow: locale === 'ko' ? '요약 가이드' : 'GUIDE',
    title: coverTitle.slice(0, 80),
    body: coverBody || (locale === 'ko' ? '끝까지 넘겨서 핵심 인사이트를 저장하세요.' : 'Swipe through to save every key takeaway.'),
    footnote: locale === 'ko' ? '밀어서 보기 →' : 'Swipe →',
  });

  for (let i = 1; i < totalChunks; i += 1) {
    const chunk = chunks[i] ?? '';
    const lines = chunk.split('\n').map((l) => l.trim()).filter(Boolean);
    const strippedHead = (lines[0] ?? '').replace(/^([-*•]|\d+[.)])\s+/, '').trim();
    const restBody = lines.slice(1).join('\n').trim();
    const isLast = i === totalChunks - 1 && totalChunks >= 3;

    let title = strippedHead;
    let body = restBody;
    if (!body && strippedHead.length > 42) {
      const sepMatch = strippedHead.match(/^(.{8,42}?[:\-—–])\s+(.+)$/);
      if (sepMatch && sepMatch[1] && sepMatch[2]) {
        title = sepMatch[1].replace(/[:\-—–]$/, '').trim();
        body = sepMatch[2].trim();
      } else {
        const sentenceParts = strippedHead.split(/(?<=[.!?])\s+/);
        if (sentenceParts.length >= 2 && sentenceParts[0]) {
          title = sentenceParts[0].slice(0, 56);
          body = sentenceParts.slice(1).join(' ');
        } else {
          title = strippedHead.slice(0, 42);
          body = strippedHead;
        }
      }
    }

    built.push({
      id: createSlideId(i),
      eyebrow: isLast
        ? locale === 'ko'
          ? '마무리 · 저장'
          : 'TAKEAWAY'
        : `POINT ${String(i).padStart(2, '0')}`,
      title: title.slice(0, 80),
      body:
        body ||
        (isLast
          ? locale === 'ko'
            ? '도움이 되셨다면 북마크하고 팀에 공유해 보세요.'
            : 'Bookmark this thread and share it with your team.'
          : ''),
      footnote: isLast
        ? locale === 'ko'
          ? '저장 & 공유하기'
          : 'Save & Share'
        : `${String(i + 1).padStart(2, '0')} / ${String(totalChunks).padStart(2, '0')}`,
    });
  }

  const safeLimit = Math.max(1, maxSlides);
  if (built.length > safeLimit) {
    return {
      slides: built.slice(0, safeLimit),
      truncatedCount: built.length - safeLimit,
    };
  }

  return { slides: built, truncatedCount: 0 };
}
