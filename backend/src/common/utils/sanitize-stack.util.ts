export function sanitizeStackTrace(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const lines = raw
    .split('\n')
    .slice(0, 10)
    .map((line) => line.replace(/\/[^\s:)]+/g, '[path]'));
  return lines.join('\n').slice(0, 2000);
}
