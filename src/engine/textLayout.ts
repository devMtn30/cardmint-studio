export function wrapTextLines(
  text: string,
  maxWidth: number,
  measureWidth: (sample: string) => number,
  maxLines?: number,
): string[] {
  const safeMaxWidth = Math.max(24, maxWidth);
  const normalized = text.replace(/\r\n/g, '\n');
  const paragraphs = normalized.split('\n');
  const lines: string[] = [];

  for (const paragraph of paragraphs) {
    if (paragraph.trim() === '') {
      lines.push('');
      if (maxLines && lines.length >= maxLines) break;
      continue;
    }

    const tokens = paragraph.match(/(\S+|\s+)/g) ?? [];
    let currentLine = '';

    for (const token of tokens) {
      const isWhitespace = /^\s+$/.test(token);
      if (isWhitespace) {
        if (currentLine.length > 0 && measureWidth(currentLine + ' ') <= safeMaxWidth) {
          currentLine += ' ';
        }
        continue;
      }

      const candidate = currentLine + token;
      if (measureWidth(candidate) <= safeMaxWidth) {
        currentLine = candidate;
        continue;
      }

      if (currentLine.trim().length > 0) {
        lines.push(currentLine.trimEnd());
        currentLine = '';
        if (maxLines && lines.length >= maxLines) break;
      }

      if (measureWidth(token) <= safeMaxWidth) {
        currentLine = token;
      } else {
        // Hard-break long CJK or unspaced strings cleanly by character
        let chunk = '';
        for (const char of Array.from(token)) {
          if (chunk.length > 0 && measureWidth(chunk + char) > safeMaxWidth) {
            lines.push(chunk);
            chunk = char;
            if (maxLines && lines.length >= maxLines) break;
          } else {
            chunk += char;
          }
        }
        if (maxLines && lines.length >= maxLines) {
          currentLine = '';
          break;
        }
        currentLine = chunk;
      }
    }

    if (maxLines && lines.length >= maxLines) {
      return applyEllipsis(lines.slice(0, maxLines), safeMaxWidth, measureWidth);
    }

    if (currentLine.trim().length > 0) {
      lines.push(currentLine.trimEnd());
    }

    if (maxLines && lines.length >= maxLines) {
      return applyEllipsis(lines.slice(0, maxLines), safeMaxWidth, measureWidth);
    }
  }

  // Trim trailing empty line artifacts unless input was strictly empty
  while (lines.length > 1 && lines[lines.length - 1] === '') {
    lines.pop();
  }

  return lines.length > 0 ? lines : [''];
}

function applyEllipsis(
  lines: string[],
  maxWidth: number,
  measureWidth: (sample: string) => number,
): string[] {
  if (lines.length === 0) return [''];
  const result = [...lines];
  const lastIndex = result.length - 1;
  let last = result[lastIndex] ?? '';
  if (last.endsWith('…')) return result;
  if (measureWidth(last + '…') <= maxWidth) {
    result[lastIndex] = last + '…';
    return result;
  }
  const chars = Array.from(last);
  while (chars.length > 1 && measureWidth(chars.join('') + '…') > maxWidth) {
    chars.pop();
  }
  last = chars.join('').trimEnd();
  result[lastIndex] = last ? `${last}…` : '…';
  return result;
}
