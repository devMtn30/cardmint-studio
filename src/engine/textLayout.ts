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
  let truncated = false;

  for (let pIdx = 0; pIdx < paragraphs.length; pIdx += 1) {
    const paragraph = paragraphs[pIdx] ?? '';
    const hasRemainingParagraph = paragraphs
      .slice(pIdx + 1)
      .some((next) => next.trim().length > 0);

    if (paragraph.trim() === '') {
      if (maxLines && lines.length >= maxLines) {
        if (hasRemainingParagraph) truncated = true;
        break;
      }
      lines.push('');
      continue;
    }

    const tokens = paragraph.match(/(\S+|\s+)/g) ?? [];
    let currentLine = '';

    for (let tIdx = 0; tIdx < tokens.length; tIdx += 1) {
      const token = tokens[tIdx] ?? '';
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
        if (maxLines && lines.length >= maxLines) {
          // Current token itself still remains to be placed
          truncated = true;
          break;
        }
      }

      if (measureWidth(token) <= safeMaxWidth) {
        currentLine = token;
      } else {
        // Hard-break long CJK or unspaced strings cleanly by character
        let chunk = '';
        const chars = Array.from(token);
        for (let cIdx = 0; cIdx < chars.length; cIdx += 1) {
          const char = chars[cIdx] ?? '';
          if (chunk.length > 0 && measureWidth(chunk + char) > safeMaxWidth) {
            lines.push(chunk);
            chunk = char;
            if (maxLines && lines.length >= maxLines) {
              truncated = true;
              chunk = '';
              break;
            }
          } else {
            chunk += char;
          }
        }
        if (truncated) {
          currentLine = '';
          break;
        }
        currentLine = chunk;
      }
    }

    if (truncated) {
      break;
    }

    if (currentLine.trim().length > 0) {
      if (maxLines && lines.length >= maxLines) {
        truncated = true;
        break;
      }
      lines.push(currentLine.trimEnd());
    }

    if (maxLines && lines.length >= maxLines) {
      if (hasRemainingParagraph) {
        truncated = true;
      }
      break;
    }
  }

  // Trim trailing empty line artifacts unless input was strictly empty
  while (lines.length > 1 && lines[lines.length - 1] === '') {
    lines.pop();
  }

  if (maxLines && truncated) {
    return applyEllipsis(lines.slice(0, maxLines), safeMaxWidth, measureWidth);
  }

  const finalLines = maxLines ? lines.slice(0, maxLines) : lines;
  return finalLines.length > 0 ? finalLines : [''];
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
