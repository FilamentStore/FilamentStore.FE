const FALLBACK_SWATCH = '#ccc';

export function switchBackground(hex: readonly string[] | undefined): string {
  if (!hex?.length) return FALLBACK_SWATCH;

  if (hex.length === 1) return hex[0];

  const step = 100 / hex.length;
  const stops = hex
    .flatMap((h, i) => [`${h} ${i * step}%`, `${h} ${(i + 1) * step}%`])
    .join(', ');

  return `linear-gradient(135deg, ${stops})`;
}
